import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata = { title: "Digital product order", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function ProductSuccess({ searchParams: searchParamsPromise }: { searchParams: Promise<{ session_id?: string }> }) {
  const searchParams = await searchParamsPromise;
  const session = searchParams.session_id;
  const order = typeof session === "string" && /^cs_[a-zA-Z0-9_]+$/.test(session)
    ? await prisma.digitalProductOrder.findUnique({ where: { stripeSessionId: session }, select: { status: true, title: true, downloadToken: true } })
    : null;
  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-12">
      <h1 className="font-display text-2xl font-bold">{order?.status === "PAID" ? "Your download is ready" : "Digital product order"}</h1>
      {order?.status === "PAID" ? <Link className="text-blue underline" href={`/api/products/download/${order.downloadToken}`}>Download {order.title}</Link>
        : <p>{order?.status === "PENDING" ? "Payment is confirming. Refresh this page in a moment." : "If you need help with a purchase, contact CDVLABS."}</p>}
    </div>
  );
}
