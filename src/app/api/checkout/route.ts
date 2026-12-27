import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { generateOrderNumber } from "@/lib/utils";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { publicUrl } from "@/lib/r2";
import { getSiteUrl } from "@/lib/utils";

import { TERMS_VERSION, IMMEDIATE_ACCESS_CONSENT, fullAgreement, findTier } from "@/lib/licensing";

const schema = z.object({
  email: z.string().email(),
  customerName: z.string().trim().min(1).max(150),
  customerAddress: z.string().trim().min(5).max(1000),
  termsVersion: z.literal(TERMS_VERSION),
  termsAccepted: z.literal(true),
  immediateAccess: z.literal(true),
  adult: z.literal(true),
  items: z.array(z.object({ beatId: z.string(), licenseId: z.string(), expectedPrice: z.number().nonnegative(), newSongTitle: z.string().trim().max(200).refine((value) => !/[\r\n\x00-\x1f]/.test(value), "Use a single-line title").optional() })).min(1),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid checkout payload" }, { status: 400 });
  }
  const { email, items, customerName, customerAddress } = parsed.data;
  if (new Set(items.map((item) => item.beatId)).size !== items.length) return NextResponse.json({ error: "Choose only one licence per beat" }, { status: 400 });

  // Re-fetch authoritative price/terms server-side — never trust client-supplied prices.
  const licenses = await prisma.license.findMany({
    where: { id: { in: items.map((i) => i.licenseId) } },
    include: { beat: true },
  });

  if (licenses.length !== items.length) {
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

  const order = await prisma.order.create({
    data: {
      orderNumber,
      customerId,
      customerEmail: email,
      customerName,
      customerAddress,
      termsVersion: TERMS_VERSION,
      termsAcceptedAt: new Date(),
      immediateAccessAt: new Date(),
      ageConfirmedAt: new Date(),
      consentText: IMMEDIATE_ACCESS_CONSENT,
      status: "PENDING",
      subtotal,
      total: subtotal,
      items: {
        create: licenses.map((l) => ({
          beatId: l.beatId,
          licenseId: l.id,
          beatTitle: l.beat.title,
          newSongTitle: items.find((item) => item.licenseId === l.id)?.newSongTitle || null,
          licenseName: l.name,
          price: l.price,
          downloadExpiresAt,
          agreementSnapshot: l.agreementText,
          fileFormatsSnapshot: l.fileFormats,
        })),
      },
    },
  });

  const checkoutSession = await stripe.checkout.sessions.create({
    mode: "payment",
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
    success_url: `${siteUrl}/order/success?order=${orderNumber}`,
    cancel_url: `${siteUrl}/cart`,
  });

  await prisma.order.update({
    where: { id: order.id },
    data: { stripeSessionId: checkoutSession.id },
  });

  return NextResponse.json({ url: checkoutSession.url });
}
