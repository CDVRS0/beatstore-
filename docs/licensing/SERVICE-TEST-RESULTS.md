# Hosted test-service results — 27 December 2026

The complete preview checkout → Stripe test payment → signed webhook → saved paid order → personalised receipt email flow passed on commit `e8dc16c7d884eb3207249b6d87624dc6c48f2671`.

## Observed order

- Order: `CDVRS-261227-QU8MM`.
- Synthetic item: `SANDBOX LICENSING TEST - NO MUSIC`, MP3 Lease, £29.99 GBP. No music or real customer data was used.
- Stripe's hosted checkout displayed Sandbox and £29.99. Stripe subsequently reported `livemode: false`, `status: complete`, `payment_status: paid`, and `amount_total: 2999` GBP. No real money moved.
- The application displayed Payment confirmed for this order.
- The isolated database recorded PAID, the synthetic buyer's legal name, version 1.0, all three confirmation timestamps at `2026-12-27 00:14:38.341` UTC, paidAt `00:15:25` UTC, and confirmationSentAt `00:15:28.307` UTC. The order item retains its beat/tier, MP3 format and 11,876-character agreement snapshot. Its download link expires seven days after payment.
- Gmail confirmed the automatic receipt arrived in the owner's inbox with `licence-1.pdf` and `split-sheet-1.pdf`. This was the payment-triggered receipt, separate from the earlier standalone email test.
- Reading the actual received PDFs verified the buyer name, beat title, MP3 tier, order number, purchase/effective date, terms version, immediate-access consent and producer contact details on the licence confirmation. Its cover expressly completes the original agreement's placeholders; those original placeholders remain in the attached agreement body. The split sheet contains the order, beat, artist, 25% producer / 75% artist shares and instruction to return it signed before release. The receipt repeats the consent timestamp and signed-sheet reminder.

Email subject: `Your CDVRS order #CDVRS-261227-QU8MM`.

## Test configuration and isolation

The user authorised moving five existing Preview settings from `project-europe/store-growth` to `codex/licensing-v1-agreements`. Their stored values were preserved without decrypting or displaying them. Future deployments of the old preview branch no longer receive these settings. The existing Stripe key belongs to the **CDVRS test-mode account**, rather than the separately connected **CDVRS sandbox** account; testing followed the user's instruction to use the existing settings.

The original database credentials failed authentication. A fresh empty Neon project, `beatstore-licensing-test` (`rapid-shape-33492828`), now provides the isolated `licensing_test` database. The canonical Prisma schema, five licence templates and one clearly labelled synthetic beat were installed there. The preview uses a dedicated read/write app role. Its hosted readiness diagnostic passed Stripe, database and email configuration checks. Production database contents were not accessed or changed.

Vercel Authentication protects this preview. The user approved a single-deployment one-hour access link and a temporary Neon function that accepted only signed test checkout events, preserved the raw event and Stripe signature, and forwarded them to the real application webhook. The application verified the original signature and performed normal fulfilment. Invalid signatures returned HTTP 400 before payment testing.

Stripe's return URL used the protected branch alias and reached Vercel sign-in. The same order-success route on the already authorised immutable deployment displayed Payment confirmed. This preview authentication limitation does not establish the production return URL's behaviour.

## Cleanup verified

- The test Stripe endpoint was disabled after the successful order.
- Both temporary Neon function secrets were removed; its expiry was set to zero and HTTP 410 was verified.
- The one-hour Vercel share link was revoked; Vercel returned an empty protection-bypass map.
- The local redirect helper was stopped and its token file removed.
- The synthetic test database/order remain available for review. Production settings, deployment and protections were unchanged; the licensing changes remain on the draft PR.

## Scope and remaining checks

This test proves payment-triggered order recording, agreement personalisation and real email delivery for the MP3 tier. It does not test delivery of actual beat audio (the fixture deliberately has no music files), every tier through Stripe, live-mode payments, production deployment, automatic usage-cap monitoring, or collection of a signed split sheet. Business details and retention periods still require the owner's factual confirmation before launch.

The earlier standalone delivery check also passed: `CDVLABS receipt delivery test EMAIL-TEST-9a6dd97e - no purchase`, with both sample PDFs received and read in Gmail.

## Reusable commands

- `npm run check:test-services`: read-only provider readiness. Supply `TEST_EXPECTED_STRIPE_ACCOUNT_ID` in the trusted Preview build environment; it refuses live Stripe keys and prints only safe diagnostic fields.
- `npm run test:receipt-email`: one clearly labelled real email to the store owner's address with sample PDFs. Guarded to the licensing Preview branch and a test-mode Stripe key; not part of the normal build.
