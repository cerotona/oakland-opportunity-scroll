import { accountAPI } from './auth.mjs';
import { assets } from './assets.mjs';
const missing=()=>new Response('Not found.',{status:404,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
export default {
 async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path.startsWith('/api/scroll-account/')){
   try{return await accountAPI(request,env,{isOpen:(id,now)=>releaseCatalog.some(item=>item.id===id&&availability(item,now)==='open')});}
   catch{return new Response('{"error":"Account access is temporarily unavailable."}',{status:503,headers:{'content-type':'application/json','cache-control':'no-store'}});}
  }
  if(request.method!=='GET'&&request.method!=='HEAD')return missing();
  const key=path==='/'||path==='/feed'||path==='/feed/'?'/index.html':path==='/account'?'/account.html':path;
  const record=Object.hasOwn(assets,key)?assets[key]:null;
  if(!record)return missing();
  const [type,b64]=record;
  const bytes=request.method==='HEAD'?null:Uint8Array.from(atob(b64),ch=>ch.charCodeAt(0));
  return new Response(bytes,{headers:{
   'content-type':type,'x-content-type-options':'nosniff','referrer-policy':'no-referrer',
   'content-security-policy':"default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-src 'self'; connect-src 'self'",
   'cache-control':type.startsWith('text/html')?'no-cache':'public, max-age=300',
  }});
 }
};
