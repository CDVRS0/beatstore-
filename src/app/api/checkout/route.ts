import { secureRoute } from "@/lib/http-security";
import { storeLicenseWhere } from "@/lib/store-licenses";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { limitRequest } from "@/lib/request-limit";
import { basketReminderEnabled } from "@/lib/email";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { generateOrderNumber } from "@/lib/utils";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { publicUrl } from "@/lib/r2";
import { getSiteUrl } from "@/lib/utils";

import { TERMS_VERSION, IMMEDIATE_ACCESS_CONSENT, fullAgreement, findTier } from "@/lib/licensing";

const schema = z.object({
  visitor: z.string().uuid().optional(), reminder: z.boolean().optional(),
  email: z.string().trim().email().max(254),
  customerName: z.string().trim().min(1).max(150),
  customerAddress: z.string().trim().min(5).max(1000),
  termsVersion: z.literal(TERMS_VERSION),
  termsAccepted: z.literal(true),
  immediateAccess: z.literal(true),
  adult: z.literal(true),
  items: z.array(z.object({ beatId: z.string().min(1).max(100), licenseId: z.string().min(1).max(100), expectedPrice: z.number().nonnegative(), newSongTitle: z.string().trim().max(200).refine((value) => !/[\r\n\x00-\x1f]/.test(value), "Use a single-line title").optional() })).min(1).max(50),
});

async function handlePOST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid checkout payload" }, { status: 400 });
  }
  const { email, customerName, customerAddress, items, visitor, reminder } = parsed.data;
  const artistLegalName = customerName;
  if (new Set(items.map(i => i.beatId)).size !== items.length) return NextResponse.json({ error: "Choose one licence per beat" }, {status:400});
  const limited = await limitRequest(req, "checkout", email.toLowerCase(), 12, 10);
  if (limited) return NextResponse.json({ error: "Checkout is temporarily unavailable. Try again shortly." }, { status: limited.status, headers: { "Retry-After": limited.headers.get("Retry-After") ?? "600" } });

  // Re-fetch authoritative price/terms server-side — never trust client-supplied prices.
  const licenses = await prisma.license.findMany({
    where: { id: { in: items.map((i) => i.licenseId) }, ...storeLicenseWhere },
    include: { beat: true },
  });

  if (licenses.length !== items.length || licenses.some((license) =>
    license.beat.status !== "PUBLISHED" || !items.some((item) => item.licenseId === license.id && item.beatId === license.beatId)
  )) {
    return NextResponse.json({ error: "One or more items are no longer available" }, { status: 400 });
  }

  if (licenses.some((license) => license.isExclusive)) {
    return NextResponse.json({ error: "Exclusive rights are by enquiry only and require both signatures." }, { status: 400 });
  }
  if (licenses.some((license) => license.beat.status !== "PUBLISHED" || !items.some((item) => item.licenseId === license.id && item.beatId === license.beatId))) {
    return NextResponse.json({ error: "One or more beats are unavailable" }, { status: 400 });
  }
  if (licenses.some((license) => !findTier(license.name) || license.agreementText !== fullAgreement(license.name) || items.find((item) => item.licenseId === license.id)!.expectedPrice !== Number(license.price))) {
    return NextResponse.json({ error: "Pricing or terms have changed. Remove the item and select its licence again from the beat page." }, { status: 409 });
  }
  const soldExclusive = licenses.find((l) => l.beat.exclusiveSold);
  if (soldExclusive) {
    return NextResponse.json(
      { error: `"${soldExclusive.beat.title}" is no longer available (exclusive rights sold).` },
      { status: 409 }
    );
  }

  const session = await getServerSession(authOptions);
  const customerId =
    session && (session.user as any)?.role === "customer" ? (session.user as any).id : undefined;

  const subtotal = licenses.reduce((sum, l) => sum + Number(l.price), 0);
  const orderNumber = generateOrderNumber();
  const downloadExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const siteUrl = getSiteUrl();

  const beatIds = [...new Set(licenses.map((license) => license.beatId))];
  const exclusiveBeatIds = licenses.filter((license) => license.isExclusive).map((license) => license.beatId);
  if (exclusiveBeatIds.some((beatId) => licenses.filter((license) => license.beatId === beatId).length > 1)) {
    return NextResponse.json({ error: "Choose one licence when purchasing exclusive rights." }, { status: 400 });
  }

  const order = await prisma.$transaction(async (tx) => {
    // Serialize checkout admission and fulfilment for the same beats.
    const locked = await tx.$queryRaw<{ id: string; exclusiveSold: boolean; status: string }[]>`
      SELECT "id", "exclusiveSold", "status" FROM "Beat"
      WHERE "id" IN (${Prisma.join(beatIds)}) ORDER BY "id" FOR UPDATE
    `;
    if (locked.length !== beatIds.length || locked.some((beat) => beat.exclusiveSold || beat.status !== "PUBLISHED")) return null;
    const activeConflict = await tx.orderItem.findFirst({
      where: {
        beatId: { in: beatIds },
        order: {
          status: "PENDING",
          OR: [
            { stripeSessionId: { not: null } },
            { createdAt: { gte: new Date(Date.now() - 25 * 60 * 60 * 1000) } },
          ],
        },
        OR: [{ license: { isExclusive: true } }, { beatId: { in: exclusiveBeatIds } }],
      },
      select: { id: true },
    });
    if (activeConflict) return null;
    const tracked = visitor ? await tx.journeyEvent.findFirst({
      where: { visitor, kind: "visit", createdAt: { gte: new Date(Date.now() - 90 * 86_400_000) } },
      select: { visitor: true },
    }) : null;
    return tx.order.create({
      data: {
        orderNumber,
        customerId,
        customerEmail: email,
        artistLegalName, customerName, customerAddress, termsVersion: TERMS_VERSION, termsAcceptedAt: new Date(), immediateAccessAt: new Date(), ageConfirmedAt: new Date(), consentText: IMMEDIATE_ACCESS_CONSENT,
        status: "PENDING",
        checkoutVisitor: tracked?.visitor,
        ...(reminder && basketReminderEnabled() && { basketReminder: { create: {} } }),
        subtotal,
        total: subtotal,
        items: {
          create: licenses.map((l) => ({
            beatId: l.beatId,
            licenseId: l.id,
            beatTitle: l.beat.title,
            licenseName: l.name,
            price: l.price,
            agreementText: l.agreementText, agreementSnapshot: l.agreementText, fileFormatsSnapshot: l.fileFormats, newSongTitle: items.find(i => i.licenseId === l.id)?.newSongTitle || null,
            downloadExpiresAt,
          })),
        },
      },
    });
  });
  if (!order) return NextResponse.json({ error: "A beat is unavailable or reserved in another checkout. Try again later." }, { status: 409 });

  const checkoutSession = await stripe.checkout.sessions.create({
    mode: "payment",
    allow_promotion_codes: process.env.STRIPE_PROMOTION_CODES === "true" && exclusiveBeatIds.length === 0,
    expires_at: Math.floor(Date.now() / 1000) + 35 * 60,
    customer_email: email,
    line_items: licenses.map((l) => ({
      price_data: {
        currency: "gbp",
        unit_amount: Math.round(Number(l.price) * 100),
        product_data: {
          name: `${l.beat.title} — ${l.name}`,
          ...(l.beat.artworkKey && { images: [publicUrl(l.beat.artworkKey)] }),
        },
      },
      quantity: 1,
    })),
    metadata: { orderId: order.id, orderNumber },
    success_url: `${siteUrl}/order/success?order=${orderNumber}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteUrl}/cart?checkout=cancelled`,
  });

  await prisma.order.update({
    where: { id: order.id },
    data: { stripeSessionId: checkoutSession.id },
  });

  return NextResponse.json({ url: checkoutSession.url, expiresAt: checkoutSession.expires_at });
}

export const POST = secureRoute(handlePOST, { scope: "/api/checkout" });
