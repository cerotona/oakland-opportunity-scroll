import { opportunities } from './catalog.js';
import { availability, availabilityLabel } from './availability.js';
import { listingLocation, matchesLocation } from './listing-location.js';
import { providerMedia } from './provider-media.js';
import { ranges, rangeIndex, inRange, togglePreference } from './explore-preferences.js';

const $ = id => document.getElementById(id);
const feed = $('feed');
const preferenceKey='opportunity-scroll-local-preferences-v1';
const readPrefs=()=>{try{return JSON.parse(localStorage.getItem(preferenceKey)||'{}')??{};}catch{return {};}};
const pref=readPrefs();
const toSet=items=>new Set(Array.isArray(items)?items.filter(x=>typeof x==='string').slice(0,250):[]);
const state={view:'feed',range:rangeIndex(pref.range)>=0?pref.range:'country',liked:toSet(pref.liked),following:toSet(pref.following)};
function remember(){try{localStorage.setItem(preferenceKey,JSON.stringify({range:state.range,liked:[...state.liked],following:[...state.following]}));}catch{}}
function view(name){state.view=name;renderFeed();feed.focus();}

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
function renderFeed(restoreScroll=false) {
  const previousScroll=feed.scrollTop;
  const filters = new FormData($('filters'));
  const now = Date.now();
  const items = opportunities.filter(item =>
    (!filters.get('type') || item.type === filters.get('type')) &&
    (!filters.get('age') || item.ages.includes(Number(filters.get('age')))) &&
    openNow(item,now) &&
    inRange(item.id,state.range) &&
    (state.view!=='saved'||state.liked.has(item.id)) &&
    (state.view!=='following'||state.following.has(item.organization)) &&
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
    <div class="actions"><button class="primary-action" data-details="${esc(item.id)}" type="button">See details</button>${link(item.url,'Official source','secondary-action')}
      <button class="save-action" type="button" data-like="${esc(item.id)}" aria-pressed="${state.liked.has(item.id)}">${state.liked.has(item.id)?'♥ Liked':'♡ Like'}</button>
      <button class="save-action" type="button" data-share="${esc(item.id)}">Share</button></div>
    <button class="follow-provider" type="button" data-follow="${esc(item.id)}" aria-pressed="${state.following.has(item.organization)}">${state.following.has(item.organization)?'Following provider':'Follow provider'}</button>
    <p class="source-line">Checked ${esc(item.checked)} · Confirm details with the provider</p>
  </div></article>`).join('') : `<section class="empty"><div class="empty-inner"><h1>${state.view==='following'?'Follow providers you like':state.view==='saved'?'No matching saved listings':'No listings match'}</h1><p>${state.view==='following'?'Tap Follow provider on a listing. Following is saved on this device and does not connect to a school or counselor.':state.view==='saved'?'Tap Like to save a listing on this device. Past deadlines are automatically hidden.':'Try a nearby city, widen your range, or clear your filters.'}</p><button data-clear type="button">${state.view==='feed'?'Clear filters':'Back to For You'}</button></div></section>`;
  $('swipeControls').hidden = items.length < 2;
  feed.scrollTop = restoreScroll?previousScroll:0;
  $('rangeBadge').textContent=ranges[rangeIndex(state.range)].title;
  for (const [id,key] of [['forYouTopTab','feed'],['followingTopTab','following']]) {
    if(state.view===key)$(id).setAttribute('aria-current','page');else $(id).removeAttribute('aria-current');
  }
  $('saved').setAttribute('aria-pressed',String(state.view==='saved'));
  const counts=Object.keys(category).map(type=>{const n=opportunities.filter(item=>item.type===type && openNow(item,now)).length;return `${n} ${category[type].toLowerCase()} listing${n===1?'':'s'}`;});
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
  <p class="source-line">Checked ${esc(item.checked)}. ${link(item.sourceUrl??item.url,'Program information')}</p>
  ${document.body.hasAttribute('data-native-accounts')?`<div class="ask-counselor"><h3>Ask a school counselor</h3><p>Send a private question about this opportunity to a teacher who shared their TeacherDesk code with you.</p><a class="secondary-action" href="./account.html?ask=${encodeURIComponent(item.id)}">Ask about this listing</a></div>`:''}`;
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
$('explore').addEventListener('click',()=>view('feed'));
$('forYouTopTab').addEventListener('click',()=>view('feed'));
$('followingTopTab').addEventListener('click',()=>view('following'));
$('saved').addEventListener('click',()=>view('saved'));
const rangeSlider=$('rangeSlider');
function showRangeChoice(index) {
  const current=ranges[index];
  rangeSlider.value=String(index);rangeSlider.setAttribute('aria-valuetext',current.title);
  for(const button of $('rangeChoices').querySelectorAll('[data-range-index]'))button.setAttribute('aria-pressed',String(Number(button.dataset.rangeIndex)===index));
}
$('rangeChoices').innerHTML=ranges.map((r,i)=>`<button type="button" data-range-index="${i}" aria-pressed="false"><strong>${esc(r.title)}</strong><span>${esc(r.detail)}</span></button>`).join('');
$('rangeTopTab').addEventListener('click',()=>{showRangeChoice(rangeIndex(state.range));$('rangeDialog').showModal();});
rangeSlider.addEventListener('input',()=>showRangeChoice(Number(rangeSlider.value)));
$('rangeChoices').addEventListener('click',e=>{const button=e.target.closest('[data-range-index]');if(button)showRangeChoice(Number(button.dataset.rangeIndex));});
$('rangeForm').addEventListener('submit',e=>{e.preventDefault();state.range=ranges[Number(rangeSlider.value)].id;remember();$('rangeDialog').close();view('feed');});
async function share(item) {
  const url=official(item.url);if(!url)return;
  if(navigator.share){
    try{await navigator.share({title:item.title,url});return;}
    catch(e){if(e.name==='AbortError')return;}
  }
  $('shareURL').value=url;$('shareStatus').textContent='';$('shareDialog').showModal();
}
$('copyShareURL').addEventListener('click',async ()=>{
  $('shareURL').select();
  try{await navigator.clipboard.writeText($('shareURL').value);$('shareStatus').textContent='Official link copied.';}
  catch{$('shareStatus').textContent='Press your copy shortcut to copy the selected link.';}
});
$('previousOpportunity').addEventListener('click',()=>moveCard(-1));
$('nextOpportunity').addEventListener('click',()=>moveCard(1));
feed.addEventListener('click',event=>{
  const button=event.target.closest('[data-details],[data-clear],[data-like],[data-share],[data-follow]');
  if(!button)return;
  if(button.hasAttribute('data-clear')){
    if(state.view==='feed'){$('filters').reset();state.range='country';remember();}
    view('feed');return;
  }
  if(button.dataset.details){details(button.dataset.details);return;}
  const item=all.get(button.dataset.like??button.dataset.follow??button.dataset.share);
  if(!item||!openNow(item))return;
  if(button.dataset.share){void share(item);return;}
  if(button.dataset.like)state.liked=togglePreference(state.liked,item.id);
  else state.following=togglePreference(state.following,item.organization);
  remember();renderFeed(true);
  const attr=button.dataset.like?'data-like':'data-follow';
  const target=[...feed.querySelectorAll('['+attr+']')].find(el=>el.getAttribute(attr)===item.id);
  if(target)target.focus({preventScroll:true});else feed.focus({preventScroll:true});
});
feed.addEventListener('keydown',event=>{
  if(event.target!==feed||!['ArrowDown','ArrowUp','PageDown','PageUp',' '].includes(event.key))return;
  event.preventDefault();
  moveCard(event.key==='ArrowUp'||event.key==='PageUp'||event.shiftKey?-1:1);
});
renderFeed();
