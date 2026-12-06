import { opportunities } from './catalog.js';
import { availability, availabilityLabel } from './availability.js';
import { listingLocation, matchesLocation } from './listing-location.js';
import { providerMedia } from './provider-media.js';

const $ = id => document.getElementById(id);
const feed = $('feed');
const all = new Map(opportunities.map(item => [item.id,item]));
const category = { internship:'Internship', job:'Job', scholarship:'Scholarship', program:'Program', camp:'Camp / summer program', volunteer:'Volunteer' };
const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function official(url) {
  if (!url) return '';
  try { const parsed = new URL(url); return parsed.protocol === 'https:' && !parsed.username && !parsed.password ? parsed.href : ''; } catch { return ''; }
}
const link = (url,label,cls='') => official(url)
  ? `<a class="${cls}" href="${esc(official(url))}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>` : '';

const openNow = (item, now = Date.now()) => availability(item,now)==='open';
function providerCover(item, first) {
  const image=providerMedia[item.id];
  return `<figure class="swipe-cover ${image.logo?'swipe-logo':''}"><img src="./opportunity-media/${esc(image.file)}" alt="${esc(image.alt)}" loading="${first?'eager':'lazy'}" decoding="async"><figcaption>${link(image.page,image.credit)}</figcaption></figure>`;
}
function renderFeed() {
  const filters = new FormData($('filters'));
  const now = Date.now();
  const items = opportunities.filter(item =>
    (!filters.get('type') || item.type === filters.get('type')) &&
    (!filters.get('age') || item.ages.includes(Number(filters.get('age')))) &&
    openNow(item,now) &&
    matchesLocation(item.id, String(filters.get('location') ?? ''))
  );
  // Put verified open cards first; others remain explicitly labeled.
  const order = {open:0,upcoming:1,unknown:2,closed:3};
  items.sort((a,b)=>order[availability(a,now)]-order[availability(b,now)]);
  feed.innerHTML = items.length ? items.map((item,index)=>`<article class="card swipe-card" aria-label="${esc(item.title)}">
  ${providerCover(item,index===0)}
  <div class="card-content">
    <div class="card-topline"><span class="tag">${esc(category[item.type])}</span><span class="tag secondary">${esc(availabilityLabel(item,now))}</span></div>
    <h1>${esc(item.title)}</h1><div class="org">${esc(item.organization)}</div><p class="summary">${esc(item.summary)}</p>
    <div class="facts"><span class="fact"><b>WHO</b> ${esc(item.ageLabel)}</span><span class="fact"><b>OFFER</b> ${esc(item.offer)}</span>${listingLocation(item.id)?`<span class="fact"><b>WHERE</b> ${esc(listingLocation(item.id))}</span>`:''}</div>
    <div class="actions"><button class="primary-action" data-details="${esc(item.id)}" type="button">See details</button>${link(item.url,'Official source','secondary-action')}</div>
    <p class="source-line">Checked ${esc(item.checked)} · Confirm details with the provider</p>
  </div></article>`).join('') : '<section class="empty"><div class="empty-inner"><h1>No listings match.</h1><p>Try a nearby city or clear your filters. To see older entries, open the directory.</p><button data-clear type="button">Clear filters</button></div></section>';
  $('swipeControls').hidden = items.length < 2;
  feed.scrollTop = 0;
  const counts=Object.keys(category).map(type=>`${opportunities.filter(item=>item.type===type && openNow(item,now)).length} ${category[type].toLowerCase()} listings`);
  $('openCounts').textContent=counts.join(', ');
  $('liveStatus').textContent = `${items.length} listing${items.length===1?'':'s'}`;
}

function moveCard(direction) {
  const cards = [...feed.querySelectorAll('.swipe-card')];
  if (cards.length < 2) return;
  const top = feed.getBoundingClientRect().top;
  const current=cards.reduce((best,el,i)=>Math.abs(el.getBoundingClientRect().top-top)<Math.abs(cards[best].getBoundingClientRect().top-top)?i:best,0);
  const next=current+direction;
  if (next<0 || next>=cards.length) return;
  feed.scrollTo({top:feed.scrollTop+cards[next].getBoundingClientRect().top-top,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}

function details(id) {
  const item=all.get(id);
  if (!item || !openNow(item)) return;
  $('details').innerHTML=`<span class="dialog-tag">${esc(category[item.type])} · ${esc(availabilityLabel(item))}</span><h2>${esc(item.title)}</h2>
  <p><strong>${esc(item.organization)}</strong></p>
  <h3>What it is</h3><p>${esc(item.summary)}</p><h3>Who can apply</h3><p>${esc(item.eligibility)}</p>
  ${listingLocation(id)?`<h3>Location</h3><p>${esc(listingLocation(id))}</p>`:''}
  <h3>Next step</h3><p>${esc(item.nextStep)}</p>
  ${link(item.url,'Open official listing','primary-action')}
  <p class="source-line">Checked ${esc(item.checked)}. ${link(item.sourceUrl??item.url,'Program information')}</p>`;
  $('detailsDialog').showModal();
}

function renderDirectory(){
  const q=$('directoryQuery').value.trim().toLowerCase();
  const current=opportunities.filter(item=>openNow(item));
  const rows=current.filter(item=>`${item.title} ${item.organization}`.toLowerCase().includes(q));
  $('directoryCount').textContent=`${rows.length} of ${current.length} open listings`;
  $('directoryRows').innerHTML=rows.map(item=>`<li><strong>${esc(item.title)}</strong><small>${esc(category[item.type])} · ${esc(availabilityLabel(item))}</small>
    <button type="button" data-directory-details="${esc(item.id)}">View current listing</button></li>`).join('');
}

$('filterOpen').addEventListener('click',()=>$('filterDialog').showModal());
$('filters').addEventListener('submit',event=>{event.preventDefault();$('filterDialog').close();renderFeed();});
$('resetFilters').addEventListener('click',()=>{$('filters').reset();$('filterDialog').close();renderFeed();});
$('matchOpen').addEventListener('click',()=>{
  const frame=$('matchFrame');
  if(!frame.hasAttribute('src')) frame.src='./match.html';
  $('matchDialog').showModal();
});
$('directoryOpen').addEventListener('click',()=>{renderDirectory();$('directoryDialog').showModal();});
$('directoryQuery').addEventListener('input',renderDirectory);
$('directoryRows').addEventListener('click',event=>{
  const button=event.target.closest('[data-directory-details]');
  if(button){$('directoryDialog').close();details(button.dataset.directoryDetails);}
});
$('explore').addEventListener('click',()=>{feed.scrollTop=0;feed.focus();});
$('previousOpportunity').addEventListener('click',()=>moveCard(-1));
$('nextOpportunity').addEventListener('click',()=>moveCard(1));
feed.addEventListener('click',event=>{
  const button=event.target.closest('[data-details],[data-clear]');
  if(button?.hasAttribute('data-clear')){$('filters').reset();renderFeed();}
  else if(button) details(button.dataset.details);
});
feed.addEventListener('keydown',event=>{
  if(event.target!==feed||!['ArrowDown','ArrowUp','PageDown','PageUp',' '].includes(event.key))return;
  event.preventDefault();
  moveCard(event.key==='ArrowUp'||event.key==='PageUp'||event.shiftKey?-1:1);
});
renderFeed();
