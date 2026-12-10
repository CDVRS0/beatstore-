import { prisma } from "@/lib/prisma";

function utcDate(value: string | null | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : undefined;
}

export async function salesReport(start?: string | null, end?: string | null) {
  const from = utcDate(start);
  const through = utcDate(end);
  const before = through && new Date(through.getTime() + 86_400_000);
  const [orders, published, previews] = await Promise.all([
    prisma.order.findMany({
      where: { status: "PAID", currency: "gbp", createdAt: { gte: from, lt: before } },
      select: { total: true, customerEmail: true, createdAt: true, items: { select: { beatTitle: true, beatId: true, licenseName: true, price: true } } },
    }),
    prisma.beat.count({ where: { status: "PUBLISHED" } }),
    prisma.beat.findMany({
      where: { status: "PUBLISHED", playCount: { gt: 0 } },
      orderBy: [{ playCount: "desc" }, { id: "asc" }],
      take: 10, select: { title: true, playCount: true },
    }),
  ]);
  const buyers = new Map<string, number>();
  const licences = new Map<string, number>();
  const monthly = new Map<string, number>();
  const sales = new Map<string, { title: string; count: number }>();
  let gross = 0;
  for (const order of orders) {
    const cents = Math.round(Number(order.total) * 100);
    gross += cents;
    const month = order.createdAt.toISOString().slice(0, 7);
    monthly.set(month, (monthly.get(month) ?? 0) + cents);
    const buyer = order.customerEmail.trim().toLowerCase();
    buyers.set(buyer, (buyers.get(buyer) ?? 0) + 1);
    for (const item of order.items) {
      licences.set(item.licenseName, (licences.get(item.licenseName) ?? 0) + Math.round(Number(item.price) * 100));
      sales.set(item.beatId, { title: item.beatTitle, count: (sales.get(item.beatId)?.count ?? 0) + 1 });
    }
  }
  return {
    gross, successful: orders.length, average: orders.length ? gross / orders.length : 0,
    repeatBuyerRate: buyers.size ? [...buyers.values()].filter((count) => count > 1).length / buyers.size : null,
    monthly: [...monthly].sort(([a], [b]) => b.localeCompare(a)), licences: [...licences].sort((a, b) => b[1] - a[1]),
    sales: [...sales.values()].sort((a, b) => b.count - a.count).slice(0, 10),
    previews, published,
  };
}
