import { secureRoute } from "@/lib/http-security";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readCampaignPresentation, renderCampaignEmail } from "@/lib/campaign-email";
import { getSiteUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";
async function handleGET(request: Request) {
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") return new Response(null, { status: 401 });
  const slug = new URL(request.url).searchParams.get("campaign");
  if (!slug || !["new-beats","collections","returning"].includes(slug)) return new Response(null, { status: 404 });
  const draft = await prisma.campaignDraft.findUnique({where:{slug}});
  if (!draft) return new Response(null, { status: 404 });
  const presentation = readCampaignPresentation(draft.presentation);
  const html=renderCampaignEmail({
    subject:draft.subject,body:draft.body,buttonLabel:presentation.buttonLabel,
    destinationUrl:getSiteUrl()+presentation.destinationPath,unsubscribeUrl:"#unsubscribe-preview",
    logoSrc:"/brand/cdvrs-logo.png",artworkAlt:presentation.beatTitle ?? draft.subject,
    artworkSrc:presentation.artworkKey ? "/api/admin/campaign-artwork?campaign="+slug+"&version="+encodeURIComponent(draft.updatedAt.toISOString()) : undefined,
  });
  return new Response(html,{headers:{
    "Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store",
    "Content-Security-Policy":"default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'self'",
    "X-Content-Type-Options":"nosniff",
  }});
}

export const GET = secureRoute(handleGET, { scope: "/api/admin/campaign-preview" });
