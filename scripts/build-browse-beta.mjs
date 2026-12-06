import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { opportunities, opportunityAttributes } from '../public/catalog.js';
import { providerMedia } from '../public/provider-media.js';
import { availability } from '../public/availability.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = resolve(root, 'dist');
const beta = ['index.html','beta.js','beta.css','explore-preferences.js'];
const shared = ['availability.js','listing-location.js','provider-media.js','match-ui.js',
  'match-engine.js','match.css','styles.css','neighborhood.css','favicon.svg'];
const now=Date.now();
const selected=opportunities.filter(item=>Object.hasOwn(providerMedia,item.id)&&availability(item,now)==='open');
const assets=selected.map(item=>providerMedia[item.id]);
if(new Set(assets.map(image=>image.file)).size!==assets.length || new Set(selected.map(item=>item.url)).size!==selected.length) {
  throw new Error('The release contains a duplicate image or application link.');
}
// No worker, sign-in endpoints, account UI, API routes, storage bindings,
// old school-directory rows, or test fixtures are shipped. Sites handles OAuth.
await rm(dist,{recursive:true,force:true});
await mkdir(join(dist,'opportunity-media'),{recursive:true});
for(const file of beta) await cp(join(root,'beta',file),join(dist,file));
for(const file of shared) await cp(join(root,'public',file),join(dist,file));
for(const image of assets) await cp(join(root,'public','opportunity-media',image.file),join(dist,'opportunity-media',image.file));
const attrs=Object.fromEntries(selected.map(item=>[item.id,opportunityAttributes[item.id]]));
await writeFile(join(dist,'catalog.js'),`export const opportunities=${JSON.stringify(selected)};\nexport const opportunityAttributes=${JSON.stringify(attrs)};\n`);
const chat=await readFile(join(root,'public','match.html'),'utf8');
await writeFile(join(dist,'match.html'),chat.replace('<body>','<body data-open-only>'));
await cp(join(dist,'index.html'),join(dist,'feed.html'));
await mkdir(join(dist,'feed'),{recursive:true});
await writeFile(join(dist,'feed','index.html'),'<!doctype html><meta charset="utf-8"><title>Opportunity Scroll</title><meta http-equiv="refresh" content="0;url=/feed.html"><a href="/feed.html">Open Opportunity Scroll</a>');
console.log('Open-only release:',Object.fromEntries(['internship','job','scholarship','program','camp','volunteer'].map(type=>[type,selected.filter(item=>item.type===type).length])));
