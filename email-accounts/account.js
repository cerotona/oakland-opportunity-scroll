import { setupTeacherDesk } from './teacherdesk.js';
const $=id=>document.getElementById(id);
const form=$('accountForm'),email=form.elements.email,password=form.elements.password;
const profileForm=$('profileForm'),draftForm=$('draftForm');
const hash=new URLSearchParams(location.hash.slice(1));
let token=hash.get('signup')||hash.get('reset'),purpose=hash.has('reset')?'reset':'signup';
if(location.hash)history.replaceState(null,'',location.pathname);
let mode=token?'finish':'login',role='student',saved=null,busy=false,editing=false;
const status=message=>{$('status').textContent=message;};
const careers={arts:'Arts & media',business:'Business',education:'Education',engineering:'Engineering',environment:'Environment',health:'Health', 'public-service':'Public service',technology:'Technology',trades:'Skilled trades',exploring:'Still exploring'};
const internships={paid:'Paid','in-person':'In person',remote:'Remote',hybrid:'Hybrid','after-school':'After school',weekends:'Weekends',summer:'Summer','school-year':'School year'};
function fillChoices(id,name,values){
 const area=$(id);
 for(const [value,label] of Object.entries(values)){
  const item=document.createElement('label'),check=document.createElement('input'),text=document.createElement('span');
  check.type='checkbox';check.name=name;check.value=value;text.textContent=label;item.append(check,text);area.append(item);
 }
}
fillChoices('careerChoices','careerInterests',careers);
fillChoices('internshipChoices','internshipInterests',internships);
const year=new Date().getUTCFullYear();
for(let y=year-1;y<=year+10;y++)profileForm.elements.graduationYear.add(new Option(y,y));
const titles={login:'Sign in',signup:'Create your account',reset:'Reset your password',finish:purpose==='reset'?'Choose a new password':'Create your password',student:'Student dashboard',profile:'Set up your student profile',teacher:'TeacherDesk'};
const descriptions={login:'Sign in with your Opportunity Scroll email and password.',signup:'We’ll send a one-time link to verify your email before you choose a password.',reset:'Enter your account email to request a password reset link.',finish:'Choose a password with at least 15 characters.',student:'Find opportunities and manage your own profile.',profile:'Every field is optional. Your profile is private by default. We don’t ask for your birthday.',teacher:'Review listing questions, search open opportunities, and manage private drafts. Student GPAs aren’t shared here.'};
function render(){
 const hasEmail=['login','signup','reset'].includes(mode),hasPassword=mode==='login'||mode==='finish';
 $('title').textContent=mode==='profile'&&editing?'Edit your student profile':titles[mode];$('intro').textContent=descriptions[mode];
 $('roleChoice').hidden=!hasEmail;$('teacherHint').hidden=role!=='teacher';
 $('modes').hidden=!hasEmail;form.hidden=!hasEmail&&!hasPassword;
 $('emailRow').hidden=!hasEmail;email.disabled=!hasEmail;email.required=hasEmail;
 $('passwordRow').hidden=!hasPassword;password.disabled=!hasPassword;password.required=hasPassword;
 password.autocomplete=mode==='finish'?'new-password':'current-password';password.minLength=mode==='finish'?15:0;
 $('passwordHint').hidden=mode!=='finish';
 $('submit').textContent=mode==='finish'?'Save password':mode==='login'?'Sign in':'Send email link';
 $('studentHome').hidden=mode!=='student';profileForm.hidden=mode!=='profile';$('teacherHome').hidden=mode!=='teacher';
 $('logout').hidden=!['student','profile','teacher'].includes(mode);
 $('profileState').textContent=saved?'Your profile is saved. You can update or clear it at any time.':'This is optional. You can leave it blank and still explore opportunities.';
 $('editProfile').textContent=saved?'Edit student profile':'Set up student profile';
 $('skipProfile').textContent=editing?'Back to dashboard':'Skip for now';$('clearProfile').hidden=!saved;
 for(const button of document.querySelectorAll('[data-mode],[data-role]'))button.setAttribute('aria-pressed',String(button.dataset.mode===mode||button.dataset.role===role));
}
function go(next){mode=next;render();$('title').focus();}
async function api(path,body,method=body?'POST':'GET'){
 const response=await fetch('/api/scroll-account/'+path,{method,credentials:'same-origin',cache:'no-store',...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.error||'Account access is temporarily unavailable.');
 return data;
}
const desk=setupTeacherDesk(api,careers);
async function run(action){
 if(busy)return;
 busy=true;
 const buttons=[...document.querySelectorAll('button')];for(const button of buttons)button.disabled=true;
 status('Working…');
 try{await action();}
 catch(error){status(error.message);}
 finally{busy=false;for(const button of buttons)button.disabled=false;}
}
function openProfile(isEditing){
 editing=isEditing;profileForm.reset();
 for(const key of ['grade','ageRange','graduationYear','gpa'])if(saved?.[key]!=null)profileForm.elements[key].value=String(saved[key]);
 for(const input of profileForm.querySelectorAll('input[type="checkbox"]'))input.checked=saved?.[input.name]?.includes(input.value)??false;
 go('profile');
}
async function dashboard(result,newAccount=false){
 role=result.role;
 if(role==='teacher'){
  go('teacher');status('');await Promise.all([loadDrafts(),desk.enter('teacher')]);
 }else{
  go('student');status('');
  ({profile:saved}=await api('profile'));render();await desk.enter('student');
  if(newAccount)openProfile(false);
 }
}
$('roleChoice').addEventListener('click',event=>{
 const next=event.target.closest('[data-role]');if(!next||busy)return;
 role=next.dataset.role;password.value='';status('');render();
});
$('modes').addEventListener('click',event=>{
 const next=event.target.closest('[data-mode]');if(!next||busy)return;
 mode=next.dataset.mode;status('');password.value='';render();email.focus();
});
form.addEventListener('submit',event=>{
 event.preventDefault();
 run(async()=>{
  const value=password.value;password.value='';
  if(mode==='login'){
   await dashboard(await api('login',{email:email.value,password:value,role}));
  }else if(mode==='finish'){
   const result=await api('finish',{purpose,token,password:value});token=null;
   if(result.signedIn)await dashboard(result,true);
   else{go('login');status(result.message);}
  }else{
   const result=await api('start',{purpose:mode,email:email.value,role});status(result.message);
  }
 });
});
$('editProfile').addEventListener('click',()=>{status('');openProfile(Boolean(saved));});
$('skipProfile').addEventListener('click',()=>{profileForm.reset();go('student');status('');});
profileForm.addEventListener('submit',event=>{
 event.preventDefault();
 run(async()=>{
  const data=new FormData(profileForm),get=(name)=>data.get(name)||null;
  const number=(name)=>get(name)==null?null:Number(get(name));
  ({profile:saved}=await api('profile',{grade:number('grade'),ageRange:get('ageRange'),graduationYear:number('graduationYear'),gpa:number('gpa'),careerInterests:data.getAll('careerInterests'),internshipInterests:data.getAll('internshipInterests')}));
  profileForm.reset();go('student');status('Student profile saved.');
 });
});
$('clearProfile').addEventListener('click',()=>run(async()=>{
 if(!confirm('Clear your saved school details and interests? Your account will stay active.')){status('');return;}
 await api('profile',null,'DELETE');saved=null;profileForm.reset();go('student');status('Student profile cleared.');
}));
const node=(tag,value)=>{const n=document.createElement(tag);n.textContent=value;return n;};
async function loadDrafts(){
 const {drafts}=await api('teacher-drafts'), list=$('drafts');list.replaceChildren();
 if(!drafts.length){list.append(node('p','No drafts yet.'));return;}
 for(const draft of drafts){
  const row=node('article','');row.className='draft';
  const link=node('a','Visit application page');link.href=draft.applyUrl;link.target='_blank';link.rel='noopener noreferrer';
  const remove=node('button','Delete draft');remove.type='button';
  remove.addEventListener('click',()=>run(async()=>{
   if(!confirm('Delete this private draft?')){status('');return;}
   await api('teacher-drafts',{id:draft.id},'DELETE');await loadDrafts();status('Draft deleted.');
  }));
  row.append(node('h3',draft.title),node('p',draft.category),node('p',draft.summary),link,remove);list.append(row);
 }
}
draftForm.addEventListener('submit',event=>{
 event.preventDefault();
 run(async()=>{
  await api('teacher-drafts',Object.fromEntries(new FormData(draftForm)));draftForm.reset();await loadDrafts();status('Private draft saved. It is not published.');
 });
});
function clearPersonal(){
 saved=null;form.reset();profileForm.reset();draftForm.reset();$('drafts').replaceChildren();desk.clear();
}
$('logout').addEventListener('click',()=>run(async()=>{
 await api('logout',{});clearPersonal();go('login');status('Signed out.');
}));
addEventListener('pagehide',()=>{clearPersonal();if(['student','profile','teacher'].includes(mode)){mode='login';render();}});
addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
render();
if(!token){
 api('session').then(result=>{if(result.signedIn&&!busy)return dashboard(result);}).catch(error=>status(error.message));
}
