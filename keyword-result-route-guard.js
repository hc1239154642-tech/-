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
  if(engine.discovery?.source==='imu-domain-r5'||/^custom-v4-imu-/.test(String(engine.id||''))){
   try{if(typeof engine.template!=='string'||engine.template.split('{query}').length!==2||u.username||u.password||u.hash||u.port)return {applicable:true,valid:false,reason:'IMU_ROUTE_INVALID'};const placeholder=new URL(engine.template.replace('{query}','IMU_QUERY_TOKEN'));if(placeholder.pathname.includes('IMU_QUERY_TOKEN')&&!/^[\p{L}\p{N} _-]{1,160}$/u.test(text))return {applicable:true,valid:false,reason:'IMU_ROUTE_INVALID'};const expected=new URL(engine.template.replace('{query}',encodeURIComponent(text)));const canon=x=>JSON.stringify([...x.searchParams].sort(([a],[b])=>a.localeCompare(b)));const valid=expected.protocol==='https:'&&u.origin===expected.origin&&u.pathname===expected.pathname&&canon(u)===canon(expected);return {applicable:true,valid,reason:valid?'IMU_EXACT_ROUTE':'IMU_ROUTE_CHANGED'};}catch{return {applicable:true,valid:false,reason:'IMU_ROUTE_INVALID'};}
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
  const params=["q","query","text","word","keyword","p","search"];
  const hasExact=params.some(key=>u.searchParams.getAll(key)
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
  const id=String(engine.id||"");
  // Google HK can send the user to regional home instead of image results.
  // Preserve hl/gl=HK while using a stable global Search endpoint once.
  if(id==="google-hk-images")
   return "https://www.google.com/search?tbm=isch&hl=zh-HK&gl=HK&q="+encodeURIComponent(raw);
  if(id==="bing-images")
   return "https://www.bing.com/images/search?q="+encodeURIComponent(raw);
  return engine.template.replace("{query}",encodeURIComponent(raw));
 }
 return {check,retryUrl};
});
