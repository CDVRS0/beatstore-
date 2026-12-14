import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readCampaignArtwork } from "@/lib/campaign-media";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") return new Response(null, { status: 401 });
  const id = new URL(request.url).searchParams.get("beatId");
  if (!id || id.length > 100) return new Response(null, { status: 400 });
  const beat = await prisma.beat.findFirst({ where: { id, status: "PUBLISHED" }, select: { artworkKey: true } });
  if (!beat?.artworkKey) return new Response(null, { status: 404 });
  try {
    const image = await readCampaignArtwork(beat.artworkKey);
    return new Response(new Uint8Array(image.content), { headers: {
      "Content-Type": image.contentType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    } });
  } catch {
    return new Response(null, { status: 404 });
  }
}
