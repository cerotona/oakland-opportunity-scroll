import test from 'node:test';
import assert from 'node:assert/strict';
import {listingLocation,matchesLocation} from '../public/listing-location.js';
import {activeSponsor} from '../public/sponsor-pilot.js';

test('San Francisco and Berkeley match confirmed UCSF placements but not Oakland-only listings',()=>{
  for(const city of ['San Francisco',' san   francisco, CA ','SF','Berkeley']) {
    assert.equal(matchesLocation('ucsf-ssrp-2027',city),true);
    assert.equal(matchesLocation('oakland-summer',city),false);
  }
  assert.equal(matchesLocation('kaiser-kp-launch-2027','San Francisco'),false);
});
test('remote and regional matches stay honest',()=>{
  assert.equal(matchesLocation('berkeley-lab-einr-2027','Virtual'),true);
  assert.equal(matchesLocation('ucsf-ssrp-2027','Remote'),false);
  assert.equal(matchesLocation('oakland-summer','East Bay'),true);
  assert.equal(matchesLocation('oakland-summer','Richmond'),false);
  assert.equal(matchesLocation('missing',''),true);
  assert.equal(matchesLocation('missing','Berkeley'),false);
  assert.match(listingLocation('ucsf-ssrp-2027'),/required Oakland events/);
});
test('a location query never receives a paid placement',()=>{
  const campaign={approved:true,id:'sample',advertiser:'Example',title:'Sample ad',description:'Example',offer:'Sample',url:'https://example.org',startsAt:'2026-12-01T00:00:00Z',endsAt:'2026-12-15T00:00:00Z'};
  const now=Date.parse('2026-12-06T00:00:00Z'), state={tab:'feed',type:'all',age:'all'};
  assert.equal(activeSponsor([campaign],state,4,now)?.id,'sample');
  assert.equal(activeSponsor([campaign],{...state,location:'Berkeley'},4,now),null);
});
