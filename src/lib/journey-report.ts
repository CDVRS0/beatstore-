import { prisma } from "@/lib/prisma";
import { utcDate } from "@/lib/sales-report";

export async function journeyReport(start?: string, end?: string) {
  const through = utcDate(end);
  // Journey reporting uses a 90-day lookback when no start date is supplied.
  const createdAt = {
    gte: utcDate(start) ?? new Date(Date.now() - 90 * 86_400_000),
    lt: through ? new Date(through.getTime() + 86_400_000) : undefined,
  };
  const [totals, visitors, checkoutVisitors, purchaseVisitors, sources, campaigns, purchaseCampaigns] = await Promise.all([
    prisma.journeyEvent.groupBy({ by: ["kind"], where: { createdAt }, _count: { kind: true } }),
    prisma.journeyEvent.findMany({ where: { createdAt }, select: { visitor: true }, distinct: ["visitor"] }),
    prisma.journeyEvent.findMany({ where: { createdAt, kind: "checkout_start" }, select: { visitor: true }, distinct: ["visitor"] }),
    prisma.journeyEvent.findMany({ where: { createdAt, kind: "purchase" }, select: { visitor: true }, distinct: ["visitor"] }),
    prisma.journeyEvent.groupBy({ by: ["source"], where: { createdAt, kind: "visit", source: { not: null } }, _count: { source: true }, orderBy: { _count: { source: "desc" } }, take: 10 }),
    prisma.journeyEvent.groupBy({ by: ["campaign"], where: { createdAt, kind: "visit", campaign: { not: null } }, _count: { campaign: true }, orderBy: { _count: { campaign: "desc" } }, take: 10 }),
    prisma.journeyEvent.groupBy({ by: ["campaign"], where: { createdAt, kind: "purchase", campaign: { not: null } }, _count: { campaign: true }, orderBy: { _count: { campaign: "desc" } }, take: 10 }),
  ]);
  return {
    totals: Object.fromEntries(totals.map(({ kind, _count }) => [kind, _count.kind])),
    uniqueVisitors: visitors.length,
    checkoutRate: visitors.length ? checkoutVisitors.length / visitors.length : null,
    purchaseRate: visitors.length ? purchaseVisitors.length / visitors.length : null,
    sources, campaigns, purchaseCampaigns,
  };
}
