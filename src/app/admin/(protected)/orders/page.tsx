import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { sendBeatOrderReceipt } from "@/lib/beat-order-receipt";
import { receiptSendingConfigured } from "@/lib/email";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
import { formatPrice } from "@/lib/utils";

async function resendReceipt(form: FormData) {
  "use server";
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") redirect("/admin/login");
  const id = form.get("orderId");
  if (typeof id !== "string" || !id || id.length > 100) redirect("/admin/orders?receipt=unavailable");
  const result = await sendBeatOrderReceipt(id, true);
  redirect(`/admin/orders?receipt=${result}`);
}

export default async function AdminOrdersPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ receipt?: string }> }) {
  const searchParams = await searchParamsPromise;
  const configured = receiptSendingConfigured();
  const messages: Record<string, string> = {
    accepted: "Resend accepted the receipt. Download links were refreshed.",
    failed: "Resend did not accept the receipt. Check the provider before retrying. Download links were refreshed.",
    unavailable: "The order must be paid and at least five minutes must pass between receipt attempts.",
    disabled: "Receipt delivery requires a configured Resend key.",
  };
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { items: true },
  });

  return (
    <div>
      <h1 className="mb-6 font-display text-2xl font-bold text-hi">Orders</h1>

      {searchParams.receipt && Object.hasOwn(messages, searchParams.receipt) && <p className="mb-4 text-sm" role="status">{messages[searchParams.receipt]}</p>}
      {!configured && <p className="mb-4 text-sm text-lo">Receipt recovery is disabled until Resend is configured.</p>}
      <div className="overflow-x-auto rounded-xs border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-panel text-xs uppercase tracking-wider text-lo">
            <tr>
              <th className="p-3">Order</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Items</th>
              <th className="p-3">Status</th>
              <th className="p-3">Total</th>
              <th className="p-3">Download link requests</th>
              <th className="p-3">Date</th>
              <th className="p-3">Receipt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-panel/50">
            {orders.map((order) => (
              <tr key={order.id}>
                <td className="p-3 font-bold text-hi">{order.orderNumber}</td>
                <td className="p-3 text-lo">{order.customerEmail}</td>
                <td className="p-3 text-lo">{order.items.map((i) => `${i.beatTitle} (${i.licenseName})`).join(", ")}</td>
                <td className="p-3">
                  <span
                    className={`rounded-xs px-2 py-1 text-xs font-bold ${
                      order.status === "PAID"
                        ? "bg-blue/10 text-blue"
                        : order.status === "PENDING"
                        ? "bg-line text-lo"
                        : "bg-red/10 text-red"
                    }`}
                  >
                    {order.status}
                  </span>
                </td>
                <td className="p-3 text-hi">{formatPrice(Number(order.total))}</td>
                <td className="p-3 text-lo">{order.items.reduce((s, i) => s + i.downloadCount, 0)}<br /><a className="text-xs text-blue" href={`/admin/download-evidence?order=${encodeURIComponent(order.orderNumber)}`}>Transfer evidence</a></td>
                <td className="p-3 text-lo">{order.createdAt.toLocaleDateString()}</td>
                <td className="p-3">
                  {order.status === "PAID" && <form action={resendReceipt} className="space-y-1">
                    <input name="orderId" type="hidden" value={order.id} />
                    <p className="text-xs text-lo">
                      {order.receiptAcceptedAt && order.receiptAcceptedAt >= (order.receiptAttemptedAt ?? order.receiptAcceptedAt)
                        ? "Accepted by Resend" : order.receiptAttemptedAt ? "Latest attempt unconfirmed" : "No recorded attempt"}
                    </p>
                    <button disabled={!configured} className="rounded-xs border border-line px-2 py-1 text-sm disabled:opacity-50">
                      Resend receipt
                    </button>
                  </form>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {orders.length === 0 && <div className="p-8 text-center text-sm text-lo">No orders yet.</div>}
      </div>
    </div>
  );
}
