import { secureRoute } from "@/lib/http-security";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getDownloadUrl } from "@/lib/r2";

async function handleGET(req: Request, { params: paramsPromise }: { params: Promise<{ token: string }> }) {
  const params = await paramsPromise;
  const item = await prisma.orderItem.findUnique({ where: { downloadToken: params.token }, include: { order: true, beat: { include: { files: true } }, license: true } });
  if (!item || item.order.status !== "PAID") return new NextResponse("Download unavailable", { status: 404 });
  if (item.downloadExpiresAt < new Date()) return new NextResponse("Link expired. Email itscdvrs@gmail.com for a re-send.", { status: 410 });
  if (item.order.termsVersion && !item.order.immediateAccessAt) return new NextResponse("Download consent is required", { status: 403 });
  const formats = item.fileFormatsSnapshot.length ? item.fileFormatsSnapshot : item.license.fileFormats;
  const file = item.beat.files.find((file) => file.id === new URL(req.url).searchParams.get("file") && formats.includes(file.kind));
  if (!file) return new NextResponse("File unavailable", { status: 404 });
  const url = await getDownloadUrl(file.storageKey, file.fileName);
  await prisma.orderItem.update({ where: { id: item.id }, data: { downloadStartedAt: item.downloadStartedAt || new Date(), downloadCount: { increment: 1 } } });
  return NextResponse.redirect(url, { headers: { "Cache-Control": "private, no-store" } });
}

export const GET = secureRoute(handleGET, { scope: "/api/downloads/[token]/file" });
