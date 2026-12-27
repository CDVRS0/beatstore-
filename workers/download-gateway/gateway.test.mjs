import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac,randomBytes,randomUUID } from "node:crypto";
import { handleDownload,verifyTicket,parseRange } from "./gateway.mjs";

const secret=randomBytes(32).toString("base64url");
function signed(overrides={}) {
  const payload=Buffer.from(JSON.stringify({v:1,aud:"cdvlabs-download",id:randomUUID(),key:"beats/test/files/test.bin",fileName:"test.bin",iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+900,...overrides})).toString("base64url");
  return payload+"."+createHmac("sha256",Buffer.from(secret,"base64url")).update(payload).digest("base64url");
}
function fixture({size=1024,infinite=false,recordFailure=false,finishFailure=false}={}) {
  const events=[],pending=[];let reads=0;
  const env={DOWNLOAD_GATEWAY_SECRET:secret,PAID_FILES:{
    head:async()=>({size,etag:"etag-test",httpEtag:'"etag-test"',httpMetadata:{contentType:"application/octet-stream"}}),
    get:async(_key,options)=>{reads++;let remaining=options.range?.length??size;return{body:new ReadableStream({pull(controller){if(!infinite&&remaining===0){controller.close();return;}const amount=Math.min(65536,remaining);controller.enqueue(new Uint8Array(amount));if(!infinite)remaining-=amount;}})}}
  }};
  const deps={makeStream:()=>new TransformStream(),recordEvent:async(_env,ticket,id,phase,detail)=>{if(recordFailure||(finishFailure&&phase==="finished"))throw Error("storage unavailable");events.push({ticket:ticket.id,id,phase,detail});}};
  const ctx={waitUntil:p=>pending.push(p)};
  return{env,deps,events,pending,ctx,reads:()=>reads};
}
test("tickets reject tampering, expiry, long validity, wrong audience and public prefixes",async()=>{
  assert.ok(await verifyTicket(signed(),secret));
  for(const token of [signed()+"x",signed({exp:1}),signed({exp:Math.floor(Date.now()/1000)+901}),signed({aud:"other"}),signed({key:"beats/test/preview/preview.mp3"}),signed({fileName:"bad\r\nheader"})])assert.equal(await verifyTicket(token,secret),null);
  assert.equal(await verifyTicket(signed(),randomBytes(32).toString("base64url")),null);
});
test("single ranges, suffixes, open ends and invalid ranges",()=>{
  assert.deepEqual(parseRange(null,100),{start:0,end:99,length:100,status:200});
  assert.deepEqual(parseRange("bytes=10-19",100),{start:10,end:19,length:10,status:206});
  assert.deepEqual(parseRange("bytes=-10",100),{start:90,end:99,length:10,status:206});
  assert.deepEqual(parseRange("bytes=90-",100),{start:90,end:99,length:10,status:206});
  for(const range of ["bytes=100-","bytes=-0","bytes=9-1","bytes=0-1,5-6","bad","bytes=999999999999999999-"])assert.equal(parseRange(range,100),null);
});
test("unauthorized and HEAD requests never create completion evidence",async()=>{
  const f=fixture();
  assert.equal((await handleDownload(new Request("https://gateway/download?ticket=bad"),f.env,f.ctx,f.deps)).status,403);
  const head=await handleDownload(new Request("https://gateway/download?ticket="+signed(),{method:"HEAD"}),f.env,f.ctx,f.deps);
  assert.equal(head.status,200);assert.equal(f.reads(),0);assert.equal(f.events.length,0);
});
test("full streams and ranges persist separate starts and exact completed byte coverage",async()=>{
  for(const range of [null,"bytes=100-199"]){
    const f=fixture();const r=await handleDownload(new Request("https://gateway/download?ticket="+signed(),{headers:range?{range}:{}}),f.env,f.ctx,f.deps);
    assert.equal(f.events.length,1);assert.equal(f.events[0].detail.outcome,"stream_started");
    const bytes=await r.arrayBuffer();await Promise.all(f.pending);
    assert.equal(bytes.byteLength,range?100:1024);assert.equal(r.status,range?206:200);
    assert.equal(f.events[1].detail.outcome,"stream_finished");assert.equal(f.events[1].detail.bytesStreamed,bytes.byteLength);
    assert.equal(r.headers.get("cache-control"),"private, no-store");
  }
});
test("client cancellation is recorded as interrupted with unknown partial bytes",async()=>{
  const f=fixture({size:1024*1024,infinite:true});const abort=new AbortController();
  const r=await handleDownload(new Request("https://gateway/download?ticket="+signed(),{signal:abort.signal}),f.env,f.ctx,f.deps);
  const reader=r.body.getReader();await reader.read();abort.abort();await reader.cancel();await Promise.all(f.pending);
  assert.equal(f.events[1].detail.outcome,"stream_interrupted");assert.equal(f.events[1].detail.bytesStreamed,null);
});
test("audit-start outage fails before delivery; invalid range does not count as transfer",async()=>{
  const f=fixture({recordFailure:true});const r=await handleDownload(new Request("https://gateway/download?ticket="+signed()),f.env,f.ctx,f.deps);
  assert.equal(r.status,503);assert.equal(f.events.length,0);
  const f2=fixture();assert.equal((await handleDownload(new Request("https://gateway/download?ticket="+signed(),{headers:{range:"bytes=999999-"}}),f2.env,f2.ctx,f2.deps)).status,416);
  assert.equal(f2.events.length,0);
});
test("a missing finish write never becomes a completed record",async()=>{
  const f=fixture({finishFailure:true});const r=await handleDownload(new Request("https://gateway/download?ticket="+signed()),f.env,f.ctx,f.deps);
  await r.arrayBuffer();await Promise.all(f.pending);assert.equal(f.events.length,1);assert.equal(f.events[0].phase,"started");
});
