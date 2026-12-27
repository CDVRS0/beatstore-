import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { downloadEvidence } from "@/lib/download-evidence-report";
export const dynamic = "force-dynamic";

export default async function DownloadEvidencePage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") redirect("/admin/login");
  const params = await searchParams;
  const order = typeof params.order === "string" ? params.order.trim().slice(0,100) : "";
  let records: Awaited<ReturnType<typeof downloadEvidence>> = [];
  let available = true;
  try { records = await downloadEvidence(order); } catch { available = false; }
  return <section className="space-y-5">
    <h1 className="font-display text-2xl font-bold">Download evidence</h1>
    <p className="text-sm text-lo">Consent snapshots and append-only server transfer records from the download gateway. “Stream finished” means the gateway finished writing the indicated bytes. It does not prove the buyer saved, opened or listened to the file. Ranges may overlap; separate range requests are not summed into a full download. Missing finish records remain unknown.</p>
    <form className="flex flex-wrap gap-3"><label className="text-sm">Order number <input name="order" defaultValue={order} maxLength={100} className="ml-2 rounded-xs border border-line bg-panel p-2" /></label><button className="rounded-xs border border-line px-4">Search</button></form>
    {order && <a className="inline-block text-blue" href={`/api/admin/download-evidence?order=${encodeURIComponent(order)}`}>Export order evidence (JSON)</a>}
    {!available ? <p role="alert">Evidence storage is unavailable. No completed transfer is inferred.</p> : records.length === 0 ? <p>No evidence recorded for this selection yet.</p> : records.map(record => <article key={record.id} className="space-y-3 rounded-xs border border-line p-4 text-sm">
      <h2 className="font-bold">{record.order_number} · {record.file_name}</h2>
      <p className="text-lo">Link issued (UTC): {record.issued_at.toISOString()} · Immediate-access consent: {String(record.context.immediateAccessAt ?? "Not recorded for this order type")} · Terms version: {String(record.context.termsVersion ?? "Historical / not recorded")}</p>
      {record.events.length === 0 ? <p>Link issued; no transfer observed.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr>{["Recorded UTC","Event","HTTP","Streamed bytes","Range / object bytes"].map(label=><th key={label} className="p-2">{label}</th>)}</tr></thead><tbody>{record.events.map(event=><tr key={`${event.requestId}-${event.phase}`} className="border-t border-line"><td className="p-2 whitespace-nowrap">{event.recordedAt}</td><td className="p-2">{String(event.detail.outcome).replaceAll("_"," ")}</td><td className="p-2">{String(event.detail.status)}</td><td className="p-2">{String(event.detail.bytesStreamed ?? "Unknown / not finished")}</td><td className="p-2">{String(event.detail.rangeStart)}–{String(event.detail.rangeEnd)} / {String(event.detail.objectBytes)}</td></tr>)}</tbody></table></div>}
    </article>)}
    <p className="text-xs text-lo">Latest 100 issued links. Export a specific order for its detailed consent and provider-accepted receipt timestamps. Old link-request counts are separate from transfer evidence. No earlier transfers are inferred retroactively.</p>
  </section>;
}
