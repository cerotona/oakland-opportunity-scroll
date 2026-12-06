import test from 'node:test';
import assert from 'node:assert/strict';
import { opportunities, opportunityAttributes } from '../public/catalog.js';
import { opportunityIds } from '../app/opportunity-ids.js';

test('catalog entries are distinct, sourced, and shareable by teachers', () => {
  assert.equal(opportunities.length, new Set(opportunities.map(item => item.id)).size);
  assert.ok(opportunities.length >= 18);
  assert.deepEqual(new Set(opportunities.map(item => item.type)), new Set(['scholarship', 'internship', 'job', 'program', 'camp', 'volunteer']));
  for (const item of opportunities) {
    assert.ok(/^https:\/\//.test(item.url), item.id);
    assert.ok(opportunityAttributes[item.id], item.id);
    assert.ok(opportunityIds.has(item.id), `teacher route missing ${item.id}`);
  }
});

test("every internship has a local, labeled swipe cover", async () => {
  const { swipeCoverHTML } = await import("../public/listing-photos.js");
  const { access } = await import("node:fs/promises");
  for (const item of opportunities.filter(item => item.type === "internship")) {
    const html = swipeCoverHTML(item);
    assert.match(html, /<figcaption>(Context photo|Image|Illustration):/);
    const src = html.match(/<img[^>]* src="([^"]+)"/)?.[1];
    assert.match(src, /^\.\/(photos|opportunity-media)\//);
    await access(new URL("../public/" + src.slice(2), import.meta.url));
  }
});
