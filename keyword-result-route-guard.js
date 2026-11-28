/* Keyword/text engine route guard.
 * Keeps sourceImage (gallery preview) strictly separate from query-string
 * search. Never calls file upload APIs from keyword or design mode.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouKeywordRouteGuard=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 // One URL contract for both dispatch and post-navigation evidence.  A
 // rejected path keyword must never be navigated or retried first.
 function guardedGet(engine){return ['keyword','design'].includes(engine?.category)&&(['contextsearch-get','opensearch-get','learned-form-get','imu-domain-r5'].includes(engine.discovery?.source)||/^custom-v4-imu-/.test(String(engine.id||'')));}
 function buildGuardedGet(engine,query){
  const text=String(query??'').trim(),marker='JINGSOU_CONTEXT_QUERY';
  if(!guardedGet(engine)||!text||/[\x00-\x1f\x7f]/.test(text)||typeof engine.template!=='string'||engine.template.includes(marker)||engine.template.split('{query}').length!==2)throw Error('GUARDED_GET_INVALID');
  const shape=new URL(engine.template.replace('{query}',marker)),pathToken=shape.pathname.includes(marker),keys=new Set();let occurrences=decodeURIComponent(shape.pathname).split(marker).length-1;
  if(shape.protocol!=='https:'||shape.username||shape.password||shape.port||shape.hash||shape.hostname.includes(marker.toLowerCase()))throw Error('GUARDED_GET_INVALID');
  for(const [k,v] of shape.searchParams){if(keys.has(k)||k.toLowerCase().includes(marker.toLowerCase()))throw Error('GUARDED_GET_INVALID');keys.add(k);occurrences+=v.split(marker).length-1;}
  if(occurrences!==1||shape.href.split(marker).length!==2)throw Error('GUARDED_GET_INVALID');
  if(pathToken&&!/^[\p{L}\p{N} _-]{1,160}$/u.test(text))throw Error('GUARDED_GET_PATH_QUERY_INVALID');
  const url=new URL(engine.template.replace('{query}',encodeURIComponent(text)));
  if(url.origin!==shape.origin||url.hash||url.username||url.password||url.pathname.split('/').length!==shape.pathname.split('/').length)throw Error('GUARDED_GET_INVALID');
  return url.href;
 }
 function check(engine,actualUrl,query){
  if(!engine||!["keyword","design"].includes(engine.category))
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
   const prefix=imu?'IMU':'CONTEXTSEARCH';
   try{
    const expected=new URL(buildGuardedGet(engine,text));
    const canon=x=>JSON.stringify([...x.searchParams].sort(([a],[b])=>a.localeCompare(b)));
    const valid=!u.username&&!u.password&&!u.port&&!u.hash&&u.origin===expected.origin&&u.pathname===expected.pathname&&canon(u)===canon(expected);
    return {applicable:true,valid,reason:valid?prefix+'_EXACT_ROUTE':prefix+'_ROUTE_CHANGED'};
   }catch{return {applicable:true,valid:false,reason:prefix+'_ROUTE_INVALID'};}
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
  // Google-scoped bookmark imports use Search the current site's proven
  // site: operator. The scope is immutable between the configured template
  // and the actual route; a Google homepage or broadened query is not success.
  let googleSiteExact=false;
  if(engine.discovery?.source==='google-site-fallback'){
   const scope=String(engine.discovery.scope||'');
   const configuredQuery=configured.searchParams.get('q')||'';
   const scopeUrl=(()=>{try{return new URL('https://'+scope);}catch{return null;}})();
   const scopeSafe=!!scopeUrl&&!scopeUrl.username&&!scopeUrl.password&&!scopeUrl.port&&!scopeUrl.search&&!scopeUrl.hash&&
    scopeUrl.hostname===scopeUrl.host.toLowerCase()&&/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/i.test(scopeUrl.hostname)&&
    !/\.(?:local|localhost|internal|test|invalid|example|onion)$/i.test(scopeUrl.hostname)&&!/(?:^|\/)\.\.(?:\/|$)/.test(scopeUrl.pathname);
   const expectedConfigured='site:'+scope+' source';
   const expectedActual='site:'+scope+' '+text;
   googleSiteExact=scopeSafe&&configured.origin==='https://www.google.com'&&configured.pathname==='/search'&&
    configured.searchParams.getAll('q').length===1&&configuredQuery===expectedConfigured&&
    u.origin===configured.origin&&u.pathname===configured.pathname&&!u.username&&!u.password&&!u.port&&!u.hash&&
    u.searchParams.getAll('q').length===1&&u.searchParams.get('q')===expectedActual&&
    u.searchParams.size===2&&u.searchParams.getAll('tbm').length===1&&u.searchParams.get('tbm')==='isch'&&!u.searchParams.has('as_sitesearch')&&!u.searchParams.has('as_dt');
   if(!googleSiteExact)return {applicable:true,valid:false,reason:'GOOGLE_SITE_SCOPE_CHANGED'};
  }
  // Backward-compatible validation for already-created as_sitesearch entries.
  if(configured.hostname==='www.google.com'&&configured.pathname==='/search'&&configured.searchParams.has('as_sitesearch')){
   const scope=configured.searchParams.get('as_sitesearch');
   if(u.origin!==configured.origin||u.pathname!==configured.pathname||u.username||u.password||u.port||u.searchParams.getAll('as_sitesearch').length!==1||u.searchParams.get('as_sitesearch')!==scope||u.searchParams.has('as_dt')||u.searchParams.getAll('q').length!==1||u.searchParams.get('q')!==text||!(u.searchParams.get('tbm')==='isch'||u.searchParams.get('udm')==='2'))return {applicable:true,valid:false,reason:'GOOGLE_SITE_SCOPE_CHANGED'};
  }
  const params=["q","query","text","word","keyword","p","search"];
  const hasExact=googleSiteExact||params.some(key=>u.searchParams.getAll(key)
    .some(v=>v.trim()===text));
  if(!hasExact){
   // Some configured engines encode the query in a pathname.
   let inPath=false;
   try{inPath=decodeURIComponent(u.pathname).includes(text)&&
     decodeURIComponent(configured.pathname).includes("source");}catch{inPath=false;}
   if(!inPath)return {applicable:true,valid:false,reason:"QUERY_MISSING"};
  }
  const pin=/^pinterest(?:-(?:us|uk|de|fr|jp))?$/.test(engine.id),bing=/^bing-images(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engine.id);
  if(pin||bing){
   const route=pin?/^\/(?:[a-z]{2}\/)?search\/pins(?:\/|$)/i.test(u.pathname):u.pathname.toLowerCase()==="/images/search";
   if(!route||u.username||u.password||u.port||u.searchParams.getAll("q").length!==1||u.searchParams.get("q").trim()!==text)return {applicable:true,valid:false,reason:"QUERY_ROUTE_NOT_SEARCH"};
  }
  const isHome=(u.pathname==="/"||u.pathname==="/images"||u.pathname==="/images/")&&!u.search;
  if(isHome)return {applicable:true,valid:false,reason:"HOMEPAGE_REDIRECT"};
  return {applicable:true,valid:true,reason:"QUERY_ROUTE_PRESENT"};
 }
 function retryUrl(engine,query,attempt){
  if(attempt!==0||!engine||!["keyword","design"].includes(engine.category))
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
 return {check,retryUrl,guardedGet,buildGuardedGet};
});
