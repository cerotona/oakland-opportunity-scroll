import { availability } from './availability.js';
import { opportunities, opportunityAttributes } from './catalog.js';
import { listingLocation, matchesLocation, suggestedLocations } from './listing-location.js';

const topicWords = {
  health:/\b(health(?:care)?|health care|medicine|medical|nurs\w*|hospital|biomedical|doctor)\b/,
  science:/\b(science|stem|research|biology|chemistry|laborator\w*|lab)\b/,
  technology:/\b(technology|tech|software|coding|programming|computer\w*|robotics)\b/,
  arts:/\b(art|arts|film|media|music|design|video|writing|poetry)\b/,
  business:/\b(business|entrepreneur\w*|finance|marketing)\b/,
  community:/\b(community|service|leadership|justice)\b/,
  environment:/\b(environment\w*|climate|garden\w*|water|parks|outdoor\w*)\b/,
  sports:/\b(sport\w*|coaching|lifeguard\w*|swimming|recreation|fitness)\b/,
};
const types = {internship:'Internships', job:'Jobs', scholarship:'Scholarships', program:'Programs', camp:'Camps', volunteer:'Volunteer'};
const cityNames = [...suggestedLocations.filter(c=>c!=='Remote'), 'SF'];
export function interpretRequest(input, previous = {}) {
  const s = input.toLowerCase().replace(/[’‘]/g,"'");
  const next = {...previous};
  const requestedTypes = [];
  if (/\binternships?\b/.test(s)) requestedTypes.push('internship');
  if (/\bjobs?\b/.test(s)) requestedTypes.push('job');
  if (/\bscholarships?\b/.test(s)) requestedTypes.push('scholarship');
  if (/\bcamps?\b|\bsummer programs?\b/.test(s)) requestedTypes.push('camp');
  if (/\bvolunteer(?:s|ing)?\b/.test(s)) requestedTypes.push('volunteer');
  if (/\bprograms?\b/.test(s) && !requestedTypes.length) requestedTypes.push('program');
  if (requestedTypes.length) next.types=requestedTypes;
  if (/\b(?:any|all) (?:type|types|opportunities)\b/.test(s)) delete next.types;
  if (/\b(?:any (?:pay|compensation)|paid or unpaid|doesn't have to (?:be paid|pay))\b/.test(s)) delete next.pay;
  else if (/\b(?:unpaid|not paid)\b/.test(s)) next.pay='unpaid';
  else if (/\b(?:paid|stipend|paying|pays|must pay)\b/.test(s)) next.pay='paid';
  if (/\b(?:any age|ignore age)\b/.test(s)) delete next.age;
  else {
    const age=s.match(/\b(?:i(?:'m| am)\s+|age[sd]?\s+|for\s+(?:a\s+)?)(1[4-9])\b|\b(1[4-9])[-\s]+years?[-\s]+old\b/);
    if(age) next.age=Number(age[1]||age[2]);
  }
  const topics = Object.keys(topicWords).filter(k=>topicWords[k].test(s));
  if (/\b(?:any subject|any field|any topic)\b/.test(s)) delete next.topics;
  else if (topics.length) next.topics=topics;
  if (/\b(?:anywhere|any (?:city|location)|no location preference)\b/.test(s)) delete next.location;
  else {
    const city = cityNames.find(v=>new RegExp('\\b'+v.toLowerCase()+'\\b').test(s));
    if (/\b(?:remote|virtual|online)\b/.test(s)) next.location='Remote';
    else if (city) next.location=city==='SF'?'San Francisco':city;
    else {
      const place=input.match(/\b(?:location:\s*|(?:in|near|around)\s+)([a-z][a-z .'-]{1,42})(?=[,!?;]|$)/i)?.[1]?.trim();
      if(place && !Object.values(topicWords).some(re=>re.test(place.toLowerCase())) && !/\b(?:summer|winter|spring|fall|month|weeks?|days?|school|person|the area)\b/i.test(place)) next.location=place;
    }
  }
  if (/\b(?:include upcoming|any deadline|any time)\b/.test(s)) delete next.open;
  else if (/\b(?:open now|accepting applications|still open|only open|open (?:jobs?|internships?|scholarships?|programs?|camps?|volunteer))\b/.test(s)) next.open=true;
  return next;
}
const isPaid = item => item.type !== 'scholarship' && /\bpaid\b|\bstipend\b|\/hour|\/week/i.test(item.offer) && !/\bunpaid\b/i.test(item.offer);
export function criteriaLabels(c) {
  return [
    c.types?.map(type=>types[type]).join(' or '), c.location, c.pay==='paid'?'Paid only':c.pay==='unpaid'?'Explicitly unpaid only':null,
    c.age ? `Age ${c.age}` : null, c.open ? 'Open now' : null, c.topics?.map(t=>t[0].toUpperCase()+t.slice(1)).join(' / '),
  ].filter(Boolean);
}
export function recommend(c, {now=Date.now(), limit=3, onlyOpen=false}={}) {
  if(!criteriaLabels(c).length) return [];
  return opportunities.flatMap(item=>{
    const available=availability(item,now);
    if(available==='closed') return [];
    if(c.types?.length && !c.types.includes(item.type)) return [];
    if(c.location && !matchesLocation(item.id,c.location)) return [];
    if(c.age && !item.ages.includes(c.age)) return [];
    if(c.pay==='paid' && !isPaid(item)) return [];
    if(c.pay==='unpaid' && !/\bunpaid\b|\bvolunteer\b/i.test(item.offer)) return [];
    if((c.open || onlyOpen) && available!=='open') return [];
    const tags=opportunityAttributes[item.id]?.topics || [];
    const topical=(c.topics||[]).filter(topic=>tags.includes(topic));
    const hard=Number(!!c.types?.length)+Number(!!c.location)+Number(!!c.age)+Number(!!c.pay)+Number(!!c.open);
    if(!hard && !topical.length) return [];
    const total=hard+Number(!!c.topics?.length)*2;
    const score=Math.round(100*(hard+(c.topics?.length?2*topical.length/c.topics.length:0))/total);
    const reasons=[];
    if(c.types?.length) reasons.push(`${types[item.type]} category matches`);
    if(c.location) reasons.push(`Location: ${listingLocation(item.id)}`);
    if(c.age) reasons.push(`Your age matches the catalog range; verify the provider’s cutoff`);
    if(c.pay) reasons.push(`Listed compensation: ${item.offer}`);
    if(c.open) reasons.push('Listed as accepting applications');
    if(topical.length) reasons.push(`Related to ${topical.join(', ')}`);
    const notes=[];
    if(c.topics?.length && topical.length<c.topics.length) notes.push(`No catalog tag for: ${c.topics.filter(t=>!topical.includes(t)).join(', ')}.`);
    if(available==='upcoming') notes.push('Upcoming; applications are not yet listed as open.');
    if(available==='unknown') notes.push('Check the provider for current availability.');
    return [{item,score,grade:score>=90?'A':score>=75?'B':score>=60?'C':'D',reasons,notes,available}];
  }).sort((a,b)=>b.score-a.score || Number(b.available==='open')-Number(a.available==='open')).slice(0,limit);
}
