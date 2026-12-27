import { secureRoute } from "@/lib/http-security";
import { Prisma } from "@prisma/client";
import { z } from "zod";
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

async function handleGET(_req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const beat = await prisma.beat.findUnique({
    where: { id: params.id },
    include: { licenses: { orderBy: { sortOrder: "asc" } }, files: true },
  });
  if (!beat) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ beat });
}

// Public: increments play count. Called by the player once a preview has played for a few seconds.
async function handlePATCH(_req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  await prisma.beat
    .updateMany({ where: { id: params.id, status: "PUBLISHED" }, data: { playCount: { increment: 1 } } })
    .catch(() => {});
  return NextResponse.json({ ok: true });
}

async function handlePUT(req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const metadata = z.object({
    seoTitle: z.string().trim().max(100).optional(),
    seoDescription: z.string().trim().max(240).optional(),
  }).safeParse(body);
  if (!metadata.success) return NextResponse.json({ error: "Invalid beat metadata" }, { status: 400 });
  const { seoTitle, seoDescription } = metadata.data;
  const {
    title,
    description,
    bpm,
    key,
    genre,
    mood,
    tags,
    artworkKey,
    previewKey,
    status,
    featured,
    exclusiveSold,
    licenses, // array of { id, price, name, ... } to update existing license instances
  } = body;

  const beat = await prisma.beat.update({
    where: { id: params.id },
    data: {
      ...(title !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(seoTitle !== undefined && { seoTitle: seoTitle || null }),
      ...(seoDescription !== undefined && { seoDescription: seoDescription || null }),
      ...(bpm !== undefined && { bpm }),
      ...(key !== undefined && { key }),
      ...(genre !== undefined && { genre }),
      ...(mood !== undefined && { mood }),
      ...(tags !== undefined && { tags }),
      ...(artworkKey !== undefined && { artworkKey }),
      ...(previewKey !== undefined && { previewKey }),
      ...(status !== undefined && { status }),
      ...(featured !== undefined && { featured }),
      ...(exclusiveSold !== undefined && { exclusiveSold }),
    },
  });

  if (Array.isArray(licenses)) {
    for (const l of licenses) {
      await prisma.license.update({
        where: { id: l.id, beatId: params.id },
        data: { price: l.price },
      });
    }
  }

  return NextResponse.json({ beat });
}

async function handleDELETE(_req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const beat = await prisma.beat.findUnique({ where: { id: params.id }, include: { files: true } });
  if (!beat) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    await prisma.beat.delete({ where: { id: params.id } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return NextResponse.json({ error: "This beat has order history. Move it to draft to remove it from the store." }, { status: 409 });
    }
    throw error;
  }

  // Remove storage objects after the database confirms the beat can be deleted.
  await Promise.all([
    ...(beat.artworkKey ? [deleteObject(beat.artworkKey).catch(() => {})] : []),
    ...(beat.previewKey ? [deleteObject(beat.previewKey).catch(() => {})] : []),
    ...beat.files.map((f) => deleteObject(f.storageKey).catch(() => {})),
  ]);

  return NextResponse.json({ ok: true });
}

export const GET = secureRoute(handleGET, { scope: "/api/beats/[id]", maxBytes: 131_072 });

export const PATCH = secureRoute(handlePATCH, { scope: "/api/beats/[id]", maxBytes: 131_072 });

export const PUT = secureRoute(handlePUT, { scope: "/api/beats/[id]", maxBytes: 131_072 });

export const DELETE = secureRoute(handleDELETE, { scope: "/api/beats/[id]", maxBytes: 131_072 });
