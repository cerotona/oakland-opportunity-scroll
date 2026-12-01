const $ = id => document.getElementById(id);
const state = { data: null, activeId: null, activePeerName: '', poll: null };
const escapeHTML = value => String(value).replace(/[&<>"']/g, ch => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[ch]));
async function api(path, options) {
  const response = await fetch(path, { cache: 'no-store', ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Please try again.');
  return data;
}
function post(path, body, method = 'POST') { return api(path, { method, headers: { 'Content-Type':'application/json' }, body:JSON.stringify(body) }); }
function setStatus(id, message) { $(id).textContent = message; }
function showPanel(enabled) {
  $('loading').hidden = true;
  $('enablePanel').hidden = enabled;
  $('inboxPanel').hidden = !enabled;
}
function requestHTML(row, incoming) {
  const actions = incoming ? `<div class="request-actions"><button data-action="accept" data-id="${row.id}">Accept</button><button data-action="decline" data-id="${row.id}">Decline</button><button data-action="block" data-id="${row.id}">Block</button></div>` : `<div class="request-actions"><button data-action="cancel" data-id="${row.id}">Cancel request</button></div>`;
  return `<div class="request-card"><strong>${escapeHTML(row.peerName)}</strong><span>${incoming ? 'Wants to connect' : 'Waiting for a reply'}</span>${actions}</div>`;
}
function renderInbox() {
  const data = state.data;
  showPanel(data.enabled);
  if (!data.enabled) return;
  $('peerCode').textContent = data.peerCode;
  $('chatName').value = data.displayName;
  const inbound = data.connections.filter(row => row.direction === 'inbound');
  const outbound = data.connections.filter(row => row.direction === 'outbound');
  const accepted = data.connections.filter(row => row.status === 'accepted');
  $('connectionCount').textContent = `${accepted.length} connected`;
  $('inboundRequests').innerHTML = inbound.length ? `<h3>Requests for you</h3>${inbound.map(row => requestHTML(row, true)).join('')}` : '';
  $('outboundRequests').innerHTML = outbound.length ? `<h3>Sent requests</h3>${outbound.map(row => requestHTML(row, false)).join('')}` : '';
  $('conversations').innerHTML = accepted.length ? `<h3>Your chats</h3>${accepted.map(row => `<button class="conversation" data-id="${row.id}" type="button"><span class="avatar" aria-hidden="true">${escapeHTML(row.peerName.slice(0,1).toUpperCase())}</span><span><strong>${escapeHTML(row.peerName)}</strong><small>Open conversation</small></span></button>`).join('')}` : '<div class="no-chats"><strong>No conversations yet.</strong><p>Share your code or send a request to someone you know.</p></div>';
  if (state.activeId && !accepted.some(row => row.id === state.activeId)) closeThread();
}
async function refreshInbox() {
  state.data = await api('/api/inbox');
  renderInbox();
}
async function loadMessages() {
  if (!state.activeId) return;
  try {
    const data = await api(`/api/inbox/${encodeURIComponent(state.activeId)}/messages`);
    const list = $('messages');
    const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 90;
    list.innerHTML = data.messages.length ? data.messages.map(row => `<li class="message ${row.sender}"><span class="message-author">${row.sender === 'self' ? 'You' : escapeHTML(state.activePeerName)}</span><p>${escapeHTML(row.body)}</p><time datetime="${escapeHTML(row.createdAt)}">${escapeHTML(new Date(row.createdAt).toLocaleString())}</time></li>`).join('') : '<li class="no-messages">Say hello when you’re ready.</li>';
    if (nearBottom) list.scrollTop = list.scrollHeight;
  } catch (error) { setStatus('messageStatus', error.message); }
}
async function openThread(id) {
  const row = state.data.connections.find(item => item.id === id && item.status === 'accepted');
  if (!row) return;
  state.activeId = id; state.activePeerName = row.peerName;
  $('peerName').textContent = row.peerName;
  $('threadEmpty').hidden = true; $('threadContent').hidden = false;
  document.body.classList.add('thread-open');
  $('actionsMenu').hidden = true; $('threadMenu').setAttribute('aria-expanded','false');
  setStatus('messageStatus', '');
  await loadMessages();
  $('messageInput').focus();
}
function closeThread() {
  state.activeId = null; state.activePeerName = '';
  $('threadContent').hidden = true; $('threadEmpty').hidden = false;
  document.body.classList.remove('thread-open');
}
$('enableForm').addEventListener('submit', async event => {
  event.preventDefault(); setStatus('enableStatus','Creating your inbox…');
  try { await post('/api/inbox', { action:'enable', displayName:$('enableName').value }); await refreshInbox(); setStatus('enableStatus',''); }
  catch (error) { setStatus('enableStatus',error.message); }
});
$('requestForm').addEventListener('submit', async event => {
  event.preventDefault(); setStatus('requestStatus','Sending request…');
  try { await post('/api/inbox', { action:'request', peerCode:$('requestCode').value }); $('requestCode').value=''; await refreshInbox(); setStatus('requestStatus','Request sent. They can accept it from their inbox.'); }
  catch (error) { setStatus('requestStatus',error.message); }
});
$('copyPeerCode').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(state.data.peerCode); $('copyPeerCode').textContent = 'Copied'; }
  catch { $('copyPeerCode').textContent = 'Select the code'; }
});
$('nameForm').addEventListener('submit', async event => {
  event.preventDefault(); setStatus('nameStatus','Saving…');
  try { await post('/api/inbox', { displayName:$('chatName').value }, 'PATCH'); await refreshInbox(); setStatus('nameStatus','Saved.'); }
  catch (error) { setStatus('nameStatus',error.message); }
});
$('disableInbox').addEventListener('click', async () => {
  if (!confirm('Delete your student inbox, all its conversations, messages, and reports? This cannot be undone.')) return;
  try { await api('/api/inbox',{method:'DELETE'}); closeThread(); await refreshInbox(); }
  catch (error) { alert(error.message); }
});
$('listView').addEventListener('click', async event => {
  const action = event.target.closest('button[data-action]');
  if (action) {
    try { await post(`/api/inbox/${encodeURIComponent(action.dataset.id)}`, { action:action.dataset.action }, 'PATCH'); await refreshInbox(); }
    catch (error) { setStatus('requestStatus',error.message); }
    return;
  }
  const conversation = event.target.closest('button.conversation');
  if (conversation) openThread(conversation.dataset.id);
});
$('backToList').addEventListener('click', closeThread);
$('messageForm').addEventListener('submit', async event => {
  event.preventDefault(); if (!state.activeId) return;
  const body = $('messageInput').value;
  $('sendMessage').disabled = true; setStatus('messageStatus','Sending…');
  try { await post(`/api/inbox/${encodeURIComponent(state.activeId)}/messages`, { body }); $('messageInput').value=''; setStatus('messageStatus',''); await loadMessages(); await refreshInbox(); }
  catch (error) { setStatus('messageStatus',error.message); }
  finally { $('sendMessage').disabled = false; }
});
$('threadMenu').addEventListener('click', () => { $('actionsMenu').hidden = !$('actionsMenu').hidden; $('threadMenu').setAttribute('aria-expanded',String(!$('actionsMenu').hidden)); });
$('blockPeer').addEventListener('click', async () => {
  if (!state.activeId || !confirm('Block this student and close the conversation?')) return;
  try { await post(`/api/inbox/${encodeURIComponent(state.activeId)}`, { action:'block' }, 'PATCH'); closeThread(); await refreshInbox(); }
  catch (error) { setStatus('messageStatus',error.message); }
});
$('reportPeer').addEventListener('click', () => { $('actionsMenu').hidden = true; $('reportDialog').showModal(); });
$('cancelReport').addEventListener('click', () => $('reportDialog').close());
$('reportForm').addEventListener('submit', async event => {
  event.preventDefault(); if (!state.activeId) return;
  try { await post(`/api/inbox/${encodeURIComponent(state.activeId)}/report`, { reason:$('reportReason').value, details:$('reportDetails').value, messageId:null }); $('reportDialog').close(); closeThread(); await refreshInbox(); }
  catch (error) { setStatus('reportStatus',error.message); }
});
async function boot() {
  try { await refreshInbox(); state.poll = setInterval(async () => { if (document.hidden) return; try { await refreshInbox(); if (state.activeId) await loadMessages(); } catch {} }, 15000); }
  catch (error) { $('loading').innerHTML = `<p>${escapeHTML(error.message)}</p><a href="/feed.html">Return to the feed</a>`; }
}
boot();
