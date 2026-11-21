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
 function preflight(engine,value){
   if(!engine||engine.category!=="reverse"||!String(value||"").startsWith("data:image/"))return {ok:true};
   const blocked=BLOCKED_WEB_UPLOAD[engine.id];
   return blocked?{ok:false,...blocked}:{ok:true};
 }
 return {preflight,BLOCKED_WEB_UPLOAD};
});