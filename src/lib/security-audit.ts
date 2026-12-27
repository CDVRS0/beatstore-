import { prisma } from "@/lib/prisma";

// Deliberately excludes identities, IPs, request bodies, passwords and URLs/tokens.
export async function auditSecurity(event: string, scope: string, status: number) {
  if (process.env.SECURITY_LOGGING_ENABLED !== "true" || !process.env.DATABASE_URL) return;
  try {
    await prisma.$queryRaw`SELECT security_audit.record_event('beatstore', ${event}, ${scope}, ${status}::integer)::text AS recorded`;
  } catch {
    // Logging failure must not turn a rejection into an accepted request.
    console.error("Security audit storage unavailable", { event, scope, status });
  }
}
