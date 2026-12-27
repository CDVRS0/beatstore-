import Link from "next/link";
import { journeyReport } from "@/lib/journey-report";
import { salesReport } from "@/lib/sales-report";
import { formatPrice } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function Analytics({ searchParams: searchParamsPromise }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const searchParams = await searchParamsPromise;
  const { from, to } = searchParams;
  const [report, journey] = await Promise.all([salesReport(from, to), journeyReport(from, to)]);
  const money = (cents: number) => formatPrice(cents / 100);
  const tables: { title: string; rows: [string, string | number][] }[] = [
    { title: "Monthly paid orders by checkout creation date", rows: report.monthly.map(([month, amount]) => [month, money(amount)]) },
    { title: "Licence line-item value before discounts", rows: report.licences.map(([licence, amount]) => [licence, money(amount)]) },
    { title: "Most purchased in range", rows: report.sales.map(({ title, count }) => [title, count]) },
    { title: "Paid licences by genre in range", rows: report.genres.map(({ label, count }) => [label, count]) },
    { title: "Paid licences by collection in range", rows: report.collections.map(({ label, count }) => [label, count]) },
    { title: "Opt-in visits by source", rows: journey.sources.map(({ source, _count }) => [source ?? "Unknown", _count.source]) },
    { title: "Opt-in visits by campaign", rows: journey.campaigns.map(({ campaign, _count }) => [campaign ?? "Unknown", _count.campaign]) },
    { title: "Completed opt-in checkouts by campaign", rows: journey.purchaseCampaigns.map(({ campaign, _count }) => [campaign ?? "Unknown", _count.campaign]) },
    { title: "Most played published beats, all time", rows: report.previews.map(({ title, playCount }) => [title, playCount]) },
  ];
  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold">Store analytics</h1>
      <form className="flex flex-wrap items-end gap-3">
        <label>From (UTC)<input className="block border border-line bg-panel p-2" type="date" name="from" defaultValue={from} /></label>
        <label>Through (UTC)<input className="block border border-line bg-panel p-2" type="date" name="to" defaultValue={to} /></label>
        <button className="rounded-xs bg-blue p-2 font-bold">Apply dates</button>
        <Link className="p-2 text-blue underline" href={{ pathname: "/api/admin/analytics", query: { from: from ?? "", to: to ?? "" } }}>Download CSV</Link>
      </form>
      <dl className="grid grid-cols-2 gap-4 rounded-xs border border-line bg-panel p-4">
        <div><dt>Gross recorded paid orders</dt><dd>{money(report.gross)}</dd></div>
        <div><dt>Recorded discounts on paid orders</dt><dd>{money(report.discounts)}</dd></div>
        <div><dt>Orders with recorded refunds</dt><dd>{report.recordedRefunds}</dd></div>
        <div><dt>Refund amounts recorded by Stripe</dt><dd>{money(report.refundAmount)}</dd></div>
        <div><dt>Stripe fees on reconciled orders</dt><dd>{report.processingFees === null ? "—" : `${money(report.processingFees)} (${report.feeOrders} orders)`}</dd></div>
        <div><dt>Successful orders</dt><dd>{report.successful}</dd></div>
        <div><dt>Average order value</dt><dd>{money(report.average)}</dd></div>
        <div><dt>Buyers with multiple orders in range</dt><dd>{report.repeatBuyerRate === null ? "—" : `${(100 * report.repeatBuyerRate).toFixed(1)}%`}</dd></div>
        <div><dt>Published beats now</dt><dd>{report.published}</dd></div>
        <div><dt>Beat records created this week (UTC)</dt><dd>{report.uploadsThisWeek}</dd></div>
        <div><dt>Beat records created this month (UTC)</dt><dd>{report.uploadsThisMonth}</dd></div>
      </dl>
      <p className="text-sm text-lo">Revenue uses GBP orders that are still marked paid. Refunds are grouped by order creation date. Older refunds may have no recorded amount. Fee totals cover reconciled GBP beat orders with matching Stripe balance records.</p>
      <p className="text-sm text-lo">Breakdowns use current genre and collection assignments. A licence counts once in each collection its beat belongs to.</p>
      <section className="space-y-3 rounded-xs border border-line p-4">
        <h2 className="font-bold">Opt-in customer journey</h2>
        <p className="text-sm text-lo">Counts consenting browsers. The default range is the latest 90 days. Paid orders appear above from the store’s payment records.</p>
        <dl className="grid grid-cols-2 gap-2">
          <div><dt>Unique measured browsers</dt><dd>{journey.uniqueVisitors}</dd></div>
          <div><dt>Beat page views</dt><dd>{journey.totals.beat_view ?? 0}</dd></div>
          <div><dt>Previews played</dt><dd>{journey.totals.preview ?? 0}</dd></div>
          <div><dt>Demo download clicks</dt><dd>{journey.totals.demo ?? 0}</dd></div>
          <div><dt>Adds to cart</dt><dd>{journey.totals.add_to_cart ?? 0}</dd></div>
          <div><dt>Completed opt-in beat checkouts</dt><dd>{journey.totals.purchase ?? 0}</dd></div>
          <div><dt>Measured browsers with a completed beat checkout</dt><dd>{journey.purchaseRate === null ? "—" : `${(journey.purchaseRate * 100).toFixed(1)}%`}</dd></div>
          <div><dt>Checkout starts</dt><dd>{journey.totals.checkout_start ?? 0}</dd></div>
          <div><dt>Browsers that started checkout</dt><dd>{journey.checkoutRate === null ? "—" : `${(journey.checkoutRate * 100).toFixed(1)}%`}</dd></div>
        </dl>
      </section>
      {tables.map(({ title, rows }) => (
        <section key={title} className="rounded-xs border border-line p-4">
          <h2 className="mb-2 font-bold">{title}</h2>
          {rows.length ? <dl className="divide-y divide-line">
            {rows.map(([label, value], index) => <div key={index} className="flex justify-between gap-4 py-1"><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl> : <p className="text-sm text-lo">No recorded activity.</p>}
        </section>
      ))}
    </div>
  );
}
