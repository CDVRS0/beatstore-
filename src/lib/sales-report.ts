import { categoryKey } from "@/lib/catalogue";
import { prisma } from "@/lib/prisma";

export function utcDate(value: string | null | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : undefined;
}

function tally(group: Map<string, { label: string; count: number }>, key: string, label: string) {
  const existing = group.get(key);
  if (existing) existing.count++;
  else group.set(key, { label, count: 1 });
}

function ranked(group: Map<string, { label: string; count: number }>) {
  return [...group.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export async function salesReport(start?: string | null, end?: string | null, now = new Date()) {
  const from = utcDate(start);
  const through = utcDate(end);
  const before = through && new Date(through.getTime() + 86_400_000);
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const weekStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (now.getUTCDay() + 6) % 7));
  const paidRange = { currency: "gbp", createdAt: { gte: from, lt: before } };
  const [orders, published, previews, uploadsThisWeek, uploadsThisMonth, refunds, recordedRefunds, fees] = await Promise.all([
    prisma.order.findMany({
      where: { status: "PAID", ...paidRange },
      select: {
        total: true, subtotal: true, customerEmail: true, createdAt: true,
        items: { select: {
          beatTitle: true, beatId: true, licenseName: true, price: true,
          beat: { select: { genre: true, collections: { select: { collection: { select: { id: true, name: true } } } } } },
        } },
      },
    }),
    prisma.beat.count({ where: { status: "PUBLISHED" } }),
    prisma.beat.findMany({
      where: { status: "PUBLISHED", playCount: { gt: 0 } },
      orderBy: [{ playCount: "desc" }, { id: "asc" }],
      take: 10, select: { title: true, playCount: true },
    }),
    prisma.beat.count({ where: { createdAt: { gte: weekStart, lte: now } } }),
    prisma.beat.count({ where: { createdAt: { gte: monthStart, lte: now } } }),
    prisma.order.aggregate({ where: { ...paidRange, refundedAmount: { not: null } }, _sum: { refundedAmount: true } }),
    prisma.order.count({ where: { ...paidRange, OR: [{ status: "REFUNDED" }, { refundedAmount: { gt: 0 } }] } }),
    prisma.order.aggregate({ where: { ...paidRange, processingFee: { not: null } }, _sum: { processingFee: true }, _count: true }),
  ]);
  const buyers = new Map<string, number>();
  const licences = new Map<string, number>();
  const monthly = new Map<string, number>();
  const sales = new Map<string, { title: string; count: number }>();
  const genres = new Map<string, { label: string; count: number }>();
  const collections = new Map<string, { label: string; count: number }>();
  let gross = 0;
  let discounts = 0;
  for (const order of orders) {
    const cents = Math.round(Number(order.total) * 100);
    gross += cents;
    discounts += Math.max(0, Math.round(Number(order.subtotal) * 100) - cents);
    const month = order.createdAt.toISOString().slice(0, 7);
    monthly.set(month, (monthly.get(month) ?? 0) + cents);
    const buyer = order.customerEmail.trim().toLowerCase();
    buyers.set(buyer, (buyers.get(buyer) ?? 0) + 1);
    for (const item of order.items) {
      licences.set(item.licenseName, (licences.get(item.licenseName) ?? 0) + Math.round(Number(item.price) * 100));
      const genre = item.beat.genre.trim();
      const genreKey = categoryKey(genre);
      tally(genres, genreKey, genreKey ? genre : "Uncategorised");
      for (const { collection } of item.beat.collections) tally(collections, collection.id, collection.name);
      sales.set(item.beatId, { title: item.beatTitle, count: (sales.get(item.beatId)?.count ?? 0) + 1 });
    }
  }
  return {
    gross, discounts, recordedRefunds, refundAmount: Math.round(Number(refunds._sum.refundedAmount ?? 0) * 100), successful: orders.length, average: orders.length ? gross / orders.length : 0,
    repeatBuyerRate: buyers.size ? [...buyers.values()].filter((count) => count > 1).length / buyers.size : null,
    monthly: [...monthly].sort(([a], [b]) => b.localeCompare(a)), licences: [...licences].sort((a, b) => b[1] - a[1]),
    sales: [...sales.values()].sort((a, b) => b.count - a.count).slice(0, 10),
    genres: ranked(genres), collections: ranked(collections),
    processingFees: fees._count ? Math.round(Number(fees._sum.processingFee ?? 0) * 100) : null, feeOrders: fees._count ?? 0,
    previews, published, uploadsThisWeek, uploadsThisMonth,
  };
}
