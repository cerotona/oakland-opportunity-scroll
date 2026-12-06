import test from 'node:test';
import assert from 'node:assert/strict';
import {criteriaLabels,interpretRequest,recommend} from '../public/match-engine.js';
const now=Date.parse('2026-12-06T12:00:00Z');
test('picks and explains paid health internship with Oakland placement',()=>{
  const c=interpretRequest("I'm 17 and want paid health internships in Oakland");
  assert.equal(c.age,17);
  assert.equal(interpretRequest("paid internships for a 17-year-old").age,17);
  const [first]=recommend(c,{now});
  assert.equal(first.item.id,'ucsf-ssrp-2027');
  assert.equal(first.grade,'A');
  assert.match(first.reasons.join(' '),/Location:.+Oakland/);
});
test('locations and paid requirement are respected even when no results exist',()=>{
  for(const q of ['paid internships in Los Angeles','unpaid internships in Berkeley']){
    assert.equal(recommend(interpretRequest(q),{now}).length,0);
  }
  const has=interpretRequest('paid health internships in Oakland');
  const remote=interpretRequest('remote instead', has);
  assert.equal(remote.location,'Remote');
  assert.equal(remote.pay,'paid');
  assert.deepEqual(interpretRequest('any location',remote).location,undefined);
});
test('grades are relative to stated preferences and upcoming is excluded from open-only',()=>{
  assert.ok(criteriaLabels(interpretRequest('hi')).length===0);
  const ready=interpretRequest('remote science internships');
  const [berkeley]=recommend(ready,{now});
  assert.equal(berkeley.item.id,'berkeley-lab-einr-2027');
  assert.match(berkeley.notes[0],/Upcoming/);
  assert.equal(recommend(interpretRequest('open now',ready),{now}).length,0);
  assert.equal(recommend(interpretRequest('paid health internships in Oakland'),{now:Date.parse('2027-03-01')}).some(x=>x.item.id==='ucsf-ssrp-2027'),false);
});
