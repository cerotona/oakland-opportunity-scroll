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
async function sendMail(env,{email,link,purpose}){
 const signup=purpose==='signup';
 const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.SCROLL_MAIL_API_KEY,'content-type':'application/json'},body:JSON.stringify({
  from:env.SCROLL_MAIL_FROM,to:[email],
  subject:signup?'Finish creating your Opportunity Scroll account':'Reset your Opportunity Scroll password',
  text:`Open this one-time link within 30 minutes: ${link}\n\nIf you didn’t request it, ignore this email. Never share this link.`,
 })});
 if(!r.ok)throw new Error('Email could not be delivered.');
}
export async function accountAPI(request,env,{now=Date.now(),deliver=sendMail}={}){
 const url=new URL(request.url), path=url.pathname.slice('/api/scroll-account/'.length);
 const origin=emailConfig(env);
 if(!origin||url.origin!==origin)return json({error:'Email accounts aren’t enabled on this site.'},503);
 const db=env.DB;
 if(path==='session'&&request.method==='GET'){
  const token=sessionToken(request);
  if(!token)return json({signedIn:false});
  const account=await db.prepare('SELECT a.email FROM scroll_sessions s JOIN scroll_accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.expires>?').bind(digest(token),now).first();
  return json(account?{signedIn:true,email:account.email}:{signedIn:false});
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
  if(!pending)return json({error:'That link is expired or already used. Request a new one.'},400);
  const hashed=await passwordHash(body.password);
  const result=await db.prepare('DELETE FROM scroll_email_tokens WHERE token_hash=? AND purpose=? AND expires>? RETURNING email').bind(hash,body.purpose,now).first();
  if(!result)return json({error:'That link is expired or already used. Request a new one.'},400);
  if(body.purpose==='signup'){
   const created=await db.prepare('INSERT INTO scroll_accounts(id,email,password_hash,created_at) VALUES (?,?,?,?) ON CONFLICT(email) DO NOTHING RETURNING id').bind(randomUUID(),result.email,hashed,now).first();
   if(!created)return json({error:'That email already has an account. Sign in or reset your password.'},409);
  }else{
   await db.batch([
    db.prepare('UPDATE scroll_accounts SET password_hash=? WHERE email=?').bind(hashed,result.email),
    db.prepare('DELETE FROM scroll_sessions WHERE account_id=(SELECT id FROM scroll_accounts WHERE email=?)').bind(result.email),
    db.prepare("DELETE FROM scroll_email_tokens WHERE email=? AND purpose='reset'").bind(result.email),
   ]);
  }
  return json({ok:true,message:body.purpose==='signup'?'Account created. Sign in with your email and password.':'Password changed. Sign in with the new password.'});
 }
 const email=normalizeEmail(body.email);
 if(!email||!passwordOK(body.password))return json({error:'Email or password is incorrect.'},401);
 if(!await allowed(db,env.SCROLL_RATE_SECRET,'login:email',email,8,now))return json({error:'Try again in a few minutes.'},429,{'retry-after':'900'});
 const account=await db.prepare('SELECT id,password_hash FROM scroll_accounts WHERE email=?').bind(email).first();
 const matches=await passwordMatches(body.password,account?.password_hash);
 if(!account||!matches)return json({error:'Email or password is incorrect.'},401);
 const token=randomToken();
 const results=await db.batch([
  db.prepare('DELETE FROM scroll_sessions WHERE expires<=?').bind(now),
  db.prepare('INSERT INTO scroll_sessions(token_hash,account_id,expires) SELECT ?,id,? FROM scroll_accounts WHERE id=? AND password_hash=?').bind(digest(token),now+lifetime*1000,account.id,account.password_hash),
 ]);
 if(results[1].meta.changes!==1)return json({error:'Please sign in again.'},409);
 return json({signedIn:true,email},200,{'set-cookie':sessionCookie(token)});
}
