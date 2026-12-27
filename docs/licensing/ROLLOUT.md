# Licensing version 1.0 rollout

This change implements the supplied licensing summary and the Standard terms plus five tier agreements. The original agreements PDF is preserved in `public/licensing/v1.0/agreements.pdf`; individual PDFs are page extracts from that file. The summary is available only through the authenticated admin route and in this directory.

## Deploy in this order

1. Back up the production database and retain an export of existing order/licence records. Pause checkout during rollout.
2. Install dependencies (`npm ci`) and apply the additive schema changes (`npm run db:push`) using the intended database connection. This repository uses Prisma schema push rather than a migration history; inspect the proposed diff and do not accept data-loss changes.
3. Run `npm run licensing:update` once. It snapshots the agreement text and file formats currently attached to older orders, then sets the five named templates and future beat offers to the new terms and checklist prices (£29.99, £44.99, £59.99, £99.99). It overwrites per-beat price overrides for those named tiers. Exclusive has a zero internal placeholder price and cannot be purchased online; no zero-price offer is shown to customers.
4. Deploy the build. Ensure `DATABASE_URL`, Stripe, R2 and Resend are configured. Enable `checkout.session.completed`, `checkout.session.async_payment_succeeded` and `checkout.session.expired` on the Stripe webhook. Email failures return 500 for Stripe retry, with a stable Resend idempotency key. Watch failed deliveries in production.
5. Test a purchase in Stripe test mode, confirm the customer PDF attachments and download access, then resume checkout. Existing carts with changed prices are rejected and must be reselected.

Existing orders that never had a historical snapshot can only be archived from the licence currently linked to them. This cannot reconstruct older terms that were already overwritten before this rollout. No age confirmation or cancellation consent is invented for historical orders.

## Customer behaviour

- `/licensing` contains the full Standard terms and every tier, plus source PDF downloads. The web Standard terms resolves the supplied privacy placeholder to `/privacy`. Order PDFs fill the order number, buyer name, beat title and effective date directly into the agreement body as well as the confirmation page. The original agreement snapshot is retained unchanged.
- Every beat page links all agreements and explains credit, publishing, recording income, live shows, perpetual duration and upgrades. Exclusive enquiries name the beat on the contact form. Exclusive signing and payment remain a manual process; payment webhooks do not start exclusivity.
- Checkout requires legal name and separate unticked confirmations for Standard terms plus selected licences, immediate download consent and age 18+. The server checks each assertion, the terms version, item/beat pairing, current price, publication status and exclusivity. It stores exact agreement and file-format snapshots.
- Checkout also offers an optional new song title for each beat. It is saved on the order item and filled into the emailed and downloadable split sheet, alongside the buyer, beat, tier, purchase date and terms version. The nullable `OrderItem.newSongTitle` column must be applied before deploying this build; existing orders remain valid with no title.
- Paid receipts contain personalised licence PDFs and split sheets. Signed split sheets are returned by email; signing, co-writer details, society numbers and registrations remain manual.
- The file download route checks payment, consent and snapshotted entitlements. Starting a file download records the first access time. Original file links expire after seven days. Licence documents remain retrievable using the buyer's private order token.
- Google Analytics loads only after opt-in. Essential login/cart functions are unaffected. The supplied summary stays in `/admin/licensing-checklist`, rather than exposing internal pricing rationale on the storefront.

## Owner checks before launch

The admin checklist tracks the manual items: confirm contracting identity and service address; obtain the legal review named in the source; check PRS/MCPS membership, composition registrations and sample clearance; manage Content ID claims; confirm UK/overseas VAT treatment with an accountant; review privacy retention and transfer wording against actual provider arrangements. These business facts are not established by code.

For exclusives, disclose earlier licences, agree any variations and fee, obtain both signatures and payment, then mark Exclusive Sold in admin. Keep signed copies and manage the 9-month reminder and 12-month release deadline.

## Verification

Run `npm run test:licensing`, `npx tsc --noEmit`, `npx prisma validate` and `npm run build`. The licensing checks mock Stripe, email and database boundaries and exercise rejection, snapshot and receipt behaviour without sending messages or processing payments. Hosted Stripe test-mode checkout, database recording and real receipt delivery have also passed; see `SERVICE-TEST-RESULTS.md`. Confirm the intended production configuration and actual audio delivery separately before launch.

### Privacy and analytics browser test

Start an isolated test instance with `NEXT_PUBLIC_GA_ID=G-CONSENTTEST npm run dev -- --port 3101`. Then run `TEST_BASE_URL=http://127.0.0.1:3101 npm run test:privacy`. Install a Playwright Chromium browser first (`npx playwright install chromium`), or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to an existing Chromium executable. The test intercepts the Google tag and collection endpoints; it sends no analytics to Google and makes no purchase. It checks consent before/after opt-in, decline persistence, withdrawal, analytics-cookie removal, essential-cookie preservation, privacy notice contents/links and unchecked checkout confirmations. It does not establish that the business follows the notice or replace a real payment/email integration test.

## Updated agreement pack and artist address

The December 27 replacement ZIP contains six DOCX agreements; the described seventh privacy-notice file is absent. The store privacy page uses the supplied 6-year order/licence and 12-month unsuccessful-enquiry retention wording, UK GDPR rights, controller address and confirmed Stripe/Vercel/Neon/Resend providers. The separate main website notice still needs its corresponding update in that site's repository.

Apply nullable Order.customerAddress before deploying. New checkouts require the artist postal address and include it in the licence PDF, including the agreement body; historical orders explicitly show when no address was recorded. The supplied agreement text still labels itself 1.0; preserve existing order snapshots when updating catalogue templates. Replacement download PDFs are under public/licensing/updated.

Admin > Beats > Edit provides per-tier price inputs, including Exclusive. This records a catalogue price; the public Exclusive action remains Enquire. There is no buyer-specific negotiated-price invoice/payment-link flow or automatic exclusive signing. Agree the fee and obtain both signatures manually before marking the beat sold.
