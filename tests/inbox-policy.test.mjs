import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalPair, canAccept, canMessage, normalizeConnectionCode, cleanMessage } from '../app/inbox/policy.js';

test('student pairs have one stable order and cannot refer to themselves', () => {
  assert.deepEqual(canonicalPair('z', 'a'), ['a', 'z']);
  assert.deepEqual(canonicalPair('a', 'z'), ['a', 'z']);
  assert.throws(() => canonicalPair('a', 'a'));
});

test('only the receiving student may accept a pending request', () => {
  const request = { studentAId: 'a', studentBId: 'b', requestedById: 'a', status: 'pending' };
  assert.equal(canAccept(request, 'b'), true);
  assert.equal(canAccept(request, 'a'), false);
  assert.equal(canAccept(request, 'stranger'), false);
  assert.equal(canAccept({ ...request, status: 'blocked' }, 'b'), false);
});

test('messages require an accepted connection and a participant', () => {
  const connection = { studentAId: 'a', studentBId: 'b', status: 'accepted' };
  assert.equal(canMessage(connection, 'a'), true);
  assert.equal(canMessage(connection, 'b'), true);
  assert.equal(canMessage(connection, 'stranger'), false);
  assert.equal(canMessage({ ...connection, status: 'pending' }, 'b'), false);
  assert.equal(canMessage({ ...connection, status: 'blocked' }, 'a'), false);
});

test('connection codes are normalized and validated', () => {
  assert.equal(normalizeConnectionCode(' abcdefghjklm '), 'ABCDEFGHJKLM');
  assert.throws(() => normalizeConnectionCode('123'));
  assert.throws(() => normalizeConnectionCode('ABCDEFGHJKLO'));
});

test('messages are trimmed and capped at 500 characters', () => {
  assert.equal(cleanMessage('  hello  '), 'hello');
  assert.throws(() => cleanMessage('  '));
  assert.throws(() => cleanMessage('x'.repeat(501)));
});
