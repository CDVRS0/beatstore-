import { prisma } from "@/lib/prisma";

export const campaignConsent = {
  consentAt: { not: null }, unsubscribedAt: null, unsubscribeToken: { not: null },
} as const;

export async function campaignAudience() {
  const [subscribers, orders] = await Promise.all([
    prisma.newsletterSubscriber.findMany({
      where: campaignConsent,
      select: { id: true, email: true },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    }),
    prisma.order.findMany({ where: { status: "PAID" }, select: { customerEmail: true } }),
  ]);
  const purchases = new Map<string, number>();
  for (const { customerEmail } of orders) {
    const email = customerEmail.trim().toLowerCase();
    purchases.set(email, (purchases.get(email) ?? 0) + 1);
  }
  const audience = new Map(subscribers.map((subscriber) => [subscriber.email.trim().toLowerCase(), subscriber.id]));
  return {
    all: [...audience.values()],
    returning: [...audience].filter(([email]) => (purchases.get(email) ?? 0) >= 2).map(([, id]) => id),
  };
}
