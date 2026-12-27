import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { EnquiryStatus } from "@prisma/client";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { positiveInteger } from "@/lib/catalogue";
import { prisma } from "@/lib/prisma";
import { services } from "@/lib/services";

export const dynamic = "force-dynamic";

const path = "/admin/enquiries";
const pageSize = 25;
const statusSchema = z.nativeEnum(EnquiryStatus);
const labels: Record<EnquiryStatus, string> = { NEW: "New", IN_PROGRESS: "In progress", CLOSED: "Closed" };
const serviceSubjects = services.map(({ name }) => name);
const dateFormat = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", dateStyle: "medium" });

function enquiriesUrl(filter?: EnquiryStatus, page = 1, result?: string) {
  const params = new URLSearchParams();
  if (filter) params.set("status", filter);
  if (page > 1) params.set("page", String(page));
  if (result) params.set("result", result);
  const query = params.toString();
  return query ? path + "?" + query : path;
}

async function updateStatus(form: FormData) {
  "use server";
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") redirect("/admin/login");

  const parsed = z.object({ id: z.string().min(1).max(100), status: statusSchema, previous: statusSchema }).safeParse({
    id: form.get("id"),
    status: form.get("status"),
    previous: form.get("previous"),
  });
  const filter = statusSchema.safeParse(form.get("filter"));
  const page = form.get("page");
  const returnPage = positiveInteger(typeof page === "string" ? page : undefined) ?? 1;
  if (!parsed.success) redirect(enquiriesUrl(filter.data, returnPage, "invalid"));

  const { id, status, previous } = parsed.data;
  if (status === previous) redirect(enquiriesUrl(filter.data, returnPage));
  const result = await prisma.contactMessage.updateMany({
    where: { id, subject: { in: serviceSubjects }, status: previous },
    data: { status, statusChangedAt: new Date() },
  });
  redirect(enquiriesUrl(filter.data, returnPage, result.count ? "saved" : "stale"));
}

export default async function EnquiriesPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ status?: string; page?: string; result?: string }> }) {
  const searchParams = await searchParamsPromise;
  const filter = statusSchema.safeParse(searchParams.status).data;
  const where = { subject: { in: serviceSubjects }, status: filter };
  const total = await prisma.contactMessage.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(positiveInteger(searchParams.page) ?? 1, pageCount);
  const enquiries = await prisma.contactMessage.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
  });
  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">Service enquiries</h1>
      <nav aria-label="Enquiry status filters" className="flex flex-wrap gap-2">
        {[undefined, ...Object.values(EnquiryStatus)].map((status) => (
          <Link key={status ?? "all"} href={enquiriesUrl(status)} aria-current={status === filter ? "page" : undefined}
            className={`rounded-xs border border-line px-3 py-2 text-sm ${status === filter ? "bg-blue text-hi" : "text-lo"}`}>
            {status ? labels[status] : "All"}
          </Link>
        ))}
      </nav>
      {searchParams.result === "saved" && <p role="status">Enquiry status updated.</p>}
      {searchParams.result === "stale" && <p role="alert">This enquiry changed. Review its latest status before trying again.</p>}
      {searchParams.result === "invalid" && <p role="alert">Choose a valid enquiry status.</p>}
      {!enquiries.length && <p className="text-lo">{filter ? "No enquiries with this status." : "No service enquiries yet."}</p>}
      {enquiries.map((enquiry) => (
        <article key={enquiry.id} className="space-y-2 rounded-xs border border-line bg-panel p-4">
          <h2 className="font-bold">{enquiry.subject}</h2>
          <p className="text-sm text-lo">{enquiry.name} · {dateFormat.format(enquiry.createdAt)}</p>
          <p className="whitespace-pre-wrap break-words text-sm">{enquiry.message}</p>
          <a href={`mailto:${enquiry.email}`} className="break-all text-sm font-bold text-blue underline">Reply to {enquiry.email}</a>
          <form action={updateStatus} className="flex flex-wrap items-end gap-2 pt-2">
            <input type="hidden" name="id" value={enquiry.id} />
            <input type="hidden" name="previous" value={enquiry.status} />
            <input type="hidden" name="filter" value={filter ?? ""} />
            <input type="hidden" name="page" value={page} />
            <label className="text-xs text-lo">
              Status
              <select key={enquiry.status} name="status" defaultValue={enquiry.status} className="mt-1 block rounded-xs border border-line bg-void p-2 text-sm text-hi">
                {Object.values(EnquiryStatus).map((status) => <option key={status} value={status}>{labels[status]}</option>)}
              </select>
            </label>
            <button className="rounded-xs border border-line p-2 text-sm">Save status</button>
          </form>
          {enquiry.statusChangedAt && <p className="text-xs text-lo">Last status change {dateFormat.format(enquiry.statusChangedAt)}</p>}
        </article>
      ))}
      {pageCount > 1 && (
        <nav aria-label="Enquiry pages" className="flex flex-wrap items-center gap-3 text-sm">
          {page > 1 && <Link className="text-blue underline" href={enquiriesUrl(filter, page - 1)}>Previous</Link>}
          <span>Page {page} of {pageCount}</span>
          {page < pageCount && <Link className="text-blue underline" href={enquiriesUrl(filter, page + 1)}>Next</Link>}
        </nav>
      )}
    </div>
  );
}
