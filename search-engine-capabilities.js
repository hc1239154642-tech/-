/* External-service capability boundaries. Avoid falsely asserting a web upload
 * where the provider documents desktop/local search instead. */
(function(root,factory){
 const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouEngineCapabilities=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const BLOCKED_WEB_UPLOAD={
   lianty:{
     code:"LIANTY_DESKTOP_APP_REQUIRED",
     message:"链图云官网当前介绍本机客户端及移动端小程序识图；尚未验证可由此网页直接上传图片搜索。请使用官方客户端，不能把网站首页当成识图结果。",
     official:"https://www.lianty.com/"
   }
 };
 // Only exact catalog IDs in the reverse category may enter the
 // privileged file-input path. A custom site or text engine must not inherit
 // privileges merely because its name starts with a provider's name.
 const FAMILY_IDS=Object.freeze({
   google:Object.freeze(["google-lens","google-lens-hk","google-lens-jp","google-lens-uk","google-lens-de","google-lens-fr","google-lens-ca","google-lens-au"]),
   bing:Object.freeze(["bing-visual","bing-visual-us","bing-visual-uk","bing-visual-de","bing-visual-fr","bing-visual-jp","bing-visual-ca","bing-visual-au","bing-visual-hk"]),
   yandex:Object.freeze(["yandex","yandex-ru","yandex-tr","yandex-kz","yandex-kz-reverse-images","yandex-by","yandex-uz","yandex-az","yandex-md","yandex-am"]),
   pinterest:Object.freeze(["pinterest-lens","pinterest-lens-us","pinterest-lens-uk","pinterest-lens-de","pinterest-lens-fr","pinterest-lens-jp"]),
   sogou:Object.freeze(["sogou-visual"]),
   lenso:Object.freeze(["lenso"])
 });
 function describe(engine){
   const id=typeof engine?.id==="string"?engine.id:"";
   if(engine?.category!=="reverse")
     return {family:"text",trustedUpload:false,kind:"text"};
   const family=Object.keys(FAMILY_IDS).find(key=>FAMILY_IDS[key].includes(id))||"generic";
   const manualKzHome=id==="yandex-kz";
   return {family,trustedUpload:["google","bing","yandex","sogou"].includes(family),
     kind:manualKzHome?"manual":id==="lianty"?"desktop-required":id.startsWith("custom-")?"custom":"reverse"};
 }
 function trustedUpload(engine){return describe(engine).trustedUpload;}
 function preflight(engine,value){
   if(engine?.id==="yandex-ge"||engine?.id==="yandex-ge-images")return {ok:false,code:"YANDEX_GE_MANUAL_ENTRY_ONLY",message:"格鲁吉亚站点仅保留手动官网入口，尚无可验证的自动搜索协议。",official:"https://yandex.com.ge/"};
   if(engine?.id==="yandex-kz")return {ok:false,code:"KZ_NATIVE_PICKER_MANUAL_ONLY",message:"Yandex KZ 首页相机由用户手动操作 Windows 原生文件选择器；不允许自动注入文件。",official:"https://yandex.kz/?source=tabbar"};
   if(!engine||engine.category!=="reverse")return {ok:true};
   const id=engine.id;
   const blocked=typeof id==="string"&&Object.hasOwn(BLOCKED_WEB_UPLOAD,id)?BLOCKED_WEB_UPLOAD[id]:null;
   return blocked?{ok:false,...blocked}:{ok:true};
 }
 return {preflight,describe,trustedUpload,FAMILY_IDS,BLOCKED_WEB_UPLOAD};
});