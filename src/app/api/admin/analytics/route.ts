import { secureRoute } from "@/lib/http-security";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { salesReport } from "@/lib/sales-report";

export const dynamic = "force-dynamic";

function csvCell(value: string | number) {
  const text = String(value);
  const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

async function handleGET(request: Request) {
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") return new Response(null, { status: 401 });
  const { searchParams } = new URL(request.url);
  const report = await salesReport(searchParams.get("from"), searchParams.get("to"));
  const rows = [
    ["Metric", "Label", "Value"],
    ["Revenue GBP", "Total paid orders", (report.gross / 100).toFixed(2)],
    ["Orders", "Successful orders", report.successful],
    ["Fees GBP", "Stripe fees for reconciled orders", report.processingFees === null ? "" : (report.processingFees / 100).toFixed(2)],
    ["Orders", "Orders with recorded Stripe fees", report.feeOrders],
    ["Orders", "Orders with recorded refunds", report.recordedRefunds],
    ["Refunds GBP", "Refund amounts recorded by Stripe", (report.refundAmount / 100).toFixed(2)],
    ["Discounts GBP", "Recorded discounts on paid orders", (report.discounts / 100).toFixed(2)],
    ...report.monthly.map(([month, amount]) => ["Monthly revenue GBP", month, (amount / 100).toFixed(2)]),
    ...report.licences.map(([licence, amount]) => ["Licence line-item GBP before discounts", licence, (amount / 100).toFixed(2)]),
    ["Catalogue", "Published beats now", report.published],
    ["Catalogue", "Beat records created this week (UTC)", report.uploadsThisWeek],
    ["Catalogue", "Beat records created this month (UTC)", report.uploadsThisMonth],
    ...report.genres.map(({ label, count }) => ["Paid licences by current genre", label, count]),
    ...report.collections.map(({ label, count }) => ["Paid licences by current collection (memberships overlap)", label, count]),
    ...report.sales.map(({ title, count }) => ["Top beat licences sold", title, count]),
  ];
  return new Response(rows.map((row) => row.map(csvCell).join(",")).join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="cdvlabs-sales.csv"', "Cache-Control": "private, no-store" },
  });
}

export const GET = secureRoute(handleGET, { scope: "/api/admin/analytics" });
