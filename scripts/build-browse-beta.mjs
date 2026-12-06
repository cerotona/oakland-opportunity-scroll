import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = resolve(root, 'dist');
const beta = ['index.html','beta.js','beta.css','school-directory.js'];
const shared = ['catalog.js','availability.js','listing-location.js','listing-photos.js',
  'match.html','match-ui.js','match-engine.js','match.css','styles.css','neighborhood.css',
  'photos','opportunity-media','favicon.svg'];
// This explicit allowlist is the release perimeter. No worker, sign-in, account
// UI, API routes, storage bindings, profile stubs, or fixtures are shipped.
await rm(dist,{recursive:true,force:true});
await mkdir(dist,{recursive:true});
for(const file of beta) await cp(join(root,'beta',file),join(dist,file));
for(const file of shared) await cp(join(root,'public',file),join(dist,file),{recursive:true});
await cp(join(dist,'index.html'),join(dist,'feed.html'));
console.log('Static browse beta is built in dist.');
