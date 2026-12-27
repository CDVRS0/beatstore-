# Hosted test-service results — 27 December 2026

## Second website test: filled agreement fields and song title

The user requested another test **through the website**, with artist legal name **James Frost** and new song title **Behave**. The browser selected the synthetic MP3 lease, entered those values in the cart, checked the separate confirmations and completed Stripe's hosted Sandbox checkout. This was not the standalone email script.

- Tested application commit: `48706da5682fa079f193e78750d54b6ab1173af0`.
- Order: `CDVRS-261227-8NBSO`, £29.99 GBP. Stripe confirmed test mode, complete and paid, with total 2999 pence. No real money moved.
- The website displayed Payment confirmed. The protected branch-alias return again required Vercel sign-in; the same success route on the authorised immutable test deployment showed the confirmation.
- The test database retained James Frost, Behave, version 1.0, all three confirmation timestamps (`00:34:06.530` UTC), paidAt (`00:35:04` UTC) and confirmationSentAt (`00:35:06.948` UTC), all on 27 December 2026.
- The automatic receipt arrived in Gmail with both PDFs. Reading the actual attachments confirmed James Frost, the order and purchase/effective date in the licence cover **and the MP3 agreement body**, with no remaining order/name/beat/date placeholders. The split sheet contains James Frost, Behave, the beat/tier/order, effective date, terms version and 25% / 75% shares. Signatures, ISRC and society/IPI details remain for the parties to complete.
- The beat is still the clearly labelled `SANDBOX LICENSING TEST - NO MUSIC`; Behave is the artist's new song title, not a renamed catalogue beat. No audio was supplied.
- The emailed documents were downloaded and rendered for visual inspection. Local regression tests, TypeScript, Prisma validation and the production build passed; the hosted readiness/build also passed.
- Cleanup repeated successfully: the second test endpoint was disabled, both forwarder secrets removed, its expiry set to zero (HTTP 410 verified), and the one-hour Vercel link revoked (empty bypass map). The local redirect helper/token file were removed. Production was unchanged.

Email subject: `Your CDVRS order #CDVRS-261227-8NBSO`.

## First website test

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

## Production release — 27 December 2026

Live deployment `dpl_HdNCSP9DdKzBs4eicyi77MkokUsh` serves beats.cdvrswrld.com from reconciled commit `a0e4e61dd926bc5afdc8410764531ed3683d916d`. The production growth branch was merged to preserve collections, enquiries, refunds, digital products, campaigns, attribution and receipt recovery. New PDF attachments use the existing receipt service; checkout retains rate limits, locked beat availability checks and legal confirmations.

The initial schema-push deployment was rejected for potential data loss and never promoted. No data-loss override was used. Backup branch `br-blue-wind-aisi0t3l` preserves the original database state. Only explicit nullable licensing/address columns were added. Existing 12 beats, 4 orders, 3 collections and 4 enquiries remained intact. Historical agreement snapshots prefer the original per-order agreementText.

Production preflight passed live Stripe account/charges, all webhook events, callback origins, R2 metadata access and no pending/synthetic orders. The production build and licence catalogue update passed. Mocked checkout/payment/receipt/PDF/download regression checks, TypeScript and existing campaign-email tests passed after reconciliation. Public home/shop/services/cart/privacy/licensing/beat pages and updated PDF downloads returned HTTP 200. The live beat page shows Exclusive Enquire and By enquiry, GBP tier prices, producer credit and Standard terms. Privacy contains the requested npglobalmusic@gmail.com contact and retention. No real live payment was made for this verification.
