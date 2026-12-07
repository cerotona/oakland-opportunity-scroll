import { readFile,writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
const output=process.argv[2];
if(!output)throw new Error('Pass the output HTML path.');
const dist=resolve('dist');
const read=(name,encoding='utf8')=>readFile(resolve(dist,name),encoding);
const bundle=async (code,fileName)=>{
 const result=await build({stdin:{contents:code,sourcefile:fileName,resolveDir:dist},bundle:true,write:false,format:'iife',logLevel:'silent'});
 return result.outputFiles[0].text;
};
const injectScript=js=>'<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>';
async function buildPreview(){
 const chat=(await read('match.html'))
  .replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>__CSS__</style>')
  .replace('__CSS__',()=>chatCss)
  .replace(/<script type="module"[^>]*><\/script>/,'')
  .replace('<a href="./" target="_top">Opportunist</a>','<span>Opportunist</span>')
  .replace('</body>',()=>injectScript(matchJs)+'</body>');
 const { readdir }=await import('node:fs/promises');
 const types={jpg:'jpeg',png:'png',webp:'webp',svg:'svg+xml'};
 const images=Object.fromEntries(await Promise.all((await readdir(resolve(dist,'opportunity-media'))).map(async name=>[name,`data:image/${types[name.split('.').pop()]};base64,${(await read('opportunity-media/'+name,null)).toString('base64')}`])));
 const code=('const demoImages='+JSON.stringify(images)+';\nconst demoChat='+JSON.stringify(chat)+';\n'+await read('beta.js'))
  .replace('./opportunity-media/${esc(image.file)}','${esc(demoImages[image.file])}')
  .replace("if(!frame.hasAttribute('src')) frame.src='./match.html';","if(!frame.hasAttribute('srcdoc')) frame.srcdoc=demoChat;");
 const compiled=await bundle(code,'beta.js');
 const css=(await Promise.all(['styles.css','neighborhood.css','beta.css'].map(name=>read(name)))).join('\n');
 const html=(await read('index.html'))
  .replace(/<link rel="icon"[^>]*>/,'')
  .replace(/<link rel="stylesheet"[^>]*>/g,'')
  .replace(/<script type="module"[^>]*><\/script>/,()=>'<style>'+css+'\n.demo-indicator{font-size:.69rem;color:#285344;font-weight:700;}</style>')
  .replace('<a class="profile-trigger beta-auth" href="./account.html">Account</a>','<span class="demo-indicator">DEMO</span>')
  .replace('</body>',()=>injectScript(compiled)+'</body>');
 await writeFile(resolve(output),html);
}
const chatCss=await read('match.css'),matchJs=await bundle(await read('match-ui.js'),'match-ui.js');
await buildPreview();
