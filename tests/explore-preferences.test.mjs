import test from 'node:test';
import assert from 'node:assert/strict';
import { ranges,inRange,knownScope,togglePreference } from '../beta/explore-preferences.js';
import { providerMedia } from '../public/provider-media.js';
test('range options preserve Oakland results and include only verified geographic coverage',()=>{
 assert.deepEqual(ranges.map(x=>x.title),['Oakland','Alameda County','California','Nationwide']);
 for(const id of Object.keys(providerMedia))assert.ok(knownScope(id),id);
 assert.equal(inRange('opl-teen-volunteer','local'),true);
 assert.equal(inRange('stanford-tri-valley-2027','local'),false);
 assert.equal(inRange('stanford-tri-valley-2027','county'),true);
 assert.equal(inRange('stanford-stars-2027','county'),false);
 assert.equal(inRange('stanford-stars-2027','state'),true);
 assert.equal(inRange('ross-business-2027','state'),false);
 assert.equal(inRange('ross-business-2027','country'),true);
});
test('likes and follows toggle without mutating the previous state',()=>{
 const previous=new Set(['one']);
 const next=togglePreference(previous,'two');
 assert.deepEqual([...previous],['one']);
 assert.deepEqual([...next],['one','two']);
 assert.deepEqual([...togglePreference(next,'two')],['one']);
});
