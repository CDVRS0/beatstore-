import { createLicencePdf, createSplitSheetPdf } from "./licence-pdf";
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

  const attachments = [];
  for (const [index, item] of order.items.entries()) {
    const agreement = item.agreementSnapshot || item.agreementText;
    if (!agreement) continue;
    const record = {orderNumber: order.orderNumber, customerName: order.customerName || order.artistLegalName || "Buyer named on original order", customerAddress: order.customerAddress, beatTitle:item.beatTitle, licenseName:item.licenseName, newSongTitle:item.newSongTitle, purchaseDate:order.paidAt || order.createdAt, termsVersion:order.termsVersion || "Historical terms", agreement, consentAt:order.immediateAccessAt, consentText:order.consentText};
    attachments.push({filename:`licence-${index+1}.pdf`,content:await createLicencePdf(record)});
    if(order.termsVersion === "1.0") attachments.push({filename:`split-sheet-${index+1}.pdf`,content:await createSplitSheetPdf(record)});
  }
  const result = await sendOrderConfirmationEmail({
    attachments, consentAt:order.immediateAccessAt, consentText:order.consentText, termsVersion:order.termsVersion,
    to: order.customerEmail,
    orderNumber: order.orderNumber,
    total: order.total.toFixed(2),
    idempotencyKey: order.termsVersion && !refreshLinks ? `order-confirmation-${order.orderNumber}` : `beat-receipt-${order.id}-${now.getTime()}`,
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
    data: { receiptAcceptedAt: new Date(), confirmationSentAt: new Date() },
  });
  return "accepted";
}
