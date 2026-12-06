import { readdir,mkdir,readFile,writeFile,cp } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
await import('./build-browse-beta.mjs');
const root=fileURLToPath(new URL('../',import.meta.url)),dist=join(root,'dist');
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',png:'image/png',jpg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',ico:'image/svg+xml'};
for(const name of ['account.html','account.js','account.css','teacherdesk.js'])await cp(join(root,'email-accounts',name),join(dist,name));
for(const file of ['index.html','feed.html']){
 const path=join(dist,file),html=await readFile(path,'utf8');
 await writeFile(path,html.replace('<body','<body data-native-accounts'));
}
const releaseCatalog=(await import('../dist/catalog.js')).opportunities;
const availability=(await readFile(join(root,'public','availability.js'),'utf8')).replaceAll('export function','function');
const assets={};
async function walk(dir,prefix=''){
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const name=join(dir,entry.name),key=prefix+'/'+entry.name;
  if(entry.isDirectory())await walk(name,key);
  else if(types[entry.name.split('.').pop()])assets[key]=[types[entry.name.split('.').pop()],(await readFile(name)).toString('base64')];
 }
}
await walk(dist);
await mkdir(join(dist,'server'),{recursive:true});
const auth=await readFile(join(root,'email-accounts','auth.mjs'),'utf8');
const worker=await readFile(join(root,'email-accounts','worker.mjs'),'utf8');
const main=worker.replace("import { accountAPI } from './auth.mjs';\n",'').replace("import { assets } from './assets.mjs';\n",'');
await writeFile(join(dist,'server','index.js'),auth+'\n'+availability+'\nconst releaseCatalog='+JSON.stringify(releaseCatalog)+';\nconst assets='+JSON.stringify(assets)+';\n'+main);
console.log('Built email-account Worker; no legacy inbox or school-data routes.');

await mkdir(join(dist,'.openai'),{recursive:true});
await cp(join(root,'.openai','hosting.json'),join(dist,'.openai','hosting.json'));

// Sites reads this directory from the build archive before uploading the Worker.
await cp(join(root,'drizzle'),join(dist,'drizzle'),{recursive:true});
