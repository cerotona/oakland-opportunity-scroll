import { criteriaLabels,interpretRequest,recommend } from './match-engine.js';
import { listingLocation } from './listing-location.js';
const log=document.querySelector('#matchLog');
const form=document.querySelector('#matchForm');
const input=document.querySelector('#matchInput');
let criteria={};
function element(tag,text,className=''){
  const el=document.createElement(tag);
  if(text) el.textContent=text;
  if(className) el.className=className;
  return el;
}
function addSearch(query){
  const newCriteria=interpretRequest(query,criteria);
  const changed=JSON.stringify(newCriteria)!==JSON.stringify(criteria);
  const labels=criteriaLabels(newCriteria);
  log.append(element('p',query,'question'));
  const reply=element('div','','reply');
  if(!labels.length || (!changed && !criteriaLabels(interpretRequest(query)).length)){
    reply.append(element('p','Tell me a type, city, age, or interest, like “paid internships in Oakland” or “remote science internships.”'));
  } else {
    criteria=newCriteria;
    const result=recommend(criteria,{onlyOpen:document.body.hasAttribute("data-open-only")});
    reply.append(element('p',`Looking for: ${labels.join(' · ')}`,'search-label'));
    if(!result.length) reply.append(element('p','No listings match those requirements in our catalog. Try another city, “any location,” or “any pay.”'));
    for(const {item,score,grade,reasons,notes} of result){
      const card=element('article','','result');
      card.append(element('span',`${grade} fit · ${score}%`,'fit-grade'),element('h2',item.title),element('p', [item.organization,item.offer,listingLocation(item.id)].filter(Boolean).join(' · '),'result-meta'));
      const list=element('ul'); for(const reason of reasons) list.append(element('li',reason));
      card.append(list);
      if(notes.length) card.append(element('p',notes.join(' '),'result-meta'));
      const a=element('a','Visit official listing'); a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';card.append(a);reply.append(card);
    }
  }
  log.append(reply);
  while(log.children.length>12){log.firstElementChild.remove();log.firstElementChild.remove();}
  reply.scrollIntoView({block:'start',behavior:'auto'});
}
form.addEventListener('submit',event=>{
  event.preventDefault();
  const query=input.value.trim();
  if(query){input.value='';addSearch(query);}
});
document.querySelectorAll('[data-example]').forEach(button=>button.addEventListener('click',()=>addSearch(button.dataset.example)));
document.querySelector('#resetMatch').addEventListener('click',()=>{criteria={};log.replaceChildren();input.value='';input.focus();});
