import { secureRoute } from "@/lib/http-security";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any)?.role !== "admin") return null;
  return session;
}

async function handlePUT(req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const template = await prisma.licenseTemplate.update({
    where: { id: params.id },
    data: {
      name: body.name,
      description: body.description,
      defaultPrice: body.defaultPrice,
      fileFormats: body.fileFormats,
      streamLimit: body.streamLimit ?? null,
      distributionLimit: body.distributionLimit ?? null,
      musicVideos: !!body.musicVideos,
      performanceRights: !!body.performanceRights,
      commercialUse: !!body.commercialUse,
      isExclusive: !!body.isExclusive,
      agreementText: body.agreementText,
      sortOrder: body.sortOrder,
    },
  });

  return NextResponse.json({ template });
}

async function handleDELETE(_req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await prisma.licenseTemplate.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}

export const PUT = secureRoute(handlePUT, { scope: "/api/license-templates/[id]", maxBytes: 131_072 });

export const DELETE = secureRoute(handleDELETE, { scope: "/api/license-templates/[id]", maxBytes: 131_072 });
