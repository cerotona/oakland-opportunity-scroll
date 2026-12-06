export function add(tag,text,cls){
  const el=document.createElement(tag);
  if(text) el.textContent=text;
  if(cls) el.className=cls;
  return el;
}
export async function counselorRequest(path,method='GET',payload){
  const response=await fetch(path,{method,cache:'no-store',...(payload?{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})});
  let data;try{data=await response.json();}catch{}
  if(!response.ok) throw new Error(data?.error||'This is unavailable right now.');
  return data;
}
export function counselorPostCard(post){
  const entry=add('article','','result');
  entry.append(add('p',`Posted by ${post.counselorName}`,'result-meta'),add('h3',post.title),add('p',`${post.type} · ${post.organization} · ${post.location}`),add('p',post.summary),add('p',`Pay or award: ${post.offer} · Apply by ${post.deadline} (Pacific)`),add('p',`Eligibility: ${post.eligibility}`));
  const link=add('a','Official application');
  const url=new URL(post.url);
  if(url.protocol==='https:'&&!url.username&&!url.password){
    link.href=url.href;link.rel='noopener noreferrer';link.target='_blank';entry.append(link);
  }
  return entry;
}
