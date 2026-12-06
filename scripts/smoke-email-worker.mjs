import { Miniflare } from 'miniflare';
import { readFileSync,writeFileSync,unlinkSync } from 'node:fs';
import assert from 'node:assert/strict';
import { randomBytes,createHash } from 'node:crypto';
const origin='https://scroll.test',token=randomBytes(32).toString('base64url'), digest=createHash('sha256').update(token).digest('hex'), path='dist/server/test-harness.mjs';
const teacherToken=randomBytes(32).toString('base64url'), teacherDigest=createHash('sha256').update(teacherToken).digest('hex');
const schema=readFileSync('email-accounts/schema.sql','utf8').split(';').map(s=>s.trim()).filter(Boolean);
const worker=readFileSync('dist/server/index.js','utf8').replace('export default {','const testedWorker = {');
writeFileSync(path,worker+`\nexport default {async fetch(req,env){if (new URL(req.url).pathname==='/__setup'){
for(const s of ${JSON.stringify(schema)})await env.DB.prepare(s).run();
await env.DB.prepare('INSERT INTO scroll_email_tokens VALUES (?,?,?,?)').bind('${digest}','student@example.test','signup',Date.now()+60000).run();
await env.DB.prepare('INSERT INTO scroll_verified_teachers VALUES (?)').bind('teacher@example.test').run();
await env.DB.prepare('INSERT INTO scroll_email_tokens VALUES (?,?,?,?)').bind('${teacherDigest}','teacher@example.test','signup',Date.now()+60000).run();return new Response('ready');} return testedWorker.fetch(req,env);}};`);
const stop=setTimeout(()=>{unlinkSync(path);console.error('Smoke test timed out');process.exit(124)},18000);
const mf=new Miniflare({modules:true,scriptPath:path,compatibilityDate:'2026-05-22',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:'scroll-test-only'},bindings:{SCROLL_ACCOUNT_ORIGIN:origin,SCROLL_SIGNUP_MODE:'open',SCROLL_RATE_SECRET:'x'.repeat(32),SCROLL_MAIL_API_KEY:'unused-test-only',SCROLL_MAIL_FROM:'Demo <mail@example.test>'}});
try{
 await mf.ready;
 async function call(route,body,cookie,method=body?'POST':'GET'){const r=await mf.dispatchFetch(origin+route,{method,headers:{origin,'content-type':'application/json',...(cookie?{cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,payload:await r.text(),headers:r.headers};}
 assert.equal((await call('/__setup')).status,200);
 const home=await call('/');assert.equal(home.status,200);assert.ok(!home.payload.includes('signin-with-chatgpt'));
 assert.equal((await call('/api/inbox')).status,404);
 const password='A local test passphrase';
 const f=await call('/api/scroll-account/finish',{purpose:'signup',token,password});assert.equal(f.status,200,f.payload);
 const l=await call('/api/scroll-account/login',{email:'student@example.test',password});assert.equal(l.status,200,l.payload);
 const c=l.headers.get('set-cookie').split(';')[0];
 assert.deepEqual(JSON.parse((await call('/api/scroll-account/session',null,c)).payload),{signedIn:true,email:'student@example.test',role:'student'});
 const setupCookie=f.headers.get('set-cookie').split(';')[0];
 const profile={grade:11,ageRange:'16-17',graduationYear:new Date().getUTCFullYear()+1,gpa:3.8,careerInterests:['health'],internshipInterests:['summer']};
 const save=await call('/api/scroll-account/profile',profile,setupCookie);assert.equal(save.status,200,save.payload);
 assert.deepEqual(JSON.parse((await call('/api/scroll-account/profile',null,c)).payload),{profile});
 assert.equal((await call('/api/scroll-account/profile')).status,401);
 assert.equal((await call('/api/scroll-account/teacher-drafts',null,c)).status,403);
 const teacher=await call('/api/scroll-account/finish',{purpose:'signup',token:teacherToken,password});
 assert.equal(teacher.status,200,teacher.payload);
 const tc=teacher.headers.get('set-cookie').split(';')[0];
 const code=JSON.parse((await call('/api/scroll-account/teacher-code',{},tc)).payload).code;
 assert.match(code,/^C-[A-F0-9]{20}$/);
 const inquiry=await call('/api/scroll-account/inquiries',{opportunityId:'kaiser-kp-launch-2027',code,message:'Is there a work permit requirement?',shareContext:true},c);
 assert.equal(inquiry.status,201,inquiry.payload);
 const received=JSON.parse((await call('/api/scroll-account/inquiries',null,tc)).payload).inquiries;
 assert.equal(received.length,1);
 assert.deepEqual(received[0].shared,{grade:11,ageRange:'16-17',careerInterests:['health']});
 assert.equal((await call('/api/scroll-account/inquiries',{id:received[0].id},tc,'PATCH')).status,200);
 assert.equal((await call('/api/scroll-account/profile',null,c,'DELETE')).status,200);
 assert.equal((await call('/api/scroll-account/inquiries',{id:received[0].id},c,'DELETE')).status,200);
 console.log('Worker and D1 verified-email signup, returning sign-in, private profile persistence and clearing, approved teacher inbox, review, and withdrawal.');
}finally{clearTimeout(stop);await mf.dispose();unlinkSync(path);}
