import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";

type Event = { sequence_id: bigint; created_at: Date; app: string; event: string; scope: string; status: number };
export default async function SecurityEvents() {
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") redirect("/admin/login");
  let events: Event[] = [];
  let available = process.env.SECURITY_LOGGING_ENABLED === "true";
  if (available) {
    try { events = await prisma.$queryRaw<Event[]>`SELECT sequence_id, created_at, app, event, scope, status FROM security_audit.events ORDER BY sequence_id DESC LIMIT 100`; }
    catch { available = false; }
  }
  return <section className="space-y-5">
    <h1 className="font-display text-2xl font-bold">Security events</h1>
    <p className="text-sm text-lo">The latest 100 recorded application events. Storage retains the latest 10,000 events across the store and CDVRSWRLD. Passwords, email addresses, payment details, IP addresses and download tokens are excluded. Firewall blocks are available separately in Vercel.</p>
    {!available ? <p role="alert">Security event storage is currently unavailable.</p> : events.length === 0 ? <p>No application security events recorded yet.</p> :
      <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr>{["UTC time","Application","Event","Scope","Status"].map(label=><th key={label} className="p-2">{label}</th>)}</tr></thead><tbody>{events.map(event=><tr key={String(event.sequence_id)} className="border-t border-line"><td className="p-2 whitespace-nowrap">{event.created_at.toISOString()}</td><td className="p-2">{event.app}</td><td className="p-2">{event.event.replaceAll("_"," ")}</td><td className="p-2">{event.scope}</td><td className="p-2">{event.status}</td></tr>)}</tbody></table></div>}
  </section>;
}
