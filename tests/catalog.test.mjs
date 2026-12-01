import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { opportunities, opportunityAttributes } from '../public/catalog.js';

test('catalog entries are distinct, sourced, and shareable by teachers', () => {
  assert.equal(opportunities.length, new Set(opportunities.map(item => item.id)).size);
  assert.ok(opportunities.length >= 18);
  assert.deepEqual(new Set(opportunities.map(item => item.type)), new Set(['scholarship', 'internship', 'job']));
  const route = readFileSync(new URL('../app/api/recommendations/route.ts', import.meta.url), 'utf8');
  for (const item of opportunities) {
    assert.ok(/^https:\/\//.test(item.url), item.id);
    assert.ok(opportunityAttributes[item.id], item.id);
    assert.ok(route.includes(`"${item.id}"`), `teacher route missing ${item.id}`);
  }
});
