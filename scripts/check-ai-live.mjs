// This file does not run from smoke/CI. Explicit opt-in required for external paid calls.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
const args=process.argv.slice(2);
if(!args.includes('--allow-paid')||!args.includes('--image')) throw Error('Usage: node scripts/check-ai-live.mjs --allow-paid --image PATH [--video]');
const file=args[args.indexOf('--image')+1];
const bytes=readFileSync(file);
assert.ok(bytes.length>0&&bytes.length<=8*1024*1024,'Use an image up to 8 MiB');
const mime=bytes[0]===255&&bytes[1]===216?'image/jpeg':bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'image/png':null;
assert.ok(mime,'Use JPEG or PNG');
const base=process.env.FUEL_BASE_URL??'http://127.0.0.1:3001';
assert.match(base,/^http:\/\/(127\.0\.0\.1|localhost):\d+$/,'Use the local Fuel server');
if(existsSync('apps/web/.env'))process.loadEnvFile('apps/web/.env');
const require=createRequire(resolve('apps/web/package.json'));
const {PrismaClient}=require('@prisma/client');const {PrismaPg}=require('@prisma/adapter-pg');const argon2=require('argon2');
const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
let user;const checks=[];
try {
 const password=randomBytes(24).toString('base64url');
 user=await db.user.create({data:{email:`ai-check-${randomBytes(12).toString('hex')}@integration.invalid`,name:'Temporary AI check',passwordHash:await argon2.hash(password)}});
 const login=await fetch(base+'/api/v1/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:user.email,password}),signal:AbortSignal.timeout(15000)});
 assert.equal(login.status,200,'Local login failed');const token=(await login.json()).data.token;
 for(const count of args.includes('--video')?[1,3]:[1]) {
  const form=new FormData();for(let i=0;i<count;i++)form.append(count===1?'image':'frames',new Blob([bytes],{type:mime}),'food.jpg');
  const started=Date.now();
  const response=await fetch(base+'/api/v1/ai/estimate',{method:'POST',headers:{authorization:'Bearer '+token},body:form,signal:AbortSignal.timeout(60000)});
  const body=await response.json();
  checks.push({frames:count,status:response.status,elapsedMs:Date.now()-started,items:body.data?.items?.length??0,error:body.error??null});
  assert.equal(response.status,200,'AI failed: '+JSON.stringify(checks.at(-1)));
  assert.ok(body.data.items.length&&body.data.items.every(x=>typeof x.id==='string'&&['matched','manual'].includes(x.status)));
 }
 assert.equal(await db.foodLog.count({where:{userId:user.id}}),0);
 console.log(JSON.stringify({result:'PASS',maxProviderCalls:args.includes('--video')?4:1,diaryWrites:0,checks},null,2));
} finally {
 if(user){await db.user.delete({where:{id:user.id}});await db.aiDailyUsage.deleteMany({where:{scope:'user:'+user.id}});}
 await db.$disconnect();
}
