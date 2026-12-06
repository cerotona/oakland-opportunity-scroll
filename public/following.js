import { add, counselorRequest, counselorPostCard } from './counselor-client.js';
const status=document.querySelector('#followStatus'),directory=document.querySelector('#counselorDirectory'),feed=document.querySelector('#followPosts');
async function refresh(){
  const [{directory:entries,following},{posts}]=await Promise.all([counselorRequest('/api/follows'),counselorRequest('/api/listings?following=1')]);
  directory.replaceChildren(...entries.map(c=>{
    const item=add('article','','result');
    const follows=following.includes(c.id);
    item.append(add('h3',c.name));
    const button=add('button',follows?'Unfollow':'Follow');
    button.type='button';button.setAttribute('aria-label',`${follows?'Unfollow':'Follow'} ${c.name}`);
    button.addEventListener('click',async()=>{
      button.disabled=true;
      try{await counselorRequest('/api/follows','PUT',{id:c.id,follow:!follows});await refresh();status.textContent=follows?'Unfollowed.':'Following '+c.name+'.';}
      catch(e){status.textContent=e.message;button.disabled=false;}
    });
    item.append(button);return item;
  }));
  if(!entries.length)directory.append(add('p','No approved counselors are listed yet.'));
  feed.replaceChildren(...posts.map(counselorPostCard));
  if(!posts.length)feed.append(add('p','No active posts from your followed counselors yet.'));
}
refresh().then(()=>status.textContent='').catch(e=>status.textContent=e.message);
