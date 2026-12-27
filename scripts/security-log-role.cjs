// Run only against the explicitly selected connection file. Never prints credentials.
const fs=require('fs'),crypto=require('crypto');
const {PrismaClient}=require('@prisma/client');
const input=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const file=process.argv[3];
const role='cdvrs_site_security_writer';
const saved=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;
const password=saved?.password||crypto.randomBytes(36).toString('base64url');
const db=new PrismaClient({datasources:{db:{url:input.DATABASE_URL}},log:[]});
(async()=>{
 const exists=await db.$queryRaw`SELECT rolname FROM pg_roles WHERE rolname=${role}`;
 if(exists.length&&!saved)throw new Error('Existing role requires its original credential file');
 if(!exists.length)await db.$executeRawUnsafe(`CREATE ROLE ${role} LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION`);
 await db.$executeRawUnsafe(`GRANT USAGE ON SCHEMA security_audit TO ${role}`);
 await db.$executeRawUnsafe(`GRANT EXECUTE ON FUNCTION security_audit.record_site_event(text,text,integer) TO ${role}`);
 const url=new URL(input.DATABASE_URL);url.username=role;url.password=password;
 const config={password,SECURITY_LOG_DATABASE_URL:url.href};
 fs.writeFileSync(file,JSON.stringify(config),{mode:0o600});
 const writer=new PrismaClient({datasources:{db:{url:url.href}},log:[]});
 try{
  await writer.$queryRaw`SELECT security_audit.record_site_event('request_rejected','/api/enquiries',403)::text AS recorded`;
  let denied=false;try{await writer.$queryRaw`SELECT count(*) FROM public."Customer"`;}catch{denied=true;}
  if(!denied)throw new Error('Writer must not read customer data');
  console.log('Security writer can append validated site events; customer data access is denied.');
 }finally{await writer.$disconnect();}
})().catch(()=>{console.error('Security writer provisioning failed; credentials withheld.');process.exitCode=1;}).finally(()=>db.$disconnect());
