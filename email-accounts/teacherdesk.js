import { opportunities } from './catalog.js';
import { availability, availabilityLabel } from './availability.js';

const get=id=>document.getElementById(id);
const kinds={internship:'Internship',job:'Job',scholarship:'Scholarship',camp:'Camp',volunteer:'Volunteer',program:'Program'};
const publishedCoverage={
 'oakland-promise-2027':{label:'KTVU coverage of Oakland Promise’s 10th anniversary',url:'https://www.ktvu.com/news/oakland-promise-celebrates-decade-changing-young-lives'},
};
const node=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function link(url,label){
 const parsed=new URL(url);
 if(parsed.protocol!=='https:'||parsed.username||parsed.password)return node('span',label);
 return Object.assign(node('a',label),{href:parsed.href,target:'_blank',rel:'noopener noreferrer'});
}
export function setupTeacherDesk(api,careers){
 const byId=new Map(opportunities.map(item=>[item.id,item]));
 const form=get('inquiryForm'),listing=get('inquiryListing');
 const askId=new URL(location.href).searchParams.get('ask');
 let role=null,tab='inbox',timer,epoch=0,loading=false,requested=false;
 const visibleListings=()=>opportunities.filter(item=>availability(item)==='open');
 function setCode(code){
  get('teacherCode').textContent=code||'Not generated yet';
  get('generateCode').hidden=Boolean(code);get('copyCode').hidden=!code;
 }
 function initChoices(){
  const picked=listing.value;
  listing.replaceChildren(new Option('Choose an open listing',''));
  for(const item of visibleListings())listing.add(new Option(`${item.title} · ${item.organization}`,item.id));
  listing.value=[...listing.options].some(o=>o.value===picked)?picked:'';
 }
 function library(){
  const query=get('deskSearch').value.trim().toLowerCase(),kind=get('deskType').value;
  const list=get('deskCatalogRows'),items=visibleListings().filter(item=>(!kind||item.type===kind)&&[item.title,item.organization,item.summary,item.eligibility].join(' ').toLowerCase().includes(query));
  get('deskCatalogCount').textContent=`${items.length} open listing${items.length===1?'':'s'}`;
  list.replaceChildren();
  for(const item of items){
   const row=node('details'),head=node('summary');
   row.className='library-row';head.append(node('strong',item.title),node('small',`${kinds[item.type]} · ${item.organization}`));
   row.append(head,node('p',item.summary),node('p',item.eligibility),node('p',`${item.offer} · ${availabilityLabel(item)}`),node('p',item.nextStep),link(item.url,'Official application ↗'));
   const coverage=publishedCoverage[item.id];
   if(coverage)row.append(node('p','Published coverage (not an award)'),link(coverage.url,coverage.label+' ↗'));
   list.append(row);
  }
 }
 function setTab(next){
  tab=next;
  for(const [key,id] of [['inbox','deskInbox'],['catalog','deskCatalog'],['drafts','deskDrafts']])get(id).hidden=tab!==key;
  for(const button of document.querySelectorAll('[data-desk-tab]'))button.setAttribute('aria-pressed',String(button.dataset.deskTab===tab));
  if(tab==='catalog')library();
 }
 function render(rows){
  const teacher=role==='teacher',dest=get(teacher?'teacherInquiries':'sentInquiries');
  const fresh=rows.filter(row=>!row.reviewed).length;
  if(teacher)get('newCount').textContent=fresh?`${fresh} new`:'';
  const items=[];
  for(const row of rows){
   const item=byId.get(row.opportunityId);
   const article=node('article');article.className='inquiry-card';
   const badge=node('span',row.reviewed?'Reviewed':teacher?'New':'Sent');badge.className='inquiry-badge';
   article.append(badge,node('h3',item?.title||'Past opportunity'),node('p',new Date(row.createdAt).toLocaleDateString()),node('blockquote',row.message));
   if(teacher&&row.shared){
    const shared=row.shared,details=[shared.grade?`Grade ${shared.grade}`:'',shared.ageRange?`Ages ${shared.ageRange}`:'',...(shared.careerInterests??[]).map(key=>careers[key]??'')].filter(Boolean);
    if(details.length)article.append(node('p','Student chose to share: '+details.join(' · ')));
   }
   if(item)article.append(link(item.url,'Provider page ↗'));
   if(!teacher||!row.reviewed){
    const button=node('button',teacher?'Mark reviewed':'Withdraw');button.type='button';
    button.addEventListener('click',async()=>{
     if(!teacher&&!confirm('Withdraw this message from TeacherDesk? Your teacher may already have read it.'))return;
     await action(button,async()=>{await api('inquiries',{id:row.id},teacher?'PATCH':'DELETE');await refresh(true);},teacher?'teacherInquiryStatus':'studentInquiryStatus');
    });
    const wrap=node('p');wrap.append(button);article.append(wrap);
   }
   items.push(article);
  }
  dest.replaceChildren(...(items.length?items:[node('p',teacher?'No student inquiries yet.':'No sent inquiries yet.')]));
 }
 async function refresh(manual=false){
  if(!role||(!manual&&(loading||document.hidden||(role==='teacher'&&tab!=='inbox'))))return;
  const current=epoch;loading=true;
  const status=get(role==='teacher'?'teacherInquiryStatus':'studentInquiryStatus');
  try{
   const {inquiries}=await api('inquiries');
   if(current!==epoch)return;
   if(!manual&&get('teacherInquiries').contains(document.activeElement))return;
   render(inquiries);
   if(manual)status.textContent='';
  }catch(error){if(current===epoch)status.textContent=error.message;}
  finally{if(current===epoch)loading=false;}
 }
 async function action(button,work,statusId){
  const status=get(statusId),current=epoch;button.disabled=true;status.textContent='';
  try{await work(current);}
  catch(error){if(current===epoch)status.textContent=error.message;}
  finally{button.disabled=false;}
 }
 get('teacherHome').addEventListener('click',event=>{
  const button=event.target.closest('[data-desk-tab]');if(!button)return;
  setTab(button.dataset.deskTab);if(tab==='inbox')refresh();
 });
 get('deskSearch').addEventListener('input',library);get('deskType').addEventListener('change',library);
 get('refreshInquiries').addEventListener('click',()=>refresh(true));
 get('generateCode').addEventListener('click',event=>action(event.currentTarget,async(current)=>{const {code}=await api('teacher-code',{});if(current===epoch)setCode(code);},'codeStatus'));
 get('copyCode').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(get('teacherCode').textContent);get('codeStatus').textContent='TeacherDesk code copied.';}catch{get('codeStatus').textContent='Select and copy the code above.';}});
 form.addEventListener('submit',event=>{
  event.preventDefault();
  const data=new FormData(form);
  action(form.querySelector('button'),async(current)=>{
   await api('inquiries',{code:data.get('code'),opportunityId:data.get('opportunityId'),message:data.get('message'),shareContext:data.has('shareContext')});
   if(current!==epoch)return;
   form.reset();await refresh(true);if(current===epoch)get('studentInquiryStatus').textContent='Sent to your teacher’s inbox.';
  },'studentInquiryStatus');
 });
 function clear(){
  epoch++;clearInterval(timer);loading=false;role=null;form.reset();setCode(null);
  for(const id of ['newCount','teacherInquiries','sentInquiries','teacherInquiryStatus','studentInquiryStatus','codeStatus'])get(id).replaceChildren();
  get('studentInbox').open=false;
 }
 async function enter(nextRole){
  clear();role=nextRole;const current=epoch;
  if(role==='student'){
   initChoices();
   if(!requested&&askId&&[...listing.options].some(o=>o.value===askId)){
    get('studentInbox').open=true;listing.value=askId;requested=true;
   }
  }else{
   setTab('inbox');
   try{const {code}=await api('teacher-code');if(current!==epoch)return;setCode(code);}
   catch(error){if(current===epoch)get('codeStatus').textContent=error.message;}
  }
  if(current===epoch){
   await refresh();
   if(current===epoch&&role==='teacher')timer=setInterval(()=>refresh(),30_000);
  }
 }
 return {enter,clear};
}
