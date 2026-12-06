const locations = new Map(Object.entries({
  "stanford-stars-2027": {"label":"Stanford, CA","keys":["Stanford","Palo Alto"]},
  "cee-rsi-2027": {"label":"Stanford, CA, or Cambridge, MA","keys":["Stanford","Palo Alto","Cambridge"]},
  "stanford-tri-valley-2027": {"label":"Tri-Valley, CA","keys":["Tri-Valley","Pleasanton"]},
  "stanford-precollegiate-2027": {"label":"Online","keys":["Remote"]},
  "wild-summer-2027": {"label":"Sierra Nevada, CA","keys":["Sierra Nevada"]},
  "opl-teen-volunteer": {"label":"Oakland, CA","keys":["Oakland"]},
  "accfb-volunteer": {"label":"Oakland, CA","keys":["Oakland"]},
  'ymha-2027': {label:'California; in-person or virtual', keys:['California','Remote']},
  'oakland-zoo-teen-guides': {label:'Oakland',keys:['Oakland']},
  'ross-business-2027': {label:'Ann Arbor, Michigan',keys:['Ann Arbor','Michigan']},

  'ucsf-ssrp-2027': {label:'Oakland, San Francisco or Berkeley placement; required Oakland events', keys:['Oakland','San Francisco','Berkeley']},
  'berkeley-lab-einr-2027': {label:'Berkeley Lab or virtual, depending on the project', keys:['Berkeley','Remote']},
  'kaiser-kp-launch-2027': {label:'Northern California; site depends on placement',keys:['Northern California']},
  yep: {label:'Oakland',keys:['Oakland']},
  curyj: {label:'Oakland',keys:['Oakland']},
  trybe: {label:'Oakland',keys:['Oakland']},
  'oakland-summer': {label:'Oakland',keys:['Oakland']},
  'youth-beat': {label:'Oakland',keys:['Oakland']},
  'team-oakland': {label:'Oakland',keys:['Oakland']},
  'oakland-recreation-aide': {label:'Oakland',keys:['Oakland']},
  'oakland-lifeguard': {label:'Oakland',keys:['Oakland']},
  'oakland-sports-official': {label:'Oakland',keys:['Oakland']},
  'east-bay-parks-jobs': {label:'East Bay parks; site depends on the job',keys:['East Bay']},
}));
const normal = value => value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[,]/g,' ').replace(/\s+/g,' ').trim().replace(/\s+(?:ca|california)$/,'');
const aliases = new Map([['sf','san francisco'],['sfo','san francisco'],['online','remote'],['virtual','remote']]);
export const suggestedLocations = ['Oakland','Berkeley','San Francisco','East Bay','Remote','Northern California'];
export const listingLocation = id => locations.get(id)?.label || '';
export function matchesLocation(id, query = '', listedLocation = '') {
  const typed = normal(query);
  if (!typed) return true;
  const target = aliases.get(typed) || typed;
  const keys = locations.get(id)?.keys.map(normal) || listedLocation.split(/[,;\/]|\bor\b/i).map(normal).filter(Boolean);
  if (target === 'east bay') return keys.some(key => ['east bay','oakland','berkeley'].includes(key));
  return keys.some(key => key === target || (target.length >= 3 && key.startsWith(target)));
}
