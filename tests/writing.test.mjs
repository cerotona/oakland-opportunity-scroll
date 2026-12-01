import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDraft, wordCount } from '../public/writing.js';

const opportunity = { title:'Climate Careers', organization:'Rising Sun Center for Opportunity', type:'internship' };

test('draft uses only student-provided facts and the selected opportunity', () => {
  const draft = buildDraft(opportunity, { format:'short', reason:'I care about clean energy in Oakland.', experience:'I helped with a school garden.', strengths:'I work well in a team.', goal:'I want to learn about green careers.' });
  assert.match(draft, /Climate Careers/);
  assert.match(draft, /Rising Sun Center for Opportunity/);
  assert.match(draft, /school garden/);
  assert.doesNotMatch(draft, /GPA|graduated|volunteered 100 hours/);
});

test('draft requires a reason and at least one personal example', () => {
  assert.doesNotThrow(() => buildDraft(opportunity, { format:'short', reason:'I care about clean energy.', experience:'I helped with a garden.', strengths:'', goal:'' }));
  assert.throws(() => buildDraft(opportunity, { format:'short', reason:'', experience:'', strengths:'', goal:'' }));
  assert.throws(() => buildDraft(opportunity, { format:'short', reason:'I like the work.', experience:'', strengths:'', goal:'' }));
});

test('email format includes a subject and word count tracks edits', () => {
  const draft = buildDraft(opportunity, { format:'email', reason:'I care about clean energy.', experience:'I helped with a school garden.', strengths:'', goal:'' });
  assert.match(draft, /^Subject:.*Climate Careers/m);
  assert.equal(wordCount('One two\nthree'), 3);
});
