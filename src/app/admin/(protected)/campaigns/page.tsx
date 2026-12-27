import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { campaignAudience } from "@/lib/campaign-audience";
import { campaignSendingEnabled } from "@/lib/email";
import { readCampaignArtwork } from "@/lib/campaign-media";
import { getSiteUrl } from "@/lib/utils";
import DeliveryForm from "./DeliveryForm";
import CampaignEditor from "./CampaignEditor";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const campaigns = {
  "new-beats": "New beat announcements", "collections": "Curated collection announcements",
  "returning": "Returning customer offers", "basket": "Basket reminders",
};
const path = "/admin/campaigns";
const draftSchema = z.object({
  slug: z.enum(["new-beats", "collections", "returning", "basket"]),
  subject: z.string().trim().min(1).max(150).regex(/^[^\r\n]+$/),
  body: z.string().trim().min(1).max(10000),
  operation: z.enum(["save", "approve"]),
  version: z.string().max(64),
  beatId: z.string().trim().max(100).default(""),
  useArtwork: z.literal("on").optional(),
  buttonLabel: z.string().trim().min(1).max(60).default("Listen / Buy beats"),
});

async function saveCampaign(form: FormData) {
  "use server";
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") redirect("/admin/login");
  const result = draftSchema.safeParse(Object.fromEntries(form));
  if (!result.success) redirect(path + "?result=invalid");
  const { slug, subject, body, operation, version, beatId, useArtwork, buttonLabel } = result.data;
  const branded = slug !== "basket";
  const beat = branded && beatId ? await prisma.beat.findFirst({
    where: { id: beatId, status: "PUBLISHED", exclusiveSold: false },
    select: { id: true, title: true, slug: true, artworkKey: true },
  }) : null;
  if (branded && beatId && !beat) redirect(path + "?result=artwork");
  if (branded && useArtwork && !beat?.artworkKey) redirect(path + "?result=artwork");
  const presentation = {
    version: 1, beatId: beat?.id ?? null, beatTitle: beat?.title ?? null,
    artworkKey: branded && useArtwork ? beat?.artworkKey ?? null : null,
    destinationPath: beat ? "/beats/" + encodeURIComponent(beat.slug) : "/shop",
    buttonLabel,
  };
  if (operation === "save") {
    if (presentation.artworkKey) {
      try { await readCampaignArtwork(presentation.artworkKey); }
      catch { redirect(path + "?result=artwork"); }
    }
    await prisma.campaignDraft.upsert({
      where: { slug },
      create: { slug, subject, body, presentation: branded ? presentation : Prisma.DbNull },
      update: { subject, body, presentation: branded ? presentation : Prisma.DbNull, approvedAt: null },
    });
  } else {
    if (!z.string().datetime().safeParse(version).success) redirect(path + "?result=changed");
    const updated = await prisma.campaignDraft.updateMany({
      where: { slug, subject, body, approvedAt: null, updatedAt: new Date(version),
        ...(branded ? { presentation: { equals: presentation } } : {}) },
      data: { approvedAt: new Date() },
    });
    if (!updated.count) redirect(path + "?result=changed");
  }
  redirect(path + "?result=" + (operation === "save" ? "saved" : "approved"));
}

export default async function CampaignsPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ result?: string }> }) {
  const searchParams = await searchParamsPromise;
  const [drafts, audience, beats] = await Promise.all([
    prisma.campaignDraft.findMany(), campaignAudience(),
    prisma.beat.findMany({ where: { status: "PUBLISHED", exclusiveSold: false },
      select: { id: true, title: true, slug: true, artworkKey: true }, orderBy: { createdAt: "desc" } }),
  ]);
  return <div className="space-y-4">
    <h1 className="font-display text-2xl font-bold">Campaign templates</h1>
    <p className="text-sm text-lo">Choose artwork, write your message and preview the email. Save your changes, then approve that saved version. {campaignSendingEnabled() ? "Send approved announcements in small batches." : "Campaign sending is disabled."}</p>
    <dl className="grid grid-cols-2 gap-3 rounded-xs border border-line p-4">
      <div><dt>Active newsletter opt-ins</dt><dd>{audience.all.length}</dd></div>
      <div><dt>Opt-ins with two or more paid orders</dt><dd>{audience.returning.length}</dd></div>
    </dl>
    {searchParams.result === "invalid" && <p role="alert">Enter a subject, message and button text within the field limits.</p>}
    {searchParams.result === "artwork" && <p role="alert">Choose an available beat and a valid cover image up to 2 MB. Check its artwork in Beats, then try again.</p>}
    {searchParams.result === "changed" && <p role="alert">Save your edits before approving or sending this template.</p>}
    {searchParams.result === "saved" && <p role="status">Draft saved for review.</p>}
    {searchParams.result === "approved" && <p role="status">Saved template approved.</p>}
    {searchParams.result === "disabled" && <p role="alert">Campaign sending is disabled.</p>}
    {searchParams.result === "confirm" && <p role="alert">Confirm the send before starting a batch.</p>}
    {searchParams.result === "batch" && <p role="status">Batch finished. Review the delivery counts below.</p>}
    {searchParams.result === "refreshed" && <p role="status">Delivery status refreshed.</p>}
    {Object.entries(campaigns).map(([slug, label]) => {
      const draft = drafts.find(item => item.slug === slug);
      return <CampaignEditor key={slug + (draft?.updatedAt.toISOString() ?? "")} slug={slug} label={label}
        siteUrl={getSiteUrl()} beats={beats.map(({artworkKey,...beat}) => ({...beat,hasArtwork:Boolean(artworkKey)}))}
        saveAction={saveCampaign} draft={draft ? {subject:draft.subject,body:draft.body,version:draft.updatedAt.toISOString(),
          approved:Boolean(draft.approvedAt),presentation:draft.presentation} : undefined}>
        {draft?.approvedAt && slug !== "basket" && <DeliveryForm campaign={slug} approvedAt={draft.approvedAt} />}
      </CampaignEditor>;
    })}
  </div>;
}
