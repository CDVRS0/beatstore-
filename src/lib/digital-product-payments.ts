import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { sendOrderConfirmationEmail } from "@/lib/email";
import { getSiteUrl } from "@/lib/utils";

export async function handleDigitalProductSession(
  orderId: string,
  session: Stripe.Checkout.Session,
  expires: boolean,
) {
  const order = await prisma.digitalProductOrder.findUnique({ where: { id: orderId } });
  if (!order) return;
  if (!order.stripeSessionId) return "retry";
  if (order.stripeSessionId !== session.id) return;

  if (expires) {
    await prisma.digitalProductOrder.updateMany({
      where: { id: order.id, status: "PENDING" }, data: { status: "FAILED" },
    });
    return;
  }

  if (session.payment_status !== "paid" || session.currency !== "gbp" ||
      typeof session.payment_intent !== "string" || session.amount_total !== Number(order.total.mul(100))) return;
  const updated = await prisma.digitalProductOrder.updateMany({
    where: { id: order.id, status: "PENDING" },
    data: { status: "PAID", stripePaymentIntent: session.payment_intent },
  });
  if (!updated.count) return;
  const price = order.total.toFixed(2);
  await sendOrderConfirmationEmail({
    to: order.email,
    orderNumber: order.id,
    total: price,
    items: [{
      beatTitle: order.title, licenseName: "Digital product", price,
      downloadUrl: `${getSiteUrl()}/api/products/download/${order.downloadToken}`,
    }],
    expiryMessage: "Save your files somewhere safe. If you need help with your download, reply to this email.",
  });
}
