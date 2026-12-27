import { createHmac, randomInt } from "node:crypto";
import { auditSecurity } from "@/lib/security-audit";
import { prisma } from "@/lib/prisma";

export async function limitRequest(request: Request, scope: string, identity: string, limit: number, minutes: number) {
  if (!process.env.DATABASE_URL) return new Response("Service unavailable", { status: 503 });
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) return new Response("Service unavailable", { status: 503 });

  // Vercel provides this header at the edge. Elsewhere use the operation’s own identity.
  const address = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() : undefined;
  const identityKeys = address ? ["address:" + address, "subject:" + identity] : ["subject:" + identity];
  const now = new Date();
  const expiresAt = new Date(now.getTime() + minutes * 60_000);
  for (const value of identityKeys) {
    const key = createHmac("sha256", secret).update(scope + ":" + value).digest("hex");
    const result = await prisma.$queryRaw<{ hits: number }[]>`
      INSERT INTO "RequestLimit" ("key", "expiresAt", "hits") VALUES (${key}, ${expiresAt}, 1)
      ON CONFLICT ("key") DO UPDATE SET
        "hits" = CASE WHEN "RequestLimit"."expiresAt" <= ${now} THEN 1 ELSE LEAST("RequestLimit"."hits" + 1, ${limit + 1}) END,
        "expiresAt" = CASE WHEN "RequestLimit"."expiresAt" <= ${now} THEN EXCLUDED."expiresAt" ELSE "RequestLimit"."expiresAt" END
      RETURNING "hits"
    `;
    if (result[0]?.hits > limit) {
      await auditSecurity("rate_limited", scope, 429);
      return new Response("Too many requests", { status: 429, headers: { "Retry-After": String(minutes * 60), "Cache-Control": "no-store" } });
    }
  }
  if (randomInt(100) === 0) await prisma.requestLimit.deleteMany({ where: { expiresAt: { lte: now } } });
  return null;
}
