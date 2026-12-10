import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { campaignAudience } from "@/lib/campaign-audience";
import { campaignSendingEnabled } from "@/lib/email";
import DeliveryForm from "./DeliveryForm";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const campaigns = {
  "new-beats": "New beat announcements",
  "collections": "Curated collection announcements",
  "returning": "Returning customer offers",
  "basket": "Basket reminders",
};
const path = "/admin/campaigns";
const draftSchema = z.object({
  slug: z.enum(["new-beats", "collections", "returning", "basket"]),
  subject: z.string().trim().min(1).max(150).regex(/^[^\r\n]+$/),
  body: z.string().trim().min(1).max(10000),
  operation: z.enum(["save", "approve"]),
  version: z.string().max(64),
});

async function saveCampaign(form: FormData) {
  "use server";
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") redirect("/admin/login");
  const result = draftSchema.safeParse(Object.fromEntries(form));
  if (!result.success) redirect(path + "?result=invalid");
  const { slug, subject, body, operation, version } = result.data;
  if (operation === "save") {
    await prisma.campaignDraft.upsert({
      where: { slug },
      create: { slug, subject, body },
      update: { subject, body, approvedAt: null },
    });
  } else {
    if (!z.string().datetime().safeParse(version).success) redirect(path + "?result=changed");
    const updated = await prisma.campaignDraft.updateMany({
      where: { slug, subject, body, approvedAt: null, updatedAt: new Date(version) },
      data: { approvedAt: new Date() },
    });
    if (!updated.count) redirect(path + "?result=changed");
  }
  redirect(path + "?result=" + (operation === "save" ? "saved" : "approved"));
}

export default async function CampaignsPage({ searchParams }: { searchParams: { result?: string } }) {
  const [drafts, audience] = await Promise.all([prisma.campaignDraft.findMany(), campaignAudience()]);
  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">Campaign templates</h1>
      <p className="text-sm text-lo">Save the copy, then approve the saved version. {campaignSendingEnabled() ? "Send approved announcements in small batches." : "Campaign sending is disabled."}</p>
      <dl className="grid grid-cols-2 gap-3 rounded-xs border border-line p-4">
        <div><dt>Active newsletter opt-ins</dt><dd>{audience.all.length}</dd></div>
        <div><dt>Opt-ins with two or more paid orders</dt><dd>{audience.returning.length}</dd></div>
      </dl>
      {searchParams.result === "invalid" && <p role="alert">Enter an email subject and body within the field limits.</p>}
      {searchParams.result === "changed" && <p role="alert">Save your edits before approving this template.</p>}
      {searchParams.result === "saved" && <p role="status">Draft saved for review.</p>}
      {searchParams.result === "approved" && <p role="status">Saved template approved.</p>}
      {searchParams.result === "disabled" && <p role="alert">Campaign sending is disabled.</p>}
      {searchParams.result === "confirm" && <p role="alert">Confirm the send before starting a batch.</p>}
      {searchParams.result === "batch" && <p role="status">Batch finished. Review the delivery counts below.</p>}
      {searchParams.result === "refreshed" && <p role="status">Delivery status refreshed.</p>}
      {Object.entries(campaigns).map(([slug, label]) => {
        const draft = drafts.find((item) => item.slug === slug);
        const field = "mt-1 block w-full rounded-xs border border-line bg-void p-2";
        return (
          <div key={slug} className="space-y-2">
          <form action={saveCampaign} className="space-y-3 rounded-xs border border-line bg-panel p-4">
            <h2 className="font-bold">{label}</h2>
            <p className="text-sm text-lo">{draft?.approvedAt ? "Approved" : draft ? "Draft awaiting review" : "No draft yet"}</p>
            <input name="slug" type="hidden" value={slug} />
            <input name="version" type="hidden" value={draft?.updatedAt.toISOString() ?? ""} />
            <label className="block text-sm">Subject<input name="subject" className={field} maxLength={150} defaultValue={draft?.subject} required /></label>
            <label className="block text-sm">Plain-text body<textarea name="body" className={field} rows={4} maxLength={10000} defaultValue={draft?.body} required /></label>
            <div className="flex flex-wrap gap-2">
              <button className="rounded-xs border border-line px-3 py-2" name="operation" value="save">Save draft</button>
              {draft && !draft.approvedAt && <button className="rounded-xs bg-blue px-3 py-2" name="operation" value="approve">Approve saved draft</button>}
            </div>
          </form>
          {draft?.approvedAt && slug !== "basket" && <DeliveryForm campaign={slug} approvedAt={draft.approvedAt} />}
          </div>
        );
      })}
    </div>
  );
}
