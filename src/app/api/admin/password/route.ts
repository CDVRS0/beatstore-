import { getServerSession } from "next-auth";
import bcrypt from "bcryptjs";
import { authOptions } from "@/lib/auth";
import { secureRoute } from "@/lib/http-security";
import { prisma } from "@/lib/prisma";
import { limitRequest } from "@/lib/request-limit";
import { auditSecurity } from "@/lib/security-audit";

const fail = (error: string, status = 400) => Response.json({ error }, { status });

export const POST = secureRoute(async (req) => {
  const session = await getServerSession(authOptions);
  const user = session?.user as { role?: string; id?: string } | undefined;
  if (user?.role !== "admin" || !user.id) return fail("Sign in as an admin again.", 401);
  const { current, password, confirm } = await req.json();
  if (typeof current !== "string" || !current || typeof password !== "string" ||
      password.trim().length < 12 || Buffer.byteLength(password) > 72 || password.includes("\0"))
    return fail("Use at least 12 characters and at most 72 bytes.");
  if (password !== confirm) return fail("The new passwords do not match.");
  const limited = await limitRequest(req, "admin-password", user.id, 5, 15);
  if (limited) return limited;
  const admin = await prisma.admin.findUnique({ where: { id: user.id } });
  if (!admin || !await bcrypt.compare(current, admin.passwordHash)) return fail("Incorrect current password.", 403);
  if (await bcrypt.compare(password, admin.passwordHash)) return fail("Choose a different password.");
  const result = await prisma.admin.updateMany({
    where: { id: admin.id, passwordHash: admin.passwordHash },
    data: { passwordHash: await bcrypt.hash(password, 12) },
  });
  if (!result.count) return fail("Sign in again and retry.", 409);
  await auditSecurity("password_changed", "admin-password", 200);
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}, { scope: "/api/admin/password", maxBytes: 4096 });
