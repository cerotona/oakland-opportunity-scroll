import { opportunities } from './catalog.js';
const form = document.getElementById('sendForm');
const select = form.elements.opportunityId;
const status = document.getElementById('sendStatus');
const preview = document.getElementById('listingPreview');
const escapeHTML = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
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
async function loadSent() {
  const response = await fetch('/api/recommendations', { cache: 'no-store' });
  if (!response.ok) return;
  const rows = (await response.json()).recommendations || [];
  document.getElementById('sentList').innerHTML = rows.length ? rows.slice(0, 20).map(row => {
    const item = opportunities.find(value => value.id === row.opportunityId);
    return `<div class="sent-item"><strong>${escapeHTML(item?.title || 'Opportunity')}</strong><span>${escapeHTML(new Date(row.createdAt).toLocaleDateString())}</span></div>`;
  }).join('') : '<p>No recommendations sent yet.</p>';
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
  if (!confirm('Delete your teacher account and recommendations you sent?')) return;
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
    await loadSent();
  } catch (error) { document.getElementById('loading').textContent = error.message; }
}
boot();
