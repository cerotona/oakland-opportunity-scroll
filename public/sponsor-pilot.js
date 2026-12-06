// Leave empty until an actual sponsor and creative are approved.
export const sponsorCampaigns = [];
export const pilotExample = {
  id: 'example-design-workshop', advertiser: 'Example Oakland Studio',
  title: 'Try a design workshop', description: 'See how a local partner could feature a free beginner workshop for high school students.',
  offer: 'Illustrative example only. No registration or payment.',
};
const escape = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
export function activeSponsor(campaigns, {tab, type, age, location}, matchCount, now = Date.now()) {
  if (tab !== 'feed' || type !== 'all' || age !== 'all' || location || matchCount < 3) return null;
  for (const c of campaigns) {
    if (!c || c.approved !== true || ![c.id,c.advertiser,c.title,c.description,c.offer,c.url,c.startsAt,c.endsAt].every(v => typeof v === 'string' && v.trim())) continue;
    const start = Date.parse(c.startsAt), end = Date.parse(c.endsAt);
    if (!(start <= now && now < end && end - start <= 30 * 86400000)) continue;
    try {
      const url = new URL(c.url);
      if (url.protocol === 'https:' && !url.username && !url.password) return {...c, url: url.href};
    } catch {}
  }
  return null;
}
export function insertSponsor(items, card, sponsor, renderSponsor = sponsorCardHTML) {
  const blocks = items.map((item, index) => card(item, index, items));
  if (sponsor && blocks.length >= 3) blocks.splice(2, 0, renderSponsor(sponsor));
  return blocks.join('');
}
export function sponsorCardHTML(c, { demo = false } = {}) {
  return `<article class="card sponsor-card" aria-label="Paid ad: ${escape(c.title)}">
    <div class="card-art" aria-hidden="true">✺</div>
    <div class="card-content">
      <div class="card-topline"><span class="tag">PAID AD</span>${demo ? '<span class="tag secondary">PREVIEW ONLY</span>' : ''}</div>
      <h1>${escape(c.title)}</h1><div class="org">Paid placement by ${escape(c.advertiser)}</div>
      <p class="summary">${escape(c.description)}</p><div class="facts"><span class="fact"><b>OFFER</b> ${escape(c.offer)}</span></div>
      <div class="actions">${demo ? '<button class="primary-action demo-sponsor-action" type="button">Try sponsor button</button>' : `<a class="primary-action" href="${escape(c.url)}" target="_blank" rel="noopener noreferrer sponsored">Visit sponsor</a>`}</div>
      <p class="source-line">${demo ? 'Fictional sponsor for this preview.' : 'This is advertising, not an Opportunity Scroll recommendation. Verify details with the sponsor.'}</p>
    </div></article>`;
}
