import { readFile,writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const output=process.argv[2];
if(!output)throw new Error('Pass the output HTML path.');
const source=name=>readFile(new URL('../email-accounts/'+name,import.meta.url),'utf8');
const [html,css,js]=await Promise.all(['account.html','account.css','account.js'].map(source));
const marker='async function api(path,body,method=body?\'POST\':\'GET\'){';
const start=js.indexOf(marker),end=js.indexOf('async function run(',start);
if(start<0||end<0)throw new Error('Account API boundary changed.');
const demo=`let demoUser=null,demoProfile=null,demoDrafts=[];
const sampleEmail=()=>role==='teacher'?'teacher@example.test':'student@example.test';
const samplePassword='Demo Only Passphrase';
const notice=$('demoOpen');
function demoFields(){email.value=sampleEmail();password.value=samplePassword;}
email.readOnly=true;password.readOnly=true;
notice.addEventListener('click',()=>{
 notice.hidden=true;token='demo-token';purpose=mode==='reset'?'reset':'signup';
 titles.finish=purpose==='reset'?'Choose a new password':'Create your password';
 go('finish');status('Demo email opened. The sample password is filled in.');
});
for(const [container,event] of [[$('roleChoice'),'click'],[$('modes'),'click'],[$('logout'),'click'],[form,'submit']])container.addEventListener(event,()=>queueMicrotask(demoFields));
async function api(path,body,method=body?'POST':'GET'){
 await new Promise(resolve=>setTimeout(resolve,60));
 if(path==='session')return demoUser??{signedIn:false};
 if(path==='start'){notice.hidden=false;return {message:'Demo link ready. No email was sent.'};}
 if(path==='finish'||path==='login'){
  if(path==='finish'&&body.purpose==='reset')return {message:'Demo password reset. No credentials were stored.'};
  demoUser={signedIn:true,email:sampleEmail(),role};notice.hidden=true;return demoUser;
 }
 if(path==='logout'){demoUser=null;notice.hidden=true;return {ok:true};}
 if(path==='profile'){
  if(method==='DELETE')demoProfile=null;else if(method==='POST')demoProfile=body;
  return {profile:demoProfile};
 }
 if(path==='teacher-drafts'){
  if(method==='DELETE')demoDrafts=demoDrafts.filter(d=>d.id!==body.id);
  if(method==='POST'){
   const u=new URL(body.applyUrl);
   if(u.protocol!=='https:'||u.username||u.password)throw new Error('Use an HTTPS example link.');
   demoDrafts.unshift({...body,applyUrl:u.href,id:String(Date.now())});
  }
  return {drafts:demoDrafts};
 }
 throw new Error('This action is not part of the demo.');
}
`;
const previewJS=(js.slice(0,start)+demo+js.slice(end)).replace('function render(){','function render(){demoFields();')+ '\ndemoFields();';
const preview=html
 .replace('<link rel="stylesheet" href="./account.css"><script type="module" src="./account.js"></script>',()=>'<style>'+css+'\n.demo{padding:12px;border-radius:12px;background:#e9f2eb;color:#244136}</style>')
 .replace('<header><a href="./">← Opportunity Scroll</a></header>','<header><strong>Opportunity Scroll · Account preview</strong></header>')
 .replace('<main>','<main><p class="demo"><strong>Demo only.</strong> Try Student or Teacher with sample accounts. No emails are sent. Use made-up profile details; edits disappear when you refresh.</p>')
 .replace('<p id="status"','<button id="demoOpen" type="button" hidden>Open sample verification email</button><p id="status"')
 .replace('<a class="action" href="./">Explore opportunities</a>','<p class="hint">The swipe feed is in the separate feed preview.</p>')
 .replace('<a id="back" href="./">Browse opportunities</a>','')
 .replace('</body>',()=>'<script type="module">'+previewJS.replace(/<\/script/gi,'<\\/script')+'</script></body>');
await writeFile(resolve(output),preview);
