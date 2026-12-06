export const ranges = [
  { id:'local', title:'Oakland', detail:'Opportunities with an Oakland location or placement' },
  { id:'county', title:'Alameda County', detail:'Include nearby cities and programs in the county' },
  { id:'state', title:'California', detail:'Include opportunities elsewhere in California' },
  { id:'country', title:'Nationwide', detail:'See every listing, including remote programs' },
];
// Where someone can actually participate, not the address of the provider’s HQ.
const scopeById = {
  'oakland-recreation-aide':'local','oakland-lifeguard':'local','oakland-sports-official':'local',
  'ucsf-ssrp-2027':'local','oakland-zoo-teen-guides':'local','oakland-promise-2027':'local',
  'opl-teen-volunteer':'local','accfb-volunteer':'local',
  'stanford-tri-valley-2027':'county',
  'kaiser-kp-launch-2027':'state','ymha-2027':'state','stanford-stars-2027':'state',
  'cee-rsi-2027':'state','wild-summer-2027':'state',
  'stanford-precollegiate-2027':'country','ross-business-2027':'country',
};
export const rangeIndex = id => ranges.findIndex(x=>x.id===id);
export const knownScope = id => Object.hasOwn(scopeById,id);
export function inRange(itemId, range) {
  const observed=Object.hasOwn(scopeById,itemId)?scopeById[itemId]:'country';
  return rangeIndex(observed)<=Math.max(0,rangeIndex(range));
}
export function togglePreference(values,id) {
  return values.has(id) ? new Set([...values].filter(x=>x!==id)) : new Set([...values,id]);
}
