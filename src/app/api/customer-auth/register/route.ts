import { secureRoute } from "@/lib/http-security";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { limitRequest } from "@/lib/request-limit";
import { auditSecurity } from "@/lib/security-audit";

const registration = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(72).refine(value => Buffer.byteLength(value, "utf8") <= 72),
});
async function handlePOST(req: Request) {
  const result = registration.safeParse(await req.json());
  if (!result.success) return NextResponse.json({ error: "Enter a valid name, email, and password of 12 to 72 bytes." }, { status: 400 });
  const { name, password } = result.data;
  const email = result.data.email.toLowerCase();
  const limited = await limitRequest(req, "registration", email, 5, 60);
  if (limited) return limited;
  const existing = await prisma.customer.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
  if (existing) return NextResponse.json({ error: "Unable to create this account. Try logging in instead." }, { status: 409 });
  const passwordHash = await bcrypt.hash(password, 12);
  try { await prisma.customer.create({ data: { name, email, passwordHash } }); }
  catch (error) {
    if ((error as { code?: string }).code === "P2002") return NextResponse.json({ error: "Unable to create this account. Try logging in instead." }, { status: 409 });
    throw error;
  }
  await auditSecurity("registration_created", "/api/customer-auth/register", 201);
  return NextResponse.json({ ok: true }, { status: 201 });
}
export const POST = secureRoute(handlePOST, { scope: "/api/customer-auth/register", maxBytes: 4096 });
