import Stripe from "stripe";
import { PrismaClient } from "@prisma/client";

// Read-only deployment diagnostic. It never prints credentials or sends a payment/email.
async function main() {
  const report: Record<string, unknown> = {};
  let failed = false;
  const required = ["STRIPE_SECRET_KEY", "DATABASE_URL", "RESEND_API_KEY", "EMAIL_FROM", "NEXTAUTH_SECRET", "STRIPE_WEBHOOK_SECRET"];
  const missing = required.filter((key) => !process.env[key]?.trim());
  report.missingVariables = missing;
  if (missing.length) failed = true;
  const key = process.env.STRIPE_SECRET_KEY || "";
  if (!/^(sk|rk)_test_/.test(key)) {
    report.stripe = "Blocked: application key is not a sandbox/test key";
    failed = true;
  } else {
    try {
      const stripe = new Stripe(key, { apiVersion: "2024-06-20" });
      const account = await stripe.accounts.retrieve();
      report.stripeAccount = account.id;
      report.stripeMatchesSelectedSandbox = account.id === process.env.TEST_EXPECTED_STRIPE_ACCOUNT_ID;
      if (!report.stripeMatchesSelectedSandbox) failed = true;
    } catch (error) {
      report.stripe = { errorType: (error as { type?: string }).type || "request-failed", code: (error as { code?: string }).code || "unknown" };
      failed = true;
    }
  }
  if (process.env.DATABASE_URL) {
    let prisma: PrismaClient | undefined;
    try {
      const url = new URL(process.env.DATABASE_URL);
      url.searchParams.set("connect_timeout", "10");
      url.searchParams.set("pool_timeout", "10");
      prisma = new PrismaClient({ log: [], datasources: { db: { url: url.toString() } } });
      await prisma.$queryRaw`SELECT 1`;
      const tables = await prisma.$queryRaw<{ count: bigint }[]>`SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'`;
      report.database = { connected: true, publicTableCount: Number(tables[0].count) };
    } catch (error) {
      const details = error as { message?: string; code?: string; errorCode?: string };
      const message = details.message || "";
      const category = /authentication|password|credentials/i.test(message) ? "authentication" : /does not exist|not found|disabled|expired/i.test(message) ? "database-or-endpoint-unavailable" : /reach|connect|timeout|timed out/i.test(message) ? "connection-failed" : /engine|binary/i.test(message) ? "runtime-engine" : "unclassified";
      report.database = { connected: false, errorType: (error as Error).name, code: details.errorCode || details.code || "unknown", category };
      failed = true;
    } finally { await prisma?.$disconnect(); }
  }
  report.emailConfigurationPresent = Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
  report.paymentAttempted = false;
  report.emailAttempted = false;
  console.log("LICENSING_TEST_SERVICE_CHECK " + JSON.stringify(report));
  if (failed) process.exitCode = 1;
}
main().catch(() => { console.error("Test service diagnostic failed; no credential values logged."); process.exitCode = 1; });
