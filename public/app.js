import { normalizeProfile, rankOpportunities } from './profile.js';

const checked = "Dec 1, 2026";
const opportunities = [
  {
    id: "oakland-promise-2027", type: "scholarship", title: "Oakland Promise Scholarship", organization: "Oakland Promise", ages: [16, 17, 18, 19], ageLabel: "Class of 2027", status: "Applications open", offer: "College funding", art: "$", accent: "#d7fa4b", bg: "#253843", glow: "#718b64", summary: "Graduating from an Oakland public or charter school in 2027? This scholarship can help pay for college or career training.", eligibility: "For eligible 2026–27 graduates of Oakland district or charter high schools. The program lists GPA, financial need, and postsecondary enrollment requirements. Review the official page for the full criteria.", nextStep: "Open the official application, register, and check its current deadline. The source page contains conflicting deadline dates, so confirm the date with Oakland Promise before you rely on it.", url: "https://scholarships.oaklandpromise.org/prog/class_of_2027_-_oakland_promise_scholarship_application/", source: "Official application portal", checked
  },
  {
    id: "calkids", type: "scholarship", title: "Check your CalKIDS money", organization: "CalKIDS · State of California", ages: [14, 15, 16, 17, 18, 19], ageLabel: "Eligible students", status: "Check eligibility", offer: "Education savings", art: "✳", accent: "#ffca58", bg: "#4c354c", glow: "#b36b6c", summary: "Some California public school students already have a scholarship account waiting. See whether you qualify and claim it.", eligibility: "Eligibility depends on California program rules and student records. An account is not guaranteed for every student; use the official eligibility check.", nextStep: "Visit CalKIDS, choose the student scholarship path, and follow its eligibility and claim steps.", url: "https://calkids.org/scholarship/", source: "Official CalKIDS site", checked
  },
  {
    id: "yep", type: "internship", title: "Your first paid work experience", organization: "Youth Employment Partnership", ages: [14, 15, 16, 17, 18], ageLabel: "Ages 14–18", status: "Check source", offer: "Paid internships", art: "Y", accent: "#fa88cb", bg: "#3f2e68", glow: "#9d5c9d", summary: "Explore summer and after-school internships in fields from recreation and food to offices and public service.", eligibility: "Youth Employment Partnership describes programs for Oakland youth ages 14–18. Placement and application requirements vary by program.", nextStep: "Visit YEP's youth employment page and contact the program about current openings and how to apply.", url: "https://www.yep.org/programs/youth-employment/", source: "Official YEP program page", checked
  },
  {
    id: "curyj", type: "internship", title: "Lead change in your community", organization: "Communities United for Restorative Youth Justice", ages: [14, 15, 16, 17, 18], ageLabel: "Ages 14–18", status: "Check source", offer: "Paid internship", art: "✊", accent: "#ff997a", bg: "#51312e", glow: "#ab5a4c", summary: "Homies 4 Justice connects systems-impacted Oakland youth with paid organizing, leadership, and job training.", eligibility: "For systems-impacted youth ages 14–18. Read the organizer's page for full participation details.", nextStep: "Open the official Homies 4 Justice page and ask CURYJ about its next cohort.", url: "https://curyj.org/programs/homies-4-justice/", source: "Official CURYJ program page", checked
  },
  {
    id: "trybe", type: "internship", title: "Grow with Trybe", organization: "Oakland Trybe", ages: [14, 15, 16, 17, 18, 19], ageLabel: "14–18 summer · 16+ weekends", status: "Check source", offer: "Paid internships", art: "T", accent: "#a7e8ff", bg: "#23455a", glow: "#468fa5", summary: "Trybe lists summer paid internships for ages 14–18 and weekend internships for youth 16 and older.", eligibility: "Summer internships are listed for ages 14–18; year-round weekend internships are listed for ages 16+. Confirm current placement availability directly.", nextStep: "Visit Trybe's youth page for its current sign-up instructions.", url: "https://www.oaklandtrybe.org/youth", source: "Official Trybe youth page", checked
  },
  {
    id: "ebmud", type: "internship", title: "Explore water careers", organization: "East Bay Municipal Utility District", ages: [14, 15, 16, 17, 18, 19], ageLabel: "High school students", status: "Check source", offer: "Paid stipend", art: "≈", accent: "#8df0d3", bg: "#214b50", glow: "#4fa496", summary: "A six-week summer internship offers hands-on experience and mentorship in water and wastewater careers.", eligibility: "EBMUD describes its High School Summer Internship for students in its service area. Age, school, and recruitment details should be confirmed on the official page.", nextStep: "Open EBMUD's internship page and check when the next high-school recruitment opens.", url: "https://www.ebmud.com/jobs/internship-and-training-programs", source: "Official EBMUD internship page", checked
  },
  {
    id: "oakland-summer", type: "internship", title: "Work this summer in Oakland", organization: "City of Oakland · Mayor's Summer Youth Employment Program", ages: [14, 15, 16, 17, 18, 19], ageLabel: "Ages 14–21 programwide", status: "Check providers", offer: "Paid summer work", art: "O", accent: "#f5ed83", bg: "#43422b", glow: "#ad9f57", summary: "The city's program connects Oakland youth with paid summer work through local partner organizations.", eligibility: "The program generally serves Oakland residents ages 14–21, but each provider has its own age range and requirements.", nextStep: "Open the City of Oakland provider list, find a program matching your age and neighborhood, and apply directly through that provider.", url: "https://www.oaklandca.gov/Government/Working-for-Oakland/Summer-Jobs-and-Internships-for-Youth/Youth-Employment-and-Training", source: "Official City of Oakland page", checked
  },
  {
    id: "youth-beat", type: "internship", title: "Turn creativity into a career", organization: "Youth Beat", ages: [16, 17, 18, 19], ageLabel: "Ages 16–24 program", status: "Check source", offer: "Media training", art: "▶", accent: "#bdadff", bg: "#302d57", glow: "#7766b7", summary: "Oakland youth can learn video and media skills through Youth Beat's training and career pathway programs.", eligibility: "Youth Beat's media pre-apprenticeship lists ages 16–24. Specific program opportunities and compensation may vary.", nextStep: "Visit Youth Beat's application page and check the current program and eligibility details.", url: "https://youthbeat.org/apply", source: "Official Youth Beat page", checked
  }
];

const opportunityAttributes = {
  "oakland-promise-2027": { topics: ["business", "science", "arts", "technology", "health"], grades: ["12"], minGpa: 2, oaklandOnly: true },
  "calkids": { topics: ["business", "science", "arts", "technology", "health"], grades: ["9", "10", "11", "12", "recent"] },
  "yep": { topics: ["business", "community", "sports"], grades: ["9", "10", "11", "12"], oaklandOnly: true },
  "curyj": { topics: ["community"], grades: ["9", "10", "11", "12"], oaklandOnly: true },
  "trybe": { topics: ["community", "sports"], grades: ["9", "10", "11", "12"] },
  "ebmud": { topics: ["science", "environment", "technology"], grades: ["9", "10", "11", "12"] },
  "oakland-summer": { topics: ["community", "environment", "business"], grades: ["9", "10", "11", "12", "recent"], oaklandOnly: true },
  "youth-beat": { topics: ["arts", "technology"], grades: ["10", "11", "12", "recent"] },
};
const storageKey = "oakland-opportunity-saved-v1";
const state = { age: "all", type: "all", tab: "feed", saved: new Set(), profile: null };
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
  return ordered.filter(item => (state.age === "all" || item.ages.includes(Number(state.age))) && (state.type === "all" || item.type === state.type) && (state.tab !== "saved" || state.saved.has(item.id)));
}
function cardHTML(item, index) {
  const saved = state.saved.has(item.id);
  return `<article class="card" style="--accent:${item.accent};--bg:${item.bg};--glow:${item.glow}" aria-label="${escapeHTML(item.title)}">
    <div class="card-art" aria-hidden="true">${escapeHTML(item.art)}</div>
    <div class="card-content"><div class="card-topline"><span class="tag">${item.type === "scholarship" ? "SCHOLARSHIP" : "INTERNSHIP + WORK"}</span><span class="tag secondary">${escapeHTML(item.status)}</span></div>
      <h1>${escapeHTML(item.title)}</h1><div class="org">${escapeHTML(item.organization)}</div><p class="summary">${escapeHTML(item.summary)}</p>
      ${item.matchReason ? `<div class="match-reason">Suggested because: ${escapeHTML(item.matchReason)}</div>` : ""}
      <div class="facts"><span class="fact"><b>WHO</b> ${escapeHTML(item.ageLabel)}</span><span class="fact"><b>WHAT</b> ${escapeHTML(item.offer)}</span></div>
      <div class="actions"><button class="primary-action details-action" type="button" data-id="${item.id}">See details</button><a class="secondary-action" href="${item.url}" target="_blank" rel="noopener noreferrer" aria-label="Open official source for ${escapeHTML(item.title)}">Official source</a><button class="save-action" type="button" data-id="${item.id}" aria-pressed="${saved}" aria-label="${saved ? "Remove from" : "Add to"} saved opportunities">${saved ? "♥ Saved" : "♡ Save"}</button></div>
      <div class="source-line">Source: <a href="${item.url}" target="_blank" rel="noopener noreferrer">${escapeHTML(item.source)}</a> · Checked ${item.checked}</div>
    </div>${index === 0 ? '<div class="scroll-cue" aria-hidden="true">SCROLL TO EXPLORE ↓</div>' : ""}</article>`;
}
function render(preserveScroll = false) {
  const previousScroll = feed.scrollTop;
  const items = filteredOpportunities();
  if (state.tab === "about") {
    feed.innerHTML = `<section class="about-card"><div class="about-inner"><p class="eyebrow">ABOUT THE SCROLL</p><h1>Big opportunities. One swipe away.</h1><p>Built for Oakland youth ages 14–19. We collect scholarship and internship leads in one place and link you to the organization that runs each one.</p><p>Listings were checked on Dec 1, 2026. Openings, deadlines, and eligibility can change. Always confirm on the official source before applying.</p><p>Your profile and saved cards are stored with your signed-in account. You can edit or delete them from My profile. We do not collect application forms.</p><a href="#feed" id="backToFeed">Explore opportunities</a></div></section>`;
  } else if (!items.length) {
    feed.innerHTML = `<section class="empty"><div class="empty-inner"><div class="empty-symbol" aria-hidden="true">✳</div><h1>${state.tab === "saved" ? "Nothing saved yet." : "No matches yet."}</h1><p>${state.tab === "saved" ? "Tap Save on a card to keep it here on this device." : "Try another age or opportunity type."}</p><button id="emptyAction" type="button">${state.tab === "saved" ? "Explore opportunities" : "Clear filters"}</button></div></section>`;
  } else { feed.innerHTML = items.map(cardHTML).join(""); }
  feed.scrollTop = preserveScroll ? previousScroll : 0;
  document.getElementById("savedCount").textContent = state.saved.size;
  document.getElementById("savedCount").hidden = state.saved.size === 0;
  for (const [id, tab] of [["feedTab", "feed"], ["savedTab", "saved"], ["aboutTab", "about"]]) {
    const button = document.getElementById(id);
    button.classList.toggle("active", state.tab === tab);
    if (state.tab === tab) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current");
  }
}
function showDetails(id) {
  const item = opportunities.find(value => value.id === id);
  if (!item) return;
  document.getElementById("dialogContent").innerHTML = `<span class="dialog-tag">${item.type === "scholarship" ? "SCHOLARSHIP" : "INTERNSHIP + WORK"}</span><h2>${escapeHTML(item.title)}</h2><p><strong>${escapeHTML(item.organization)}</strong> · ${escapeHTML(item.ageLabel)}</p><h3>What it is</h3><p>${escapeHTML(item.summary)}</p><h3>Who can apply</h3><p>${escapeHTML(item.eligibility)}</p><h3>Your next step</h3><p>${escapeHTML(item.nextStep)}</p><a class="primary-action" href="${item.url}" target="_blank" rel="noopener noreferrer">Open official source</a><p class="source-line">Checked ${item.checked}. Confirm current details with the organization.</p>`;
  dialog.showModal();
}
function setTab(tab) { state.tab = tab; render(); }
document.getElementById("feedTab").addEventListener("click", () => setTab("feed"));
document.getElementById("savedTab").addEventListener("click", () => setTab("saved"));
document.getElementById("aboutTab").addEventListener("click", () => setTab("about"));
document.getElementById("ageSelect").addEventListener("change", event => { state.age = event.target.value; state.tab = "feed"; render(); });
document.querySelector(".segmented").addEventListener("click", event => { const button = event.target.closest("button[data-type]"); if (!button) return; state.type = button.dataset.type; document.querySelectorAll(".segmented button").forEach(value => value.classList.toggle("active", value === button)); state.tab = "feed"; render(); });
const panel = document.getElementById("filterPanel");
function toggleFilters(open) { panel.hidden = !open; document.getElementById("filterToggle").setAttribute("aria-expanded", String(open)); if (open) document.getElementById("ageSelect").focus(); else document.getElementById("filterToggle").focus(); }
document.getElementById("filterToggle").addEventListener("click", () => toggleFilters(panel.hidden));
document.getElementById("filterClose").addEventListener("click", () => toggleFilters(false));
document.getElementById("dialogClose").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
feed.addEventListener("click", event => {
  const details = event.target.closest(".details-action"); if (details) { showDetails(details.dataset.id); return; }
  const save = event.target.closest(".save-action"); if (save) { const id = save.dataset.id; const wasSaved = state.saved.has(id); if (wasSaved) state.saved.delete(id); else state.saved.add(id); statusRegion.textContent = wasSaved ? "Opportunity removed from saved" : "Opportunity saved"; render(true); persistProfile().catch(() => { if (wasSaved) state.saved.add(id); else state.saved.delete(id); render(true); statusRegion.textContent = "Could not save. Please try again."; }); return; }
  if (event.target.closest("#emptyAction")) { if (state.tab === "saved") state.tab = "feed"; else { state.age = "all"; state.type = "all"; document.getElementById("ageSelect").value = "all"; document.querySelectorAll(".segmented button").forEach(value => value.classList.toggle("active", value.dataset.type === "all")); } render(); }
  if (event.target.closest("#backToFeed")) { event.preventDefault(); setTab("feed"); }
});
const gate = document.getElementById('profileGate');
const profileForm = document.getElementById('profileForm');
const profileError = document.getElementById('profileError');
function closeProfileGate() { gate.hidden = true; document.body.classList.remove('profile-loading'); render(); }
function openProfileGate(edit = false) {
  gate.hidden = false;
  document.body.classList.add('profile-loading');
  document.getElementById('signInPanel').hidden = true;
  profileForm.hidden = false;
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
    profileForm.elements.preferredType.value = state.profile.preferredType;
    profileForm.querySelectorAll('[name="oaklandResident"]').forEach(input => { input.checked = input.value === (state.profile.oaklandResident ? 'yes' : 'no'); });
    profileForm.querySelectorAll('[name="interests"]').forEach(input => { input.checked = state.profile.interests.includes(input.value); });
  }
}
document.getElementById('profileToggle').addEventListener('click', () => openProfileGate(true));
document.getElementById('profileCancel').addEventListener('click', closeProfileGate);
document.getElementById('profileDelete').addEventListener('click', async () => {
  if (!confirm('Delete your profile and saved cards? This cannot be undone.')) return;
  const response = await fetch('/api/me', { method: 'DELETE' });
  if (!response.ok) { profileError.textContent = 'Could not delete your profile. Please try again.'; profileError.hidden = false; return; }
  state.profile = null; state.saved.clear(); profileForm.reset(); openProfileGate(false);
});
profileForm.addEventListener('submit', async event => {
  event.preventDefault();
  profileError.hidden = true;
  const data = new FormData(profileForm);
  try {
    const profile = normalizeProfile({ age: data.get('age'), grade: data.get('grade'), gpa: data.get('gpa'), oaklandResident: data.get('oaklandResident') === 'yes', interests: data.getAll('interests'), preferredType: data.get('preferredType') });
    const response = await fetch('/api/me', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...profile, savedIds: [...state.saved] }) });
    if (!response.ok) throw new Error('Could not save your profile. Please try again.');
    state.profile = profile;
    try { localStorage.removeItem(storageKey); } catch {}
    closeProfileGate();
  } catch (error) { profileError.textContent = error.message; profileError.hidden = false; }
});
async function boot() {
  try {
    const response = await fetch('/api/me', { cache: 'no-store' });
    if (response.status === 401) {
      document.getElementById('profileTitle').textContent = 'Sign in to find your fit.';
      document.getElementById('profileIntro').textContent = 'Your profile and saved opportunities follow you across devices.';
      document.getElementById('signInPanel').hidden = false;
      return;
    }
    if (!response.ok) throw new Error('Could not load your profile. Refresh the page to try again.');
    const data = await response.json();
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
