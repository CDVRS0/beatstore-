import { prisma } from "@/lib/prisma";
import { receiptSendingConfigured, sendOrderConfirmationEmail } from "@/lib/email";
import { getSiteUrl } from "@/lib/utils";

export async function sendBeatOrderReceipt(orderId: string, refreshLinks = false) {
  if (!receiptSendingConfigured()) return "disabled";

  const now = new Date();
  const order = await prisma.$transaction(async (tx) => {
    const claim = await tx.order.updateMany({
      where: {
        id: orderId, status: "PAID", items: { some: {} },
        OR: [{ receiptAttemptedAt: null }, { receiptAttemptedAt: { lt: new Date(now.getTime() - 5 * 60_000) } }],
      },
      data: { receiptAttemptedAt: now },
    });
    if (!claim.count) return null;

    if (refreshLinks) {
      await tx.orderItem.updateMany({
        where: { orderId, downloadExpiresAt: { lt: new Date(now.getTime() + 7 * 86_400_000) } },
        data: { downloadExpiresAt: new Date(now.getTime() + 7 * 86_400_000) },
      });
    }
    return tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
  });
  if (!order) return "unavailable";

  const result = await sendOrderConfirmationEmail({
    to: order.customerEmail,
    orderNumber: order.orderNumber,
    total: order.total.toFixed(2),
    idempotencyKey: `beat-receipt-${order.id}-${now.getTime()}`,
    items: order.items.map((item) => ({
      beatTitle: item.beatTitle,
      licenseName: item.licenseName,
      price: item.price.toFixed(2),
      downloadUrl: `${getSiteUrl()}/api/downloads/${item.downloadToken}`,
    })),
  });
  if (!result || typeof result !== "object" || !("data" in result) || !result.data) return "failed";

  await prisma.order.updateMany({
    where: { id: order.id, receiptAttemptedAt: now },
    data: { receiptAcceptedAt: new Date() },
  });
  return "accepted";
}
