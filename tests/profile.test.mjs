import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProfile, rankOpportunities } from '../public/profile.js';

test('normalizes a student profile without requiring GPA', () => {
  const profile = normalizeProfile({ age: 16, grade: '11', gpa: '', oaklandResident: true, interests: ['arts', 'arts', 'technology'], preferredType: 'both' });
  assert.deepEqual(profile, { age: 16, grade: '11', gpa: null, gpaType: 'unweighted', oaklandResident: true, interests: ['arts', 'technology'], preferredType: 'both' });
});

test('accepts jobs as a preferred opportunity type', () => {
  const profile = normalizeProfile({ age: 16, grade: '10', gpa: '', oaklandResident: true, interests: [], preferredType: 'job' });
  assert.equal(profile.preferredType, 'job');
});

test('accepts a weighted GPA above 4.0', () => {
  const profile = normalizeProfile({ age: 17, grade: '12', gpa: '4.65', gpaType: 'weighted', oaklandResident: true, interests: ['science'], preferredType: 'both' });
  assert.equal(profile.gpa, 4.65);
  assert.equal(profile.gpaType, 'weighted');
});

test('does not treat a weighted GPA as meeting an unweighted scholarship minimum', () => {
  const profile = normalizeProfile({ age: 17, grade: '12', gpa: '4.65', gpaType: 'weighted', oaklandResident: true, interests: ['science'], preferredType: 'scholarship' });
  const [ranked] = rankOpportunities([{ id: 'example', ages: [17], grades: ['12'], type: 'scholarship', topics: ['science'], minGpa: 2 }], profile);
  assert.doesNotMatch(ranked.matchReason, /GPA meets/i);
});

test('rejects ages outside 14 through 19 and impossible GPA', () => {
  assert.throws(() => normalizeProfile({ age: 13, grade: '9', gpa: '3.0', oaklandResident: true, interests: [], preferredType: 'both' }), /age/i);
  assert.throws(() => normalizeProfile({ age: 17, grade: '12', gpa: '4.8', oaklandResident: true, interests: [], preferredType: 'both' }), /gpa/i);
});

test('orders likely matches first but keeps every opportunity', () => {
  const profile = normalizeProfile({ age: 16, grade: '11', gpa: '3.2', oaklandResident: true, interests: ['arts'], preferredType: 'internship' });
  const items = [
    { id: 'older', ages: [18, 19], type: 'scholarship', topics: ['science'] },
    { id: 'creative', ages: [16, 17], type: 'internship', topics: ['arts'] },
  ];
  const ranked = rankOpportunities(items, profile);
  assert.deepEqual(ranked.map(item => item.id), ['creative', 'older']);
  assert.equal(ranked.length, 2);
  assert.match(ranked[0].matchReason, /age|interest/i);
});

test('uses a listed GPA minimum as a suggestion without promising eligibility', () => {
  const profile = normalizeProfile({ age: 17, grade: '12', gpa: '3.1', oaklandResident: true, interests: ['arts'], preferredType: 'scholarship' });
  const [ranked] = rankOpportunities([{ id: 'scholarship', ages: [17], grades: ['12'], type: 'scholarship', topics: ['arts'], minGpa: 2 }], profile);
  assert.match(ranked.matchReason, /arts/i);
  assert.match(ranked.matchReason, /GPA/i);
  assert.doesNotMatch(ranked.matchReason, /eligible|qualif/i);
});

test('keeps a grade-mismatched scholarship visible but below stage matches', () => {
  const profile = normalizeProfile({ age: 16, grade: '11', gpa: '3.8', oaklandResident: true, interests: ['arts'], preferredType: 'scholarship' });
  const ranked = rankOpportunities([
    { id: 'senior-only', ages: [16, 17, 18], grades: ['12'], type: 'scholarship', topics: ['arts'], minGpa: 2 },
    { id: 'current-stage', ages: [16, 17, 18], grades: ['11'], type: 'scholarship', topics: [] },
  ], profile);
  assert.deepEqual(ranked.map(item => item.id), ['current-stage', 'senior-only']);
  assert.doesNotMatch(ranked[1].matchReason, /GPA/i);
});
