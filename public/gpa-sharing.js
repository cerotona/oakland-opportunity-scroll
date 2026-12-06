import {add,counselorRequest} from './counselor-client.js';
const status=document.querySelector('#gpaStatus'),choices=document.querySelector('#gpaChoices');
async function refresh(){
  const {verified,counselors}=await counselorRequest('/api/gpa-access');
  choices.replaceChildren();
  if(!verified){status.textContent='Your school membership hasn’t been verified. You aren’t sharing your GPA.';return;}
  if(!counselors.length){status.textContent='No approved counselors are available at your school.';return;}
  status.textContent='';
  for(const c of counselors){
    const item=add('article','','result');
    item.append(add('h3',c.name));
    if(c.code) item.append(add('p',`Your reference code: ${c.code}. Give it to your counselor only if they need to match your entry.`));
    const button=add('button',c.shared?'Stop sharing':'Share my GPA');button.type='button';
    button.addEventListener('click',async()=>{
      if(!c.shared&&!confirm(`Let ${c.name} see the current GPA in your profile until you stop sharing?`))return;
      button.disabled=true;
      try{await counselorRequest('/api/gpa-access','PUT',{id:c.id,share:!c.shared});await refresh();status.textContent=c.shared?'GPA access removed.':'GPA access granted to '+c.name+'.';}
      catch(e){status.textContent=e.message;button.disabled=false;}
    });
    item.append(button);choices.append(item);
  }
}
refresh().catch(e=>status.textContent=e.message);
