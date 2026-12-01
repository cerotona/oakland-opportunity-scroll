const grades = new Set(['9', '10', '11', '12', 'recent']);
const types = new Set(['both', 'scholarship', 'internship', 'job']);
const allowedInterests = new Set(['arts', 'technology', 'science', 'health', 'business', 'community', 'environment', 'sports']);

export function normalizeProfile(input) {
  const age = Number(input.age);
  if (!Number.isInteger(age) || age < 14 || age > 19) throw new Error('Choose an age from 14 to 19.');
  const grade = String(input.grade ?? '');
  if (!grades.has(grade)) throw new Error('Choose your current grade or recent graduate.');
  const rawGpa = input.gpa;
  const gpaType = input.gpaType ?? 'unweighted';
  if (gpaType !== 'weighted' && gpaType !== 'unweighted') throw new Error('Choose whether your GPA is weighted or unweighted.');
  let gpa = null;
  if (rawGpa !== '' && rawGpa !== null && rawGpa !== undefined) {
    gpa = Number(rawGpa);
    const maxGpa = gpaType === 'weighted' ? 10 : 4;
    if (!Number.isFinite(gpa) || gpa < 0 || gpa > maxGpa) throw new Error(`Enter a ${gpaType} GPA between 0.0 and ${maxGpa.toFixed(1)}, or leave it blank.`);
    gpa = Math.round(gpa * 100) / 100;
  }
  if (typeof input.oaklandResident !== 'boolean') throw new Error('Choose whether you live in Oakland.');
  if (!Array.isArray(input.interests) || input.interests.length > 8) throw new Error('Choose up to eight interests.');
  const interests = [...new Set(input.interests.map(String))];
  if (interests.some(value => !allowedInterests.has(value))) throw new Error('Choose interests from the list.');
  const preferredType = String(input.preferredType ?? 'both');
  if (!types.has(preferredType)) throw new Error('Choose an opportunity type.');
  return { age, grade, gpa, gpaType, oaklandResident: input.oaklandResident, interests, preferredType };
}

export function rankOpportunities(items, profile) {
  return items.map((item, index) => {
    let score = 0;
    const reasons = [];
    const gradeFits = !item.grades || item.grades.includes(profile.grade);
    if (item.ages?.includes(profile.age)) { score += 5; }
    else score -= 3;
    if (gradeFits && item.grades) score += 3;
    else if (!gradeFits) score -= 8;
    const sharedInterests = (item.topics ?? []).filter(topic => profile.interests.includes(topic));
    if (sharedInterests.length) { score += sharedInterests.length * 2; reasons.push(`Matches your ${sharedInterests[0]} interest`); }
    if (gradeFits && item.minGpa !== undefined && profile.gpaType === 'unweighted' && profile.gpa !== null && profile.gpa >= item.minGpa) { score += 1; reasons.push('Unweighted GPA meets a listed minimum'); }
    if (item.ages?.includes(profile.age)) reasons.push(`Fits age ${profile.age}`);
    if (item.grades?.includes(profile.grade)) reasons.push('Fits your school stage');
    if (profile.preferredType === item.type) { score += 1; reasons.push(`Your preferred ${item.type} type`); }
    if (item.oaklandOnly && profile.oaklandResident) { score += 1; reasons.push('For Oakland residents'); }
    return { ...item, matchReason: gradeFits ? (reasons.slice(0, 3).join(' · ') || 'Explore this opportunity') : 'Check the grade requirement on the source', _score: score, _index: index };
  }).sort((a, b) => b._score - a._score || a._index - b._index).map(({ _score, _index, ...item }) => item);
}
