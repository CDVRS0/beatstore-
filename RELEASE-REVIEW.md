# CDVLABS store growth review

## Scope and baseline

This branch starts at main revision `3bd289d`. The existing store uses Next.js 14, Prisma and PostgreSQL, Stripe Checkout and webhooks, Cloudflare R2, NextAuth credentials, Resend, and optional GA4. Vercel confirms that the connected `beatstore` project owns the verified domain `beats.cdvrswrld.com`. Payment records, production storage permissions, historical analytics and invoices require access to Stripe, R2 and the analytics and billing accounts. Use this preview with an isolated database and test credentials.

The checkout continues to load prices from the database. The licence comparison links to each beat’s existing agreement. The checked-in MP3 example excludes commercial use while describing up to 100,000 streams and 2,000 units sold or distributed. Compare the saved production MP3 agreements against the display fields before making a change. Decide whether sales and monetised streams are permitted, then align the agreement, limits and display fields with that decision. Confirm how existing non-exclusive licences are handled before publishing definitive exclusive-rights wording.

## Preview administration

- Open **Admin → Beats** to set optional search titles and descriptions. Existing titles, descriptions and URLs remain the defaults.
- Open **Admin → Collections** to create or rename a collection, edit its description, and select or deselect beats. A beat may appear in several collections. Collections appear on the homepage and sitemap once they contain a published beat. Rename preserves the collection URL.
- Open **Admin → Analytics** to review paid GBP orders, pick a UTC date range and export aggregate CSV data. Order creation date is the date basis. Repeat rate counts customers with at least two orders in the selected range, identified by normalized order email. Preview play counts are approximate and all-time. Weekly and monthly upload totals use beat records created in the current UTC periods, including drafts. Genre and collection totals count paid licence line items in the selected date range using current metadata. A sale contributes to every collection its beat currently belongs to.
- Open **Admin → Digital products** to create draft download listings. Upload the asset to the separate private R2 bucket under `products/` with a versioned key, then enter that key and publish the listing. Set `DIGITAL_PRODUCT_CHECKOUT=true` only after confirming the private bucket and exercising Stripe test mode. Preserve keys referenced by past purchases. No product or price is seeded.
- Open **Admin → Services** to publish a business-day turnaround range for any service. Use the same number in both fields for a single duration, or clear both to confirm timing by enquiry.
- Open **Admin → Enquiries** to filter and page through service requests, reply by email, and update each request to New, In progress or Closed. The status reflects an administrator’s update and changing it sends no email. Prices and delivery estimates are confirmed individually after the brief.
- Open **Admin → Project Europe 2027** to edit catalogue and gross monthly targets. Recorded licensing performance comes from paid orders. Add verified external payments by reference, receipt date and category. Use references from your payment records. Manual entries require an administrator to confirm that the payment was received and is outside the store’s paid Stripe orders.
- **Admin → Campaign templates** supports editing and approving saved versions. Editing returns an approved template to draft. Audience counts use active newsletter consent and paid order history. Campaign delivery is disabled by default. After approval and test-mode verification, `MARKETING_CAMPAIGNS_ENABLED=true` exposes administrator-confirmed batches of up to ten and a Resend delivery status refresh. Pending review indicates a send whose provider result must be reconciled before retrying. For checkout reminders, approve the Basket reminders template and enable both `MARKETING_CAMPAIGNS_ENABLED` and `BASKET_REMINDERS_ENABLED` after provider testing. Checkout then offers a separate unchecked permission for one email. A signed Stripe expiration event can send one reminder for that checkout. Recovery links show available licences for review for seven days.
- The optional store analytics checkbox in the footer controls first-party journey measurement. The report counts browsers, checkout starts and demo download clicks. Referrer host and UTM labels describe visits. The storefront uses first-party opt-in measurement in this candidate. The old GA4 script is disabled.
- Stripe promotion codes can be enabled for non-exclusive checkouts with `STRIPE_PROMOTION_CODES=true`. Create approved promotions in Stripe first. The storefront keeps its existing list prices, and the hosted checkout shows the applied discount before payment. When customers use Stripe’s return link or go back to the cart, the site offers to resume the saved checkout once. The store cannot show a popup on a Stripe-hosted page or after a tab is closed.
- Newsletter signups record explicit consent. The welcome email links to unsubscribe. Existing subscriber rows remain in place and have no new consent timestamp. Opt-outs stay suppressed even if the same address is submitted again.

## Database and deployment

The repository previously used `prisma db push` and has no deployed Prisma migration history in source. The scripts under `prisma/changes/` deliberately use an additive SQL upgrade from that baseline. For an isolated database, create the original schema first. For existing deployments, take a backup, compare the deployed schema to the prior revision, and rehearse on an isolated copy. Apply 001 through 013 in order once using the database operator’s SQL client. Script 013 preserves the nullable purchase-contract fields already present on the live database and is safe when those columns exist. Record each applied script in the deployment notes. Run Prisma schema diff after migration and before deploying the new application. Apply the scripts before switching traffic to this revision. Keep all original database and integration environment variables. Verify that the deployment sets a strong `NEXTAUTH_SECRET`. The application only supplies its development fallback outside production.

For an isolated checkout rehearsal use Stripe test keys and an endpoint subscribed to completed, expired, async payment succeeded, async payment failed, and charge refunded. Reconcile old pending sessions against Stripe before rollout. Active or unreconciled sessions can reserve exclusive inventory. Orders completed through the old success URL format continue to use their receipt and account history. Check signed URL delivery and the receipt with test orders before publishing.

The existing R2 configuration defaults to one bucket. To isolate deliverables, copy and verify the existing full-resolution objects in a private R2 bucket using the same keys; grant the uploader and downloads signer access there. Configure `R2_PRIVATE_BUCKET_NAME` only once those objects are available. Verify signed downloads and public preview URLs, then remove any public access to originals as an approved storage operation. Test tagged-demo downloads for older records and review any nonstandard preview keys. Never use real audio in the isolated preview without permission.

- Open **Admin → Orders** and choose **Resend receipt** on a paid beat order. The receipt goes to its recorded address and its existing download links get at least seven days from the retry. Allow five minutes between attempts. Acceptance indicates Resend accepted the message for processing.

## Verification

- Production build and TypeScript checks passed.
- PostgreSQL 16 accepted the additive scripts against the previous schema. Prisma schema diff reported no drift.
- Chromium at 390px and 1440px verified homepage navigation, reference-tag search, licence comparison and page overflow.
- The isolated database checks verified draft visibility, protected admin pages and CSV access, newsletter consent, service enquiry persistence, payment signature validation, concurrent delivery of duplicate signed events, and checkout rejection for reserved and sold exclusive inventory.
- The enquiry status migration and authenticated form submission were verified against PostgreSQL. Changing a request to In progress moved it to that filtered view.
- The consolidated preview verified duplicate external payment references, campaign approval and invalidation on edit, opt-in event deletion, out-of-order refund events, and digital orders unlocking only after a matching signed checkout event.
- Chromium verified that a return to the cart opens the checkout popup, continuing reuses the saved checkout link, and the same checkout attempt does not prompt twice. Isolated checks also verified purchase attribution and withdrawal, recovery-link access, and the shared contact limit.
- Local fixtures were removed after testing. Stripe-hosted payment completion, private R2 object delivery, transactional email delivery and production performance remain to be verified with provider test credentials.

## Rollback

Redeploy the previous application revision and retain the additive database tables and columns. Reconcile Stripe sessions created during the rollout against Stripe before rolling back checkout. Keep the originals available until the storage cutover and rollback window have been verified. If a rollback would return the application to a public bucket, keep the storage restriction and restore the private-bucket-aware R2 helper or disable affected fulfilment until resolved. Roll back application code without dropping customer, order, newsletter or collection data.

## Costs and outstanding work

This branch adds no paid service or subscription. Hosting, PostgreSQL, R2 storage and requests, Stripe processing and Resend remain usage-dependent. A second R2 bucket may increase storage during the copy window. Actual recurring costs require provider invoices.

1. Verify the live Stripe settings, historical pending sessions, payment-to-receipt flow and R2 permissions in a production-like test deployment. Verify historical refunds and Stripe fees from Admin → Stripe reconciliation using the intended Stripe account. Verify receipt recovery from Admin → Orders using Resend test credentials.
2. Confirm the MP3 and exclusive terms. Complete a Stripe test-mode purchase with concurrent checkout attempts before rollout.
3. Verify consent withdrawal and the 90-day lookback for last recorded campaign attribution. Set a production data retention schedule.
4. Verify approved campaign dispatch and delivery reporting against Resend. Verify opted-in basket reminders in test mode. Newsletter signup confirmation and resubscription remain follow-up work.
5. Verify hosted digital checkout and signed file delivery using test provider credentials. Add custom social artwork and collection-specific metadata overrides.


## Mac mini rehearsal — 12 December 2026

### Verified locally

- GitHub branch project-europe/store-growth resolves to f4118907c0e58e38cf0af22757cbcf0bf3bd5a2d. The Mac review checkout is on that revision.
- All twelve SQL scripts, 001 through 012, are present under prisma/changes/. Their presence is confirmed; they have not been applied on this Mac.
- The review checkout has only .env.example and no configured .env or .env.local. Relevant credentials were absent from the command environment.
- The existing configuration in /Users/grindandghost/Downloads/CDVRS/beat-store/.env contains Stripe secret and publishable keys classified as LIVE by prefix. No usable test-key entries were found there. Credential values were not printed, copied, or committed.
- That existing file contains database, R2, webhook and Resend settings, but their isolation is unverified. It does not define R2_PRIVATE_BUCKET_NAME. It is not suitable for the isolated rehearsal as currently verified.
- No PostgreSQL, initdb, pg_ctl, psql, Docker, Podman or Colima installation was found in the checked local executable/application locations. Node, npm and Stripe CLI are available.

### Execution evidence and blockers

- npm ci --no-audit --no-fund was attempted against the checked-in package-lock.json. It failed with ENOSPC (no space left on device), before dependencies were installed completely. The partial ignored node_modules directory occupies about 281 MB.
- df reported only 114 MiB available on the Mac data volume following the failed install. Free sufficient disk space before retrying dependency installation, provisioning disposable PostgreSQL, or running a production build.
- No Mac build, migration rehearsal, Prisma diff, browser smoke check or provider transaction is claimed as passed. Cloud verification above remains historical evidence for this commit.
- No production database, Stripe payment, R2 object, Resend email, Vercel configuration or deployment was changed by this Mac session. Licence wording was not changed.

### Original Mac-only next steps (superseded by the online rehearsal below)

1. Free disk space, retry npm ci, and provision disposable PostgreSQL bound to localhost. Use a new database containing synthetic fixtures only.
2. Generate the prior baseline schema from revision 3bd289d, apply SQL changes 001 through 012 in numeric order, record each success, then run a Prisma schema diff against prisma/schema.prisma.
3. Configure a git-ignored .env.local with test-only Stripe keys, an isolated webhook signing secret, separate test public/private R2 buckets and bucket-scoped credentials, a Resend test configuration and a controlled test inbox. Do not copy the existing live configuration. Keep optional delivery flags false until that test setup is verified. The existing .gitignore ignores .env.local; it does not ignore .env.test.
4. Complete a hosted Stripe test purchase and verify one paid transition, actual receipt delivery, correct private-file contents, and no duplicate receipt on signed event replay. Test concurrent exclusive checkouts and rejection after sale.
5. Verify cancelled-checkout popup and session reuse. In the isolated instance approve Basket reminders, enable both campaign and reminder flags, and verify one email for opted-in expiration and none without opt-in.
6. Verify Stripe fee/refund reconciliation, digital-product fulfilment, approved campaign dispatch and Resend delivery reporting. Record provider evidence and any remaining failures here. Mock acceptance or a successful build does not establish inbox or R2 delivery.
7. Production release still requires explicit approval. Resolve MP3 agreement ambiguity against saved production terms before changing licence wording.


## Online provider rehearsal — 12 December 2026

The rehearsal now runs on Neon and Vercel and is checked in Chrome; no local dependency installation is needed. The partial Mac node_modules installation was removed.

- Created schema-only Neon branch cdvlabs-store-growth-test-20261212 (br-odd-sun-aidci4vv) in the existing Beatstore project. It contains no production data and expires automatically on 13 December 2026 at 15:17 UTC. Recreate it or extend its retention before resuming after expiry.
- Applied SQL scripts 001 through 012 in numeric order on that test branch. All 47 SQL statements completed. Verification reported 23 public tables and zero customers, orders and beats.
- Added DATABASE_URL as a Vercel Secret scoped only to Preview branch project-europe/store-growth. Production configuration remains separate. No connection-string value was printed or committed.
- Ran Prisma 5.20.0 migrate diff remotely on Vercel against the migrated schema-only copy. At f411890 the comparison returned exit code 2 and proposed dropping Order.artistLegalName, Order.paidAt and OrderItem.agreementText. No diff SQL was executed. This shows the live schema contains purchase-contract additions beyond the original main baseline.
- Restored those nullable fields and the purchase-contract behavior from GitHub revision fc280140: legal-name entry and validation on new checkout, accepted-agreement snapshot, paid timestamp on the existing single paid transition, and printable escaped contract details on the paid download page. Existing active sessions resume before requiring a new legal-name entry; no legal name is persisted in browser checkout-attempt storage. Licence wording is unchanged.
- Added additive script 013-purchase-contracts.sql for baseline databases without the live contract fields. It uses ADD COLUMN IF NOT EXISTS. Retain existing contract data; do not use Prisma db push to delete fields to silence drift.
- Stripe, Cloudflare R2 and Resend dashboards currently require sign-in in Chrome. Hosted purchases, signed event replay, email delivery, private file contents, basket reminders, digital fulfilment and fee/refund reconciliation remain pending actual test provider configuration. No live transactions or campaign sends have been performed.

Validation of code commit 487d0ce801904343489e234ab75a1927f873edd4:

- Applied 013 to the isolated branch; it preserved the existing nullable columns. Seeded two clearly labelled synthetic review beats and two test licences with non-binding test terms. Verification returned two beats, zero customers and zero orders. No real audio, licence agreement or customer data was copied.
- Vercel deployment dpl_3mu65S81MaLUP3aiFMCYAxy6wrZ5 reached READY at https://beatstore-epx1l7auh-cdvrs-s-projects.vercel.app. Its build ran Prisma 5.20.0 generate, migrate diff with --exit-code, and the Next.js production build. The diff returned an empty migration; the build completed. This command override was scoped to that preview deployment.
- Chrome verified the preview shop displays both synthetic beats, the standard beat detail and licence comparison load, and accepting the explicitly non-binding test fixture adds it to the cart. The restored legal-name field is labelled, and an attempted checkout without a legal name shows the expected validation message. No payment request was submitted.
- Hosted Stripe test payment, signed event replay, private R2 file delivery, actual Resend receipt and reminder delivery, digital fulfilment and fee/refund reconciliation remain blocked on provider sign-in and test credentials. Stripe, Cloudflare and Resend sign-in tabs are prepared in Chrome. A preview NEXTAUTH_SECRET must also be configured before authenticated admin tests.
- The isolated database is temporary and expires on 13 December 2026 at 15:17 UTC. Do not reuse its connection after expiry without verifying the branch. All Production environment variables and the live store remain unchanged.

Production rollout still requires explicit approval. The MP3 commercial-use ambiguity remains unresolved; no agreement wording was changed.


## Test providers configured — 12 December 2026

- Confirmed the CDVRS Stripe account in its test mode, with the dashboard explicitly stating that no real transactions will be processed. Reused its existing test API keys; no live keys were copied.
- Created the approved test-only webhook destination CDVLABS store-growth preview test at the review branch alias /api/webhooks/stripe. It subscribes to checkout.session.completed, checkout.session.expired, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed and charge.refunded, using snapshot payloads with dashboard API version 2026-07-29.dahlia. The application API client remains pinned to 2024-06-20. Actual webhook fulfilment still needs verification.
- Created private R2 buckets cdvlabs-review-private-20261212 and cdvlabs-review-assets-20261212. Public access is disabled on both. Created the approved read-only user token for those two buckets only, with a 24-hour TTL. It cannot access the production bucket or upload files. Synthetic uploads use the authenticated Cloudflare dashboard.
- Created the approved separate Resend key CDVLABS Preview Test — 2026-12-12 with Full access for send and delivery-status testing. The user completed the provider verification step. Its value is stored only in Vercel Preview secrets. The controlled test inbox was confirmed privately; no address or secret value is recorded here.
- Vercel lists twenty variables for project-europe/store-growth Preview, with no duplicate keys. Private credentials are Secrets and NEXT_PUBLIC_ values are Config entries. DATABASE_URL, Stripe test keys and signing secret, both R2 bucket names and scoped signer credentials, Resend, fresh preview auth/download secrets and review callback URLs are configured. Campaign, basket reminder and digital-product flags remain false pending the respective tests; Stripe promotion-code support is enabled only in Preview. Production-scoped variables remain unchanged.
- Deployment dpl_6h9QFXmJ23CGYZkff2zP7qaunP5g at https://beatstore-5wcghf4mp-cdvrs-s-projects.vercel.app reached READY for code/documentation revision 725b99f. The review branch alias points to the configured preview.
- Chrome completed a hosted GBP 1.00 synthetic standard-beat checkout through to the Stripe Sandbox payment form. No payment was submitted. Returning via Stripe opened one checkout popup. Continue reused exactly the same saved Stripe URL/session without requiring legal-name re-entry. Returning a second time displayed no popup. One unpaid synthetic checkout remains for subsequent fulfilment/expiration tests.
- Generated two one-second silent WAVs (16044 bytes each) and a tiny text product under /tmp/cdvlabs-review-fixtures. They contain no real music or personal data. Upload is currently blocked because the ChatGPT Chrome extension does not have Allow access to file URLs enabled. No fixture upload or private download is claimed as passed.

Next: enable the Chrome upload permission (or complete the fixture upload manually), upload the beats and products fixture folders into the private test bucket, attach their exact object keys in the isolated database, and finish the hosted payment, email, duplicate-event, exclusive, reminder, digital-product and reconciliation checks. The test database and R2 token expire on 13 December; recheck expiry before resuming.


## Hosted provider and admin rehearsal — 14 December 2026

All work in this section targeted project-europe/store-growth Preview and synthetic data. No production rollout, production credential edits, real payment, real customer mailing or licence wording change was performed. No local dependencies were installed.

### Restored isolated environment

- The 12 December Neon branch and 24-hour R2 credential had expired. Created schema-only Neon branch cdvlabs-store-growth-test-20261214 (br-odd-bread-aiq8dy5q), expiring 21 December 2026 at 11:55 GMT. No production rows were copied.
- Applied additive SQL scripts 001 through 013 in order through an explicit remote Vercel build override. All completed; Prisma 5.20.0 migrate diff reported an empty migration and the Next.js build passed.
- Uploaded review-silence.wav (16044 bytes) and products/review-download-v1.txt (99 bytes) to the private test bucket. Both R2 test buckets retain public access Disabled. Renewed read-only access to only those two buckets for 24 hours, expiring 15 December 2026.
- Updated DATABASE_URL and R2 signer credentials only for the named Preview branch. Added one isolated test admin and branch-only ADMIN_EMAIL / ADMIN_PASSWORD Secrets after user authorization. The password and controlled inbox are not recorded in Git.
- Enabled digital-product, marketing-campaign and basket-reminder gates only in that Preview branch for the rehearsal. Production gates remain unchanged.
- scripts/prepare-review-db.cjs is an explicitly invoked helper guarded by Preview environment, exact branch and exact isolated database host. It refuses baseline migration when application data exists and does not reset existing fixtures. It is not part of the normal application build.

### Purchases, receipts, private files and refunds

- Standard GBP 1.00 Stripe Sandbox order CDVRS-261214-X92BE completed using a Stripe synthetic test card. Initially Stripe deliveries received HTTP 401 from Vercel Authentication, so the store correctly remained pending.
- With explicit approval, created temporary Vercel automation bypass access and supplied it only to the existing Stripe test destination. Stripe signature verification remained required. Re-delivery of signed checkout.session.completed returned 200 and the order became paid. Its original signed-event paid timestamp remained unchanged on subsequent replay.
- Resend reported the standard receipt delivered. Replayed the same signed event again: HTTP 200, no additional receipt. The paid download page displayed the saved synthetic agreement, artist name, beat, licence, purchase date and Print / Save contract as PDF control.
- Downloaded the private WAV in Chrome. Its SHA-256 matched the fixture exactly: 56d4af65701c26df20bd4021eda95b6e830348ce3a746086079fe89285548dc9.
- Exclusive GBP 1.00 order CDVRS-261214-SS7M8 completed and its receipt was delivered. A subsequent cart checkout was rejected with the sold-exclusive message; the database exclusiveSold flag is true.
- Refunded the standard test payment in Stripe Sandbox. The signed charge.refunded event returned 200; the order became REFUNDED for GBP 1.00, and its existing application download link was rejected.
- Digital product order cmxn8pmo50001tgtqg3qz37xi completed for GBP 1.00 in Sandbox, its receipt was delivered, and the success page exposed the private file download. Chrome initially left the download unfinished; the user confirmed completion. The downloaded text file then matched SHA-256 82f05a7d264d608b2835daf5b1eeba9bcdd6be61d39b595bd0f8f878133473e5.
- These were simulated Stripe transactions; no real funds were charged.

### Admin, reminders and approved campaign delivery

- The temporary isolated admin signed in successfully. Orders displayed one paid exclusive and one refunded standard order; only the paid order offered receipt recovery.
- Reconciled both orders against Stripe. Each processing fee was GBP 0.23; refund totals were GBP 0.00 for exclusive and GBP 1.00 for standard. Analytics displayed one successful paid order, GBP 1.00 paid beat revenue, GBP 1.00 refunds and GBP 0.46 fees across two reconciled orders.
- Resent the paid exclusive receipt: Resend delivered the new receipt and download expiry renewed to seven days from the new attempt. An immediate repeat was rejected by the five-minute limit. Refunded orders had no resend control.
- Saved and approved synthetic Basket reminders copy through the admin workflow. The cart consent checkbox was initially unchecked. Explicitly opted in for order CDVRS-261214-GNXP1, then expired its actual test session through Stripe Workbench. A signed expiry delivery returned 200 and exactly one reminder was delivered. Replaying that signed expiry returned 200 without another email.
- Created order CDVRS-261214-I5AO1 without reminder consent and expired its actual test session. The signed event returned 200; no reminder email was sent and no BasketReminder row exists for that order.
- Created one newsletter opt-in for the controlled inbox, saved and approved a synthetic new-beat announcement, then dispatched a batch. Exactly one recipient received it. Refresh delivery status changed the admin record to delivered through the configured Resend key. Repeating the batch did not create another delivery. Campaign emails currently use plain text plus an unsubscribe link; artwork/HTML layout is not implemented.
- Tested external revenue entry using clearly labelled synthetic reference CDVLABS-SYNTHETIC-REVIEW-20261214 and GBP 1.00 in the isolated database. Re-entering the reference was rejected and the total remained unchanged. This is test data, not verified real-world revenue.
- Seven test messages in total were delivered to the controlled inbox: standard receipt, exclusive receipt and recovery, digital receipt, one reminder, newsletter welcome and one approved announcement. No other recipients existed in the isolated database.

### Final verification and cleanup

- Code revision 96adef40bf847776b68f43dc3d1ec4517659c37d was verified on deployment dpl_GRMUE5WU1DtyoTc8VLVEQvCjqAEe at https://beatstore-o1hushjc3-cdvrs-s-projects.vercel.app; state READY.
- Its explicit build ran scripts/verify-review-provider-results.cjs against the stored rehearsal records, then Prisma diff with --exit-code and the Next.js build. Assertions passed for exactly four beat orders, original payment timestamp after replay, stored contracts, refund/fee amounts, exclusive inventory, receipt expiry renewal, consent/no-consent reminder records, one paid digital order, one delivered campaign, one newsletter opt-in, one admin and external-revenue deduplication. The schema diff remained empty.
- The verifier is read-only and guarded to the exact isolated Preview database. It intentionally expects this recorded fixture state; additional tests may require updating expected evidence. A successful build alone does not replace the Chrome and provider-delivery evidence above.
- Removed the temporary bypass query from the Stripe destination, disabled that test destination and revoked the Vercel automation bypass after testing. Deployment Protection remains enabled. Before another hosted test payment, restore authorized temporary webhook access and re-enable the test destination.
- Test database auto-deletion is 21 December; R2 credentials expire 15 December. Preview branch secrets and synthetic rows must be renewed or cleaned up before later rehearsals. Do not point this helper or verifier at production.

Remaining release blockers: resolve the MP3 streaming/distribution/commercial-use ambiguity against the saved production agreement, prepare a production-scoped release plan, and obtain explicit production rollout approval. No licence wording has been changed.


## Branded campaign emails and site logo — 14 December 2026

- Added a published-beat artwork picker, optional cover display, editable button text and a live email preview to newsletter campaign templates. Selecting a beat picks its artwork and links the button to that same beat. Beats without a cover are labelled; artwork is managed in Admin > Beats.
- Used the user-supplied CDVRS_TRANSPARENT.png unchanged as public/brand/cdvrs-logo.png. SHA-256 a44ebf46c44823aae26d432c5434121f8515a4f3ef40d51499a1892c49acbed2 matches the original. The website header and footer now use this logo as a home link as well.
- HTML announcements use a dark CDVRS layout, the supplied logo, selected cover, message, Listen / Buy beat button and unsubscribe footer. Plain-text alternatives and List-Unsubscribe remain included. Logo and artwork are embedded as CID images using the existing Resend 4.8.0 SDK, so private Preview deployment authentication does not prevent inbox image rendering. No package upgrade or additional provider subscription was needed.
- Migration 014-branded-campaigns.sql adds optional CampaignDraft.presentation JSONB. It clears earlier newsletter approvals so the new HTML design must be reviewed before sending. Basket reminder copy/delivery remains separate and unchanged. Apply 014 only after 001–013 when planning a release.
- Subject, body, artwork, title and destination are saved together. Unsaved edits disable approval and hide dispatch controls. Approving a stale version is rejected. Saved previews retain the selected artwork key and destination, even if a beat's current artwork later changes. Dispatch checks that the featured beat remains published and unsold.
- Added an authenticated full saved-email preview and an authenticated artwork proxy. User copy is escaped as text; CTA destinations are generated from store routes. Image reads use the configured artwork bucket, allow PNG/JPEG/WebP/GIF only, and cap the image at 2 MB. Media preparation failures occur before claiming a delivery.
- Applied 014 only to the existing isolated Neon review branch through the host/branch/environment-guarded prepare-campaign-review.cjs. The test standard beat uses the supplied logo as a placeholder cover in the isolated asset bucket; real campaigns use each selected beat's actual cover. The test bucket remains private.
- Code c89e057b0d32520379444bb8518eaa5eef63e429 reached READY on deployment dpl_C1RS1GKPPZLeEQvn8PW8SCVAskqB at https://beatstore-f86genp4n-cdvrs-s-projects.vercel.app. All five focused email tests passed (escaping, safe URLs, store destinations, inline image references and text-only fallback); Prisma diff was empty and the Next.js build passed. Tests/builds ran on Vercel, with no local dependency installation.
- Chrome verified artwork selection, saved-version approval, cover hide/show and suppression of send controls while editing. Sent one approved branded test announcement to the sole opted-in controlled test inbox. Resend accepted and delivered it; admin delivery refresh recorded delivered. Repeating the batch produced no duplicate.
- Gmail confirmed the message in the inbox, an HTML body, plain-text fallback, and two inline PNG MIME parts whose Content-IDs match the logo/artwork references. Chrome verified both embedded images loaded at their original 500-pixel width in Gmail. The button opened the selected standard beat and its licence choices.
- Full saved-email preview passed desktop and 375-pixel phone-width checks: both images loaded and document width equalled viewport width, with no horizontal overflow. Temporary viewport override was reset.
- The earlier provider verifier expects the original single campaign approval; this new branded approval adds a second legitimate campaign delivery record. Do not mistake that additional approved test message for a duplicate or rerun the historical fixed-state verifier unchanged.
- Production configuration, production data and the live domain remain unchanged. Production rollout still needs explicit approval, and the previously documented MP3 agreement ambiguity remains unresolved.


## Production rollout started with explicit approval — 14 December 2026

- The user explicitly approved publishing this branch to beats.cdvrswrld.com. Deployment must rebuild against Production secrets; the test-configured Preview artifact must not be promoted.
- Saved the original live deployment as rollback target: dpl_CdGsyzoNy69MpGNDYJoBbLapPFxt, commit fc280140190747c26997933d20721aef425c74f1, URL https://beatstore-cyzx72llo-cdvrs-s-projects.vercel.app.
- Created Neon rollback branch pre-store-growth-production-20261214 (br-ancient-mountain-aig6dt11), with production data and seven-day retention until 21 December 2026 at 18:25 GMT. Rehearsed additive migrations 001–014 on this branch; its original rows remain unchanged, but its schema is now upgraded. It is a preserved data snapshot, not an untouched baseline schema.
- Before production migration, verified 12 beats, 46 BeatFiles, 62 licences, five licence templates, one admin, four contact messages, four orders and four order items; customers, subscribers and wishlist were empty. Orders comprised three PAID and one FAILED, with zero PENDING and no synthetic review beats.
- Applied migrations 001–014 to production br-lingering-fire-ai4srw5f as one atomic transaction. All 37 statements succeeded; the schema contains 23 public tables. Compared ordered MD5 digests of the original columns in all 11 original tables before/after: every digest and row count matched. Existing agreements and licence settings were preserved.
- Production variable names/presence were inspected without disclosing values. Existing production secrets remain separate from Preview. Campaign, basket-reminder and digital-product gates remain absent/off. No test admin, fixture, bucket or credentials were copied into production.
- Added an explicitly invoked read-only Production build preflight. It checks the exact branch/database, live site/auth URLs and Stripe mode, retained catalogue/order counts, no pending or synthetic fixtures, Stripe account/webhook configuration and R2 object metadata. It does not charge, send email, modify credentials or seed data. Normal builds do not invoke it automatically.
- First guarded release build stopped on an unused DOWNLOAD_TOKEN_SECRET requirement. Removed that requirement (the application does not read it). The next build at f7d0491 stopped because the existing production Stripe key resolves to a different account from the CDVRS account used during the rehearsal. No new deployment was assigned to the live domain. Account verification is pending; do not replace live credentials merely to satisfy a guessed account assumption.
- The MP3 commercial-use ambiguity remains unresolved. No licence wording or commercial-use field was changed; the saved production agreement remains authoritative during this release.

- Follow-up guarded build dpl_FaKpayPTkfab2DNWCJsieoKSHH5s at 4e8235f identified the existing production Stripe account as acct_1ToZV8A6nzaGZwAV. Chrome explicitly reported no access to that account and returned to the signed-in CDVRS account acct_1U83Ug69F20Cgwm3. Release is paused pending access to the existing production account or an explicit account-change decision. No production Stripe credentials or webhook settings were changed. Guarded builds failed before deployment; they did not publish new application code.


## Production release completed — 15 December 2026

- The user reaffirmed approval to deploy to the live store. Corrected the release preflight's account assumption: the existing live Stripe connection uses acct_1ToZV8A6nzaGZwAV; the authenticated CDVRS account used for the isolated rehearsal is separate. No production API keys or signing secret were replaced. Chrome still denied dashboard access to the existing account, so its account and endpoint configuration were verified through the already configured Production Stripe API connection on Vercel.
- Verified charges_enabled=true and the enabled destination we_1TopLNA6nzaGZwAVS2n4F7aM pointing exactly to https://beats.cdvrswrld.com/api/webhooks/stripe. Its previous event selection was checkout.session.completed and checkout.session.expired. Added checkout.session.async_payment_succeeded, checkout.session.async_payment_failed and charge.refunded, preserving destination URL, status, API version and existing events. No webhook secret was created, rotated or logged.
- scripts/configure-production-webhook.cjs is explicitly invoked maintenance, guarded to Production, this branch, the existing live account and exact destination. It is idempotent and does not run in normal Preview builds. scripts/build-production-release.sh runs this maintenance, read-only preflight, five email-template tests, Prisma schema diff and Next.js build. The one-time build entry point is supplied as a deployment override rather than changing the normal npm build script.
- One build failed inside the Google font loader with a null extension-match error. Retrying the same source succeeded; no fonts or dependencies were installed on the Mac, and no font redesign or package upgrade was introduced.
- First production deployment dpl_8XPLmesBnJjEcfsdfWBXTs6ACEJV at 68f7bee reached READY and acquired the live domain. Chrome identified two regressions against the previous live app: generic footer social links and legacy Tagged preview licence rows appearing in paid prices/choices for Drive.
- Fixed those regressions in c96b5a477ea59d1d8a2c1227546bc9aae5f35541. Restored the prior CDVLabs YouTube/Instagram/TikTok destinations. A shared case-insensitive licence filter excludes legacy Tagged preview records from homepage/shop/collection/wishlist/similar-beat pricing, paid licence comparisons and product offers, direct agreement pages and checkout admission. The dedicated tagged demo download remains available. No stored licence prices, agreement text, legacy records or historical orders were edited.
- Final production deployment: dpl_V1ySDgq7xmN2agmHPTvAmxaQG9k2, https://beatstore-eullbpcwq-cdvrs-s-projects.vercel.app, source c96b5a477ea59d1d8a2c1227546bc9aae5f35541, state READY. Vercel get_alias confirmed beats.cdvrswrld.com maps to this deployment.
- Final build passed the Production preflight (12 beats, four orders, no synthetic fixtures or pending sessions, live Stripe account/events and R2 metadata reads), all five email-template tests with zero failures, Prisma schema comparison and Next.js production compilation/type validation.
- Chrome on the live domain verified the welcome copy, supplied header/footer logo images loaded, revised footer text, all 12 shop beats, Drive starting at GBP 29.99, the five paid licence choices with no Tagged preview offers, retained demo link and restored social links. A known legacy tagged agreement URL returns 404. The /icon endpoint renders a loaded 64x64 image. /admin redirects to the login screen. No live purchase, legal agreement acceptance, refund or customer email was performed during this production smoke check.
- The attempted phone viewport override did not change Chrome's measured viewport, so a new live phone-width check is not claimed. The earlier successful 375-pixel Preview checks remain the recorded mobile evidence. The override was reset.
- Production marketing-campaign, basket-reminder and digital-product gates remain off; optional bulk sends are not enabled by this deployment. Existing live integrations are retained. The MP3 agreement ambiguity is unchanged and still needs a separate wording/policy decision.
- Rollback remains the original pre-release production deployment dpl_CdGsyzoNy69MpGNDYJoBbLapPFxt. Keep the additive schema when rolling application code back. The preserved-data Neon branch br-ancient-mountain-aig6dt11 expires 21 December 2026 at 18:25 GMT; its schema was upgraded during rehearsal. Reconcile any new orders before any data restore. The added Stripe events can remain enabled during application rollback; the older handler ignores unsupported events.
