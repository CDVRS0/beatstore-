import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";

export const dynamic = "force-dynamic";
const path = "/admin/reconciliation";

async function reconcile(form: FormData) {
  "use server";
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") redirect("/admin/login");
  if (!process.env.STRIPE_SECRET_KEY) redirect(path + "?result=disabled");
  const id = form.get("orderId");
  if (typeof id !== "string" || !id || id.length > 100) redirect(path + "?result=invalid");
  const order = await prisma.order.findFirst({
    where: { id, stripePaymentIntent: { not: null }, status: { in: ["PAID", "REFUNDED"] } },
  });
  if (!order?.stripePaymentIntent) redirect(path + "?result=invalid");

  const intent = await stripe.paymentIntents.retrieve(order.stripePaymentIntent, { expand: ["latest_charge.balance_transaction"] }).catch(() => null);
  const charge = intent?.latest_charge;
  if (!intent || intent.status !== "succeeded" || !charge || typeof charge === "string" || !charge.paid ||
      charge.currency !== order.currency || charge.amount !== Number(order.total.mul(100)) || charge.amount_refunded > charge.amount) {
    redirect(path + "?result=mismatch");
  }

  const balance = charge.balance_transaction;
  const processingFee = balance && typeof balance !== "string" && balance.currency === order.currency
    ? new Prisma.Decimal(balance.fee_details.filter(({ type }) => type === "stripe_fee").reduce((sum, item) => sum + item.amount, 0)).div(100)
    : undefined;
  const refund = new Prisma.Decimal(charge.amount_refunded).div(100);
  const updated = await prisma.order.updateMany({
    where: {
      id, stripePaymentIntent: intent.id, status: { in: ["PAID", "REFUNDED"] },
      OR: [{ refundedAmount: null }, { refundedAmount: { lte: refund } }],
    },
    data: {
      refundedAmount: refund, processingFee, reconciledAt: new Date(),
      ...(charge.refunded && { status: "REFUNDED" }),
    },
  });
  redirect(path + "?result=" + (updated.count ? "saved" : "mismatch"));
}

export default async function ReconciliationPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ result?: string; order?: string }> }) {
  const searchParams = await searchParamsPromise;
  const orderNumber = typeof searchParams.order === "string" ? searchParams.order.trim().slice(0, 100) : "";
  const orders = await prisma.order.findMany({
    where: { status: { in: ["PAID", "REFUNDED"] }, stripePaymentIntent: { not: null }, ...(orderNumber && { orderNumber }) },
    orderBy: { createdAt: "desc" },
    take: 25,
    select: { id: true, orderNumber: true, currency: true, processingFee: true, refundedAmount: true },
  });
  const configured = Boolean(process.env.STRIPE_SECRET_KEY);
  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">Stripe reconciliation</h1>
      <p className="text-sm text-lo">Check recorded beat orders against Stripe to update the refund total and payment processing fee when available.</p>
      <form className="flex flex-wrap items-end gap-2">
        <label>Order number<input name="order" defaultValue={orderNumber} maxLength={100} className="block rounded-xs border border-line bg-panel p-2" /></label>
        <button className="rounded-xs border border-line p-2">Find order</button>
      </form>
      {!configured && <p className="text-sm text-lo">Stripe credentials are required to check orders.</p>}
      {searchParams.result === "saved" && <p role="status">Stripe amounts recorded.</p>}
      {searchParams.result && searchParams.result !== "saved" && <p role="alert">The order could not be reconciled. Check the Stripe charge and try again.</p>}
      {!orders.length && <p className="text-sm text-lo">No eligible beat orders found.</p>}
      {orders.map((order) => (
        <form key={order.id} action={reconcile} className="flex flex-wrap items-center justify-between gap-3 rounded-xs border border-line p-4">
          <input type="hidden" name="orderId" value={order.id} />
          <div>
            <p className="font-bold">{order.orderNumber}</p>
            <p className="text-sm text-lo">Refund {order.refundedAmount?.toFixed(2) ?? "unverified"} · Stripe fee {order.processingFee?.toFixed(2) ?? "unverified"} · {order.currency.toUpperCase()}</p>
          </div>
          <button disabled={!configured} className="rounded-xs bg-blue p-2 font-bold disabled:opacity-50">Check Stripe</button>
        </form>
      ))}
    </div>
  );
}
