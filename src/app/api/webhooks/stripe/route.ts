import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { sendOrderConfirmationEmail } from "@/lib/email";
import { formatPrice, getSiteUrl } from "@/lib/utils";
import { createLicencePdf, createSplitSheetPdf } from "@/lib/licence-pdf";

export async function POST(req: Request) {
  const body = await req.text();
  const signature = req.headers.get("stripe-signature");
  let event;
  try {
    event = stripe.webhooks.constructEvent(body, signature!, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object;
    const orderId = session.metadata?.orderId;
    if (!orderId || session.payment_status !== "paid") return NextResponse.json({ received: true });
    const existing = await prisma.order.findUnique({ where: { id: orderId }, include: { items: { orderBy: { id: "asc" } } } });
    if (!existing || existing.status === "REFUNDED" || existing.stripeSessionId !== session.id) return NextResponse.json({ received: true });
    if (existing.confirmationSentAt) return NextResponse.json({ received: true });
    const paidAt = existing.paidAt || new Date(event.created * 1000);
    const order = await prisma.order.update({
      where: { id: orderId },
      data: { status: "PAID", paidAt, stripePaymentIntent: session.payment_intent as string },
      include: { items: { orderBy: { id: "asc" } } },
    });
    if (!existing.paidAt) await prisma.orderItem.updateMany({ where: { orderId: order.id }, data: { downloadExpiresAt: new Date(paidAt.getTime() + 7 * 24 * 60 * 60 * 1000) } });
    // Exclusive contracts are signed off-site. A payment never starts exclusivity automatically.
    const attachments: { filename: string; content: Buffer }[] = [];
    for (const [index, item] of order.items.entries()) {
      if (!item.agreementSnapshot) continue;
      const record = {
        orderNumber: order.orderNumber, customerAddress: order.customerAddress, customerName: order.customerName || "Buyer named on original order",
        beatTitle: item.beatTitle, licenseName: item.licenseName, purchaseDate: paidAt,
        newSongTitle: item.newSongTitle,
        termsVersion: order.termsVersion || "Historical terms", agreement: item.agreementSnapshot,
        consentText: order.consentText, consentAt: order.immediateAccessAt,
      };
      attachments.push({ filename: `licence-${index + 1}.pdf`, content: await createLicencePdf(record) });
      if (order.termsVersion === "1.0") attachments.push({ filename: `split-sheet-${index + 1}.pdf`, content: await createSplitSheetPdf(record) });
    }
    const siteUrl = getSiteUrl();
    const result = await sendOrderConfirmationEmail({
      to: order.customerEmail, orderNumber: order.orderNumber,
      total: formatPrice(Number(order.total)).replace("£", ""),
      items: order.items.map((item) => ({ beatTitle: item.beatTitle, licenseName: item.licenseName, price: formatPrice(Number(item.price)).replace("£", ""), downloadUrl: `${siteUrl}/api/downloads/${item.downloadToken}` })),
      attachments, consentText: order.consentText, consentAt: order.immediateAccessAt,
      termsVersion: order.termsVersion,
    });
    if (result.error) {
      console.error("Order confirmation failed", result.error);
      return NextResponse.json({ error: "Receipt delivery failed; retry required" }, { status: 500 });
    }
    await prisma.order.update({ where: { id: order.id }, data: { confirmationSentAt: new Date() } });
  }

  if (event.type === "checkout.session.expired") {
    const session = event.data.object;
    const orderId = session.metadata?.orderId;
    if (orderId) await prisma.order.updateMany({ where: { id: orderId, status: "PENDING" }, data: { status: "FAILED" } });
  }
  return NextResponse.json({ received: true });
}
