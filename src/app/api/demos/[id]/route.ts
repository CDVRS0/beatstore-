import { secureRoute } from "@/lib/http-security";
import { prisma } from "@/lib/prisma";
import { getTaggedDemoUrl } from "@/lib/r2";

export const dynamic = "force-dynamic";

async function handleGET(_request: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const beat = await prisma.beat.findFirst({
    where: { id: params.id, status: "PUBLISHED" },
    select: { previewKey: true },
  });
  if (!beat?.previewKey || !/^beats\/[a-zA-Z0-9_-]+\/preview\/[a-zA-Z0-9._-]+$/.test(beat.previewKey)) {
    return new Response("Tagged demo unavailable", { status: 404 });
  }
  return Response.redirect(await getTaggedDemoUrl(beat.previewKey), 302);
}

export const GET = secureRoute(handleGET, { scope: "/api/demos/[id]" });
