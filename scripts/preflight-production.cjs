// Read-only release preflight. Invoked explicitly before a Production build.
const assert = require('node:assert/strict');
const { PrismaClient } = require('@prisma/client');
const Stripe = require('stripe');
const { S3Client, HeadObjectCommand } = require('@aws-sdk/client-s3');
assert.equal(process.env.VERCEL_ENV,'production','Production environment required');
assert.ok(['project-europe/store-growth','codex/licensing-v1-agreements','codex/all-tier-video-permissions'].includes(process.env.VERCEL_GIT_COMMIT_REF),'Unexpected release branch');
assert.match(new URL(process.env.DATABASE_URL).hostname,/^ep-sparkling-grass-aikb1x5e(?:-pooler)?\.[a-z0-9.-]+\.neon\.tech$/,'Unexpected production database');
const prisma = new PrismaClient();
async function main() {
  const required=['NEXTAUTH_SECRET','NEXTAUTH_URL','STRIPE_SECRET_KEY','STRIPE_WEBHOOK_SECRET','NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY','R2_ACCOUNT_ID','R2_ACCESS_KEY_ID','R2_SECRET_ACCESS_KEY','R2_BUCKET_NAME','RESEND_API_KEY','EMAIL_FROM'];
  const missingSettings=required.filter(key=>!process.env[key]?.trim());
  assert.equal(missingSettings.length,0,'Required production integration setting is missing: '+missingSettings.join(', '));
  assert.equal(new URL(process.env.NEXT_PUBLIC_SITE_URL).origin,'https://beats.cdvrswrld.com','Unexpected production site URL');
  assert.equal(new URL(process.env.NEXTAUTH_URL).origin,'https://beats.cdvrswrld.com','Unexpected production auth URL');
  assert.ok(process.env.NEXTAUTH_SECRET.length>=32,'Production auth secret must be at least 32 characters');
  assert.match(process.env.STRIPE_SECRET_KEY,/^(sk|rk)_live_/,'Stripe secret must use live mode');
  assert.match(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,/^pk_live_/,'Stripe public key must use live mode');
  assert.match(process.env.STRIPE_WEBHOOK_SECRET,/^whsec_/,'Stripe signing secret is missing');
  assert.ok(!/review|test/i.test(process.env.R2_BUCKET_NAME),'Test storage is not a production bucket');
  for(const flag of ['MARKETING_CAMPAIGNS_ENABLED','BASKET_REMINDERS_ENABLED','DIGITAL_PRODUCT_CHECKOUT']) {
    assert.notEqual(process.env[flag],'true','Optional campaign, reminder and digital gates remain disabled for this release');
  }
  const [beats,orders,synthetic,pending,file,cover] = await Promise.all([
    prisma.beat.count(),prisma.order.count(),
    prisma.beat.count({where:{id:{in:['review-standard','review-exclusive']}}}),
    prisma.order.count({where:{status:'PENDING'}}),
    prisma.beatFile.findFirst({where:{kind:'MP3',beat:{status:'PUBLISHED'}},select:{storageKey:true}}),
    prisma.beat.findFirst({where:{status:'PUBLISHED',artworkKey:{not:null}},select:{artworkKey:true}}),
  ]);
  assert.ok(beats>=12 && orders>=4,'Original production catalogue/order counts must be retained');
  assert.equal(synthetic,0,'Synthetic fixtures must never be deployed to production');
  assert.equal(pending,0,'Reconcile existing pending checkout sessions before rollout');
  assert.ok(file && cover,'Production artwork and deliverables must exist');
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY,{apiVersion:'2024-06-20'});
  const [account,endpoints] = await Promise.all([stripe.accounts.retrieve(),stripe.webhookEndpoints.list({limit:100})]);
  console.log('Configured production Stripe account:',account.id);
  // Preserve the account already configured for the live store. The account
  // used for the isolated Preview rehearsal is a separate connection.
  assert.equal(account.id,'acct_1ToZV8A6nzaGZwAV','Unexpected production Stripe account');
  console.log('Production Stripe account can accept charges:',account.charges_enabled);
  assert.equal(account.charges_enabled,true,'Production Stripe account cannot accept charges');
  const destination=endpoints.data.find(endpoint=>endpoint.status==='enabled' && endpoint.url.split('?')[0]==='https://beats.cdvrswrld.com/api/webhooks/stripe');
  assert.ok(destination,'An enabled Stripe live webhook must point to the live store');
  const events=['checkout.session.completed','checkout.session.expired','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','charge.refunded'];
  const missingEvents=events.filter(event=>!destination.enabled_events.includes('*')&&!destination.enabled_events.includes(event));
  console.log('Stripe live webhook:',destination.id,'missing required events:',missingEvents.join(',')||'none');
  assert.equal(missingEvents.length,0,'Update the existing live Stripe destination event selection before rollout');
  const r2 = new S3Client({region:'auto',endpoint:`https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials:{accessKeyId:process.env.R2_ACCESS_KEY_ID,secretAccessKey:process.env.R2_SECRET_ACCESS_KEY}});
  const [deliverable,artwork] = await Promise.all([
    r2.send(new HeadObjectCommand({Bucket:process.env.R2_PRIVATE_BUCKET_NAME||process.env.R2_BUCKET_NAME,Key:file.storageKey})),
    r2.send(new HeadObjectCommand({Bucket:process.env.R2_BUCKET_NAME,Key:cover.artworkKey})),
  ]);
  assert.ok(deliverable.ContentLength && artwork.ContentLength,'Production files must be accessible');
  console.log('Production preflight passed:',beats,'beats,',orders,'orders, no synthetic fixtures or pending sessions; Stripe account, callback URLs and R2 metadata reads verified. Optional send/digital gates are off.');
}
main().catch(error=>{
  const safe=String(error.message).replace(/postgres(?:ql)?:\/\/[^\s"']+/g,'[DATABASE REDACTED]').replace(/(?:sk_live_|rk_live_|whsec_|re_)[A-Za-z0-9_-]+/g,'[SECRET REDACTED]');
  console.error('Production preflight failed:',safe);process.exitCode=1;
}).finally(()=>prisma.$disconnect());
