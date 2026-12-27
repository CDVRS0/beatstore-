import { createHash } from "node:crypto";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { campaignAudience, campaignConsent } from "@/lib/campaign-audience";
import { campaignSendingEnabled, getCampaignEmailStatus, sendCampaignEmail } from "@/lib/email";
import { readCampaignPresentation } from "@/lib/campaign-email";
import { prepareCampaignMedia } from "@/lib/campaign-media";
import { prisma } from "@/lib/prisma";

const path = "/admin/campaigns";
const versionSchema = z.object({
  campaign: z.enum(["new-beats", "collections", "returning"]),
  approvedAt: z.string().datetime(),
  operation: z.enum(["send", "refresh"]),
});
const batchSize = 10;

async function processDelivery(form: FormData) {
  "use server";
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") redirect("/admin/login");
  if (!campaignSendingEnabled()) redirect(path + "?result=disabled");
  const parsed = versionSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect(path + "?result=changed");
  const { campaign, operation } = parsed.data;
  const approvedAt = new Date(parsed.data.approvedAt);
  const scope = { campaign, approvedAt };

  if (operation === "refresh") {
    const deliveries = await prisma.campaignDelivery.findMany({
      where: { ...scope, providerId: { not: null } },
      take: batchSize,
      orderBy: { checkedAt: "asc" },
    });
    await Promise.all(deliveries.map(async ({ subscriber, providerId, status }) => {
      const nextStatus = await getCampaignEmailStatus(providerId!).catch(() => null);
      await prisma.campaignDelivery.update({
        where: { campaign_approvedAt_subscriber: { ...scope, subscriber } },
        data: { status: nextStatus ?? status, checkedAt: new Date() },
      });
    }));
    redirect(path + "?result=refreshed");
  }

  if (form.get("confirmed") !== "on") redirect(path + "?result=confirm");
  const draft = await prisma.campaignDraft.findFirst({ where: { slug: campaign, approvedAt } });
  if (!draft) redirect(path + "?result=changed");

  const presentation = readCampaignPresentation(draft.presentation);
  if (presentation.beatId && !await prisma.beat.count({
    where: { id: presentation.beatId, status: "PUBLISHED", exclusiveSold: false },
  })) redirect(path + "?result=artwork");
  const media = await prepareCampaignMedia(draft.presentation).catch(() => null);
  if (!media) redirect(path + "?result=artwork");

  const audience = await campaignAudience();
  const completed = await prisma.campaignDelivery.findMany({ where: scope, select: { subscriber: true } });
  const excluded = new Set(completed.map(({ subscriber }) => subscriber));
  const candidateIds = (campaign === "returning" ? audience.returning : audience.all)
    .filter((id) => !excluded.has(id)).slice(0, batchSize);

  // Claim each delivery before sending. A concurrent batch or repeat click skips claimed rows.
  for (const id of candidateIds) {
    const recipient = await prisma.newsletterSubscriber.findFirst({ where: { id, ...campaignConsent } });
    if (!recipient?.unsubscribeToken) continue;
    const stillApproved = await prisma.campaignDraft.findFirst({ where: { slug: campaign, approvedAt }, select: { slug: true } });
    if (!stillApproved) break;
    const unique = { ...scope, subscriber: id };
    const claim = await prisma.campaignDelivery.createMany({ data: { ...unique, status: "pending_review" }, skipDuplicates: true });
    if (!claim.count) continue;

    const key = createHash("sha256").update(JSON.stringify(unique)).digest("hex");
    let providerId: string | undefined;
    try {
      const response = await sendCampaignEmail({ to: recipient.email, subject: draft.subject, body: draft.body, token: recipient.unsubscribeToken, key, media });
      providerId = response.data?.id;
    } catch {
      // Keep ambiguous sends claimed until reconciled with Resend.
    }
    if (providerId) {
      await prisma.campaignDelivery.update({
        where: { campaign_approvedAt_subscriber: unique },
        data: { status: "accepted", providerId },
      });
    }
  }
  redirect(path + "?result=batch");
}

export default async function DeliveryForm({ campaign, approvedAt }: { campaign: string; approvedAt: Date }) {
  const groups = await prisma.campaignDelivery.groupBy({
    by: ["status"], where: { campaign, approvedAt }, _count: { status: true },
  });
  return (
    <form action={processDelivery} className="space-y-2 rounded-xs border border-line p-3">
      <input type="hidden" name="campaign" value={campaign} />
      <input type="hidden" name="approvedAt" value={approvedAt.toISOString()} />
      <h3 className="font-bold">Delivery for this approval</h3>
      <ul className="flex flex-wrap gap-3 text-sm">
        {groups.map(({ status, _count }) => <li key={status}>{status.replaceAll("_", " ")} · {_count.status}</li>)}
      </ul>
      {campaignSendingEnabled() && (
        <>
          <label className="flex gap-2 text-sm"><input type="checkbox" name="confirmed" />Send this approved copy to the next eligible subscribers</label>
          <div className="flex flex-wrap gap-2">
            <button className="rounded-xs bg-blue px-3 py-2 text-sm font-bold" name="operation" value="send">Send up to {batchSize}</button>
            <button className="rounded-xs border border-line px-3 py-2 text-sm" name="operation" value="refresh">Refresh delivery status</button>
          </div>
        </>
      )}
    </form>
  );
}
