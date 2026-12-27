const fs=require('fs'),crypto=require('crypto'),{spawn}=require('child_process');
const test=JSON.parse(fs.readFileSync(process.env.SECURITY_TEST_ENV_FILE || process.argv[2],'utf8'));
const authFile=require('path').join(require('os').tmpdir(),'cdvrs-security-local-secret');
if(!fs.existsSync(authFile))fs.writeFileSync(authFile,crypto.randomBytes(32).toString('hex'),{mode:0o600});
const env={...process.env,...test,NEXTAUTH_URL:'http://localhost:3120',NEXT_PUBLIC_SITE_URL:'http://localhost:3120',NEXTAUTH_SECRET:fs.readFileSync(authFile,'utf8'),SECURITY_LOGGING_ENABLED:'true',STRIPE_SECRET_KEY:'sk_test_security_placeholder',STRIPE_WEBHOOK_SECRET:'whsec_security_test_only'};
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','--port','3120'],{env,stdio:'inherit'});
process.on('SIGINT',()=>child.kill('SIGINT'));child.on('exit',code=>process.exit(code||0));
