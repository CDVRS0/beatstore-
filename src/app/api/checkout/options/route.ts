import { secureRoute } from "@/lib/http-security";
import { basketReminderEnabled } from "@/lib/email";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function handleGET() {
  if (!basketReminderEnabled()) return Response.json({ reminder: false });
  const approved = await prisma.campaignDraft.findFirst({ where: { slug: "basket", approvedAt: { not: null } }, select: { slug: true } });
  return Response.json({ reminder: Boolean(approved) });
}

export const GET = secureRoute(handleGET, { scope: "/api/checkout/options" });
