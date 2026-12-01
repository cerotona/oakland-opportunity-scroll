import test from 'node:test';
import assert from 'node:assert/strict';
import { loanGuide } from '../public/loan-guide.js';

test('loan walkthrough stays on official Federal Student Aid sources', () => {
  assert.equal(loanGuide.length, 5);
  assert.equal(new Set(loanGuide.map(card => card.id)).size, loanGuide.length);
  for (const card of loanGuide) {
    assert.ok(card.title && card.summary && card.points.length >= 3);
    for (const url of [card.primaryUrl, card.sourceUrl]) {
      assert.equal(new URL(url).hostname, 'studentaid.gov');
    }
  }
  const copy = loanGuide.map(card => [card.title, card.summary, ...card.points].join(' ')).join(' ');
  assert.match(copy, /interest/i);
  assert.match(copy, /FAFSA/);
  assert.match(copy, /borrow only what you need/i);
  assert.doesNotMatch(copy, /guaranteed approval|\d+\.\d+%/i);
});
