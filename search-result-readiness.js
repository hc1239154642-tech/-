/* Mirror observed visual-search result routes; readiness is not inferred from a timer alone. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.JingSouResultReadiness=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
function resultRoute(engineId,raw){
 let u;try{u=new URL(raw);}catch{return false;}
 if(typeof engineId!=="string"||u.protocol!=="https:"||u.username||u.password||u.port)return false;
 const h=u.hostname.toLowerCase(),p=u.pathname.toLowerCase(),q=u.searchParams;
 // Ambiguous identity/routing parameters must not qualify a page for
 // collection, takeover or read-only replay. Unrelated repeated UI parameters
 // are not used as evidence and remain allowed.
 const markers=/^bing-visual(?:-|$)/.test(engineId)?['bcid','FORM','insightsToken','imgurl','cbir','iss']:
   /^google-lens(?:-|$)/.test(engineId)?['vsrid','lns_surface','udm']:
   /^yandex(?:-|$)/.test(engineId)?['cbir_id','cbir_url','img_url','rpt','url']:
   /^pinterest-lens(?:-|$)/.test(engineId)?['lens','image_id','visual_search']:
   engineId==='tineye'?['url']:engineId==='iqdb'?['url','file','file_img']:engineId==='3d66-image'?['file_img']:[];
 if(markers.some(key=>q.getAll(key).length>1))return false;
 const present=key=>Boolean(q.get(key)?.trim());
 const bingMarker=present("insightsToken")||present("imgurl")||q.get("cbir")==="sbi"||q.get("iss")==="sbi";
 if(/^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engineId))return /^(?:www\.)?bing\.com$/.test(h)&&(
   p==="/search"&&present("bcid")&&/^(?:SBIIRP|SBIRDI)$/i.test(q.get("FORM")||"")||
   (p==="/images/searchbyimage"||p==="/images/search")&&bingMarker);
 if(/^google-lens(?:-(?:hk|jp|uk|de|fr|ca|au))?$/.test(engineId)){
   const lensHost=h==="lens.google.com";
   const googleHost=/^(?:www\.)?google\.(?:com|com\.hk|co\.jp|co\.uk|de|fr|ca|com\.au)$/.test(h);
   const udmAllowed=!q.has("udm")||q.get("udm")==="lens_u"||q.get("udm")==="26";
   const surfaceAllowed=!q.has("lns_surface")||q.get("lns_surface")==="26";
   const lensEvidence=present("vsrid")||q.get("lns_surface")==="26"||q.get("udm")==="26";
   return lensHost&&/^\/(?:v3\/)?search(?:\/|$)/.test(p)||
     googleHost&&p==="/search"&&udmAllowed&&surfaceAllowed&&lensEvidence;
 }
 if(engineId==="yandex-kz-reverse-images"||engineId==="yandex-kz")return /^(?:www\.)?yandex\.kz$/.test(h)&&/^\/images\/search(?:\/|$)/.test(p)&&(["cbir_id","cbir_url","img_url"].some(present)||q.get("rpt")==="imageview"&&present("url"));
 if(/^yandex(?:-(?:ru|tr|by|uz|az|ge|md|am))?$/.test(engineId))return (h==="ya.ru"||/^(?:www\.)?yandex\.(?:com|ru|com\.tr|by|uz|az|ge|md|com\.am)$/.test(h))&&
   /^\/(?:images|gorsel)\/search(?:\/|$)/.test(p)&&(["cbir_id","cbir_url","img_url"].some(present)||q.get("rpt")==="imageview"&&present("url"));
 // A generic Pinterest /search page is a keyword/feed surface, not Lens.
 if(/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engineId))return /^(?:www|in|uk|de|fr|jp)\.pinterest\.com$/.test(h)&&
   (/^\/(?:[a-z]{2}\/)?(?:lens-search|visual-search|lens)(?:\/|$)/i.test(p)||
     /^\/(?:[a-z]{2}\/)?search\/pins(?:\/|$)/i.test(p)&&
       (present("lens")||present("image_id")||present("visual_search")));
 if(engineId==="lenso")return (h==="lenso.ai"||h==="www.lenso.ai")&&/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?results\/[a-z0-9_-]+\/?$/i.test(p);
 if(engineId==="znzmo-visual")return h==="su.znzmo.com"&&/\/(?:image-search|imagesearch|search-by-image|tusou)\/(?:result|results)(?:\/|$)/.test(p);
 if(engineId==="jjkjnet-visual")return h==="www.jjkjnet.com"&&/\/sotu(?:_result|result|search)(?:[./]|$)/.test(p);
 if(engineId==="3d66-image")return h==="www.3d66.com"&&/^\/sotu\/search_result\/index(?:\/|$)/.test(p)&&present("file_img");
 if(engineId==="baidu")return h==="graph.baidu.com"&&/^\/(?:pcpage\/result|search\/index|search\/detail)(?:\/|$)/.test(p);
 if(engineId==="sogou-visual")return (h==="pic.sogou.com"||h==="image.sogou.com")&&/^\/ris(?:\/|$)/.test(p);
 if(engineId==="tineye")return h==="tineye.com"&&(p==="/search"&&present("url")||/^\/search\/[a-z0-9]+$/i.test(p));
 if(engineId==="saucenao")return h==="saucenao.com"&&p==="/search.php";
 if(engineId==="ascii2d")return h==="ascii2d.net"&&/^\/search\/(?:file|url|uri|color|bovw)(?:\/|$)/i.test(p);
 if(engineId==="iqdb")return h==="iqdb.org"&&(/^\/$|^\/index\.php$/i.test(p))&&(present("url")||present("file")||present("file_img"));
 return false;
}
// A recognized route alone is not a durable upload-session identity.
// Only observed provider result identifiers are eligible for read-only replay.
function uploadResumeIdentity(engineId,raw){
 if(!resultRoute(engineId,raw))return null;
 const u=new URL(raw);if(u.hash)return null;
 const key=/^yandex(?:-|$)/.test(engineId)?"cbir_id":/^google-lens(?:-|$)/.test(engineId)?"vsrid":/^bing-visual(?:-|$)/.test(engineId)?"bcid":null;
 if(!key)return null;
 const values=u.searchParams.getAll(key);if(values.length!==1||!/^[A-Za-z0-9_+./=-]{8,512}$/.test(values[0]))return null;
 return JSON.stringify([engineId,u.origin,u.pathname,key,values[0]]);
}
const waitMs=id=>id==="lenso"?75000:id==="sogou-visual"?45000:30000;
return {resultRoute,uploadResumeIdentity,waitMs};
});
