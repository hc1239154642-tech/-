/* Mirror observed visual-search result routes; readiness is not inferred from a timer alone. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.JingSouResultReadiness=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
function resultRoute(engineId,raw){
 let u;try{u=new URL(raw);}catch{return false;}
 if(u.protocol!=="https:")return false;
 const h=u.hostname.toLowerCase(),p=u.pathname.toLowerCase(),q=u.searchParams;
 if(/^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engineId))return h==="www.bing.com"&&(
   p==="/search"&&q.has("bcid")&&/^(?:SBIIRP|SBIRDI)$/i.test(q.get("FORM")||"")||
   p==="/images/searchbyimage"||
   p==="/images/search"&&(q.has("insightsToken")||q.has("imgurl")||q.get("cbir")==="sbi"));
 if(engineId.startsWith("google-lens")){
   const lensHost=h==="lens.google.com";
   const googleHost=/^(?:www\.)?google\.(?:com|com\.hk|co\.jp|co\.uk|de|fr|ca|com\.au)$/.test(h);
   return lensHost&&/^\/(?:v3\/)?search(?:\/|$)/.test(p)||
     googleHost&&p==="/search"&&
       (Boolean(q.get("vsrid"))||Boolean(q.get("lns_surface"))||q.get("udm")==="26");
 }
 if(engineId.startsWith("yandex"))return (h==="ya.ru"||/^(?:www\.)?yandex\.(?:com|ru|com\.tr|kz|by|uz|az|ge|md|com\.am)$/.test(h))&&
   /^\/(?:images|gorsel)\/search(?:\/|$)/.test(p)&&(["cbir_id","cbir_url","img_url"].some(k=>Boolean(q.get(k)))||q.get("rpt")==="imageview"&&Boolean(q.get("url")));
 // A generic Pinterest /search page is a keyword/feed surface, not Lens.
 if(/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engineId))return /^(?:www|in|uk|de|fr|jp)\.pinterest\.com$/.test(h)&&
   (/^\/(?:[a-z]{2}\/)?(?:lens-search|visual-search|lens)(?:\/|$)/i.test(p)||
     /^\/(?:[a-z]{2}\/)?search\/pins(?:\/|$)/i.test(p)&&
       (q.has("lens")||q.has("image_id")||q.has("visual_search")));
 if(engineId==="lenso")return (h==="lenso.ai"||h==="www.lenso.ai")&&/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?results\/[a-z0-9_-]+\/?$/i.test(p);
 if(engineId==="znzmo-visual")return h==="su.znzmo.com"&&/\/(?:image-search|imagesearch|search-by-image|tusou)\/(?:result|results)(?:\/|$)/.test(p);
 if(engineId==="jjkjnet-visual")return h==="www.jjkjnet.com"&&/\/sotu(?:_result|result|search)(?:[./]|$)/.test(p);
 if(engineId==="3d66-image")return h==="www.3d66.com"&&/^\/sotu\/search_result\/index(?:\/|$)/.test(p)&&q.has("file_img");
 if(engineId==="sogou-visual")return (h==="pic.sogou.com"||h==="image.sogou.com")&&/^\/ris(?:\/|$)/.test(p);
 return false;
}
const waitMs=id=>id==="lenso"?75000:id==="sogou-visual"?45000:30000;
return {resultRoute,waitMs};
});
