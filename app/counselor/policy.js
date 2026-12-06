export function canPost(role) {
  return role === 'counselor' || role === 'admin';
}
export function canArchive(actor, authorId, role) {
  return canPost(role) && (role === 'admin' || actor === authorId);
}
export function pacificDate(now = new Date()) {
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const part=key=>parts.find(({type})=>type===key).value;
  return [part('year'),part('month'),part('day')].join('-');
}
export function parsePosting(body, today = pacificDate()) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Enter the listing details.');
  function read(key,max) {
    const value=typeof body[key]==='string' ? body[key].trim() : '';
    if (!value || value.length>max || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)) throw new Error(`Check the ${key} field (1–${max} characters).`);
    return value;
  }
  if (!['internship','job','scholarship'].includes(body.type)) throw new Error('Choose a listing type.');
  if (!Number.isInteger(body.minAge)||!Number.isInteger(body.maxAge)||body.minAge<14||body.maxAge>19||body.minAge>body.maxAge) throw new Error('Enter a valid age range between 14 and 19.');
  let url;
  try {url=new URL(read("url",600));} catch {}
  if(!url || url.protocol!=='https:' || url.username || url.password || !url.hostname.includes('.')) throw new Error('Use an official HTTPS application link.');
  const date=typeof body.deadline==='string' && /^\d{4}-\d{2}-\d{2}$/.test(body.deadline) ? new Date(body.deadline+'T00:00:00Z') : null;
  if (!date || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==body.deadline || body.deadline<today) throw new Error('Enter a deadline of today or later.');
  return {title:read("title",110),organization:read("organization",100),summary:read("summary",600),eligibility:read("eligibility",350),offer:read("offer",90),location:read("location",110),url:url.href,type:body.type,minAge:body.minAge,maxAge:body.maxAge,deadline:body.deadline};
}
