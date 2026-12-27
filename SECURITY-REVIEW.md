# Store security hardening

The store stays on Vercel. This release upgrades Next.js from 14.2.15 to patched 15.5.31 with compatible asynchronous route parameters, React 19, patched NextAuth, Resend and Zod, and a patched PostCSS override. The production and full dependency audits report no known vulnerabilities at review time.

All API handlers now bound request bodies, reject cross-origin state changes, validate JSON media types and return redacted errors. Stripe's webhook deliberately accepts server-to-server calls without Origin, preserves the signed raw body and verifies the signature before fulfillment. The webhook is not included in browser-only bot/rate rules. Existing payment, receipt, licensing and download authorization checks remain.

New registrations require validated names/emails and 12–72-byte passwords. Login throttling uses the existing shared database counters. Upload metadata is bounded and restricts keys to the selected beat; new full-resolution uploads require a separate private bucket. Download/document/receipt routes have no-referrer, no-store and no-index responses.

## Free persistent application security events

Apply only `prisma/changes/016-security-audit.sql` to the intended existing database after rehearsing on an isolated branch. It adds a separate `security_audit` schema and does not change customer/order tables or Prisma models. The ring buffer stores the latest 10,000 events, not a time-based archive. It records only timestamp, app, event category, static scope and HTTP status. No names, email addresses, IPs, passwords, payment payloads or URL tokens are stored. This remains subject to the existing free database's compute/storage quotas.

Set `SECURITY_LOGGING_ENABLED=true` on the store. Admins can inspect the latest 100 events at `/admin/security`; customer sessions cannot access it. The main website uses a separate least-privilege role, provisioned with `scripts/security-log-role.cjs <owner-connection-json> <protected-writer-output-json>`, and the Sensitive `SECURITY_LOG_DATABASE_URL` environment variable. This role can execute only the validated site logging function and cannot read store customer tables. Credential files belong outside the repository with mode 0600. Do not print or commit them.

This is selected application logging, not a Vercel Log Drain. Events blocked at the Vercel edge do not reach the application and are not copied into this database. It is not a tamper-proof compliance archive. Native Vercel firewall logs remain separate.

## Verification

Use an isolated branch only. A JSON configuration containing the test branch's `DATABASE_URL` is supplied through `SECURITY_TEST_ENV_FILE`:

```
SECURITY_TEST_ENV_FILE=/path/to/isolated-env.json node scripts/security-run-test-server.cjs
SECURITY_TEST_ENV_FILE=/path/to/isolated-env.json npm run test:security
npm run test:licensing
node --import tsx --test scripts/campaign-email.test.ts
npm run build
```

The security suite checks browser-origin/body validation, headers, anonymous admin rejection, malformed registration/checkout, Stripe signature rejection, download token handling, shared quotas, redacted persistence, admin/customer sign-in, role separation and login throttling. Temporary accounts are created only on the isolated branch and removed afterward. Provider calls in licensing/receipt tests are mocked; no live payment, email or audio-download test is implied.

## Storage finding that still requires Cloudflare access

Production currently lacks `R2_PRIVATE_BUCKET_NAME`. A HEAD-only check of a paid deliverable returned HTTP 200 through the public CDN. Its content was not downloaded or played. Existing S3 credentials can read the configured bucket but cannot list buckets or create a private bucket (403 AccessDenied).

To close the exposure, create/verify a private deliverables bucket, grant the app scoped read/write access, copy all existing beat-file keys and verify metadata, configure `R2_PRIVATE_BUCKET_NAME`, verify authorized signed delivery, and remove the public copies while retaining the verified private originals. Keep artwork and tagged previews public. This release prevents additional full-resolution files from being uploaded publicly; existing purchases retain their current delivery behavior until the private-storage cutover is completed. Do not call the storage exposure resolved before that cutover.
