import type Stripe from "stripe";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { sendOrderConfirmationEmail } from "@/lib/email";
import { formatPrice, getSiteUrl } from "@/lib/utils";

export async function POST(req: Request) {
  const body = await req.text();
  const signature = req.headers.get("stripe-signature");

  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook unavailable" }, { status: 503 });
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch (err: any) {
    console.error("Stripe webhook signature verification failed:", err.message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object;
    const orderId = session.metadata?.orderId;
    if (!orderId || session.payment_status !== "paid" || typeof session.payment_intent !== "string") {
      return NextResponse.json({ received: true });
    }

    const order = await prisma.$transaction(async (tx) => {
      const pending = await tx.order.findUnique({ where: { id: orderId }, include: { items: { include: { license: true } } } });
      if (pending && !pending.stripeSessionId) return "unbound" as const;
      if (!pending || pending.stripeSessionId !== session.id ||
          pending.currency !== session.currency || Math.round(Number(pending.total) * 100) !== session.amount_total) return null;

      const beatIds = [...new Set(pending.items.map((item) => item.beatId))];
      if (beatIds.length) {
        await tx.$queryRaw`SELECT "id" FROM "Beat" WHERE "id" IN (${Prisma.join(beatIds)}) ORDER BY "id" FOR UPDATE`;
      }

      const changed = await tx.order.updateMany({
        where: { id: orderId, status: "PENDING", stripeSessionId: session.id },
        data: { status: "PAID", stripePaymentIntent: session.payment_intent as string },
      });
      if (!changed.count) return null;

      const exclusiveBeatIds = pending.items.filter((item) => item.license.isExclusive).map((item) => item.beatId);
      if (exclusiveBeatIds.length) {
        await tx.beat.updateMany({ where: { id: { in: exclusiveBeatIds } }, data: { exclusiveSold: true } });
      }
      return pending;
    });
    if (order === "unbound") return NextResponse.json({ error: "Session binding pending" }, { status: 503 });
    if (!order) return NextResponse.json({ received: true });

    const siteUrl = getSiteUrl();
    const items = order.items.map((item) => ({
      beatTitle: item.beatTitle,
      licenseName: item.licenseName,
      price: formatPrice(Number(item.price)).replace("£", ""),
      downloadUrl: `${siteUrl}/api/downloads/${item.downloadToken}`,
    }));

    try {
      await sendOrderConfirmationEmail({
        to: order.customerEmail,
        orderNumber: order.orderNumber,
        total: formatPrice(Number(order.total)).replace("£", ""),
        items,
      });
    } catch (err) {
      console.error("Failed to send order confirmation email:", err);
    }
  }

  if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
    const session = event.data.object;
    const orderId = session.metadata?.orderId;
    if (orderId) {
      await prisma.order.updateMany({ where: { id: orderId, stripeSessionId: session.id, status: "PENDING" }, data: { status: "FAILED" } });
    }
  }

  return NextResponse.json({ received: true });
}
