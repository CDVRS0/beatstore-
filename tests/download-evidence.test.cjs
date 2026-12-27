const assert=require('node:assert/strict'),{randomBytes}=require('node:crypto');
let writes=[];
const id=require.resolve('../src/lib/prisma.ts');require.cache[id]={id,filename:id,loaded:true,exports:{prisma:{$executeRaw:async(...args)=>{writes.push(args);return 1;}}}};
const {evidenceDownloadUrl,agreementDigest}=require('../src/lib/download-evidence.ts');
const input={key:'beats/test/files/test.wav',fileName:'Test.wav',fileId:'file',orderId:'order',orderNumber:'TEST-1',orderItemId:'item',context:{immediateAccessAt:new Date().toISOString(),termsVersion:'1.0'}};
(async()=>{
 process.env.DOWNLOAD_EVIDENCE_ENABLED='false';assert.equal(await evidenceDownloadUrl(input),null);assert.equal(writes.length,0);
 process.env.DOWNLOAD_EVIDENCE_ENABLED='true';delete process.env.DOWNLOAD_GATEWAY_SECRET;await assert.rejects(evidenceDownloadUrl(input));assert.equal(writes.length,0);
 process.env.DOWNLOAD_GATEWAY_SECRET=randomBytes(32).toString('base64url');process.env.DOWNLOAD_GATEWAY_URL='https://gateway.example';
 const result=new URL(await evidenceDownloadUrl(input));assert.equal(result.pathname,'/download');assert.equal(writes.length,1);
 const {verifyTicket}=await import('../workers/download-gateway/gateway.mjs');
 const ticket=await verifyTicket(result.searchParams.get('ticket'),process.env.DOWNLOAD_GATEWAY_SECRET);
 assert.equal(ticket.key,input.key);assert.equal(ticket.fileName,input.fileName);assert.equal(ticket.exp-ticket.iat,900);assert.equal(ticket.id,writes[0][1]);
 assert.equal(agreementDigest('same'),agreementDigest('same'));assert.notEqual(agreementDigest('same'),agreementDigest('changed'));
 console.log('Passed disabled rollout, fail-closed configuration, immutable ticket issuance, expiry and gateway signature interoperability checks.');
})().catch(e=>{console.error(e);process.exitCode=1});
