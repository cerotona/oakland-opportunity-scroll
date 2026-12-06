import { opportunities, opportunityAttributes, opportunityRecognition } from './catalog.js';
const form = document.getElementById('sendForm');
const select = form.elements.opportunityId;
const status = document.getElementById('sendStatus');
const preview = document.getElementById('listingPreview');
const escapeHTML = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const topicNames = { arts:'Arts & media', technology:'Technology', science:'Science', health:'Health', business:'Business', community:'Community', environment:'Environment', sports:'Sports' };
for (const type of ['scholarship', 'internship', 'job']) {
  const group = document.createElement('optgroup');
  group.label = type === 'job' ? 'Jobs' : `${type[0].toUpperCase()}${type.slice(1)}s`;
  for (const item of opportunities.filter(item => item.type === type)) {
    const option = document.createElement('option'); option.value = item.id; option.textContent = `${item.title} · ${item.organization}`; group.append(option);
  }
  select.append(group);
}
select.addEventListener('change', () => {
  const item = opportunities.find(value => value.id === select.value);
  preview.hidden = !item;
  preview.innerHTML = item ? `<strong>${escapeHTML(item.title)}</strong><p>${escapeHTML(item.summary)}</p><a href="${item.url}" target="_blank" rel="noopener noreferrer">View official source</a>` : '';
});
function renderOpportunityLibrary() {
  const query = document.getElementById('catalogSearch').value.trim().toLowerCase();
  const type = document.getElementById('catalogType').value;
  const matches = opportunities.filter(item => {
    const searchable = [item.title, item.organization, item.type, item.summary, item.eligibility, item.offer, ...(opportunityAttributes[item.id]?.topics || [])].join(' ').toLowerCase();
    return (type === 'all' || item.type === type) && (!query || searchable.includes(query));
  });
  document.getElementById('opportunityLibrary').innerHTML = matches.length ? matches.map(item => {
    const attributes = opportunityAttributes[item.id] || {};
    const grades = attributes.grades?.map(grade => ({9:'9th',10:'10th',11:'11th',12:'12th',recent:'Recent graduates'}[grade] || grade)).join(', ');
    const topics = attributes.topics?.map(topic => topicNames[topic] || topic).join(', ');
    const target = [item.ageLabel, item.ages?.length ? `Ages ${item.ages.join(', ')}` : '', grades ? `Grades: ${grades}` : '', attributes.oaklandOnly ? 'Oakland residents' : ''].filter(Boolean).filter((value, index, all) => all.indexOf(value) === index).join(' · ');
    const kind = item.type === 'scholarship' ? 'Scholarship' : item.type === 'job' ? 'Job' : 'Internship';
    const recognition = opportunityRecognition[item.id] || [];
    return `<details class="catalog-card"><summary><span><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(kind)} · ${escapeHTML(item.organization)}</small></span><span class="catalog-offer">${escapeHTML(item.offer)}</span></summary><div class="catalog-detail"><p class="catalog-summary">${escapeHTML(item.summary)}</p><div class="catalog-detail-grid"><section><h3>Who it targets</h3><p>${escapeHTML(target || 'See official source for audience details.')}</p><p>${escapeHTML(item.eligibility)}</p></section><section><h3>What it offers</h3><p><strong>${escapeHTML(item.offer)}</strong> · ${escapeHTML(item.status)}</p>${topics ? `<p><strong>Fields:</strong> ${escapeHTML(topics)}</p>` : ''}</section><section><h3>Student next steps</h3><p>${escapeHTML(item.nextStep)}</p></section></div><section class="catalog-recognition"><h3>Published coverage & recognition</h3>${recognition.length ? recognition.map(entry => `<p><a href="${entry.url}" target="_blank" rel="noopener noreferrer">${escapeHTML(entry.label)} ↗</a><small>${escapeHTML(entry.detail)}</small></p>`).join('') : '<p>No verified coverage or recognition is recorded in the catalog.</p>'}</section><p class="catalog-source"><a href="${item.url}" target="_blank" rel="noopener noreferrer">${escapeHTML(item.source)} ↗</a><span>Checked ${escapeHTML(item.checked)}</span></p></div></details>`;
  }).join('') : '<p class="catalog-empty">No listings match that search. Try another title, organization, or type.</p>';
}
document.getElementById('catalogSearch').addEventListener('input', renderOpportunityLibrary);
document.getElementById('catalogType').addEventListener('change', renderOpportunityLibrary);
document.getElementById('refreshInquiries').addEventListener('click', loadInquiries);
async function loadSent() {
  const response = await fetch('/api/recommendations', { cache: 'no-store' });
  if (!response.ok) return;
  const rows = (await response.json()).recommendations || [];
  document.getElementById('sentList').innerHTML = rows.length ? rows.slice(0, 20).map(row => {
    const item = opportunities.find(value => value.id === row.opportunityId);
    return `<div class="sent-item"><strong>${escapeHTML(item?.title || 'Opportunity')}</strong><span>${escapeHTML(new Date(row.createdAt).toLocaleDateString())}</span></div>`;
  }).join('') : '<p>No recommendations sent yet.</p>';
}
function renderInquiries(rows) {
  const root = document.getElementById('inquiryList');
  root.innerHTML = rows.length ? rows.map(row => {
    const item = opportunities.find(value => value.id === row.opportunityId);
    const student = row.student || {};
    const interests = (student.interests || []).map(value => topicNames[value] || value).join(', ');
    return `<article class="inquiry-card"><div class="inquiry-heading"><div><span class="inquiry-status ${row.status === 'new' ? 'is-new' : ''}">${row.status === 'new' ? 'New' : 'Reviewed'}</span><h3>${escapeHTML(item?.title || row.opportunityId)}</h3><p>${escapeHTML(item?.organization || 'Catalog opportunity')} · Received ${escapeHTML(new Date(row.createdAt).toLocaleString())}</p></div>${row.status === 'new' ? `<button class="review-inquiry" type="button" data-id="${escapeHTML(row.id)}">Mark reviewed</button>` : ''}</div><div class="inquiry-summary"><section><strong>Student fit</strong><p>Age ${escapeHTML(student.age ?? 'Not shared')} · Grade ${escapeHTML(({9:'9th',10:'10th',11:'11th',12:'12th',recent:'Recent graduate'})[student.grade] || student.grade || 'Not shared')} · ${student.oaklandResident ? 'Oakland resident' : 'Not identified as Oakland resident'}</p><p><b>Interests:</b> ${escapeHTML(interests || 'None selected')}</p></section><section><strong>Opportunity summary</strong><p>${escapeHTML(item?.summary || 'See the full app catalog for listing details.')}</p><p><b>Audience:</b> ${escapeHTML(item?.ageLabel || 'Review listing criteria')} · ${escapeHTML(item?.eligibility || '')}</p><p><b>Offer:</b> ${escapeHTML(item?.offer || 'See listing')} · ${escapeHTML(item?.status || '')}</p><p><b>Next step:</b> ${escapeHTML(item?.nextStep || 'Open the source listing')}</p>${(opportunityRecognition[row.opportunityId] || []).map(entry => `<p class="recognition-link"><b>Published coverage:</b> <a href="${entry.url}" target="_blank" rel="noopener noreferrer">${escapeHTML(entry.label)} ↗</a><small>${escapeHTML(entry.detail)}</small></p>`).join('') || '<p class="recognition-link"><b>Published coverage & recognition:</b> No verified items recorded in the catalog.</p>'}<p><a href="${item?.url || '#'}" target="_blank" rel="noopener noreferrer">${escapeHTML(item?.source || 'Opportunity source')} ↗</a> · Checked ${escapeHTML(item?.checked || 'date unavailable')}</p></section></div><blockquote>${escapeHTML(row.message)}</blockquote></article>`;
  }).join('') : '<p>No student inquiries yet. Share your counselor code with students.</p>';
  root.querySelectorAll('.review-inquiry').forEach(button => button.addEventListener('click', async () => {
    button.disabled = true;
    const response = await fetch('/api/opportunity-inquiries', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: button.dataset.id, status: 'reviewed' }) });
    if (response.ok) await loadInquiries(); else button.disabled = false;
  }));
}
async function loadInquiries() {
  const response = await fetch('/api/opportunity-inquiries', { cache: 'no-store' });
  if (!response.ok) return;
  renderInquiries((await response.json()).inquiries || []);
}
form.addEventListener('submit', async event => {
  event.preventDefault(); status.textContent = 'Sending…';
  const data = new FormData(form);
  try {
    const response = await fetch('/api/recommendations', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ studentCode:String(data.get('studentCode')).trim().toUpperCase(), opportunityId:data.get('opportunityId'), note:data.get('note') }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not send the listing');
    status.textContent = 'Sent. It will appear in the student’s “For you” tab.';
    form.elements.note.value = '';
    await loadSent();
  } catch (error) { status.textContent = error.message; }
});
document.getElementById('deleteAccount').addEventListener('click', async () => {
  if (!confirm('Delete your teacher account, recommendations you sent, counselor code, and student inquiries?')) return;
  const response = await fetch('/api/account', { method:'DELETE' });
  if (response.ok) location.href = '/feed.html'; else alert('Could not delete account. Try again.');
});
async function boot() {
  try {
    const response = await fetch('/api/account', { cache:'no-store' });
    if (response.status === 401) { location.href = '/signin-with-chatgpt?return_to=%2Fteacher.html'; return; }
    if (!response.ok) throw new Error('Could not load your account.');
    const account = (await response.json()).account;
    if (account?.role !== 'teacher') { location.href = '/feed.html'; return; }
    document.getElementById('loading').hidden = true;
    document.getElementById('teacherContent').hidden = false;
    document.getElementById('counselorCode').textContent = account.counselorCode || 'Unavailable';
    document.getElementById('copyCounselorCode').addEventListener('click', async () => { try { await navigator.clipboard.writeText(account.counselorCode); document.getElementById('copyCounselorCode').textContent = 'Copied'; } catch { document.getElementById('counselorCode').focus?.(); } });
    renderOpportunityLibrary();
    await loadSent();
    await loadInquiries();
    window.setInterval(loadInquiries, 30_000);
  } catch (error) { document.getElementById('loading').textContent = error.message; }
}
boot();
