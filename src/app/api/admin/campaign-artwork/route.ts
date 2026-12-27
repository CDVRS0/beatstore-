import { secureRoute } from "@/lib/http-security";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readCampaignArtwork } from "@/lib/campaign-media";
import { readCampaignPresentation } from "@/lib/campaign-email";

export const dynamic = "force-dynamic";
async function handleGET(request: Request) {
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") return new Response(null, { status: 401 });
  const query = new URL(request.url).searchParams;
  const campaign=query.get("campaign"), id=query.get("beatId");
  let key:string|null=null;
  if (campaign) {
    if (!["new-beats","collections","returning"].includes(campaign)) return new Response(null,{status:404});
    const draft=await prisma.campaignDraft.findUnique({where:{slug:campaign}});
    if (!draft || draft.updatedAt.toISOString()!==query.get("version")) return new Response(null,{status:404});
    key=readCampaignPresentation(draft.presentation).artworkKey;
  } else {
    if (!id || id.length > 100) return new Response(null, { status: 400 });
    const beat = await prisma.beat.findFirst({ where: { id, status: "PUBLISHED" }, select: { artworkKey: true } });
    key=beat?.artworkKey ?? null;
  }
  if (!key) return new Response(null, { status: 404 });
  try {
    const image = await readCampaignArtwork(key);
    return new Response(new Uint8Array(image.content), { headers: {
      "Content-Type": image.contentType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    } });
  } catch {
    return new Response(null, { status: 404 });
  }
}

export const GET = secureRoute(handleGET, { scope: "/api/admin/campaign-artwork" });
