import { createHash, createHmac, pbkdf2, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Buffer } from 'node:buffer';
const derive=promisify(pbkdf2);
const rounds=600_000;
const cookie='__Host-scroll_session';
const lifetime=7*24*60*60;
const tokenTTL=30*60*1000;
const json=(body,status=200,extra={})=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',...extra}});
const digest=value=>createHash('sha256').update(value).digest('hex');
const validToken=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{43}$/.test(value);
const randomToken=()=>randomBytes(32).toString('base64url');
const normalizeEmail=value=>{
 const normalized=typeof value==='string'?value.trim().toLowerCase():'';
 return normalized.length<=254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(normalized) ? normalized : '';
};
const passwordOK=password=>typeof password==='string'&&[...password].length>=15&&Buffer.byteLength(password,'utf8')<=512;
async function passwordHash(password,salt=randomBytes(16).toString('hex')){
 const buffer=await derive(password,Buffer.from(salt,'hex'),rounds,32,'sha256');
 return `pbkdf2-sha256:${rounds}:${salt}:${buffer.toString('hex')}`;
}
const dummy=`pbkdf2-sha256:${rounds}:${'0'.repeat(32)}:${'0'.repeat(64)}`;
async function passwordMatches(password,stored=dummy){
 const [,iterations,salt,expected]=stored.split(':');
 if(Number(iterations)!==rounds||!/^[0-9a-f]{32}$/.test(salt)||!/^[0-9a-f]{64}$/.test(expected))return false;
 const derived=await derive(password,Buffer.from(salt,'hex'),rounds,32,'sha256');
 return timingSafeEqual(derived,Buffer.from(expected,'hex'));
}
function sessionCookie(value,age=lifetime){
 return `${cookie}=${value}; Max-Age=${age}; Path=/; Secure; HttpOnly; SameSite=Lax`;
}
function sessionToken(request){
 const value=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1);
 return validToken(value)?value:null;
}
async function readJSON(request){
 if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return null;
 const reader=request.body?.getReader(); if(!reader)return null;
 let total=0,raw=''; const decoder=new TextDecoder();
 try{
  while(true){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>2048){await reader.cancel();return null;}raw+=decoder.decode(value,{stream:true});}
  const value=JSON.parse(raw+decoder.decode());
  return value&&typeof value==='object'&&!Array.isArray(value)?value:null;
 }catch{return null;}
}
const safeMessage='If this email is eligible, check your inbox for a link.';
export function emailConfig(env){
 try{
  const url=new URL(env.SCROLL_ACCOUNT_ORIGIN);
  if(url.protocol!=='https:'||url.origin!==env.SCROLL_ACCOUNT_ORIGIN||!env.DB||env.SCROLL_RATE_SECRET?.length<32||!env.SCROLL_RATE_SECRET||!env.SCROLL_MAIL_API_KEY||!env.SCROLL_MAIL_FROM)return null;
  return url.origin;
 }catch{return null;}
}
async function allowed(db,secret,group,value,limit,now){
 const key=createHmac('sha256',secret).update(group+'\0'+value).digest('hex'), bucket=Math.floor(now/900_000);
 const result=await db.prepare(`INSERT INTO scroll_rate_limit(key,bucket,attempts) VALUES (?1,?2,1)
 ON CONFLICT(key) DO UPDATE SET bucket=excluded.bucket, attempts=CASE WHEN scroll_rate_limit.bucket=excluded.bucket THEN MIN(999,scroll_rate_limit.attempts+1) ELSE 1 END RETURNING attempts`).bind(key,bucket).first();
 return result.attempts<=limit;
}
const careerOptions=['arts','business','education','engineering','environment','health','public-service','technology','trades','exploring'];
const internshipOptions=['paid','in-person','remote','hybrid','after-school','weekends','summer','school-year'];
const optionalInteger=(value,min,max)=>value==null||(Number.isInteger(value)&&value>=min&&value<=max);
function validChoices(values,options){
 return Array.isArray(values)&&values.length<=options.length&&new Set(values).size===values.length&&values.every(value=>options.includes(value));
}
function studentProfile(body,now){
 const {grade=null,ageRange=null,graduationYear=null,gpa=null,careerInterests=[],internshipInterests=[]}=body;
 const year=new Date(now).getUTCFullYear();
 if(!optionalInteger(grade,9,12)||!(ageRange===null||['13-15','16-17','18+'].includes(ageRange))||
    !optionalInteger(graduationYear,year-1,year+10)||
    !(gpa===null||(typeof gpa==='number'&&Number.isFinite(gpa)&&gpa>=0&&gpa<=5&&Math.abs(gpa*100-Math.round(gpa*100))<1e-8))||
    !validChoices(careerInterests,careerOptions)||!validChoices(internshipInterests,internshipOptions)||
    Object.keys(body).some(key=>!['grade','ageRange','graduationYear','gpa','careerInterests','internshipInterests'].includes(key)))return null;
 return {grade,ageRange,graduationYear,gpa,careerInterests,internshipInterests};
}
const pilotSet=raw=>new Set(typeof raw==='string'?raw.split(',').map(normalizeEmail).filter(Boolean).slice(0,50):[]);
function registrationPolicy(env){
 const mode=env.SCROLL_SIGNUP_MODE;
 const teachers=pilotSet(env.SCROLL_PILOT_TEACHER_EMAILS),students=pilotSet(env.SCROLL_PILOT_STUDENT_EMAILS);
 return {mode,teachers,students,teacherJSON:mode==='pilot'?JSON.stringify([...teachers]):null,
  permits:email=>mode==='open'||mode==='pilot'&&(teachers.has(email)||students.has(email))};
}
const approvedTeacher=alias=>`COALESCE((SELECT CASE WHEN value IS NULL THEN NULL ELSE EXISTS
 (SELECT 1 FROM json_each(config.value) attendee WHERE attendee.value=${alias}.email) END FROM (SELECT ? AS value) config),
 EXISTS (SELECT 1 FROM scroll_verified_teachers known WHERE known.email=${alias}.email))`;
async function roleFor(account,db,policy){
 if(policy.mode==='pilot')return policy.teachers.has(account.email)?'teacher':'student';
 return await db.prepare('SELECT 1 FROM scroll_verified_teachers WHERE email=?').bind(account.email).first()?'teacher':'student';
}
const sessionLookup=`SELECT a.id,a.email,CASE WHEN ${approvedTeacher('a')} THEN 'teacher' ELSE 'student' END AS role
 FROM scroll_sessions s JOIN scroll_accounts a ON s.account_id=a.id
 WHERE s.token_hash=? AND s.expires>?`;
const scopedSession=`SELECT a.id FROM scroll_sessions s JOIN scroll_accounts a ON s.account_id=a.id WHERE s.token_hash=? AND s.expires>?`;
const studentSession=`${scopedSession} AND NOT ${approvedTeacher('a')}`;
const teacherSession=`${scopedSession} AND ${approvedTeacher('a')}`;
const member=async (request,db,now,policy)=>{
 const token=sessionToken(request);
 const result=token?await db.prepare(sessionLookup).bind(policy.teacherJSON,digest(token),now).first():null;
 return result&&policy.permits(result.email)?result:null;
};
const roleNeeded=(path)=>path==='profile'?'student':'teacher';
async function memberAPI(path,request,db,origin,now,policy){
 if(request.method!=='GET'&&request.headers.get('origin')!==origin)return json({error:'Use the account page to continue.'},403);
 const account=await member(request,db,now,policy);
 if(!account)return json({error:'Sign in to continue.'},401);
 if(account.role!==roleNeeded(path))return json({error:'This page is not available for your account type.'},403);
 const hash=digest(sessionToken(request));
 return path==='profile'?profileAPI(request,db,hash,now,policy):draftAPI(request,db,hash,now,policy);
}
const draftKinds=['Internship','Job','Scholarship','Camp','Volunteer','Other'];
function httpsLink(value){
 if(typeof value!=='string'||value.length>300)return null;
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&u.hostname.includes('.')?u.href:null;}
 catch{return null;}
}
async function draftAPI(request,db,hash,now,policy){
 if(request.method==='GET'){
  const result=await db.prepare(`SELECT id,title,category,apply_url AS applyUrl,summary FROM scroll_teacher_drafts WHERE account_id=(${teacherSession}) ORDER BY created_at DESC,id LIMIT 50`).bind(hash,now,policy.teacherJSON).all();
  return json({drafts:result.results});
 }
 if(!['POST','DELETE'].includes(request.method))return json({error:'Not found.'},404);
 const body=await readJSON(request);
 if(request.method==='DELETE'){
  if(typeof body?.id!=='string'||!/^[a-f0-9-]{36}$/.test(body.id))return json({error:'Invalid draft.'},400);
  const result=await db.prepare(`DELETE FROM scroll_teacher_drafts WHERE id=? AND account_id=(${teacherSession})`).bind(body.id,hash,now,policy.teacherJSON).run();
  return result.meta.changes===1?json({ok:true}):json({error:'Draft not found.'},404);
 }
 const title=typeof body?.title==='string'?body.title.trim():'';
 const summary=typeof body?.summary==='string'?body.summary.trim():'';
 const category=body?.category, applyUrl=httpsLink(body?.applyUrl),id=randomUUID();
 if(!title||title.length>100||!summary||summary.length>400||!draftKinds.includes(category)||!applyUrl)return json({error:'Enter a title, category, short description, and official HTTPS application link.'},400);
 const result=await db.prepare(`INSERT INTO scroll_teacher_drafts(id,account_id,title,category,apply_url,summary,created_at)
 SELECT ?,a.id,?,?,?,?,? FROM scroll_accounts a WHERE a.id=(${teacherSession})
 AND (SELECT COUNT(*) FROM scroll_teacher_drafts WHERE account_id=a.id)<50`).bind(id,title,category,applyUrl,summary,now,hash,now,policy.teacherJSON).run();
 return result.meta.changes===1?json({ok:true},201):json({error:'Could not save the draft. Each teacher can keep up to 50 drafts.'},409);
}
// Native TeacherDesk: ported from Emari’s inbox without old auth or profile sharing defaults.
const inquiryTTL=90*24*60*60*1000;
const teacherCode=/^C-[A-F0-9]{20}$/;
const validInquiryId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
async function teacherDesk(path,request,db,origin,now,isOpen,env,policy){
 const method=request.method;
 if(method!=='GET'&&request.headers.get('origin')!==origin)return json({error:'Use the Opportunity Scroll page to continue.'},403);
 const account=await member(request,db,now,policy);
 if(!account)return json({error:'Sign in to continue.'},401);
 const session=[digest(sessionToken(request)),now,policy.teacherJSON];
 if(path==='teacher-code'){
  if(account.role!=='teacher')return json({error:'Teacher access required.'},403);
  if(!['GET','POST'].includes(method))return json({error:'Not found.'},404);
  if(method==='POST'){
   if(!await allowed(db,env.SCROLL_RATE_SECRET,'teacherdesk-code',account.id,8,now))return json({error:'Try again in a few minutes.'},429);
   const code='C-'+randomBytes(10).toString('hex').toUpperCase();
   return json({code:(await db.prepare(`INSERT INTO scroll_teacherdesk_codes(account_id,code)
     SELECT a.id,? FROM scroll_accounts a WHERE a.id=(${teacherSession}) ON CONFLICT(account_id) DO NOTHING RETURNING code`).bind(code,...session).first())?.code
     ??(await db.prepare(`SELECT code FROM scroll_teacherdesk_codes WHERE account_id=(${teacherSession})`).bind(...session).first())?.code??null});
  }
  return json({code:(await db.prepare(`SELECT code FROM scroll_teacherdesk_codes WHERE account_id=(${teacherSession})`).bind(...session).first())?.code??null});
 }
 if(method==='GET'){
  const teacher=account.role==='teacher';
  const {results}=await db.prepare(`SELECT id,opportunity_id AS opportunityId,message,reviewed,created_at AS createdAt,
   ${teacher?'shared_context AS shared':'NULL AS shared'} FROM scroll_teacherdesk_inquiries WHERE
   ${teacher?'teacher_id':'student_id'}=(${teacher?teacherSession:studentSession}) AND expires_at>? ORDER BY created_at DESC,id LIMIT 50`).bind(...session,now).all();
  return json({inquiries:results.map(({shared,...row})=>({...row,reviewed:Boolean(row.reviewed),shared:shared?JSON.parse(shared):null}))});
 }
 if(!['POST','PATCH','DELETE'].includes(method))return json({error:'Not found.'},404);
 const body=await readJSON(request);
 if(method==='PATCH'||method==='DELETE'){
  if(!validInquiryId(body?.id))return json({error:'Invalid inquiry.'},400);
  const teacher=method==='PATCH';
  if(account.role!==(teacher?'teacher':'student'))return json({error:'This action is not available for your account.'},403);
  const result=await db.prepare(`${teacher?'UPDATE scroll_teacherdesk_inquiries SET reviewed=1':'DELETE FROM scroll_teacherdesk_inquiries'}
   WHERE id=? AND ${teacher?'teacher_id':'student_id'}=(${teacher?teacherSession:studentSession}) AND expires_at>?`)
   .bind(body.id,...session,now).run();
  return result.meta.changes===1?json({ok:true}):json({error:'Inquiry not found.'},404);
 }
 if(account.role!=='student')return json({error:'Use a student account to ask a counselor.'},403);
 if(!await allowed(db,env.SCROLL_RATE_SECRET,'teacherdesk-inquiry',account.id,5,now))return json({error:'Try again in a few minutes.'},429);
 const code=typeof body?.code==='string'?body.code.trim().toUpperCase():'';
 const message=typeof body?.message==='string'?body.message.trim():'';
 const id=body?.opportunityId;
 if(!body||Object.keys(body).some(k=>!['code','message','opportunityId','shareContext'].includes(k))||
 !teacherCode.test(code)||!message||message.length>500||typeof body.shareContext!=='boolean')return json({error:'Enter the teacher code and a question of 500 characters or fewer.'},400);
 if(typeof id!=='string'||!isOpen(id,now))return json({error:'That opportunity is no longer in the open catalog.'},400);
 let shared=null;
 if(body.shareContext){
  const profile=await db.prepare(`SELECT grade,age_range,career_interests FROM scroll_student_profiles WHERE account_id=(${studentSession})`).bind(...session).first();
  if(profile)shared=JSON.stringify({grade:profile.grade,ageRange:profile.age_range,careerInterests:JSON.parse(profile.career_interests)});
 }
 await db.prepare('DELETE FROM scroll_teacherdesk_inquiries WHERE expires_at<=?').bind(now).run();
 const result=await db.prepare(`INSERT INTO scroll_teacherdesk_inquiries(id,teacher_id,student_id,opportunity_id,message,shared_context,created_at,expires_at)
  SELECT ?,c.account_id,a.id,?,?,?,?,? FROM scroll_teacherdesk_codes c JOIN scroll_accounts teacher ON c.account_id=teacher.id
  CROSS JOIN scroll_accounts a
  WHERE c.code=? AND ${approvedTeacher('teacher')} AND a.id=(${studentSession}) AND a.id<>c.account_id
  AND (SELECT COUNT(*) FROM scroll_teacherdesk_inquiries WHERE student_id=a.id)<50
  AND (SELECT COUNT(*) FROM scroll_teacherdesk_inquiries WHERE teacher_id=c.account_id)<250`)
  .bind(randomUUID(),id,message,shared,now,now+inquiryTTL,code,policy.teacherJSON,...session).run();
 return result.meta.changes===1?json({ok:true},201):json({error:'Could not send this inquiry. Check the code with your teacher or try again later.'},400);
}
async function profileAPI(request,db,hash,now,policy){
 if(!['GET','POST','DELETE'].includes(request.method))return json({error:'Not found.'},404);
 if(request.method==='GET'){
  const p=await db.prepare(`SELECT grade,age_range,graduation_year,gpa,career_interests,internship_interests FROM scroll_student_profiles
   WHERE account_id=(${studentSession})`).bind(hash,now,policy.teacherJSON).first();
  return json({profile:p?{grade:p.grade,ageRange:p.age_range,graduationYear:p.graduation_year,gpa:p.gpa,
   careerInterests:JSON.parse(p.career_interests),internshipInterests:JSON.parse(p.internship_interests)}:null});
 }
 if(request.method==='DELETE'){
  await db.prepare(`DELETE FROM scroll_student_profiles WHERE account_id=(${studentSession})`).bind(hash,now,policy.teacherJSON).run();
  return json({profile:null});
 }
 const body=await readJSON(request), p=body&&studentProfile(body,now);
 if(!p)return json({error:'Check your profile entries and try again.'},400);
 const result=await db.prepare(`INSERT INTO scroll_student_profiles(account_id,grade,age_range,graduation_year,gpa,career_interests,internship_interests,updated_at)
 SELECT a.id,?,?,?,?,?,?,? FROM scroll_accounts a WHERE a.id=(${studentSession})
 ON CONFLICT(account_id) DO UPDATE SET grade=excluded.grade,age_range=excluded.age_range,graduation_year=excluded.graduation_year,
   gpa=excluded.gpa,career_interests=excluded.career_interests,internship_interests=excluded.internship_interests,updated_at=excluded.updated_at`)
  .bind(p.grade,p.ageRange,p.graduationYear,p.gpa,JSON.stringify(p.careerInterests),JSON.stringify(p.internshipInterests),now,hash,now,policy.teacherJSON).run();
 return result.meta.changes===1?json({profile:p}):json({error:'Sign in to access your profile.'},401);
}
async function sendMail(env,{email,link,purpose}){
 const signup=purpose==='signup';
 const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.SCROLL_MAIL_API_KEY,'content-type':'application/json'},body:JSON.stringify({
  from:env.SCROLL_MAIL_FROM,to:[email],
  subject:signup?'Finish creating your Opportunity Scroll account':'Reset your Opportunity Scroll password',
  text:`Open this one-time link within 30 minutes: ${link}\n\nIf you didn’t request it, ignore this email. Never share this link.`,
 })});
 if(!r.ok)throw new Error('Email could not be delivered.');
}
export async function accountAPI(request,env,{now=Date.now(),deliver=sendMail,isOpen=()=>false}={}){
 const url=new URL(request.url), path=url.pathname.slice('/api/scroll-account/'.length);
 const origin=emailConfig(env);
 if(!origin||url.origin!==origin)return json({error:'Email accounts aren’t enabled on this site.'},503);
 const db=env.DB,policy=registrationPolicy(env);
 if(!['pilot','open'].includes(policy.mode))return json({error:'Accounts aren’t open yet. You can still browse opportunities.'},503);
 if(path==='teacher-code'||path==='inquiries')return teacherDesk(path,request,db,origin,now,isOpen,env,policy);
 if(path==='profile'||path==='teacher-drafts')return memberAPI(path,request,db,origin,now,policy);
 if(path==='session'&&request.method==='GET'){
  const account=await member(request,db,now,policy);
  return json(account?{signedIn:true,email:account.email,role:account.role}:{signedIn:false});
 }
 if(request.method!=='POST'||!['start','finish','login','logout'].includes(path))return json({error:'Not found.'},404);
 if(request.headers.get('origin')!==origin)return json({error:'Use the account page to continue.'},403);
 const body=await readJSON(request);if(!body)return json({error:'Invalid request.'},400);
 if(path==='logout'){
  const token=sessionToken(request);
  if(token)await db.prepare('DELETE FROM scroll_sessions WHERE token_hash=?').bind(digest(token)).run();
  return json({ok:true},200,{'set-cookie':sessionCookie('',0)});
 }
 // Only store a keyed digest of Cloudflare’s address, never the raw address.
 const ip=request.headers.get('CF-Connecting-IP')||'unknown';
 if(!await allowed(db,env.SCROLL_RATE_SECRET,path+':ip',ip,30,now))return json({error:'Try again in a few minutes.'},429,{'retry-after':'900'});
 if(path==='start'){
  const email=normalizeEmail(body.email), purpose=body.purpose;
  if(!email||!['signup','reset'].includes(purpose))return json({error:'Enter a valid email address.'},400);
  if(!await allowed(db,env.SCROLL_RATE_SECRET,'email-send',email,4,now))return json({message:safeMessage});
  const account=await db.prepare('SELECT id FROM scroll_accounts WHERE email=?').bind(email).first();
  if(!policy.permits(email))return json({message:safeMessage});
  const role=await roleFor({email},db,policy);
  if(body.role!=null&&body.role!==role)return json({message:safeMessage});
  const raw=randomToken(), hash=digest(raw);
  if((purpose==='signup'&&!account)||(purpose==='reset'&&account)){
   await db.batch([
    db.prepare('DELETE FROM scroll_email_tokens WHERE expires<=?').bind(now),
    db.prepare('DELETE FROM scroll_rate_limit WHERE bucket<?').bind(Math.floor(now/900_000)-96),
    db.prepare('INSERT INTO scroll_email_tokens(token_hash,email,purpose,expires) VALUES (?,?,?,?)').bind(hash,email,purpose,now+tokenTTL),
   ]);
   try{await deliver(env,{email,purpose,link:`${origin}/account.html#${purpose}=${raw}`});}
   catch{await db.prepare('DELETE FROM scroll_email_tokens WHERE token_hash=?').bind(hash).run();return json({message:safeMessage});}
  }
  return json({message:safeMessage});
 }
 if(path==='finish'){
  if(!validToken(body.token)||!['signup','reset'].includes(body.purpose)||!passwordOK(body.password))return json({error:'Use the email link and a password with at least 15 characters.'},400);
  const hash=digest(body.token);
  const pending=await db.prepare('SELECT email FROM scroll_email_tokens WHERE token_hash=? AND purpose=? AND expires>?').bind(hash,body.purpose,now).first();
  if(!pending||!policy.permits(pending.email))return json({error:'That link is expired or already used. Request a new one.'},400);
  const hashed=await passwordHash(body.password);
  const result=await db.prepare('DELETE FROM scroll_email_tokens WHERE token_hash=? AND purpose=? AND expires>? RETURNING email').bind(hash,body.purpose,now).first();
  if(!result)return json({error:'That link is expired or already used. Request a new one.'},400);
  if(body.purpose==='signup'){
   const created=await db.prepare('INSERT INTO scroll_accounts(id,email,password_hash,created_at) VALUES (?,?,?,?) ON CONFLICT(email) DO NOTHING RETURNING id').bind(randomUUID(),result.email,hashed,now).first();
   if(!created)return json({error:'That email already has an account. Sign in or reset your password.'},409);
   const newSession=randomToken();
   await db.prepare('INSERT INTO scroll_sessions(token_hash,account_id,expires) VALUES(?,?,?)').bind(digest(newSession),created.id,now+lifetime*1000).run();
   return json({ok:true,signedIn:true,email:result.email,role:await roleFor({email:result.email},db,policy)},200,{'set-cookie':sessionCookie(newSession)});
  }else{
   await db.batch([
    db.prepare('UPDATE scroll_accounts SET password_hash=? WHERE email=?').bind(hashed,result.email),
    db.prepare('DELETE FROM scroll_sessions WHERE account_id=(SELECT id FROM scroll_accounts WHERE email=?)').bind(result.email),
    db.prepare("DELETE FROM scroll_email_tokens WHERE email=? AND purpose='reset'").bind(result.email),
   ]);
  }
  return json({ok:true,message:'Password changed. Sign in with the new password.'});
 }
 const email=normalizeEmail(body.email);
 if(!email||!passwordOK(body.password)||!policy.permits(email))return json({error:'Email or password is incorrect.'},401);
 if(!await allowed(db,env.SCROLL_RATE_SECRET,'login:email',email,8,now))return json({error:'Try again in a few minutes.'},429,{'retry-after':'900'});
 const account=await db.prepare('SELECT id,password_hash FROM scroll_accounts WHERE email=?').bind(email).first();
 const matches=await passwordMatches(body.password,account?.password_hash);
 if(!account||!matches)return json({error:'Email or password is incorrect.'},401);
 const role=await roleFor({email},db,policy);
 if(body.role!=null&&body.role!==role)return json({error:'Choose '+role+' sign-in for this account.'},403);
 const token=randomToken();
 const results=await db.batch([
  db.prepare('DELETE FROM scroll_sessions WHERE expires<=?').bind(now),
  db.prepare('INSERT INTO scroll_sessions(token_hash,account_id,expires) SELECT ?,id,? FROM scroll_accounts WHERE id=? AND password_hash=?').bind(digest(token),now+lifetime*1000,account.id,account.password_hash),
 ]);
 if(results[1].meta.changes!==1)return json({error:'Please sign in again.'},409);
 return json({signedIn:true,email,role},200,{'set-cookie':sessionCookie(token)});
}
