// Explicit one-time release maintenance; never invoked by the normal build.
const assert = require('node:assert/strict');
const Stripe = require('stripe');

async function main() {
  assert.equal(process.env.VERCEL_ENV, 'production', 'Production environment required');
  assert.equal(process.env.VERCEL_GIT_COMMIT_REF, 'project-europe/store-growth', 'Unexpected release branch');
  assert.match(process.env.STRIPE_SECRET_KEY || '', /^(sk|rk)_live_/, 'Live Stripe connection required');
  assert.equal(new URL(process.env.NEXT_PUBLIC_SITE_URL).origin, 'https://beats.cdvrswrld.com');
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2024-06-20' });
  const account = await stripe.accounts.retrieve();
  assert.equal(account.id, 'acct_1ToZV8A6nzaGZwAV', 'Unexpected production Stripe account');
  const endpoint = await stripe.webhookEndpoints.retrieve('we_1TopLNA6nzaGZwAVS2n4F7aM');
  assert.equal(endpoint.livemode, true);
  assert.equal(endpoint.status, 'enabled');
  assert.equal(endpoint.url, 'https://beats.cdvrswrld.com/api/webhooks/stripe');
  const required = ['checkout.session.completed', 'checkout.session.expired',
    'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed', 'charge.refunded'];
  const missing = required.filter(event => !endpoint.enabled_events.includes('*') && !endpoint.enabled_events.includes(event));
  console.log('Existing live webhook event selection:', endpoint.id, endpoint.enabled_events.join(','));
  if (missing.length) {
    const updated = await stripe.webhookEndpoints.update(endpoint.id, {
      enabled_events: [...new Set([...endpoint.enabled_events, ...required])],
    });
    assert.equal(updated.url, endpoint.url);
    assert.equal(updated.status, endpoint.status);
    assert.equal(updated.api_version, endpoint.api_version);
    assert.ok(required.every(event => updated.enabled_events.includes('*') || updated.enabled_events.includes(event)));
    console.log('Added live webhook events:', missing.join(','));
  } else {
    console.log('Live webhook event selection already complete; no update needed.');
  }
}

main().catch(() => {
  // Provider errors can include sensitive request details; never log the error object.
  console.error('Production webhook configuration failed; no credentials were logged. Inspect the existing destination before retrying.');
  process.exitCode = 1;
});
