# Hosted test-service results — 26 December 2026

The user authorised moving the five existing Preview settings from `project-europe/store-growth` to `codex/licensing-v1-agreements`. Their stored values were preserved without decrypting or displaying them. Production settings were not changed. Future deployments of the old preview branch no longer receive these five settings.

## Verified

- All six required private settings are present on the licensing preview (Stripe key, database URL, Resend key, sender, auth secret and webhook signing secret).
- The existing Stripe key is a test key for the **CDVRS test-mode account**, rather than the separately connected **CDVRS sandbox** account. Subsequent setup follows the user's instruction to use the existing settings.
- A matching Stripe test webhook was configured for the licensing preview. The unused webhook in the separate sandbox was disabled. The signing secret is stored only in Vercel's sensitive Preview configuration.
- The read-only service diagnostic ran from Vercel against the configured providers. Stripe account access passed. Database connection failed with an authentication-category Prisma initialisation error. No database writes, schema changes or payments were attempted.
- A separate genuine Resend email was sent to `itscdvrs@gmail.com`, clearly labelled as a delivery test with no purchase or licence grant. Resend accepted it, and Gmail confirmed it arrived in the inbox.
- The received email contains `TEST-ONLY-sample-licence.pdf` and `TEST-ONLY-sample-split-sheet.pdf`. Reading the actual received attachments confirmed the test reference, test recipient, test beat title and Producer details in both PDFs.

Email subject: `CDVLABS receipt delivery test EMAIL-TEST-9a6dd97e - no purchase`.

Email/PDF test commit: `9a6dd97e2a438ae8c94acdf3aeef88aa7f3ae730`.

## Not yet verified

The complete website checkout → Stripe payment → signed webhook → saved order → personalised receipt flow has **not** passed. The database rejects its existing credentials, so the application cannot yet create a test order. The separate email check does not establish that payment-triggered fulfilment works.

The database setting's original note said the isolated Neon test branch expired on 21 December. That note does not establish the exact current provider-side state; the observed failure is authentication. Connect Neon to inspect/repair the isolated test branch or replace its Preview connection directly in Vercel. Do not substitute the production database for the test.

After database access is repaired: validate the test connection, apply the additive licence schema, seed standard templates plus a clearly labelled synthetic test item, redeploy the preview with the matching webhook secret, then run and verify the end-to-end test. Do not use copyrighted music or real customer data as test fixtures.

## Reusable commands

- `npm run check:test-services`: read-only provider readiness. Supply `TEST_EXPECTED_STRIPE_ACCOUNT_ID` in the trusted Preview build environment; it refuses live Stripe keys and prints only safe diagnostic fields.
- `npm run test:receipt-email`: one clearly labelled email to the store owner's address with sample PDFs. It is guarded to the licensing Preview branch and a test-mode Stripe key. It sends real email and should only run when explicitly testing delivery; it is not part of the normal build.
