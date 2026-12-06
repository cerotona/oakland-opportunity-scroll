import { normalizeProfile, rankOpportunities } from './profile.js';
import { opportunities, opportunityAttributes, opportunityRecognition } from './catalog.js';
import { shouldWrapFeed } from './feed-loop.js';
import { loanGuide } from './loan-guide.js';

const storageKey = "oakland-opportunity-saved-v1";
const initialTab = location.hash === "#following" ? "following" : location.hash === "#range" ? "range" : location.hash === "#saved" ? "saved" : "feed";
const initialType = location.hash === "#loans" ? "loan" : "all";
const rangeKey = "oakland-opportunity-range-v1";
const savedRange = (() => { try { return localStorage.getItem(rangeKey) || "county"; } catch { return "county"; } })();
const state = { age: "all", type: initialType, tab: initialTab, range: ["local", "county", "state", "country"].includes(savedRange) ? savedRange : "county", saved: new Set(), profile: null, account: null, recommendations: [] };
const feed = document.getElementById("feed");
const statusRegion = document.getElementById("liveStatus");
const dialog = document.getElementById("detailsDialog");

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
  const categoryMatches = item => state.type === "all" || (state.type === "loan" && state.tab !== "feed") || item.type === state.type;
  const scopeRank = { local: 0, county: 1, state: 2, country: 3 };
  const itemScope = item => item.scope || (item.oaklandOnly ? "local" : item.id === "calkids" ? "state" : ["ebmud", "rising-sun", "new-door", "trybe", "east-bay-parks-jobs"].includes(item.id) ? "county" : "country");
  return prioritized.filter(item => (state.age === "all" || item.ages.includes(Number(state.age))) && categoryMatches(item) && (state.tab !== "saved" || state.saved.has(item.id)) && state.tab !== "following" && (state.tab === "range" ? scopeRank[itemScope(item)] <= scopeRank[state.range] : state.tab !== "feed" || scopeRank[itemScope(item)] <= scopeRank[state.range]));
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
  const recommendation = state.recommendations.find(value => value.opportunityId === item.id);
  const saved = state.saved.has(item.id);
  return `<article class="card" style="--accent:${item.accent};--bg:${item.bg};--glow:${item.glow}" aria-label="${escapeHTML(item.title)}">
    <div class="card-art" aria-hidden="true">${escapeHTML(item.art)}</div>
    <div class="card-content"><div class="card-topline"><span class="tag">${item.type === "scholarship" ? "SCHOLARSHIP" : item.type === "job" ? "JOB" : "INTERNSHIP"}</span><span class="tag secondary">${escapeHTML(item.status)}</span></div>
      ${recommendation ? `<div class="teacher-note"><strong>Sent by ${escapeHTML(recommendation.teacherName)}</strong><small>Teacher role is self-declared</small>${recommendation.note ? `<span>${escapeHTML(recommendation.note)}</span>` : ""}</div>` : ""}
      <h1>${escapeHTML(item.title)}</h1><div class="org">${escapeHTML(item.organization)}</div><p class="summary">${escapeHTML(item.summary)}</p>
      ${item.matchReason ? `<div class="match-reason">Suggested because: ${escapeHTML(item.matchReason)}</div>` : ""}
      <div class="facts"><span class="fact"><b>WHO</b> ${escapeHTML(item.ageLabel)}</span><span class="fact"><b>WHAT</b> ${escapeHTML(item.offer)}</span></div>
      <div class="actions"><button class="primary-action details-action" type="button" data-id="${item.id}">See details</button><a class="secondary-action" href="${item.url}" target="_blank" rel="noopener noreferrer" aria-label="Open official source for ${escapeHTML(item.title)}">Official source</a><button class="save-action like-action" type="button" data-id="${item.id}" aria-pressed="${saved}" aria-label="${saved ? "Unlike" : "Like"} and save this opportunity">${saved ? "♥ Liked" : "♡ Like"}</button><button class="save-action share-action" type="button" data-id="${item.id}" data-title="${escapeHTML(item.title)}" aria-label="Share ${escapeHTML(item.title)}">↗ Share</button></div>
      <div class="next-actions"><a href="/writer.html?opportunity=${encodeURIComponent(item.id)}">Write a draft</a><a href="/tracker.html?opportunity=${encodeURIComponent(item.id)}">Track this</a></div>
      <div class="source-line">Source: <a href="${item.url}" target="_blank" rel="noopener noreferrer">${escapeHTML(item.source)}</a> · Checked ${item.checked}</div>
    </div>${index === 0 ? '<div class="scroll-cue" aria-hidden="true">SCROLL TO EXPLORE ↓</div>' : index === allItems.length - 1 && allItems.length > 1 ? '<button class="loop-cue" type="button">Back to first opportunity</button>' : ""}</article>`;
}
function render(preserveScroll = false) {
  const previousScroll = feed.scrollTop;
  const items = filteredOpportunities();
  if (state.tab === "range") {
    const steps = [{ id: "local", title: "Oakland", detail: "Your city" }, { id: "county", title: "Alameda County", detail: "Nearby opportunities" }, { id: "state", title: "California", detail: "Across your state" }, { id: "country", title: "Nationwide", detail: "Across the country" }];
    feed.innerHTML = `<section class="range-screen"><div class="range-panel"><p class="eyebrow">YOUR OPPORTUNITY RADIUS</p><h1>How far should we look?</h1><p>Move the crosshair to choose how far from Oakland your opportunities can be.</p><div class="range-control"><div class="range-rail" aria-hidden="true"><span class="range-rail-fill" style="height:${({ local: 0, county: 33, state: 66, country: 100 })[state.range]}%"></span><span class="range-crosshair" style="bottom:${({ local: 0, county: 33, state: 66, country: 100 })[state.range]}%">⌖</span></div><input class="range-slider" type="range" min="0" max="3" step="1" value="${["local", "county", "state", "country"].indexOf(state.range)}" aria-label="Choose opportunity search distance"><div class="range-options" role="group" aria-label="Opportunity search distance">${steps.map(step => `<button type="button" class="range-option ${state.range === step.id ? "selected" : ""}" data-range="${step.id}" aria-pressed="${state.range === step.id}"><span class="range-option-title">${step.title}</span><span class="range-option-detail">${step.detail}</span></button>`).join("")}</div></div><div class="range-current"><span>Showing opportunities within</span><strong>${steps.find(step => step.id === state.range).title}</strong></div><button class="range-done" type="button" id="rangeDone">Show my opportunities <span>→</span></button></div></section>`;
  } else if (state.tab === "about") {
    feed.innerHTML = `<section class="about-card"><div class="about-inner"><p class="eyebrow">ABOUT THE SCROLL</p><h1>Big opportunities. One swipe away.</h1><p>Built for Oakland youth ages 14–19. We collect scholarship, internship, and job leads in one place and link you to the organization that runs each one. The Student Loans section explains borrowing and links to Federal Student Aid.</p><p>Listings were checked on Dec 1, 2026. Openings, deadlines, and eligibility can change. Always confirm on the official source before applying. Loan rules and rates can change too; check the current terms before borrowing.</p><p>Your profile, saved cards, inbox, writing drafts, and application tracker belong to your signed-in student account. Student conversations require accepted connection requests and are not monitored live. Counselors can see the age, grade, Oakland residency, and selected interests only when you choose to share them in a listing inquiry; GPA and email are not included. The writing guide uses only your words and does not submit applications.</p><a href="#feed" id="backToFeed">Explore opportunities</a></div></section>`;
  } else if (state.tab === "feed" && state.type === "loan") {
    feed.innerHTML = loanGuide.map(loanCardHTML).join('');
  } else if (!items.length) {
    feed.innerHTML = `<section class="empty"><div class="empty-inner"><div class="empty-symbol" aria-hidden="true">✳</div><h1>${state.tab === "saved" ? "Nothing saved yet." : state.tab === "following" ? "Your counselor feed starts here." : "No matches yet."}</h1><p>${state.tab === "saved" ? "Tap Like on a card to keep it in your saved opportunities." : state.tab === "following" ? "School counselor accounts you follow will share opportunities here. Counselor profiles and following are coming soon." : "Try another age or opportunity type, or widen your search range."}</p><button id="emptyAction" type="button">${state.tab === "saved" || state.tab === "following" ? "Explore opportunities" : "Clear filters"}</button></div></section>`;
  } else { feed.innerHTML = items.map((item, index) => cardHTML(item, index, items)).join(""); }
  feed.scrollTop = preserveScroll ? previousScroll : 0;
  document.getElementById("savedCount").textContent = state.saved.size;
  document.getElementById("savedCount").hidden = state.saved.size === 0;
  document.getElementById("rangeBadge").textContent = ({ local: "Oakland", county: "Alameda", state: "California", country: "US" })[state.range];
  document.querySelectorAll(".segmented button[data-type]").forEach(button => button.classList.toggle("active", button.dataset.type === state.type));
  for (const [id, tab] of [["forYouTopTab", "feed"], ["followingTopTab", "following"], ["rangeTopTab", "range"], ["savedTab", "saved"], ["aboutTab", "about"]]) {
    const button = document.getElementById(id);
    button.classList.toggle("active", state.tab === tab);
    if (state.tab === tab) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current");
  }
}
function showDetails(id) {
  const item = opportunities.find(value => value.id === id);
  if (!item) return;
  const recognition = opportunityRecognition[item.id] || [];
  document.getElementById("dialogContent").innerHTML = `<span class="dialog-tag">${item.type === "scholarship" ? "SCHOLARSHIP" : item.type === "job" ? "JOB" : "INTERNSHIP"}</span><h2>${escapeHTML(item.title)}</h2><p><strong>${escapeHTML(item.organization)}</strong> · ${escapeHTML(item.ageLabel)}</p><h3>What it is</h3><p>${escapeHTML(item.summary)}</p><h3>Who can apply</h3><p>${escapeHTML(item.eligibility)}</p><h3>Your next step</h3><p>${escapeHTML(item.nextStep)}</p><h3>Published coverage & recognition</h3>${recognition.length ? recognition.map(entry => `<p class="dialog-recognition"><a href="${entry.url}" target="_blank" rel="noopener noreferrer">${escapeHTML(entry.label)} ↗</a><small>${escapeHTML(entry.detail)}</small></p>`).join('') : '<p>No verified coverage or recognition is recorded in the catalog.</p>'}<a class="primary-action" href="${item.url}" target="_blank" rel="noopener noreferrer">Open official source</a><p class="source-line">Checked ${item.checked}. Confirm current details with the organization.</p><form id="opportunityInquiryForm" class="opportunity-inquiry-form" data-opportunity-id="${escapeHTML(item.id)}"><h3>Ask a school counselor</h3><p>Send a private message about this listing. Enter the counselor code they shared with you.</p><label>Counselor code<input name="counselorCode" required maxlength="13" minlength="13" autocapitalize="characters" autocomplete="off" placeholder="C + 12 characters"></label><label>Your message<textarea name="message" required maxlength="1000" rows="4" placeholder="What would you like help understanding?"></textarea></label><label class="consent-line"><input name="shareProfile" type="checkbox" required><span>I agree to share my age, grade, Oakland residency, and selected interests with this counselor for this inquiry. My GPA and email will not be shared.</span></label><button class="primary-action" type="submit">Send inquiry</button><p id="inquiryStatus" role="status"></p></form>`;
  dialog.showModal();
}
function setTab(tab) { state.tab = tab; render(); }
document.getElementById("forYouTopTab").addEventListener("click", () => setTab("feed"));
document.getElementById("followingTopTab").addEventListener("click", () => setTab("following"));
document.getElementById("rangeTopTab").addEventListener("click", () => setTab("range"));
document.getElementById("savedTab").addEventListener("click", () => setTab("saved"));
document.getElementById("aboutTab").addEventListener("click", () => { setTab("about"); toggleFilters(false); });
document.getElementById("ageSelect").addEventListener("change", event => { state.age = event.target.value; state.tab = "feed"; render(); });
document.querySelector(".segmented").addEventListener("click", event => { const button = event.target.closest("button[data-type]"); if (!button) return; state.type = button.dataset.type; document.querySelectorAll(".segmented button").forEach(value => value.classList.toggle("active", value === button)); state.tab = "feed"; render(); });
const panel = document.getElementById("filterPanel");
function toggleFilters(open) { panel.hidden = !open; document.getElementById("filterToggle").setAttribute("aria-expanded", String(open)); if (open) document.getElementById("ageSelect").focus(); else document.getElementById("filterToggle").focus(); }
document.getElementById("filterToggle").addEventListener("click", () => toggleFilters(panel.hidden));
document.getElementById("filterClose").addEventListener("click", () => toggleFilters(false));
document.getElementById("dialogClose").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
document.getElementById("dialogContent").addEventListener("submit", async event => {
  if (event.target.id !== "opportunityInquiryForm") return;
  event.preventDefault();
  const form = event.target;
  const data = new FormData(form);
  const status = form.querySelector('#inquiryStatus');
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true; status.textContent = 'Sending…';
  try {
    const response = await fetch('/api/opportunity-inquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ counselorCode: String(data.get('counselorCode')).trim(), message: String(data.get('message')).trim(), shareProfile: data.has('shareProfile'), opportunityId: form.dataset.opportunityId }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not send your inquiry');
    status.textContent = 'Sent to your counselor. They can review it in their counselor desk.';
    form.reset();
  } catch (error) { status.textContent = error.message; }
  finally { button.disabled = false; }
});
feed.addEventListener("click", event => {
  const rangeButton = event.target.closest("[data-range]"); if (rangeButton) { state.range = rangeButton.dataset.range; try { localStorage.setItem(rangeKey, state.range); } catch {} render(); return; }
  if (event.target.closest("#rangeDone")) { setTab("feed"); return; }
  const details = event.target.closest(".details-action"); if (details) { showDetails(details.dataset.id); return; }
  const share = event.target.closest(".share-action"); if (share) { const url = `${location.origin}/feed.html#${encodeURIComponent(share.dataset.id)}`; const data = { title: share.dataset.title, text: `Take a look at ${share.dataset.title}`, url }; if (navigator.share) navigator.share(data).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => { statusRegion.textContent = "Opportunity link copied"; }).catch(() => { statusRegion.textContent = url; }); else statusRegion.textContent = url; return; }
  const save = event.target.closest(".save-action"); if (save) { const id = save.dataset.id; const wasSaved = state.saved.has(id); if (wasSaved) state.saved.delete(id); else state.saved.add(id); statusRegion.textContent = wasSaved ? "Opportunity removed from saved" : "Opportunity liked and saved"; render(true); persistProfile().catch(() => { if (wasSaved) state.saved.add(id); else state.saved.delete(id); render(true); statusRegion.textContent = "Could not save. Please try again."; }); return; }
  if (event.target.closest(".loop-cue")) { loopToStart(); return; }
  if (event.target.closest("#emptyAction")) { if (state.tab === "saved" || state.tab === "following") state.tab = "feed"; else { state.age = "all"; state.type = "all"; state.range = "country"; document.getElementById("ageSelect").value = "all"; document.querySelectorAll(".segmented button").forEach(value => value.classList.toggle("active", value.dataset.type === "all")); } render(); }
  if (event.target.closest("#backToFeed")) { event.preventDefault(); setTab("feed"); }
});
feed.addEventListener("input", event => { if (event.target.matches(".range-slider")) { state.range = ["local", "county", "state", "country"][Number(event.target.value)]; try { localStorage.setItem(rangeKey, state.range); } catch {} render(); } });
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
feed.addEventListener('keydown', event => { if (['ArrowDown', 'PageDown', ' '].includes(event.key) && event.target === feed) { if (wrapIfNeeded(1)) event.preventDefault(); } });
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
    await loadRecommendations();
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
