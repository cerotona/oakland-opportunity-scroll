import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldWrapFeed } from '../public/feed-loop.js';

test('wraps only on another forward move after the last card', () => {
  assert.equal(shouldWrapFeed({ direction: 1, scrollTop: 1800, scrollHeight: 2700, clientHeight: 900, cardCount: 3 }), true);
  assert.equal(shouldWrapFeed({ direction: 1, scrollTop: 900, scrollHeight: 2700, clientHeight: 900, cardCount: 3 }), false);
  assert.equal(shouldWrapFeed({ direction: -1, scrollTop: 1800, scrollHeight: 2700, clientHeight: 900, cardCount: 3 }), false);
  assert.equal(shouldWrapFeed({ direction: 1, scrollTop: 0, scrollHeight: 900, clientHeight: 900, cardCount: 1 }), false);
});
