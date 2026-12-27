import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata = { title: "Review checkout selections", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function RecoverCart({ params: paramsPromise }: { params: Promise<{ token: string }> }) {
  const params = await paramsPromise;
  if (!/^[0-9a-f-]{36}$/i.test(params.token)) notFound();
  const reminder = await prisma.basketReminder.findUnique({
    where: { token: params.token },
    select: { sentAt: true, order: { select: { status: true, items: { include: {
      beat: { select: { slug: true, status: true, exclusiveSold: true } },
    } } } } },
  });
  if (!reminder?.sentAt || reminder.order.status !== "FAILED" || reminder.sentAt.getTime() < Date.now() - 7 * 86_400_000) notFound();
  const items = reminder.order.items.filter(({ beat }) => beat.status === "PUBLISHED" && !beat.exclusiveSold);
  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-12">
      <h1 className="font-display text-3xl font-bold">Review your selections</h1>
      {items.length ? <ul className="space-y-3">
        {items.map((item) => <li key={item.id}><Link className="text-blue underline" href={`/license-agreement/${item.beatId}/${item.licenseId}`}>
          {item.beatTitle} · {item.licenseName}
        </Link></li>)}
      </ul> : <p>Your previous selections are no longer available.</p>}
      <Link className="text-blue underline" href="/shop">Browse beats</Link>
    </div>
  );
}
