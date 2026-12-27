import { secureRoute } from "@/lib/http-security";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteObject } from "@/lib/r2";

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any)?.role !== "admin") return null;
  return session;
}

async function handlePOST(req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { storageKey, fileName, kind, sizeBytes } = await req.json();
  if (typeof storageKey !== "string" || typeof fileName !== "string" || fileName.length > 255 || /[\r\n\x00]/.test(fileName) ||
      !["MP3", "WAV", "STEMS"].includes(kind) || !/^[a-zA-Z0-9_-]{1,100}$/.test(params.id) ||
      !storageKey.startsWith(`beats/${params.id}/files/`) || !/^beats\/[a-zA-Z0-9_-]+\/files\/[a-zA-Z0-9._-]{1,300}$/.test(storageKey) ||
      (sizeBytes !== undefined && (!Number.isSafeInteger(sizeBytes) || sizeBytes < 0 || sizeBytes > 2147483647))) {
    return NextResponse.json({ error: "Invalid file details or storage scope" }, { status: 400 });
  }

  const file = await prisma.beatFile.create({
    data: { beatId: params.id, storageKey, fileName, kind, sizeBytes },
  });

  return NextResponse.json({ file });
}

async function handleDELETE(req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { fileId } = await req.json();
  const file = await prisma.beatFile.findUnique({ where: { id: fileId } });
  if (!file || file.beatId !== params.id) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const activePurchase = await prisma.orderItem.findFirst({
    where: { beatId: file.beatId, order: { status: { in: ["PAID", "PENDING"] } }, license: { fileFormats: { has: file.kind } } },
    select: { id: true },
  });
  if (activePurchase) {
    return NextResponse.json({ error: "This file is used for a paid or pending order." }, { status: 409 });
  }

  await deleteObject(file.storageKey).catch(() => {});
  await prisma.beatFile.delete({ where: { id: fileId } });

  return NextResponse.json({ ok: true });
}

export const POST = secureRoute(handlePOST, { scope: "/api/beats/[id]/files", maxBytes: 131_072 });

export const DELETE = secureRoute(handleDELETE, { scope: "/api/beats/[id]/files", maxBytes: 131_072 });
