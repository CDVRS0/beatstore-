import { prisma } from "@/lib/prisma";
import { services } from "@/lib/services";

export const dynamic = "force-dynamic";

export default async function EnquiriesPage() {
  const enquiries = await prisma.contactMessage.findMany({
    where: { subject: { in: services.map(({ name }) => name) } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">Service enquiries</h1>
      {!enquiries.length && <p className="text-lo">No service enquiries yet.</p>}
      {enquiries.map((enquiry) => (
        <article key={enquiry.id} className="space-y-2 rounded-xs border border-line bg-panel p-4">
          <h2 className="font-bold">{enquiry.subject}</h2>
          <p className="text-sm text-lo">{enquiry.name} · {enquiry.createdAt.toLocaleDateString("en-GB", { timeZone: "Europe/London" })}</p>
          <p className="whitespace-pre-wrap break-words text-sm">{enquiry.message}</p>
          <a href={`mailto:${enquiry.email}`} className="text-sm font-bold text-blue underline">Reply to {enquiry.email}</a>
        </article>
      ))}
    </div>
  );
}
