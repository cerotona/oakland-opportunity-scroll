import test from 'node:test';
import assert from 'node:assert/strict';
import {canPost,canArchive,pacificDate,parsePosting} from '../app/counselor/policy.js';
import {matchesLocation} from '../public/listing-location.js';
const sample={title:'Library internship',organization:'Library',type:'internship',location:'Berkeley, CA',summary:'Learn to help at a library.',eligibility:'Open to high school students.',offer:'$20/hour',url:'https://example.org/apply',minAge:16,maxAge:19,deadline:'2027-01-31'};
test('posting permissions do not come from self-selected teacher and student roles',()=>{
  for(const role of ['student','teacher','',null]) assert.equal(canPost(role),false);
  assert.equal(canPost('counselor'),true);
  assert.equal(canArchive('a','b','counselor'),false);
  assert.equal(canArchive('a','a','counselor'),true);
  assert.equal(canArchive('a','b','admin'),true);
});
test('posting validates link, expiry, and eligibility and ignores caller-supplied identity',()=>{
  assert.equal(parsePosting({...sample,authorId:'forged'},'2026-12-06').authorId,undefined);
  for(const bad of [{url:'javascript:alert(1)'},{url:'https://foo@school.org/'},{deadline:'2026-02-30'},{deadline:'2026-10-01'},{maxAge:14}]) assert.throws(()=>parsePosting({...sample,...bad},'2026-12-06'));
  assert.equal(pacificDate(new Date('2027-01-01T04:00:00Z')),'2026-12-31');
  assert.ok(matchesLocation('counselor-unknown','Berkeley','Berkeley, CA'));
});
