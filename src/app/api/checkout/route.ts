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

const schema = z.object({
  email: z.string().trim().email().max(254),
  artistLegalName: z.string().trim().min(2).max(200),
  visitor: z.string().uuid().optional(),
  reminder: z.boolean().optional(),
  items: z.array(z.object({ beatId: z.string(), licenseId: z.string() })).min(1).max(30),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid checkout payload" }, { status: 400 });
  }
  const { email, artistLegalName, items, visitor, reminder } = parsed.data;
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
        artistLegalName,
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
            agreementText: l.agreementText,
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
