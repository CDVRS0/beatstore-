const fs=require('fs'),{spawnSync}=require('child_process');
const file=process.env.SECURITY_TEST_ENV_FILE;
if(!file){console.error('Set SECURITY_TEST_ENV_FILE to the isolated database JSON configuration; start the test server first.');process.exit(1);}
const env={...process.env,...JSON.parse(fs.readFileSync(file,'utf8')),SECURITY_LOGGING_ENABLED:'true',NEXTAUTH_SECRET:'security-test-only-do-not-use-in-production'};
const result=spawnSync(process.execPath,['--import','tsx','--test','tests/security.test.ts'],{env,stdio:'inherit'});
process.exit(result.status??1);
