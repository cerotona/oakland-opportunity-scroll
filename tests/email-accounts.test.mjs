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
  run:async()=>({meta:sqlite.prepare(sql).run(...args)}),
 })});
 const DB={prepare,async batch(list){sqlite.exec('BEGIN');try{const rows=[];for(const q of list)rows.push(await q.run());sqlite.exec('COMMIT');return rows;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
 const env={DB,SCROLL_ACCOUNT_ORIGIN:origin,SCROLL_RATE_SECRET:'a'.repeat(32),SCROLL_MAIL_API_KEY:'test-only',SCROLL_MAIL_FROM:'Demo <mail@example.test>'};
 const mails=[], deliver=async(_env,mail)=>{mails.push(mail);};
 function call(path,body,{time=now,site=origin,cookie,settings=env}={}){
  return accountAPI(new Request(origin+'/api/scroll-account/'+path,{
   method:body?'POST':'GET',
   headers:{origin:site,'content-type':'application/json',...(cookie?{cookie}:{})},
   ...(body?{body:JSON.stringify(body)}:{}),
  }),settings,{now:time,deliver});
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
 assert.equal(sqlite.prepare('SELECT token_hash h FROM scroll_sessions').get().h,hash(cookie.split('=')[1]));
 assert.deepEqual(await (await call('session',null,{cookie,time:now+60_000})).json(),{signedIn:true,email});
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
