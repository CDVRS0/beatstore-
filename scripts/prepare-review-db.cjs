// Explicit remote rehearsal helper. Never part of the normal application build.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const expectedHost = 'ep-floral-fog-aiojvk3x-pooler.c-4.us-east-1.aws.neon.tech';
if (process.env.VERCEL_ENV !== 'preview' || process.env.VERCEL_GIT_COMMIT_REF !== 'project-europe/store-growth' || new URL(process.env.DATABASE_URL).hostname !== expectedHost) {
  throw new Error('Review setup requires the explicit isolated Preview database.');
}
const prisma = new PrismaClient();
async function main() {
  const migrated = await prisma.$queryRawUnsafe('SELECT to_regclass(\'public."BasketReminder"\') IS NOT NULL AS ready');
  if (!migrated[0].ready) {
    const counts = await Promise.all([prisma.beat.count(), prisma.customer.count(), prisma.order.count(), prisma.admin.count()]);
    if (counts.some(Boolean)) throw new Error('Refusing baseline migrations on a database containing application data.');
    for (const file of fs.readdirSync('prisma/changes').filter(f => /^\d{3}.*\.sql$/.test(f)).sort()) {
      console.log('Review migration:', file);
      execFileSync(process.execPath, ['node_modules/prisma/build/index.js','db','execute','--file','prisma/changes/'+file,'--schema','prisma/schema.prisma'], {stdio:'inherit'});
    }
  }
  const terms='TEST ENVIRONMENT ONLY. Synthetic non-binding test terms; no real music rights conveyed.';
  await prisma.licenseTemplate.upsert({where:{id:'review-template'},update:{},create:{id:'review-template',name:'Review test licence',description:'Synthetic non-binding fixture',defaultPrice:1,fileFormats:['WAV'],agreementText:terms}});
  for (const kind of ['standard','exclusive']) {
    const id='review-'+kind;
    await prisma.beat.upsert({where:{id},update:{},create:{id,slug:id,title:'CDVLABS REVIEW — '+(kind==='standard'?'Standard':'Exclusive'),description:'Synthetic fixture for isolated provider testing. No live audio or real licence.',bpm:100,key:'A Minor',genre:'Test',mood:'Test',tags:['review','synthetic'],status:'PUBLISHED',featured:kind==='standard'}});
    await prisma.license.upsert({where:{id:id+'-license'},update:{},create:{id:id+'-license',beatId:id,templateId:'review-template',name:kind==='standard'?'Review test licence':'Review exclusive test licence',price:1,fileFormats:['WAV'],isExclusive:kind==='exclusive',agreementText:terms}});
    await prisma.beatFile.upsert({where:{id:id+'-file'},update:{},create:{id:id+'-file',beatId:id,kind:'WAV',storageKey:'review-silence.wav',fileName:'review-silence.wav',sizeBytes:16044}});
  }
  await prisma.collectionBeat.upsert({where:{collectionId_beatId:{collectionId:'soul',beatId:'review-standard'}},update:{},create:{collectionId:'soul',beatId:'review-standard'}});
  await prisma.digitalProduct.upsert({where:{slug:'review-download'},update:{},create:{slug:'review-download',name:'CDVLABS REVIEW — Digital file',description:'Synthetic text fixture for isolated fulfilment testing.',price:1,fileKey:'products/review-download-v1.txt',published:true}});
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    if (process.env.ADMIN_PASSWORD.length<24) throw new Error('Review admin password must have at least 24 characters.');
    await prisma.admin.upsert({where:{email:process.env.ADMIN_EMAIL},update:{},create:{id:'review-admin',email:process.env.ADMIN_EMAIL,name:'CDVLABS Review',passwordHash:bcrypt.hashSync(process.env.ADMIN_PASSWORD,12)}});
  }
  console.log('Isolated review fixtures ready; no production data was copied.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1}).finally(()=>prisma.$disconnect());
