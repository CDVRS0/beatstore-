import { secureRoute } from "@/lib/http-security";
import { limitRequest } from "@/lib/request-limit";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { journeyKinds } from "@/lib/journey";

const visitor = z.object({ visitor: z.string().uuid() });
const tag = z.string().max(80).regex(/^[a-z0-9][a-z0-9_.-]*$/i).optional();
const event = visitor.extend({ kind: z.enum(journeyKinds), source: tag, campaign: tag });

async function handlePOST(request: Request) {
  const parsed = event.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { visitor, kind, source, campaign } = parsed.data;
  const limited = await limitRequest(request, "journey", visitor, 90, 10);
  if (limited) return limited;
  const recent = await prisma.journeyEvent.findFirst({
    where: { visitor, kind, createdAt: { gte: new Date(Date.now() - 2000) } },
    select: { id: true },
  });
  if (!recent) await prisma.journeyEvent.create({ data: { visitor, kind, source, campaign } });
  return new Response(null, { status: 204 });
}

async function handleDELETE(request: Request) {
  const parsed = visitor.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  await prisma.$transaction([
    prisma.order.updateMany({ where: { checkoutVisitor: parsed.data.visitor }, data: { checkoutVisitor: null } }),
    prisma.journeyEvent.deleteMany({ where: parsed.data }),
  ]);
  return new Response(null, { status: 204 });
}

export const POST = secureRoute(handlePOST, { scope: "/api/journey" });

export const DELETE = secureRoute(handleDELETE, { scope: "/api/journey" });
