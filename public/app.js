import { counselorRequest } from "./counselor-client.js";
import { listingLocation, matchesLocation, suggestedLocations } from './listing-location.js';
import { swipeCoverHTML } from './listing-photos.js?v=6';
import { normalizeProfile, rankOpportunities } from './profile.js';
import { opportunities, opportunityAttributes } from './catalog.js';
import { shouldWrapFeed } from './feed-loop.js';
import { activeSponsor, insertSponsor, sponsorCampaigns } from './sponsor-pilot.js';
import { loanGuide } from './loan-guide.js';

const storageKey = "oakland-opportunity-saved-v1";
const initialTab = location.hash === "#for-you" ? "shared" : location.hash === "#saved" ? "saved" : "feed";
const initialType = location.hash === "#loans" ? "loan" : "all";
const state = { counselorPosts: [], location: "", age: "all", type: initialType, tab: initialTab, saved: new Set(), profile: null, account: null, recommendations: [] };
const feed = document.getElementById("feed");
const statusRegion = document.getElementById("liveStatus");
const dialog = document.getElementById("detailsDialog");
const matchDialog = document.getElementById("matchDialog");
const matchFrame = document.getElementById("matchFrame");
for (const button of document.querySelectorAll(".match-launch")) {
  button.addEventListener("click", () => {
    if (!matchFrame.hasAttribute("src")) matchFrame.src = "./match.html?view=embedded";
    matchDialog.showModal();
  });
}
const swipeControls = document.getElementById("swipeControls");
function moveOpportunity(direction) {
  const cards = Array.from(feed.querySelectorAll(".card"));
  if (cards.length < 2) return;
  const top = feed.getBoundingClientRect().top;
  const index = cards.reduce((nearest, card, i) =>
    Math.abs(card.getBoundingClientRect().top - top) < Math.abs(cards[nearest].getBoundingClientRect().top - top) ? i : nearest, 0);
  const next = index + direction;
  if (next < 0) return;
  const target = cards[next % cards.length];
  feed.scrollTo({top: feed.scrollTop + target.getBoundingClientRect().top - top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
}
document.getElementById("previousOpportunity").addEventListener("click", () => moveOpportunity(-1));
document.getElementById("nextOpportunity").addEventListener("click", () => moveOpportunity(1));

function readSaved() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) || "[]");
    return Array.isArray(value) ? value.filter(id => typeof id === "string") : [];
  } catch { return []; }
}
async function persistProfile() {
  if (!state.profile) return;
  const response = await fetch('/api/me', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...state.profile, savedIds: [...state.saved] }) });
  if (!response.ok) throw new Error('Could not save your changes. Please try again.');
}
function escapeHTML(value) { return String(value).replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]); }
function filteredOpportunities() {
  const ordered = state.profile ? rankOpportunities(opportunities.map(item => ({ ...item, ...opportunityAttributes[item.id] })), state.profile) : opportunities;
  const sharedIds = new Set(state.recommendations.map(item => item.opportunityId));
  const prioritized = state.tab === "feed" ? [...ordered].sort((a, b) => Number(sharedIds.has(b.id)) - Number(sharedIds.has(a.id))) : ordered;
  if (state.tab === "feed" && state.counselorPosts.length) {
    const dynamic = state.counselorPosts.map(post => ({ ...post, ages: Array.from({length: post.maxAge-post.minAge+1}, (_,i)=>post.minAge+i) }));
    prioritized.splice(Math.min(2, prioritized.length), 0, ...dynamic);
  }
  const categoryMatches = item => state.type === "all" || (state.type === "loan" && state.tab !== "feed") || item.type === state.type;
  return prioritized.filter(item => (state.age === "all" || item.ages.includes(Number(state.age))) && categoryMatches(item) && (state.tab !== "feed" || matchesLocation(item.id, state.location, item.location)) && (state.tab !== "saved" || state.saved.has(item.id)) && (state.tab !== "shared" || sharedIds.has(item.id)));
}
function loanCardHTML(item, index) {
  return `<article class="card loan-card" style="--accent:${item.accent};--bg:${item.bg};--glow:${item.glow}" aria-label="${escapeHTML(item.title)}">
    <div class="card-art" aria-hidden="true">${escapeHTML(item.art)}</div>
    <div class="card-content"><div class="card-topline"><span class="tag">STUDENT LOANS</span><span class="tag secondary">${escapeHTML(item.step)}</span></div>
      <h1>${escapeHTML(item.title)}</h1><p class="summary">${escapeHTML(item.summary)}</p>
      <ul class="loan-points">${item.points.map(point => `<li>${escapeHTML(point)}</li>`).join('')}</ul>
      <div class="actions"><a class="primary-action" href="${item.primaryUrl}" target="_blank" rel="noopener noreferrer">${escapeHTML(item.primaryLabel)}</a></div>
      <div class="source-line">Source: <a href="${item.sourceUrl}" target="_blank" rel="noopener noreferrer">${escapeHTML(item.sourceLabel)}</a> · Review current terms on the official site</div>
    </div>${index === 0 ? '<div class="scroll-cue" aria-hidden="true">SCROLL TO LEARN ↓</div>' : index === loanGuide.length - 1 ? '<button class="loop-cue" type="button">Back to first loan step</button>' : ''}</article>`;
}
function cardHTML(item, index, allItems) {
  if (item.counselorId) {
    let url;
    try { const parsed = new URL(item.url); if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) url = escapeHTML(parsed.href); } catch {}
    return `<article class="card swipe-card" aria-label="${escapeHTML(item.title)}">${swipeCoverHTML(item,index===0)}<div class="card-content">
      <div class="card-topline"><span class="tag">${escapeHTML(item.type.toUpperCase())}</span><span class="tag secondary">Counselor post</span></div>
      <h1>${escapeHTML(item.title)}</h1><p class="org">Posted by ${escapeHTML(item.counselorName)} · ${escapeHTML(item.organization)}</p>
      <p class="summary">${escapeHTML(item.summary)}</p><div class="facts">
      <span class="fact"><b>WHERE</b> ${escapeHTML(item.location)}</span><span class="fact"><b>PAY / AWARD</b> ${escapeHTML(item.offer)}</span><span class="fact"><b>DEADLINE</b> ${escapeHTML(item.deadline)} Pacific</span>
      </div><p><strong>Who can apply:</strong> ${escapeHTML(item.eligibility)}</p>
      <div class="actions">${url ? `<a class="primary-action" href="${url}" target="_blank" rel="noopener noreferrer">Official application</a>` : ""}<a class="secondary-action" href="./following.html">Find counselor</a></div>
    </div></article>`;
  }
  const recommendation = state.recommendations.find(value => value.opportunityId === item.id);
  const saved = state.saved.has(item.id);
  return `<article class="card swipe-card" style="--accent:${item.accent};--bg:${item.bg};--glow:${item.glow}" aria-label="${escapeHTML(item.title)}">
    ${swipeCoverHTML(item,index===0)}
    <div class="card-content"><div class="card-topline"><span class="tag">${item.type === "scholarship" ? "SCHOLARSHIP" : item.type === "job" ? "JOB" : "INTERNSHIP"}</span><span class="tag secondary">${escapeHTML(item.status)}</span></div>
      ${recommendation ? `<div class="teacher-note"><strong>Sent by ${escapeHTML(recommendation.teacherName)}</strong><small>Teacher role is self-declared</small>${recommendation.note ? `<span>${escapeHTML(recommendation.note)}</span>` : ""}</div>` : ""}
      <h1>${escapeHTML(item.title)}</h1><div class="org">${escapeHTML(item.organization)}</div><p class="summary">${escapeHTML(item.summary)}</p>
      ${item.matchReason ? `<div class="match-reason">Suggested because: ${escapeHTML(item.matchReason)}</div>` : ""}
      <div class="facts"><span class="fact"><b>WHO</b> ${escapeHTML(item.ageLabel)}</span><span class="fact"><b>WHAT</b> ${escapeHTML(item.offer)}</span>${listingLocation(item.id) ? `<span class="fact"><b>WHERE</b> ${escapeHTML(listingLocation(item.id))}</span>` : ""}</div>
      <div class="actions"><button class="primary-action details-action" type="button" data-id="${item.id}">See details</button><a class="secondary-action" href="${item.url}" target="_blank" rel="noopener noreferrer" aria-label="Open official source for ${escapeHTML(item.title)}">Official source</a><button class="save-action" type="button" data-id="${item.id}" aria-pressed="${saved}" aria-label="${saved ? "Remove from" : "Add to"} saved opportunities">${saved ? "♥ Saved" : "♡ Save"}</button></div>
      <div class="next-actions"><a href="/writer.html?opportunity=${encodeURIComponent(item.id)}">Write a draft</a><a href="/tracker.html?opportunity=${encodeURIComponent(item.id)}">Track this</a></div>
      <div class="source-line">Source: <a href="${item.url}" target="_blank" rel="noopener noreferrer">${escapeHTML(item.source)}</a> · Checked ${item.checked}</div>
    </div>${index === 0 ? '<div class="scroll-cue" aria-hidden="true">SCROLL TO EXPLORE ↓</div>' : index === allItems.length - 1 && allItems.length > 1 ? '<button class="loop-cue" type="button">Back to first opportunity</button>' : ""}</article>`;
}
function render(preserveScroll = false) {
  const previousScroll = feed.scrollTop;
  const items = filteredOpportunities();
  if (state.tab === "about") {
    feed.innerHTML = `<section class="about-card"><div class="about-inner"><p class="eyebrow">ABOUT THE SCROLL</p><h1>Big opportunities. One swipe away.</h1><p>Built for Oakland youth ages 14–19. We collect scholarship, internship, and job leads in one place and link you to the organization that runs each one. The Student Loans section explains borrowing and links to Federal Student Aid.</p><p>Listings were checked on Dec 1, 2026. Openings, deadlines, and eligibility can change. Always confirm on the official source before applying. Loan rules and rates can change too; check the current terms before borrowing.</p><p>Your profile, saved cards, inbox, writing drafts, and application tracker belong to your signed-in student account. Student conversations require accepted connection requests and are not monitored live. Teachers can send catalog listings when you share your teacher code; they do not see your profile or inbox. The writing guide uses only your words and does not submit applications.</p><a href="#feed" id="backToFeed">Explore opportunities</a></div></section>`;
  } else if (state.tab === "feed" && state.type === "loan") {
    feed.innerHTML = loanGuide.map(loanCardHTML).join('');
  } else if (!items.length) {
    feed.innerHTML = `<section class="empty"><div class="empty-inner"><div class="empty-symbol" aria-hidden="true">✳</div><h1>${state.tab === "saved" ? "Nothing saved yet." : state.tab === "shared" ? "Nothing from teachers yet." : "No matches yet."}</h1><p>${state.tab === "saved" ? "Tap Save on a card to keep it in your account." : state.tab === "shared" ? "Share your code with a trusted teacher to get recommendations here." : state.location ? `No listings in our catalog match ${escapeHTML(state.location)} and your current filters. Try a nearby city, Remote, or clear the filters.` : "Try another age or opportunity type."}</p><button id="emptyAction" type="button">${state.tab === "saved" || state.tab === "shared" ? "Explore opportunities" : "Clear filters"}</button></div></section>`;
  } else { feed.innerHTML = insertSponsor(items, cardHTML, activeSponsor(sponsorCampaigns, state, items.length)); }
  swipeControls.hidden = feed.querySelectorAll('.swipe-card').length < 2;
  const filter = document.getElementById("filterToggle");
  const hasLocation = state.tab === "feed" && state.type !== "loan" && Boolean(state.location);
  filter.textContent = hasLocation ? 'Filters (1)' : 'Filters';
  filter.setAttribute('aria-label', hasLocation ? `Open filters. Location: ${state.location}` : 'Open filters');
  document.getElementById("clearLocation").hidden = !state.location;
  feed.scrollTop = preserveScroll ? previousScroll : 0;
  document.getElementById("savedCount").textContent = state.saved.size;
  document.getElementById("savedCount").hidden = state.saved.size === 0;
  document.getElementById("sharedCount").textContent = new Set(state.recommendations.map(item => item.opportunityId)).size;
  document.getElementById("sharedCount").hidden = state.recommendations.length === 0;
  document.querySelectorAll(".segmented button[data-type]").forEach(button => button.classList.toggle("active", button.dataset.type === state.type));
  for (const [id, tab] of [["feedTab", "feed"], ["sharedTab", "shared"], ["savedTab", "saved"], ["aboutTab", "about"]]) {
    const button = document.getElementById(id);
    button.classList.toggle("active", state.tab === tab);
    if (state.tab === tab) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current");
  }
}
function showDetails(id) {
  const item = opportunities.find(value => value.id === id);
  if (!item) return;
  document.getElementById("dialogContent").innerHTML = `<span class="dialog-tag">${item.type === "scholarship" ? "SCHOLARSHIP" : item.type === "job" ? "JOB" : "INTERNSHIP"}</span><h2>${escapeHTML(item.title)}</h2><p><strong>${escapeHTML(item.organization)}</strong> · ${escapeHTML(item.ageLabel)}</p>${listingLocation(item.id) ? `<p><strong>Location:</strong> ${escapeHTML(listingLocation(item.id))}</p>` : ""}<h3>What it is</h3><p>${escapeHTML(item.summary)}</p><h3>Who can apply</h3><p>${escapeHTML(item.eligibility)}</p><h3>Your next step</h3><p>${escapeHTML(item.nextStep)}</p><a class="primary-action" href="${item.url}" target="_blank" rel="noopener noreferrer">Open official source</a><p class="source-line">Checked ${item.checked}. Confirm current details with the organization.</p>`;
  dialog.showModal();
}
function setTab(tab) { state.tab = tab; render(); }
document.getElementById("feedTab").addEventListener("click", () => setTab("feed"));
document.getElementById("sharedTab").addEventListener("click", () => setTab("shared"));
document.getElementById("savedTab").addEventListener("click", () => setTab("saved"));
document.getElementById("aboutTab").addEventListener("click", () => { setTab("about"); toggleFilters(false); });
document.getElementById("ageSelect").addEventListener("change", event => { state.age = event.target.value; state.tab = "feed"; render(); });
document.querySelector(".segmented").addEventListener("click", event => { const button = event.target.closest("button[data-type]"); if (!button) return; state.type = button.dataset.type; document.querySelectorAll(".segmented button").forEach(value => value.classList.toggle("active", value === button)); state.tab = "feed"; render(); });
const panel = document.getElementById("filterPanel");
const locationInput = document.getElementById("locationInput");
document.getElementById("locationSuggestions").replaceChildren(...suggestedLocations.map(location => new Option(location, location)));
document.getElementById("locationForm").addEventListener("submit", event => {
  event.preventDefault();
  state.location = locationInput.value.trim();
  state.tab = "feed";
  if (state.type === "loan") state.type = "all";
  render();
  toggleFilters(false);
  statusRegion.textContent = state.location ? `Showing ${filteredOpportunities().length} opportunities for ${state.location}` : "All locations";
});
document.getElementById("clearLocation").addEventListener("click", () => {
  state.location = "";
  locationInput.value = "";
  render();
  locationInput.focus();
});
function toggleFilters(open) { panel.hidden = !open; document.getElementById("filterToggle").setAttribute("aria-expanded", String(open)); if (open) locationInput.focus(); else document.getElementById("filterToggle").focus(); }
document.getElementById("filterToggle").addEventListener("click", () => toggleFilters(panel.hidden));
document.getElementById("filterClose").addEventListener("click", () => toggleFilters(false));
document.getElementById("dialogClose").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
feed.addEventListener("click", event => {
  const details = event.target.closest(".details-action"); if (details) { showDetails(details.dataset.id); return; }
  const save = event.target.closest(".save-action"); if (save) { const id = save.dataset.id; const wasSaved = state.saved.has(id); if (wasSaved) state.saved.delete(id); else state.saved.add(id); statusRegion.textContent = wasSaved ? "Opportunity removed from saved" : "Opportunity saved"; render(true); persistProfile().catch(() => { if (wasSaved) state.saved.add(id); else state.saved.delete(id); render(true); statusRegion.textContent = "Could not save. Please try again."; }); return; }
  if (event.target.closest(".loop-cue")) { loopToStart(); return; }
  if (event.target.closest("#emptyAction")) { if (state.tab === "saved" || state.tab === "shared") state.tab = "feed"; else { state.location = ""; locationInput.value = ""; state.age = "all"; state.type = "all"; document.getElementById("ageSelect").value = "all"; document.querySelectorAll(".segmented button").forEach(value => value.classList.toggle("active", value.dataset.type === "all")); } render(); }
  if (event.target.closest("#backToFeed")) { event.preventDefault(); setTab("feed"); }
});
const gate = document.getElementById('profileGate');
const profileForm = document.getElementById('profileForm');
const rolePanel = document.getElementById('rolePanel');
const profileError = document.getElementById('profileError');
function closeProfileGate() { gate.hidden = true; document.body.classList.remove('profile-loading'); render(); }
function openProfileGate(edit = false) {
  gate.hidden = false;
  document.body.classList.add('profile-loading');
  document.getElementById('signInPanel').hidden = true;
  rolePanel.hidden = true;
  profileForm.hidden = false;
  document.getElementById('shareCodePanel').hidden = !edit || !state.account?.shareCode;
  document.getElementById('shareCode').textContent = state.account?.shareCode || '';
  profileError.hidden = true;
  document.getElementById('profileTitle').textContent = edit ? 'Your profile.' : 'Make this yours.';
  document.getElementById('profileIntro').textContent = edit ? 'Update what you share to improve your matches.' : 'A few answers help us put useful opportunities first.';
  document.getElementById('profileCancel').hidden = !edit;
  document.getElementById('profileDelete').hidden = !edit;
  document.getElementById('profileSubmit').textContent = edit ? 'Save changes' : 'Save and explore';
  if (state.profile) {
    profileForm.elements.age.value = state.profile.age;
    profileForm.elements.grade.value = state.profile.grade;
    profileForm.elements.gpa.value = state.profile.gpa ?? '';
    profileForm.elements.gpaWeighted.checked = state.profile.gpaType === 'weighted';
    profileForm.elements.preferredType.value = state.profile.preferredType;
    profileForm.querySelectorAll('[name="oaklandResident"]').forEach(input => { input.checked = input.value === (state.profile.oaklandResident ? 'yes' : 'no'); });
    profileForm.querySelectorAll('[name="interests"]').forEach(input => { input.checked = state.profile.interests.includes(input.value); });
  }
}
document.getElementById('profileToggle').addEventListener('click', () => openProfileGate(true));
profileForm.elements.gpa.addEventListener('input', () => {
  if (Number(profileForm.elements.gpa.value) > 4) profileForm.elements.gpaWeighted.checked = true;
});
document.getElementById('profileCancel').addEventListener('click', closeProfileGate);
document.getElementById('copyCode').addEventListener('click', async () => { try { await navigator.clipboard.writeText(state.account.shareCode); statusRegion.textContent = 'Code copied'; document.getElementById('copyCode').textContent = 'Copied'; } catch { statusRegion.textContent = 'Copy the code shown above'; } });
document.getElementById('profileDelete').addEventListener('click', async () => {
  if (!confirm('Delete your account, profile, saved cards, inbox messages, drafts, tracker, and teacher recommendations? This cannot be undone.')) return;
  const response = await fetch('/api/account', { method: 'DELETE' });
  if (!response.ok) { profileError.textContent = 'Could not delete your profile. Please try again.'; profileError.hidden = false; return; }
  state.profile = null; state.account = null; state.saved.clear(); state.recommendations = []; profileForm.reset(); showRolePanel();
});
profileForm.addEventListener('submit', async event => {
  event.preventDefault();
  profileError.hidden = true;
  const data = new FormData(profileForm);
  try {
    const profile = normalizeProfile({ age: data.get('age'), grade: data.get('grade'), gpa: data.get('gpa'), gpaType: data.has('gpaWeighted') ? 'weighted' : 'unweighted', oaklandResident: data.get('oaklandResident') === 'yes', interests: data.getAll('interests'), preferredType: data.get('preferredType') });
    const response = await fetch('/api/me', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...profile, savedIds: [...state.saved] }) });
    if (!response.ok) throw new Error('Could not save your profile. Please try again.');
    state.profile = profile;
    try { localStorage.removeItem(storageKey); } catch {}
    closeProfileGate();
  } catch (error) { profileError.textContent = error.message; profileError.hidden = false; }
});
function showRolePanel() {
  gate.hidden = false;
  document.body.classList.add('profile-loading');
  document.getElementById('signInPanel').hidden = true;
  profileForm.hidden = true;
  rolePanel.hidden = false;
  document.getElementById('profileTitle').textContent = 'Join the scroll.';
  document.getElementById('profileIntro').textContent = 'Create a student or teacher account with your ChatGPT sign-in.';
}
async function createAccount(role) {
  const error = document.getElementById('roleError');
  error.hidden = true;
  const displayName = document.getElementById('teacherName').value.trim();
  try {
    const response = await fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role, ...(role === 'teacher' ? { displayName } : {}) }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not create account');
    state.account = data.account;
    if (role === 'teacher') location.href = '/teacher.html';
    else openProfileGate(false);
  } catch (cause) { error.textContent = cause.message; error.hidden = false; }
}
document.getElementById('studentRole').addEventListener('click', () => createAccount('student'));
document.getElementById('teacherRole').addEventListener('click', () => createAccount('teacher'));
function wrapIfNeeded(direction) {
  if (state.tab === 'about') return false;
  if (!shouldWrapFeed({ direction, scrollTop: feed.scrollTop, scrollHeight: feed.scrollHeight, clientHeight: feed.clientHeight, cardCount: feed.querySelectorAll('.card').length })) return false;
  loopToStart();
  return true;
}
function loopToStart() {
  feed.style.scrollSnapType = 'none';
  feed.scrollTop = 0;
  requestAnimationFrame(() => { feed.style.scrollSnapType = ''; });
  statusRegion.textContent = 'Back to the first opportunity';
}
feed.addEventListener('wheel', event => { if (event.deltaY > 0 && wrapIfNeeded(1)) event.preventDefault(); }, { passive: false });
let touchStartY = null;
let touchStartedAtEnd = false;
feed.addEventListener('touchstart', event => { touchStartY = event.touches[0]?.clientY ?? null; touchStartedAtEnd = shouldWrapFeed({ direction: 1, scrollTop: feed.scrollTop, scrollHeight: feed.scrollHeight, clientHeight: feed.clientHeight, cardCount: feed.querySelectorAll('.card').length }); }, { passive: true });
feed.addEventListener('touchend', event => { if (touchStartY !== null && touchStartedAtEnd && touchStartY - (event.changedTouches[0]?.clientY ?? touchStartY) > 50) wrapIfNeeded(1); touchStartY = null; }, { passive: true });
feed.addEventListener('keydown', event => { if (['ArrowDown','PageDown',' ','ArrowUp','PageUp'].includes(event.key) && event.target === feed && !swipeControls.hidden) { event.preventDefault(); moveOpportunity(event.key === 'ArrowUp' || event.key === 'PageUp' || event.shiftKey ? -1 : 1); } });
async function loadRecommendations() {
  const response = await fetch('/api/recommendations', { cache: 'no-store' });
  if (response.ok) state.recommendations = (await response.json()).recommendations || [];
}
async function boot() {
  try {
    const accountResponse = await fetch('/api/account', { cache: 'no-store' });
    if (accountResponse.status === 401) {
      document.getElementById('profileTitle').textContent = 'Sign in to find your fit.';
      document.getElementById('profileIntro').textContent = 'Create a student account and save opportunities across devices.';
      document.getElementById('signInPanel').hidden = false;
      return;
    }
    if (!accountResponse.ok) throw new Error('Could not load your account. Refresh to try again.');
    state.account = (await accountResponse.json()).account;
    if (!state.account) { showRolePanel(); return; }
    if (state.account.role === 'teacher') { location.href = '/teacher.html'; return; }
    const response = await fetch('/api/me', { cache: 'no-store' });
    if (!response.ok) throw new Error('Could not load your profile. Refresh to try again.');
    const data = await response.json();
    await Promise.all([loadRecommendations(), counselorRequest('/api/listings').then(data => { state.counselorPosts = data.posts || []; }).catch(() => {})]);
    if (data.profile) {
      state.profile = normalizeProfile(data.profile);
      state.saved = new Set(data.profile.savedIds ?? []);
      closeProfileGate();
    } else {
      state.saved = new Set(readSaved());
      openProfileGate(false);
    }
  } catch (error) {
    document.getElementById('profileTitle').textContent = 'Something went wrong.';
    document.getElementById('profileIntro').textContent = error.message;
  }
}
boot();
