import { basketReminderEnabled, sendBasketReminderEmail } from "@/lib/email";
import { prisma } from "@/lib/prisma";

export async function sendRequestedBasketReminder(orderId: string) {
  if (!basketReminderEnabled()) return;
  const reminder = await prisma.basketReminder.findUnique({ where: { orderId }, include: {
    order: { select: { status: true, customerEmail: true, createdAt: true } },
  } });
  if (!reminder || reminder.claimedAt || reminder.consentAt.getTime() < Date.now() - 86_400_000 || reminder.order.status !== "FAILED") return;
  const email = reminder.order.customerEmail.toLowerCase();
  const draft = await prisma.$transaction(async (tx) => {
    // Serialize reminders across multiple abandoned orders for one address.
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${"basket-reminder:" + email}))`;
    const [template, paidSince, recent] = await Promise.all([
      tx.campaignDraft.findFirst({ where: { slug: "basket", approvedAt: { not: null } } }),
      tx.order.findFirst({
        where: { customerEmail: { equals: email, mode: "insensitive" }, status: "PAID", createdAt: { gte: reminder.order.createdAt } },
        select: { id: true },
      }),
      tx.basketReminder.findFirst({
        where: {
          orderId: { not: orderId }, claimedAt: { gte: new Date(Date.now() - 7 * 86_400_000) },
          order: { customerEmail: { equals: email, mode: "insensitive" } },
        },
        select: { orderId: true },
      }),
    ]);
    if (!template || paidSince || recent) return null;
    const claim = await tx.basketReminder.updateMany({
      where: { orderId, claimedAt: null, order: { status: "FAILED" } }, data: { claimedAt: new Date() },
    });
    return claim.count ? template : null;
  });
  if (!draft) return;
  try {
    const result = await sendBasketReminderEmail({
      to: reminder.order.customerEmail, subject: draft.subject, body: draft.body, token: reminder.token, orderId,
    });
    if (result?.data?.id) await prisma.basketReminder.update({ where: { orderId }, data: { sentAt: new Date() } });
  } catch {
    // Keep ambiguous sends claimed so a retry cannot send a second reminder.
  }
}
