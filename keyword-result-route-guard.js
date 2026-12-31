/* Keyword/text engine route guard.
 * Keeps sourceImage (gallery preview) strictly separate from query-string
 * search. Never calls file upload APIs from keyword or design mode.
 */
(function(root,factory){
 const api=factory(root);
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouKeywordRouteGuard=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(root){
 "use strict";
 // One URL contract for both dispatch and post-navigation evidence.  A
 // rejected path keyword must never be navigated or retried first.
 const isKeywordCategory=category=>category==="keyword"||category==="design";
 function guardedGet(engine){return isKeywordCategory(engine?.category)&&(['contextsearch-get','opensearch-get','learned-form-get','imu-domain-r5','google-site-fallback'].includes(engine.discovery?.source)||/^custom-v4-imu-/.test(String(engine.id||'')));}
 function buildGuardedGet(engine,query){
  const text=String(query??'').trim(),marker='JINGSOU_CONTEXT_QUERY';
  const B=root?.JingSouBookmarks||(typeof module==='object'&&module.exports?require('./bookmark-import.js'):null);
  if(!B||engine?.mode&&engine.mode!=='keyword')throw Error('GUARDED_GET_INVALID');
  if(!guardedGet(engine)||!text||/[\x00-\x1f\x7f]/.test(text)||typeof engine.template!=='string'||engine.template.includes(marker)||engine.template.split('{query}').length!==2)throw Error('GUARDED_GET_INVALID');
  // Use the very same admission contract as import/backup/learner handoff.
  // This also applies to restored definitions before any navigation.
  if(engine.discovery?.source==='google-site-fallback'){
   if(B.googleSiteTemplate(engine.discovery.scope)!==engine.template)throw Error('GOOGLE_SITE_SCOPE_CHANGED');
  }else{
   if(B.normalizeSearchTemplate(engine.template)!==engine.template)throw Error('GUARDED_GET_INVALID');
   if(engine.discovery?.source==='learned-form-get')B.formEntry(engine.template,new URL(engine.template).origin);
  }
  const shape=new URL(engine.template.replace('{query}',marker)),pathToken=shape.pathname.includes(marker),keys=new Set();let occurrences=decodeURIComponent(shape.pathname).split(marker).length-1;
  if(shape.protocol!=='https:'||shape.username||shape.password||shape.port||shape.hash||shape.hostname.includes(marker.toLowerCase()))throw Error('GUARDED_GET_INVALID');
  for(const [k,v] of shape.searchParams){if(keys.has(k)||k.toLowerCase().includes(marker.toLowerCase()))throw Error('GUARDED_GET_INVALID');keys.add(k);occurrences+=v.split(marker).length-1;}
  if(occurrences!==1||shape.href.split(marker).length!==2)throw Error('GUARDED_GET_INVALID');
  if(pathToken&&!/^[\p{L}\p{N} _-]{1,160}$/u.test(text))throw Error('GUARDED_GET_PATH_QUERY_INVALID');
  const url=new URL(engine.template.replace('{query}',encodeURIComponent(text)));
  if(url.origin!==shape.origin||url.hash||url.username||url.password||url.pathname.split('/').length!==shape.pathname.split('/').length)throw Error('GUARDED_GET_INVALID');
  return url.href;
 }
 // The configured placeholder defines the query key or path segment; never
 // infer identity from unrelated parameters or substrings on account pages.
 function queryFromTemplate(engine,u){
  const marker='JINGSOU_ROUTE_QUERY_7B3D';
  try{
   if(typeof engine?.template!=='string'||engine.template.includes(marker)||engine.template.split('{query}').length!==2||u.protocol!=='https:'||u.username||u.password||u.port)return null;
   const shape=new URL(engine.template.replace('{query}',marker));
   const strip=p=>p.replace(/\/$/,'')||'/';
   const read=(pattern,value)=>{const parts=pattern.split(marker);if(parts.length!==2||!value.startsWith(parts[0])||!value.endsWith(parts[1])||value.length<=parts[0].length+parts[1].length)return null;return value.slice(parts[0].length,value.length-parts[1].length);};
   const path=decodeURIComponent(u.pathname),pattern=decodeURIComponent(shape.pathname);
   if(pattern.includes(marker))return read(pattern,path);
   const pin=/^pinterest(?:-(?:us|uk|de|fr|jp))?$/.test(engine.id);
   if(pin?!/^\/(?:[a-z]{2}\/)?search\/pins\/?$/i.test(u.pathname):strip(u.pathname)!==strip(shape.pathname))return null;
   const fields=[...shape.searchParams].filter(([,v])=>v.includes(marker));
   if(fields.length!==1)return null;
   const [key,value]=fields[0],actual=u.searchParams.getAll(key);
   if(actual.length!==1)return null;
   return read(value,actual[0]);
  }catch{return null;}
 }
 function existing(engine,raw,expectedQuery){
  try{const query=expectedQuery===undefined?queryFromTemplate(engine,new URL(raw)):expectedQuery;
   return typeof query==='string'&&!!query.trim()&&check(engine,raw,query).valid;
  }catch{return false;}
 }
 function check(engine,actualUrl,query){
  if(!engine||!isKeywordCategory(engine.category))
   return {applicable:false,valid:true,reason:"NOT_TEXT_ENGINE"};
  const text=String(query||"").trim();
  if(!text)return {applicable:true,valid:false,reason:"EMPTY_QUERY"};
  let u;
  try{u=new URL(actualUrl);}
  catch{return {applicable:true,valid:false,reason:"URL_UNAVAILABLE"};}
  if(u.protocol!=="https:")
   return {applicable:true,valid:false,reason:"NON_HTTPS_ROUTE"};
  if(guardedGet(engine)){
   const imu=engine.discovery?.source==='imu-domain-r5'||/^custom-v4-imu-/.test(String(engine.id||''));
   const prefix=engine.discovery?.source==='google-site-fallback'?'GOOGLE_SITE':imu?'IMU':'CONTEXTSEARCH';
   try{
    const expected=new URL(buildGuardedGet(engine,text));
    const canon=x=>JSON.stringify([...x.searchParams].sort(([a],[b])=>a.localeCompare(b)));
    const valid=!u.username&&!u.password&&!u.port&&!u.hash&&u.origin===expected.origin&&u.pathname===expected.pathname&&canon(u)===canon(expected);
    return {applicable:true,valid,reason:valid?prefix+'_EXACT_ROUTE':prefix==='GOOGLE_SITE'?'GOOGLE_SITE_SCOPE_CHANGED':prefix+'_ROUTE_CHANGED'};
   }catch{return {applicable:true,valid:false,reason:prefix==='GOOGLE_SITE'?'GOOGLE_SITE_SCOPE_CHANGED':prefix+'_ROUTE_INVALID'};}
  }
  const host=u.hostname.toLowerCase();
  // A redirect to a foreign page is not permission to send the query there.
  let configured;
  try{configured=new URL(engine.template.replace("{query}","source"));}
  catch{return {applicable:true,valid:false,reason:"BAD_ENGINE_TEMPLATE"};}
  const normalHost=h=>h.replace(/^www\./,"");
  const google=/^(?:www\.)?google\.(?:com|com\.hk|co\.jp|co\.uk|de|fr|ca|com\.au)$/.test(host);
  const own=normalHost(host)===normalHost(configured.hostname.toLowerCase());
  const pinterestRegion=/^pinterest(?:-(?:us|uk|de|fr|jp))?$/.test(engine.id)&&host==="www.pinterest.com";
  if(!own&&!pinterestRegion&&!(String(engine.id||"").startsWith("google-")&&google))
   return {applicable:true,valid:false,reason:"HOST_CHANGED"};
  // A matching keyword is not proof of an image search. Google can redirect
  // to web/news/shopping with the exact same q; reject absent, conflicting
  // or duplicated image mode flags while allowing the newer udm=2 route.
  if(google&&configured.pathname==='/search'&&(configured.searchParams.get('tbm')==='isch'||configured.searchParams.get('udm')==='2')){
   const tbm=u.searchParams.getAll('tbm'),udm=u.searchParams.getAll('udm');
   if(tbm.length>1||udm.length>1||(!tbm.length&&!udm.length)||tbm.some(v=>v!=='isch')||udm.some(v=>v!=='2'))return {applicable:true,valid:false,reason:'GOOGLE_IMAGE_MODE_CHANGED'};
  }
  // Backward-compatible validation for already-created as_sitesearch entries.
  if(configured.hostname==='www.google.com'&&configured.pathname==='/search'&&configured.searchParams.has('as_sitesearch')){
   const scope=configured.searchParams.get('as_sitesearch');
   if(u.origin!==configured.origin||u.pathname!==configured.pathname||u.username||u.password||u.port||u.searchParams.getAll('as_sitesearch').length!==1||u.searchParams.get('as_sitesearch')!==scope||u.searchParams.has('as_dt')||u.searchParams.getAll('q').length!==1||u.searchParams.get('q')!==text||!(u.searchParams.get('tbm')==='isch'||u.searchParams.get('udm')==='2'))return {applicable:true,valid:false,reason:'GOOGLE_SITE_SCOPE_CHANGED'};
  }
  const actualQuery=queryFromTemplate(engine,u);
  if(actualQuery===null||actualQuery.trim()!==text)return {applicable:true,valid:false,reason:"QUERY_ROUTE_NOT_SEARCH"};
  const isHome=(u.pathname==="/"||u.pathname==="/images"||u.pathname==="/images/")&&!u.search;
  if(isHome)return {applicable:true,valid:false,reason:"HOMEPAGE_REDIRECT"};
  return {applicable:true,valid:true,reason:"QUERY_ROUTE_PRESENT"};
 }
 function retryUrl(engine,query,attempt){
  if(attempt!==0||!engine||!isKeywordCategory(engine.category))
   return null;
  const raw=String(query||"").trim();
  if(!raw)return null;
  if(guardedGet(engine)){try{return buildGuardedGet(engine,raw);}catch{return null;}}
  const id=String(engine.id||"");
  // Google HK can send the user to regional home instead of image results.
  // Preserve hl/gl=HK while using a stable global Search endpoint once.
  if(id==="google-hk-images")
   return "https://www.google.com/search?tbm=isch&hl=zh-HK&gl=HK&q="+encodeURIComponent(raw);
  if(id==="bing-images")
   return "https://www.bing.com/images/search?q="+encodeURIComponent(raw);
  return engine.template.replace("{query}",encodeURIComponent(raw));
 }
 return {check,retryUrl,guardedGet,buildGuardedGet,existing};
});
