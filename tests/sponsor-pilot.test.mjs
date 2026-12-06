import assert from 'node:assert/strict';
import {test} from 'node:test';
import {activeSponsor,insertSponsor,sponsorCardHTML,pilotExample,sponsorCampaigns} from '../public/sponsor-pilot.js';
const good={...pilotExample,approved:true,url:'https://example.org/opportunity',startsAt:'2027-01-01T00:00:00Z',endsAt:'2027-01-31T00:00:00Z'};
const state={tab:'feed',type:'all',age:'all'};
const now=Date.parse(good.startsAt);
test('only an approved, active HTTPS campaign is selected; default is off',()=>{
  assert.equal(activeSponsor(sponsorCampaigns,state,3,now),null);
  assert.equal(activeSponsor([good],state,3,now)?.id,good.id);
  for(const bad of [{approved:false},{url:'javascript:alert(1)'},{url:'https://a:b@example.org'},{endsAt:'2027-02-02T00:00:00Z'}]) assert.equal(activeSponsor([{...good,...bad}],state,3,now),null);
  assert.equal(activeSponsor([good],state,3,now-1),null);
  assert.equal(activeSponsor([good],state,3,Date.parse(good.endsAt)),null);
});
test('paid cards stay out of filtered, saved, educational and recommended views',()=>{
  for(const override of [{tab:'saved'},{tab:'shared'},{tab:'about'},{type:'loan'},{type:'job'},{age:'17'}]) assert.equal(activeSponsor([good],{...state,...override},5,now),null);
  assert.equal(activeSponsor([good],state,2,now),null);
});
test('one paid card goes after two organic cards without changing their order',()=>{
  assert.equal(insertSponsor(['a','b','c','d'],x=>x,good,()=>'[PAID]'),'ab[PAID]cd');
  assert.equal(insertSponsor(['a','b','c'],x=>x,null),'abc');
});
test('the sponsor is disclosed, markup escaped and example cannot open an external link',()=>{
  const html=sponsorCardHTML({...good,title:'<img onerror=x>'});
  assert.match(html,/PAID AD/);
  assert.match(html,/&lt;img onerror=x&gt;/);
  assert.match(html,/noopener noreferrer sponsored/);
  assert.doesNotMatch(sponsorCardHTML(pilotExample,{demo:true}),/href=/);
});
