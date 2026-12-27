import { secureRoute } from "@/lib/http-security";
import { auditSecurity } from "@/lib/security-audit";
import type Stripe from "stripe";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { handleDigitalProductSession } from "@/lib/digital-product-payments";
import { sendRequestedBasketReminder } from "@/lib/basket-reminder";
import { prisma } from "@/lib/prisma";
import { sendBeatOrderReceipt } from "@/lib/beat-order-receipt";

async function handlePOST(req: Request) {
  const body = await req.text();
  const signature = req.headers.get("stripe-signature");

  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook unavailable" }, { status: 503 });
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch (err: any) {
    await auditSecurity("webhook_signature_rejected", "/api/webhooks/stripe", 400);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded" ||
      event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
    const session = event.data.object;
    const digitalOrderId = session.metadata?.digitalProductOrderId;
    if (digitalOrderId) {
      const result = await handleDigitalProductSession(digitalOrderId, session,
        event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed");
      return result === "retry" ? NextResponse.json({ error: "Session binding pending" }, { status: 503 })
        : NextResponse.json({ received: true });
    }
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object;
    const orderId = session.metadata?.orderId;
    const paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : null;
    const paidInFull = session.payment_status === "paid" && paymentIntent !== null;
    const fullyDiscounted = session.payment_status === "no_payment_required" && session.amount_total === 0 &&
      (session.total_details?.amount_discount ?? 0) > 0;
    if (!orderId || (!paidInFull && !fullyDiscounted)) {
      return NextResponse.json({ received: true });
    }

    const order = await prisma.$transaction(async (tx) => {
      const pending = await tx.order.findUnique({ where: { id: orderId }, include: { items: { include: { license: true } } } });
      if (pending && !pending.stripeSessionId) return "unbound" as const;
      if (!pending || pending.stripeSessionId !== session.id || pending.currency !== session.currency) return null;
      const expected = Math.round(Number(pending.subtotal) * 100);
      const paid = session.amount_total;
      const discount = session.total_details?.amount_discount ?? 0;
      const subtotal = session.amount_subtotal ?? paid;
      if (paid === null || paid < 0 || subtotal !== expected || paid + discount !== expected ||
          (discount && pending.items.some((item) => item.license.isExclusive))) return null;

      const beatIds = [...new Set(pending.items.map((item) => item.beatId))];
      if (beatIds.length) {
        await tx.$queryRaw`SELECT "id" FROM "Beat" WHERE "id" IN (${Prisma.join(beatIds)}) ORDER BY "id" FOR UPDATE`;
      }

      // Lock the order before reading pending attribution so withdrawal can clear it.
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
      const tracking = await tx.order.findUnique({ where: { id: orderId }, select: { checkoutVisitor: true } });
      const changed = await tx.order.updateMany({
        where: { id: orderId, status: "PENDING", stripeSessionId: session.id },
        data: { status: "PAID", paidAt: new Date(event.created * 1000), total: new Prisma.Decimal(paid).div(100), stripePaymentIntent: paymentIntent, checkoutVisitor: null },
      });
      if (!changed.count) return null;
      if (tracking?.checkoutVisitor) {
        const visit = await tx.journeyEvent.findFirst({
          where: { visitor: tracking.checkoutVisitor, kind: "visit", createdAt: {
            gte: new Date(pending.createdAt.getTime() - 90 * 86_400_000), lte: pending.createdAt,
          } },
          orderBy: { createdAt: "desc" }, select: { source: true, campaign: true },
        });
        if (visit) {
          await tx.journeyEvent.create({
            data: { visitor: tracking.checkoutVisitor, kind: "purchase", purchaseKey: orderId, ...visit },
          });
        }
      }

      const exclusiveBeatIds = pending.items.filter((item) => item.license.isExclusive).map((item) => item.beatId);
      if (exclusiveBeatIds.length) {
        await tx.beat.updateMany({ where: { id: { in: exclusiveBeatIds } }, data: { exclusiveSold: true } });
      }
      return { ...pending, total: new Prisma.Decimal(paid).div(100) };
    });
    if (order === "unbound") return NextResponse.json({ error: "Session binding pending" }, { status: 503 });
    if (!order) {
      const retry = await prisma.order.findUnique({where:{id:orderId}});
      if (retry?.status === "PAID" && retry.stripeSessionId === session.id && !retry.confirmationSentAt && retry.termsVersion) {
        const receipt = await sendBeatOrderReceipt(orderId);
        if (receipt !== "accepted") return NextResponse.json({error:"Receipt retry required"},{status:503});
      }
      return NextResponse.json({ received: true });
    }

    try {
      const receipt = await sendBeatOrderReceipt(order.id);
       if (receipt !== "accepted") return NextResponse.json({error:"Receipt retry required"},{status:503});
    } catch (error) {
      console.error("Failed to record beat receipt delivery");
    }
  }

  if (event.type === "charge.refunded") {
    const charge = event.data.object;
    if (typeof charge.payment_intent === "string" && charge.paid && charge.amount_refunded > 0) {
      const total = new Prisma.Decimal(charge.amount).div(100);
      const refund = new Prisma.Decimal(charge.amount_refunded).div(100);
      if (refund.eq(total)) {
        await prisma.digitalProductOrder.updateMany({
          where: { status: "PAID", stripePaymentIntent: charge.payment_intent, total },
          data: { status: "REFUNDED" },
        });
      }
      if (refund.lte(total)) {
        await prisma.order.updateMany({
          where: {
            stripePaymentIntent: charge.payment_intent,
            currency: charge.currency, total,
            status: { in: ["PAID", "REFUNDED"] },
            OR: [{ refundedAmount: null }, { refundedAmount: { lt: refund } }],
          },
          data: { refundedAmount: refund, ...(refund.eq(total) && { status: "REFUNDED" }) },
        });
      }
    }
  }

  if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
    const session = event.data.object;
    const orderId = session.metadata?.orderId;
    if (orderId) {
      const failed = await prisma.order.updateMany({
        where: { id: orderId, stripeSessionId: session.id, status: "PENDING" },
        data: { status: "FAILED", checkoutVisitor: null },
      });
      if (event.type === "checkout.session.expired") {
        const bound = failed.count || await prisma.order.count({ where: { id: orderId, stripeSessionId: session.id, status: "FAILED" } });
        if (bound) await sendRequestedBasketReminder(orderId);
      }
    }
  }
  return NextResponse.json({ received: true });
}

export const POST = secureRoute(handlePOST, { scope: "/api/webhooks/stripe", origin: false, json: false, maxBytes: 1_048_576 });
