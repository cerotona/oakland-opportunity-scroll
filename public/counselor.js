import {counselorRequest} from './counselor-client.js';
const $=id=>document.getElementById(id);
const status=$('staffStatus'),form=$('postingForm'),submit=$('publishPosting');
function text(tag,value){const el=document.createElement(tag);el.textContent=value;return el;}
async function api(method,body){
  const response=await fetch('/api/counselor',{method,cache:'no-store',...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  let data;try{data=await response.json();}catch{}
  if(!response.ok) {const cause=new Error(data?.error||'Counselor tools are unavailable. Try again later.');cause.status=response.status;throw cause;}
  return data;
}
async function refresh(){
  const {posts}=await api('GET');
  $('staffContent').hidden=false;
  $('staffPosts').replaceChildren();
  if(!posts.length) $('staffPosts').append(text('p','No listings yet.'));
  for(const post of posts){
    const block=text('article','');block.className='result';
    block.append(text('h3',post.title),text('p',post.archivedAt?'Archived':`Deadline: ${post.deadline}`));
    if(!post.archivedAt){
      const archive=text('button','Archive listing');archive.type='button';
      archive.addEventListener('click',async()=>{
        if(!confirm(`Archive “${post.title}” and remove it from the student feed?`))return;
        archive.disabled=true;
        try{await api('PATCH',{id:post.id});status.textContent='Listing archived.';await refresh();}
        catch(e){status.textContent=e.message;archive.disabled=false;}
      });
      block.append(archive);
    }
    $('staffPosts').append(block);
  }
}
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!confirm('Publish this listing to the student feed?'))return;
  const data=Object.fromEntries(new FormData(form));
  data.minAge=Number(data.minAge);data.maxAge=Number(data.maxAge);submit.disabled=true;
  try{await api('POST',data);form.reset();status.textContent='Listing published.';await refresh();}
  catch(e){status.textContent=e.message;}
  finally{submit.disabled=false;}
});
refresh().then(()=>status.textContent='').catch(e=>{status.textContent=e.message;if(e.status===401)$('staffSignIn').hidden=false;});

$('showSharedGpas').addEventListener('click', async()=>{
  const container=$('sharedGpaRows');
  container.replaceChildren();
  try{
    const {rows}=await counselorRequest('/api/gpa-access?view=counselor');
    if(!rows.length)container.append(text('p','No students at your school have shared a GPA with you.'));
    for(const row of rows) if(row.gpa!==null)container.append(text('p',`${row.code} · ${row.gpa.toFixed(2)} (${row.type})`));
  } catch(e){container.append(text('p',e.message));}
});
