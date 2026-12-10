import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/lib/utils";

export const dynamic = "force-dynamic";

const goals = {
  minimumBeats: { label: "Minimum published beats by September 2027", initial: 75 },
  stretchBeats: { label: "Stretch target by September 2027", initial: 100 },
  weeklyUploads: { label: "Beat uploads per week", initial: 2 },
  licensingGbp: { label: "Monthly gross licensing target (£)", initial: 1500 },
  engineeringGbp: { label: "Monthly gross mixing and mastering target (£)", initial: 1000 },
  customGbp: { label: "Monthly gross custom production target (£)", initial: 750 },
  productsGbp: { label: "Monthly gross digital product target (£)", initial: 250 },
} as const;

const goalKeys = Object.keys(goals) as Array<keyof typeof goals>;
const projectId = "europe-2027";

async function saveGoals(form: FormData) {
  "use server";
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") redirect("/admin/login");
  const values = goalKeys.map((key) => String(form.get(key) ?? ""));
  if (values.some((value) => !/^\d{1,8}$/.test(value)) || Number(values[0]) > Number(values[1])) {
    redirect("/admin/growth?error=1");
  }
  const data = Object.fromEntries(goalKeys.map((key, index) => [key, Number(values[index])])) as Record<keyof typeof goals, number>;
  await prisma.growthGoals.upsert({ where: { id: projectId }, update: data, create: { id: projectId, ...data } });
  redirect("/admin/growth?saved=1");
}

export default async function GrowthPage({ searchParams }: { searchParams: { saved?: string; error?: string } }) {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const weekStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((now.getUTCDay() + 6) % 7)));
  const [settings, published, uploads, month] = await Promise.all([
    prisma.growthGoals.findUnique({ where: { id: projectId } }),
    prisma.beat.count({ where: { status: "PUBLISHED" } }),
    prisma.beat.count({ where: { createdAt: { gte: weekStart } } }),
    prisma.order.aggregate({ where: { status: "PAID", currency: "gbp", createdAt: { gte: monthStart } }, _sum: { total: true } }),
  ]);
  const grossRevenueTarget = (["licensingGbp", "engineeringGbp", "customGbp", "productsGbp"] as const)
    .reduce((total, key) => total + (settings?.[key] ?? goals[key].initial), 0);
  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold">Project Europe 2027</h1>
      <section className="space-y-2 rounded-xs border border-line p-4">
        <h2 className="font-bold">Recorded performance</h2>
        <p>{published} beats published · {uploads} uploaded this week (UTC)</p>
        <p>{formatPrice(Number(month._sum.total ?? 0))} from paid GBP orders created this month (UTC)</p>
        <p className="text-sm text-lo">Service revenue has no transaction source here. Personal take-home income is tracked separately.</p>
      </section>
      <form action={saveGoals} className="space-y-3 rounded-xs border border-line p-4">
        <h2 className="font-bold">Business targets</h2>
        <p className="text-sm text-lo">Combined monthly gross target {formatPrice(grossRevenueTarget)}</p>
        {searchParams.saved && <p role="status">Targets saved.</p>}
        {searchParams.error && <p role="alert">Use whole numbers and enter a stretch target at least as high as the minimum.</p>}
        {goalKeys.map((key) => (
          <label key={key} className="block text-sm">
            {goals[key].label}
            <input className="mt-1 block rounded-xs border border-line bg-panel px-3 py-2"
              name={key} type="number" min={0} max={99999999} required defaultValue={settings?.[key] ?? goals[key].initial} />
          </label>
        ))}
        <button className="rounded-xs bg-blue px-4 py-2 font-bold">Save targets</button>
      </form>
    </div>
  );
}
