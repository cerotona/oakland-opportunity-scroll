import test from 'node:test';
import assert from 'node:assert/strict';
import { opportunities, opportunityAttributes } from '../public/catalog.js';
import { opportunityIds } from '../app/opportunity-ids.js';

test('catalog entries are distinct, sourced, and shareable by teachers', () => {
  assert.equal(opportunities.length, new Set(opportunities.map(item => item.id)).size);
  assert.ok(opportunities.length >= 18);
  assert.deepEqual(new Set(opportunities.map(item => item.type)), new Set(['scholarship', 'internship', 'job']));
  for (const item of opportunities) {
    assert.ok(/^https:\/\//.test(item.url), item.id);
    assert.ok(opportunityAttributes[item.id], item.id);
    assert.ok(opportunityIds.has(item.id), `teacher route missing ${item.id}`);
  }
});
