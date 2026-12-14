// Read-only assertions for the hosted synthetic provider rehearsal.
const assert = require('node:assert/strict');
const { PrismaClient } = require('@prisma/client');
if (process.env.VERCEL_ENV !== 'preview' || process.env.VERCEL_GIT_COMMIT_REF !== 'project-europe/store-growth' ||
    new URL(process.env.DATABASE_URL).hostname !== 'ep-floral-fog-aiojvk3x-pooler.c-4.us-east-1.aws.neon.tech') {
  throw new Error('Provider verification requires the explicit isolated Preview database.');
}
const prisma = new PrismaClient();
async function main() {
  const rows = await prisma.order.findMany({include:{items:true,basketReminder:true}});
  const get = number => { const row=rows.find(row=>row.orderNumber===number); assert.ok(row,number+' exists'); return row; };
  assert.equal(rows.length,4,'Exactly four synthetic beat orders; no duplicate orders');
  const standard=get('CDVRS-261214-X92BE'), exclusive=get('CDVRS-261214-SS7M8');
  assert.equal(standard.status,'REFUNDED');
  assert.equal(Number(standard.refundedAmount),1);
  assert.equal(standard.paidAt.getTime(),1797250356*1000,'Original signed payment timestamp retained after replay');
  assert.equal(standard.items[0].downloadCount,1);
  assert.equal(exclusive.status,'PAID');
  assert.equal(Number(exclusive.refundedAmount),0);
  assert.ok(exclusive.paidAt && exclusive.receiptAcceptedAt);
  assert.ok(exclusive.items[0].downloadExpiresAt.getTime() >= exclusive.receiptAttemptedAt.getTime()+7*86400000,
    'Receipt recovery renewed the seven-day link');
  for (const row of [standard,exclusive]) {
    assert.equal(Number(row.processingFee),0.23);
    assert.ok(row.reconciledAt && row.artistLegalName);
    assert.match(row.items[0].agreementText,/Synthetic non-binding test terms/);
  }
  assert.equal((await prisma.beat.findUnique({where:{id:'review-exclusive'}})).exclusiveSold,true);
  const opted=get('CDVRS-261214-GNXP1'), notOpted=get('CDVRS-261214-I5AO1');
  assert.equal(opted.status,'FAILED');
  assert.ok(opted.basketReminder?.claimedAt && opted.basketReminder?.sentAt);
  assert.equal(notOpted.status,'FAILED');
  assert.equal(notOpted.basketReminder,null,'No consent means no reminder record');
  assert.equal(await prisma.basketReminder.count(),1);
  const digital=await prisma.digitalProductOrder.findMany();
  assert.equal(digital.length,1);
  assert.equal(digital[0].status,'PAID');
  assert.equal(Number(digital[0].total),1);
  assert.equal(digital[0].fileKey,'products/review-download-v1.txt');
  const deliveries=await prisma.campaignDelivery.findMany({where:{campaign:'new-beats'}});
  assert.equal(deliveries.length,1,'Repeated batch did not duplicate delivery');
  assert.equal(deliveries[0].status,'delivered');
  assert.equal(await prisma.newsletterSubscriber.count({where:{consentAt:{not:null},unsubscribedAt:null}}),1);
  assert.equal(await prisma.verifiedRevenue.count({where:{reference:'CDVLABS-SYNTHETIC-REVIEW-20261214'}}),1);
  assert.equal(await prisma.admin.count(),1);
  console.log('Provider rehearsal database assertions passed: paid/refunded orders, immutable payment timestamp, saved contracts, exclusive sale, receipt renewal, reminder consent, digital order, campaign delivery and revenue deduplication.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1}).finally(()=>prisma.$disconnect());
