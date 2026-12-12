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

The repository previously used `prisma db push` and has no deployed Prisma migration history in source. The scripts under `prisma/changes/` deliberately use an additive SQL upgrade from that baseline. For an isolated database, create the original schema first. For existing deployments, take a backup, compare the deployed schema to the prior revision, and rehearse on an isolated copy. Apply 001 through 012 in order once using the database operator’s SQL client. Record each applied script in the deployment notes. Run Prisma schema diff after migration and before deploying the new application. Apply the scripts before switching traffic to this revision. Keep all original database and integration environment variables. Verify that the deployment sets a strong `NEXTAUTH_SECRET`. The application only supplies its development fallback outside production.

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
