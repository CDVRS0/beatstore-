import { basketReminderEnabled } from "@/lib/email";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!basketReminderEnabled()) return Response.json({ reminder: false });
  const approved = await prisma.campaignDraft.findFirst({ where: { slug: "basket", approvedAt: { not: null } }, select: { slug: true } });
  return Response.json({ reminder: Boolean(approved) });
}
