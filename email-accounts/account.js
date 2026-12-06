const $=id=>document.getElementById(id);
const form=$('accountForm'), email=form.elements.email,password=form.elements.password;
const hash=new URLSearchParams(location.hash.slice(1));
let token=hash.get('signup')||hash.get('reset'), purpose=hash.has('reset')?'reset':'signup';
if(location.hash) history.replaceState(null,'',location.pathname);
let mode=token?'finish':'login';
const titles={login:'Sign in',signup:'Create your account',reset:'Reset your password',finish:purpose==='reset'?'Choose a new password':'Create your password',session:'You’re signed in'};
const descriptions={login:'Use the email and password for your Opportunity Scroll account.',signup:'Enter your email. We’ll send a one-time link to confirm it and let you choose a password.',reset:'Enter your account email to request a password reset link.',finish:'Use at least 15 characters. Avoid reusing a password from another account.',session:'Your Opportunity Scroll account is active. No ChatGPT login is needed.'};
function render(){
 const hasEmail=mode==='login'||mode==='signup'||mode==='reset';
 const hasPassword=mode==='login'||mode==='finish';
 $('title').textContent=titles[mode];$('intro').textContent=descriptions[mode];
 $('modes').hidden=mode==='session'||mode==='finish';form.hidden=mode==='session';$('logout').hidden=mode!=='session';
 $('emailRow').hidden=!hasEmail;email.disabled=!hasEmail;email.required=hasEmail;
 $('passwordRow').hidden=!hasPassword;password.disabled=!hasPassword;password.required=hasPassword;
 password.autocomplete=mode==='finish'?'new-password':'current-password';password.minLength=mode==='finish'?15:0;
 $('passwordHint').hidden=mode!=='finish';
 $('submit').textContent=mode==='finish'?'Save password':mode==='login'?'Sign in':'Send email link';
 for(const button of document.querySelectorAll('[data-mode]'))button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
}
async function api(path,body){
 const response=await fetch('/api/scroll-account/'+path,{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.error||'Email accounts are not enabled in this preview.');
 return data;
}
$('modes').addEventListener('click',e=>{const next=e.target.closest('[data-mode]');if(next){mode=next.dataset.mode;$('status').textContent='';password.value='';render();email.focus();}});
form.addEventListener('submit',async event=>{
 event.preventDefault();
 if($('submit').disabled)return;
 $('submit').disabled=true;$('status').textContent='Working…';
 try{
  const step=mode, value=password.value;
  if(step==='login'){
   const result=await api('login',{email:email.value,password:value});
   mode='session';render();$('status').textContent='Signed in as '+result.email+'.';
  }else if(step==='finish'){
   const result=await api('finish',{purpose,token,password:value});
   token=null;mode='login';render();$('status').textContent=result.message;
  }else{
   const result=await api('start',{purpose:step,email:email.value});
   $('status').textContent=result.message;
  }
 }catch(error){$('status').textContent=error.message;}
 finally{password.value='';$('submit').disabled=false;}
});
$('logout').addEventListener('click',async ()=>{
 try{await api('logout',{});mode='login';render();$('status').textContent='Signed out.';}
 catch(error){$('status').textContent=error.message;}
});
render();
if(!token) api('session').then(result=>{if(result.signedIn){mode='session';render();$('status').textContent='Signed in as '+result.email+'.';}}).catch(error=>{$('status').textContent=error.message;});
