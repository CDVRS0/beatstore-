import Link from "next/link";
import { salesReport } from "@/lib/sales-report";
import { formatPrice } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function Analytics({ searchParams }: { searchParams: { from?: string; to?: string } }) {
  const { from, to } = searchParams;
  const report = await salesReport(from, to);
  const money = (cents: number) => formatPrice(cents / 100);
  const tables: { title: string; rows: [string, string | number][] }[] = [
    { title: "Monthly paid orders by checkout creation date", rows: report.monthly.map(([month, amount]) => [month, money(amount)]) },
    { title: "Licence line-item revenue", rows: report.licences.map(([licence, amount]) => [licence, money(amount)]) },
    { title: "Most purchased in range", rows: report.sales.map(({ title, count }) => [title, count]) },
    { title: "Paid licences by genre in range", rows: report.genres.map(({ label, count }) => [label, count]) },
    { title: "Paid licences by collection in range", rows: report.collections.map(({ label, count }) => [label, count]) },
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
        <div><dt>Successful orders</dt><dd>{report.successful}</dd></div>
        <div><dt>Average order value</dt><dd>{money(report.average)}</dd></div>
        <div><dt>Buyers with multiple orders in range</dt><dd>{report.repeatBuyerRate === null ? "—" : `${(100 * report.repeatBuyerRate).toFixed(1)}%`}</dd></div>
        <div><dt>Published beats now</dt><dd>{report.published}</dd></div>
        <div><dt>Beat records created this week (UTC)</dt><dd>{report.uploadsThisWeek}</dd></div>
        <div><dt>Beat records created this month (UTC)</dt><dd>{report.uploadsThisMonth}</dd></div>
      </dl>
      <p className="text-sm text-lo">Revenue uses recorded paid GBP orders. Fees, discounts and refund amounts are unavailable in this report.</p>
      <p className="text-sm text-lo">Breakdowns use current genre and collection assignments. A licence counts once in each collection its beat belongs to.</p>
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
