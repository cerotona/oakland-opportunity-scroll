import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import { accountAPI } from '../email-accounts/auth.mjs';
const origin='https://example.test';
const hash=value=>createHash('sha256').update(value).digest('hex');
const now=Date.parse('2026-12-06T22:00:00Z');
function fixture(){
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec('PRAGMA foreign_keys=ON;'+readFileSync(new URL('../email-accounts/schema.sql',import.meta.url),'utf8'));
 const prepare=sql=>({bind:(...args)=>({
  first:async()=>sqlite.prepare(sql.replace(/\?[12]/g,'?')).get(...args),
  all:async()=>({results:sqlite.prepare(sql).all(...args)}),
  run:async()=>({meta:sqlite.prepare(sql).run(...args)}),
 })});
 const DB={prepare,async batch(list){sqlite.exec('BEGIN');try{const rows=[];for(const q of list)rows.push(await q.run());sqlite.exec('COMMIT');return rows;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
 const env={DB,SCROLL_ACCOUNT_ORIGIN:origin,SCROLL_SIGNUP_MODE:'open',SCROLL_RATE_SECRET:'a'.repeat(32),SCROLL_MAIL_API_KEY:'test-only',SCROLL_MAIL_FROM:'Demo <mail@example.test>'};
 const mails=[], deliver=async(_env,mail)=>{mails.push(mail);};
 function call(path,body,{time=now,site=origin,cookie,method=body?'POST':'GET',settings=env}={}){
  return accountAPI(new Request(origin+'/api/scroll-account/'+path,{
   method,
   headers:{origin:site,'content-type':'application/json',...(cookie?{cookie}:{})},
   ...(body?{body:JSON.stringify(body)}:{}),
  }),settings,{now:time,deliver,isOpen:(id,at)=>id==='kaiser-kp-launch-2027'&&at<Date.parse('2027-01-09')});
 }
 return {sqlite,env,mails,call};
}
const email='student@example.test', password='a memorable long passphrase', nextPassword='a different long passphrase';
const params=m=>new URLSearchParams(new URL(m.link).hash.slice(1));
test('verified signup, persistent login, reset, and logout',async()=>{
 const {call,mails,sqlite}=fixture();
 assert.equal((await call('start',{purpose:'signup',email})).status,200);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM scroll_accounts').get().n,0);
 assert.equal(mails.length,1);
 const signup=params(mails[0]).get('signup');
 assert.equal(sqlite.prepare('SELECT token_hash h FROM scroll_email_tokens').get().h,hash(signup));
 assert.equal((await call('finish',{purpose:'signup',token:signup,password})).status,200);
 assert.equal((await call('finish',{purpose:'signup',token:signup,password})).status,400);
 const stored=sqlite.prepare('SELECT password_hash h FROM scroll_accounts').get().h;
 assert.match(stored,/^pbkdf2-sha256:600000:[a-f0-9]{32}:[a-f0-9]{64}$/);
 assert.ok(!stored.includes(password));
 const login=await call('login',{email,password});
 assert.equal(login.status,200);
 const set=login.headers.get('set-cookie');
 assert.match(set,/Secure; HttpOnly; SameSite=Lax/);
 const cookie=set.split(';')[0];
 assert.ok(sqlite.prepare('SELECT 1 FROM scroll_sessions WHERE token_hash=?').get(hash(cookie.split('=')[1])));
 assert.deepEqual(await (await call('session',null,{cookie,time:now+60_000})).json(),{signedIn:true,email,role:'student'});
 await call('start',{purpose:'reset',email});
 const reset=params(mails[1]).get('reset');
 assert.equal((await call('finish',{purpose:'reset',token:reset,password:nextPassword})).status,200);
 assert.deepEqual(await (await call('session',null,{cookie})).json(),{signedIn:false});
 assert.equal((await call('login',{email,password})).status,401);
 const login2=await call('login',{email,password:nextPassword});
 const cookie2=login2.headers.get('set-cookie').split(';')[0];
 const logout=await call('logout',{}, {cookie:cookie2});
 assert.match(logout.headers.get('set-cookie'),/Max-Age=0/);
 assert.deepEqual(await (await call('session',null,{cookie:cookie2})).json(),{signedIn:false});
});
test('rejects foreign origins, expired tokens, and incomplete hosting configuration',async()=>{
 const {call,env,mails}=fixture();
 assert.equal((await call('start',{purpose:'signup',email},{site:'https://example.org'})).status,403);
 assert.equal(mails.length,0);
 assert.equal((await call('start',{purpose:'signup',email},{settings:{...env,SCROLL_MAIL_API_KEY:''}})).status,503);
 assert.equal((await call('start',{purpose:'signup',email})).status,200);
 assert.equal((await call('finish',{purpose:'signup',token:params(mails[0]).get('signup'),password},{time:now+30*60*1000})).status,400);
});
test('limits messages to an address without disclosing account existence',async()=>{
 const {call,mails}=fixture();
 const one=await (await call('start',{purpose:'reset',email})).json();
 const two=await (await call('start',{purpose:'signup',email})).json();
 assert.deepEqual(one,two);
 for(let n=0;n<7;n++)await call('start',{purpose:'signup',email});
 assert.ok(mails.length<=4);
});
async function createUser(f,address,role){
 await f.call('start',{purpose:'signup',email:address,role});
 const message=f.mails.find(m=>m.email===address);
 assert.ok(message);
 const res=await f.call('finish',{purpose:'signup',token:params(message).get('signup'),password});
 assert.equal(res.status,200);
 assert.deepEqual(await res.json(),{ok:true,signedIn:true,email:address,role});
 return res.headers.get('set-cookie').split(';')[0];
}
test('verified student can skip, save, edit and clear a private profile, and another account cannot see it',async()=>{
 const f=fixture(),cookie=await createUser(f,email,'student');
 const other=await createUser(f,'other@example.test','student');
 const profile={grade:11,ageRange:'16-17',graduationYear:2028,gpa:3.85,careerInterests:['health','technology'],internshipInterests:['paid','summer']};
 assert.deepEqual(await (await f.call('profile',null,{cookie})).json(),{profile:null});
 assert.equal((await f.call('profile',profile)).status,401);
 assert.equal((await f.call('profile',profile,{cookie,site:'https://example.org'})).status,403);
 for(const patch of [{gpa:6},{gpa:3.14159},{gpa:'4'},{ageRange:'under13'},{graduationYear:3000},{age:16},{accountId:'other'},{careerInterests:['health','health']}])assert.equal((await f.call('profile',{...profile,...patch},{cookie})).status,400);
 const save=await f.call('profile',profile,{cookie});assert.equal(save.status,200);
 assert.equal(save.headers.get('cache-control'),'no-store');
 assert.deepEqual(await save.json(),{profile});
 assert.deepEqual(await (await f.call('profile',null,{cookie:other})).json(),{profile:null});
 const login=await f.call('login',{email,password,role:'student'});
 const newCookie=login.headers.get('set-cookie').split(';')[0];
 assert.deepEqual(await (await f.call('profile',null,{cookie:newCookie})).json(),{profile});
 assert.equal((await f.call('profile',{...profile,gpa:null},{cookie:newCookie})).status,200);
 assert.equal((await (await f.call('profile',null,{cookie})).json()).profile.gpa,null);
 assert.equal((await f.call('profile',null,{method:'DELETE',cookie})).status,200);
 assert.deepEqual(await (await f.call('profile',null,{cookie})).json(),{profile:null});
 assert.equal((await f.call('profile',null,{cookie,time:now+8*864e5})).status,401);
});
test('teacher access is approved server-side; drafts are private and there is no teacher GPA access',async()=>{
 const f=fixture(),school='teacher@example.test',otherSchool='other-teacher@example.test';
 await f.call('start',{purpose:'signup',email:school,role:'teacher'});
 assert.equal(f.mails.length,0);
 f.sqlite.prepare('INSERT INTO scroll_verified_teachers(email) VALUES (?),(?)').run(school,otherSchool);
 const teacher=await createUser(f,school,'teacher'),other=await createUser(f,otherSchool,'teacher');
 const student=await createUser(f,email,'student');
 assert.equal((await f.call('login',{email,password,role:'teacher'})).status,403);
 assert.equal((await f.call('login',{email:school,password,role:'student'})).status,403);
 assert.equal((await (await f.call('login',{email:school,password,role:'teacher'})).json()).role,'teacher');
 assert.equal((await f.call('profile',null,{cookie:teacher})).status,403);
 assert.equal((await f.call('teacher-drafts',null,{cookie:student})).status,403);
 const draft={title:'Student design internship',category:'Internship',applyUrl:'https://example.org/apply',summary:'Join a summer design team.'};
 assert.equal((await f.call('teacher-drafts',{...draft,applyUrl:'javascript:alert(1)'},{cookie:teacher})).status,400);
 assert.equal((await f.call('teacher-drafts',draft,{cookie:teacher})).status,201);
 assert.deepEqual(await (await f.call('teacher-drafts',null,{cookie:other})).json(),{drafts:[]});
 const {drafts}=await (await f.call('teacher-drafts',null,{cookie:teacher})).json();
 const [{id,...fields}]=drafts;assert.deepEqual(fields,draft);
 assert.equal((await f.call('teacher-drafts',{id},{cookie:other,method:'DELETE'})).status,404);
 assert.equal((await f.call('teacher-drafts',{id},{cookie:teacher,method:'DELETE'})).status,200);
 assert.deepEqual(await (await f.call('teacher-drafts',null,{cookie:teacher})).json(),{drafts:[]});
 f.sqlite.prepare('DELETE FROM scroll_verified_teachers WHERE email=?').run(school);
 assert.equal((await f.call('teacher-drafts',null,{cookie:teacher})).status,403);
});
test('TeacherDesk ports Emari’s inbox to native accounts with opt-in context, isolation and withdrawal',async()=>{
 const f=fixture(),teacherEmail='desk@example.test',otherEmail='desk-other@example.test';
 f.sqlite.prepare('INSERT INTO scroll_verified_teachers(email) VALUES (?),(?)').run(teacherEmail,otherEmail);
 const teacher=await createUser(f,teacherEmail,'teacher'),otherTeacher=await createUser(f,otherEmail,'teacher');
 const student=await createUser(f,email,'student'),otherStudent=await createUser(f,'other-student@example.test','student');
 const studentProfile={grade:11,ageRange:'16-17',graduationYear:2028,gpa:3.85,careerInterests:['health'],internshipInterests:['paid']};
 assert.equal((await f.call('profile',studentProfile,{cookie:student})).status,200);
 assert.equal((await f.call('teacher-code',{}, {cookie:student})).status,403);
 assert.equal((await f.call('teacher-code',null)).status,401);
 assert.deepEqual(await (await f.call('teacher-code',null,{cookie:teacher})).json(),{code:null});
 const {code}=await (await f.call('teacher-code',{}, {cookie:teacher})).json();
 assert.match(code,/^C-[A-F0-9]{20}$/);
 assert.deepEqual(await (await f.call('teacher-code',{}, {cookie:teacher})).json(),{code});
 const payload={code,message:'Can you help me understand the eligibility?',opportunityId:'kaiser-kp-launch-2027',shareContext:false};
 assert.equal((await f.call('inquiries',payload,{cookie:teacher})).status,403);
 assert.equal((await f.call('inquiries',payload,{cookie:student,site:'https://different.test'})).status,403);
 assert.equal((await f.call('inquiries',{...payload,opportunityId:'old-listing'},{cookie:student})).status,400);
 assert.equal((await f.call('inquiries',{...payload,shareContext:true,gpa:3.8},{cookie:student})).status,400);
 assert.equal((await f.call('inquiries',payload,{cookie:student})).status,201);
 assert.equal((await f.call('inquiries',{...payload,shareContext:true,message:'Does my grade qualify?'},{cookie:student,time:now+1})).status,201);
 const mine=await f.call('inquiries',null,{cookie:teacher});
 assert.equal(mine.headers.get('cache-control'),'no-store');
 const {inquiries}=await mine.json();
 assert.equal(inquiries.length,2);assert.equal(inquiries[1].shared,null);
 assert.deepEqual(inquiries[0].shared,{grade:11,ageRange:'16-17',careerInterests:['health']});
 assert.ok(!JSON.stringify(inquiries).includes(email));
 const id=inquiries[0].id;
 for(const cookie of [otherTeacher,otherStudent])assert.deepEqual(await (await f.call('inquiries',null,{cookie})).json(),{inquiries:[]});
 assert.equal((await f.call('inquiries',{id},{cookie:otherTeacher,method:'PATCH'})).status,404);
 assert.equal((await f.call('inquiries',{id},{cookie:teacher,method:'PATCH'})).status,200);
 assert.equal((await (await f.call('inquiries',null,{cookie:student})).json()).inquiries[0].reviewed,true);
 assert.equal((await f.call('inquiries',{id},{cookie:otherStudent,method:'DELETE'})).status,404);
 assert.equal((await f.call('inquiries',{id},{cookie:student,method:'DELETE'})).status,200);
 assert.equal((await (await f.call('inquiries',null,{cookie:teacher})).json()).inquiries.length,1);
 f.sqlite.prepare('UPDATE scroll_teacherdesk_inquiries SET expires_at=?').run(now);
 assert.deepEqual(await (await f.call('inquiries',null,{cookie:teacher})).json(),{inquiries:[]});
 f.sqlite.prepare('DELETE FROM scroll_verified_teachers WHERE email=?').run(teacherEmail);
 assert.equal((await f.call('teacher-code',null,{cookie:teacher})).status,403);
 assert.equal((await f.call('inquiries',payload,{cookie:otherStudent})).status,400);
});
test('pilot is closed to unknown addresses and teacher access can be provisioned and revoked without database edits',async()=>{
 const f=fixture(),{env}=f,teacher='approved@example.test',student='pilot@example.test',outsider='outsider@example.test';
 assert.equal((await f.call('session',null,{settings:{...env,SCROLL_SIGNUP_MODE:undefined}})).status,503);
 env.SCROLL_SIGNUP_MODE='pilot';
 env.SCROLL_PILOT_STUDENT_EMAILS='  PILOT@example.test , malformed';
 env.SCROLL_PILOT_TEACHER_EMAILS=teacher;
 f.sqlite.prepare('INSERT INTO scroll_verified_teachers(email) VALUES (?)').run(outsider);
 for(const who of [outsider,student])await f.call('start',{purpose:'signup',email:who,role:'teacher'});
 assert.equal(f.mails.length,0);
 const learner=await createUser(f,student,'student'),staff=await createUser(f,teacher,'teacher');
 const {code}=await (await f.call('teacher-code',{}, {cookie:staff})).json();
 assert.ok(code);
 const payload={code,opportunityId:'kaiser-kp-launch-2027',message:'Is a permit required?',shareContext:false};
 assert.equal((await f.call('inquiries',payload,{cookie:learner})).status,201);
 assert.equal((await (await f.call('inquiries',null,{cookie:staff})).json()).inquiries.length,1);
 env.SCROLL_PILOT_TEACHER_EMAILS='';
 assert.deepEqual(await (await f.call('session',null,{cookie:staff})).json(),{signedIn:false});
 assert.equal((await f.call('inquiries',payload,{cookie:learner})).status,400);
 env.SCROLL_PILOT_STUDENT_EMAILS='';
 assert.equal((await f.call('login',{email:student,password,role:'student'})).status,401);
});
