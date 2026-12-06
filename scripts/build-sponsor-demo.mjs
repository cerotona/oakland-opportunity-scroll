import { readFileSync, writeFileSync } from 'node:fs';
import { listingPhotoHTML } from '../public/listing-photos.js';
import { opportunities } from '../public/catalog.js';
import { insertSponsor, pilotExample, sponsorCardHTML } from '../public/sponsor-pilot.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const embedPhoto=file=>'data:image/webp;base64,'+readFileSync(new URL('../public/photos/'+file,import.meta.url)).toString('base64');
const card=i=>`<article class="card" aria-label="${esc(i.title)}" style="--accent:${i.accent};--bg:${i.bg};--glow:${i.glow}">
<div class="card-art" aria-hidden="true">${esc(i.art)}</div><div class="card-content">
<div class="card-topline"><span class="tag">${esc(i.type.toUpperCase())}</span><span class="tag secondary">${esc(i.status)}</span></div>
${listingPhotoHTML(i.id,embedPhoto)}<h1>${esc(i.title)}</h1><div class="org">${esc(i.organization)}</div><p class="summary">${esc(i.summary)}</p>
<div class="facts"><span class="fact"><b>WHO</b> ${esc(i.ageLabel)}</span><span class="fact"><b>WHAT</b> ${esc(i.offer)}</span></div>
<div class="actions"><a class="primary-action" href="${esc(i.url)}" rel="noopener noreferrer" target="_blank">Official source</a></div>
<p class="source-line">Confirm current details with the provider.</p></div></article>`;
const jobs=opportunities.filter(i=>i.type==='job');
const summer2027=opportunities.filter(i=>["kaiser-kp-launch-2027","ucsf-ssrp-2027","berkeley-lab-einr-2027"].includes(i.id));
const list=[opportunities[0],opportunities[2],jobs[0],opportunities[1],opportunities[3],...jobs.slice(1,3),jobs.find(i=>i.id==='east-bay-parks-jobs'),...summer2027].filter(Boolean);
const output=process.argv[2] || 'Opportunity_Scroll_Preview.html';
writeFileSync(output,`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Opportunity Scroll · Sponsor Pilot</title><style>${readFileSync(new URL('../public/styles.css',import.meta.url),'utf8')}
:root{font-family:system-ui,sans-serif}.topbar{padding-inline:clamp(14px,4vw,44px);min-height:64px;height:auto;padding-block:12px;gap:14px}.topbar .brand span:last-child{line-height:1.2}.demo-tag{font-size:.75rem;color:#d7fa4b;text-align:right;font-weight:800;letter-spacing:.1em}.preview-nav{flex-wrap:wrap;gap:6px 8px;overflow:visible;justify-content:center;height:auto;min-height:78px;padding:10px 12px max(10px,env(safe-area-inset-bottom))}.preview-nav button{min-width:0;padding:7px 11px;font-size:14px;min-height:42px;flex:0 0 auto;border:1px solid #ffffff3b;border-radius:999px}.preview-nav button.active{border-color:#d7fa4b;background:#d7fa4b;color:#101522}.preview-controls{position:fixed;right:clamp(12px,4vw,40px);top:80px;display:flex;gap:8px;z-index:31}.preview-controls button{min-height:42px;border:1px solid #ffffff65;border-radius:999px;background:#101522;color:#fff;padding:0 14px;font-weight:700}.preview-controls button:disabled{opacity:.5;cursor:default}.card-content{padding-bottom:130px}.toast{position:fixed;z-index:45;bottom:100px;left:50%;transform:translateX(-50%);background:#fbf6e9;color:#101522;padding:12px 16px;border-radius:12px;max-width:min(420px,90%);box-shadow:0 8px 24px #0005}.toast:empty{display:none}@media(max-width:420px){.preview-nav button{padding-inline:8px;font-size:13px}.card h1{font-size:clamp(34px,10vw,48px)}.preview-controls{top:76px}}
${readFileSync(new URL('../public/neighborhood.css',import.meta.url),'utf8')}
.preview-nav{height:auto;min-height:72px}.preview-nav button{border-color:var(--line)}.preview-nav button.active{color:white;background:var(--forest);border-color:var(--forest)}
.demo-tag{color:var(--muted);font-weight:650;letter-spacing:0;font-size:13px}.preview-controls{top:76px}.preview-controls button{background:#fff;border-color:var(--line);color:var(--forest);min-height:36px}.toast{background:#e7f3e9;color:var(--ink);border:1px solid var(--line)}
.feed .card{padding-top:122px}
</style></head><body><div class="app-shell">
<header class="topbar"><div class="brand"><span class="brand-mark" aria-hidden="true">O</span><span>Opportunity Scroll</span></div><span class="demo-tag">Design preview</span></header>
<div class="preview-controls"><button type="button" id="nextCard">Next card</button></div>
<main id="feed" class="feed" tabindex="0" aria-label="Opportunity feed">${insertSponsor(list,card,pilotExample,c=>sponsorCardHTML(c,{demo:true}))}</main>
<nav class="bottom-nav preview-nav" aria-label="Filter by opportunity type">
${[['all','Explore'],['internship','Internships'],['job','Jobs'],['scholarship','Scholarships']].map(([key,label])=>`<button type="button" data-filter="${key}" aria-pressed="${key==='all'}" class="${key==='all'?'active':''}">${label}</button>`).join('')}
</nav><p id="toast" class="toast" role="status"></p></div>
<script>
const feed=document.querySelector('#feed'), toast=document.querySelector('#toast'), next=document.querySelector('#nextCard');
const pages=${JSON.stringify(Object.fromEntries([['all',insertSponsor(list,card,pilotExample,c=>sponsorCardHTML(c,{demo:true}))],...['internship','job','scholarship'].map(t=>[t,list.filter(i=>i.type===t).map(card).join('')])])).replace(/</g,'\\u003c')};
const buttons=[...document.querySelectorAll('[data-filter]')];
buttons.forEach(button=>button.addEventListener('click',()=>{const t=button.dataset.filter;feed.innerHTML=pages[t];feed.scrollTop=0;toast.textContent='';buttons.forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button));});next.disabled=feed.children.length<2;}));
next.addEventListener('click',()=>{const cards=[...feed.children];const target=cards.find(c=>c.offsetTop>feed.scrollTop+12)||cards[0];target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});});
feed.addEventListener('click',e=>{if(e.target.closest('.demo-sponsor-action'))toast.textContent='Demo click only. A real ad would open the approved sponsor’s page.';});
</script></body></html>`);
