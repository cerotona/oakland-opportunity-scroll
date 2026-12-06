import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { schoolDirectory } from '../beta/school-directory.js';
import { opportunities } from '../public/catalog.js';
import { availability, availabilityLabel } from '../public/availability.js';
import { recommend, interpretRequest } from '../public/match-engine.js';

test('the directory preserves all named rows without publishing private school links',()=>{
  assert.equal(schoolDirectory.length,84);
  assert.equal(new Set(schoolDirectory.map(x=>x.row)).size,84);
  for(const row of schoolDirectory){
    assert.ok(row.title.trim());
    if(row.listingId) assert.ok(opportunities.some(x=>x.id===row.listingId));
    if(row.url){
      const url=new URL(row.url);
      assert.equal(url.protocol,'https:');
      assert.doesNotMatch(url.hostname,/(google\.com|forms\.office\.com|surveymonkey\.com)$/i);
    }
    assert.doesNotMatch(row.title,/@[\w.-]+\.[a-z]{2,}/i);
  }
});

test('Oakland open-job chat and feed use the same closing time',()=>{
  const now=Date.parse('2026-12-06T20:00:00Z');
  const criteria=interpretRequest('open jobs in Oakland');
  assert.equal(criteria.open,true);
  const cards=recommend(criteria,{now,limit:10});
  assert.deepEqual(cards.map(x=>x.item.id).sort(),['oakland-lifeguard','oakland-recreation-aide','oakland-sports-official']);
  for(const {item} of cards){
    assert.equal(availability(item,now),'open');
    assert.match(availabilityLabel(item,now),/Feb 7/);
    const end=Date.parse(item.deadlineAt);
    assert.equal(availability(item,end),'closed');
    assert.doesNotMatch(availabilityLabel(item,end),/Apply by/);
    assert.equal(recommend(criteria,{now:end}).some(x=>x.item.id===item.id),false);
  }
});

test('programs match correctly; rolling programs are not labeled with a fake deadline',()=>{
  const now=Date.parse('2026-12-06T20:00:00Z');
  const entries=recommend(interpretRequest('open volunteer opportunities in Oakland'),{now});
  assert.equal(entries.length,3);
  const zoo=entries.find(x=>x.item.id==='oakland-zoo-teen-guides');
  assert.equal(availabilityLabel(zoo.item,now),'Rolling applications');
});

test('every combined cover resolves to a local asset',async()=>{
  const { swipeCoverHTML }=await import('../public/listing-photos.js');
  for(const item of opportunities){
    const source=swipeCoverHTML(item).match(/<img[^>]* src="\.\/([^"]+)"/)?.[1];
    assert.ok(source,item.id);
    assert.ok((await readFile(new URL('../public/'+source,import.meta.url))).length>50);
  }
});

test('open-only release has unique application links, provider assets, and binary images',async()=>{
  const { providerMedia }=await import('../public/provider-media.js');
  const { createHash }=await import('node:crypto');
  const now=Date.parse('2026-12-06T21:00:00Z');
  const active=opportunities.filter(x=>Object.hasOwn(providerMedia,x.id)&&availability(x,now)==='open');
  assert.deepEqual(['internship','job','scholarship','program','camp','volunteer'].map(type=>active.filter(i=>i.type===type).length),[4,3,1,1,4,3]);
  assert.equal(new Set(active.map(x=>x.url)).size,active.length);
  const hashes=new Set();
  for(const item of active){
    const {file,page,original}=providerMedia[item.id];
    assert.equal(new URL(page).protocol,'https:');
    assert.equal(new URL(original).protocol,'https:');
    hashes.add(createHash('sha256').update(await readFileFromPublic(file)).digest('hex'));
  }
  assert.equal(hashes.size,active.length);
});
async function readFileFromPublic(file){
  const {readFile}=await import('node:fs/promises');
  return readFile(new URL('../public/opportunity-media/'+file,import.meta.url));
}
