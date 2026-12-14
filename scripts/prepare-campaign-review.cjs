// Explicit one-off setup for the isolated hosted campaign rehearsal.
const { execFileSync } = require('node:child_process');
const { PrismaClient } = require('@prisma/client');
if (process.env.VERCEL_ENV !== 'preview' || process.env.VERCEL_GIT_COMMIT_REF !== 'project-europe/store-growth' ||
    new URL(process.env.DATABASE_URL).hostname !== 'ep-floral-fog-aiojvk3x-pooler.c-4.us-east-1.aws.neon.tech') {
  throw new Error('Campaign setup requires the explicit isolated Preview database.');
}
const prisma = new PrismaClient();
async function main() {
  const columns=await prisma.$queryRawUnsafe('SELECT 1 FROM information_schema.columns WHERE table_schema=\'public\' AND table_name=\'CampaignDraft\' AND column_name=\'presentation\'');
  if (!columns.length) {
    execFileSync(process.execPath,['node_modules/prisma/build/index.js','db','execute','--file','prisma/changes/014-branded-campaigns.sql','--schema','prisma/schema.prisma'],{stdio:'inherit'});
    console.log('Review migration 014 applied; existing newsletter approvals require review.');
  }
  await prisma.beat.update({where:{id:'review-standard'},data:{artworkKey:'brand/cdvrs-logo.png'}});
  console.log('Isolated campaign review artwork attached.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1}).finally(()=>prisma.$disconnect());
