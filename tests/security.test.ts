import bcrypt from "bcryptjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { NextRequest } from "next/server";
import { readBoundedBody, RequestError, secureRoute } from "../src/lib/http-security";
const base = process.env.SECURITY_TEST_URL || "http://localhost:3120";
const post = (path: string, body: string, origin = base, type = "application/json") => fetch(base + path, { method: "POST", headers: { origin, "content-type": type }, body, redirect: "manual" });

test("stream bounds count actual UTF-8 bytes and reject invalid encoding", async () => {
 await assert.rejects(readBoundedBody(new Request(base,{method:"POST",body:"🔥".repeat(3000)}),4096), (e: unknown)=>e instanceof RequestError && e.status===413);
 await assert.rejects(readBoundedBody(new Request(base,{method:"POST",body:new Uint8Array([255])}),4096), (e: unknown)=>e instanceof RequestError && e.status===400);
});
test("same-origin and body guards run before a handler",async()=>{
 let called=false;const handler=secureRoute(async()=>{called=true;return Response.json({ok:true});},{scope:"/api/test",maxBytes:10});
 const req=(body:string,origin:string)=>new NextRequest(base,{method:"POST",headers:{origin,"content-type":"application/json"},body});
 assert.equal((await handler(req("{}","https://other.example"),undefined)).status,403);
 assert.equal((await handler(req('"'+"x".repeat(20)+'"',base),undefined)).status,413);
 assert.equal(called,false);
});
test("production pages and API errors include security headers", async()=>{
 for(const path of ["/","/shop","/contact","/account/login","/api/checkout/options","/security-test-missing"]){
  const r=await fetch(base+path);assert.ok([200,404].includes(r.status),path);
  for(const h of ["content-security-policy","strict-transport-security","x-frame-options","x-content-type-options","referrer-policy","permissions-policy"])assert.ok(r.headers.get(h),`${path}: ${h}`);
  assert.equal(r.headers.get("x-frame-options"),"DENY");assert.equal(r.headers.get("x-powered-by"),null);
  assert.ok(!r.headers.get("content-security-policy")!.includes("unsafe-eval"));
 }
});
test("admin pages and operations reject anonymous access",async()=>{
 const page=await fetch(base+"/admin/security",{redirect:"manual"});assert.equal(page.status,307);assert.equal(new URL(page.headers.get("location")!,base).pathname,"/admin/login");
 for(const path of ["/api/beats","/api/admin/analytics"]){assert.equal((await fetch(base+path)).status,401,path);}
 assert.equal((await post("/api/upload",'{}')).status,401);
});
test("checkout, registration and contact reject cross-origin, malformed and oversized requests",async()=>{
 assert.equal((await post("/api/checkout","{}","https://other.example")).status,403);
 assert.equal((await post("/api/checkout","{" )).status,400);
 assert.equal((await post("/api/checkout","x".repeat(16385))).status,413);
 assert.equal((await post("/api/contact","{}",base,"application/json-evil")).status,415);
 for(const value of [null,[],{email:[],password:{}},{name:"Test",email:"bad",password:"short"},{name:"Test",email:"test@example.invalid",password:"🔥".repeat(20)}]){
  assert.equal((await post("/api/customer-auth/register",JSON.stringify(value))).status,400);
 }
});
test("Stripe webhook requires a signature and bounds the raw payload",async()=>{
 assert.equal((await post("/api/webhooks/stripe","{}","https://stripe.example")).status,400);
 const bad=await fetch(base+"/api/webhooks/stripe",{method:"POST",headers:{"stripe-signature":"t=1,v1=invalid","content-type":"application/json"},body:"{}"});
 assert.equal(bad.status,400);assert.equal((await bad.json()).error,"Invalid signature");
 assert.equal((await post("/api/webhooks/stripe","x".repeat(1048577))).status,413);
});
test("download tokens are neither reflected into referrers nor cached",async()=>{
 for(const path of ["/api/downloads/security-test-invalid","/api/order-documents/security-test-invalid","/api/products/download/security-test-invalid"]){
  const r=await fetch(base+path);assert.equal(r.status,404,path);assert.equal(r.headers.get("referrer-policy"),"no-referrer");assert.match(r.headers.get("cache-control")!,/no-store/);
 }
});
test("shared throttling and durable redacted security events work on the isolated branch",async()=>{
 const env={DATABASE_URL:process.env.DATABASE_URL!};
 const {limitRequest}=await import("../src/lib/request-limit");
 const request=new Request(base);const identity="security-fixture-"+randomUUID();
 assert.equal(await limitRequest(request,"security-fixture",identity,2,1),null);
 assert.equal(await limitRequest(request,"security-fixture",identity,2,1),null);
 assert.equal((await limitRequest(request,"security-fixture",identity,2,1))?.status,429);
 const db=new PrismaClient({datasources:{db:{url:env.DATABASE_URL}},log:[]});
 try{
  const rows=await db.$queryRaw<Array<{app:string;event:string;scope:string;status:number}>>`SELECT app,event,scope,status FROM security_audit.events ORDER BY sequence_id DESC LIMIT 50`;
  assert.ok(rows.some(r=>r.event==="request_rejected"));assert.ok(rows.some(r=>r.event==="webhook_signature_rejected"));
  assert.ok(rows.every(r=>!r.scope.includes("security-test-invalid")&&!r.scope.includes("@")));
  const count=await db.$queryRaw<Array<{n:bigint}>>`SELECT count(*) AS n FROM security_audit.events`;assert.ok(Number(count[0].n)<=10000);
 }finally{await db.$disconnect();}
});

test("admin/customer sign-in works, roles stay separate and login attempts are throttled",async()=>{
 const db=new PrismaClient({datasources:{db:{url:process.env.DATABASE_URL!}},log:[]});
 const email=`security-${randomUUID()}@example.invalid`, password="Test-only-security-password-2026";
 const hash=await bcrypt.hash(password,12);
 const admin=await db.admin.create({data:{email,name:"Security test fixture",passwordHash:hash}});
 const customer=await db.customer.create({data:{email,name:"Security test fixture",passwordHash:hash}});
 async function signIn(provider:string, secret=password){
  const jar=new Map<string,string>();
  const add=(r:Response)=>{for(const cookie of r.headers.getSetCookie()){const pair=cookie.split(";")[0];const i=pair.indexOf("=");jar.set(pair.slice(0,i),pair.slice(i+1));}};
  const csrf=await fetch(base+"/api/auth/csrf");assert.equal(csrf.status,200);add(csrf);
  const {csrfToken}=await csrf.json();
  const login=await fetch(base+`/api/auth/callback/${provider}`,{method:"POST",headers:{origin:base,"content-type":"application/x-www-form-urlencoded",cookie:[...jar].map(([k,v])=>`${k}=${v}`).join("; ")},body:new URLSearchParams({csrfToken,email,password:secret,json:"true",callbackUrl:base+"/account"}),redirect:"manual"});
  assert.equal(login.status,200,await login.clone().text());add(login);
  const body=await login.json();assert.ok(!body.url?.includes("error="),body.url);
  return [...jar].map(([k,v])=>`${k}=${v}`).join("; ");
 }
 try{
  const adminCookie=await signIn("admin");
  const audit=await fetch(base+"/admin/security",{headers:{cookie:adminCookie},redirect:"manual"});assert.equal(audit.status,200);assert.match(await audit.text(),/Security events/);
  const customerCookie=await signIn("customer");
  assert.equal((await fetch(base+"/admin/security",{headers:{cookie:customerCookie},redirect:"manual"})).status,307);
  assert.equal((await fetch(base+"/api/beats",{headers:{cookie:customerCookie}})).status,401);
  const next=randomUUID();
  const change=(cookie:string,current:string,confirm=next)=>fetch(base+"/api/admin/password",{
    method:"POST",headers:{cookie,origin:base,"content-type":"application/json"},
    body:JSON.stringify({current,password:next,confirm}),
  });
  assert.equal((await change(customerCookie,password)).status,401);
  assert.equal((await change(adminCookie,password,"mismatch")).status,400);
  assert.equal((await change(adminCookie,"incorrect")).status,403);
  assert.equal((await change(adminCookie,password)).status,200);
  assert.equal((await fetch(base+"/api/beats",{headers:{cookie:adminCookie}})).status,401);
  const newCookie=await signIn("admin",next);
  assert.equal((await fetch(base+"/admin/settings",{headers:{cookie:newCookie},redirect:"manual"})).status,200);
  const {authOptions}=await import("../src/lib/auth");
  const provider=authOptions.providers.find(p=>(p as any).options?.id==="admin") as any;
  const request={headers:{"x-vercel-forwarded-for":"192.0.2.242"}};
  for(let n=0;n<11;n++)assert.equal(await provider.options.authorize({email,password:"wrong"},request),null);
  assert.equal(await provider.options.authorize({email,password:next},request),null,"correct password remains throttled after repeated failures");
 }finally{
  await db.admin.delete({where:{id:admin.id}});await db.customer.delete({where:{id:customer.id}});await db.$disconnect();
 }
});
