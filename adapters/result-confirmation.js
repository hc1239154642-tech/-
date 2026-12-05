/* RC3.4: a homepage, login page, suggestion card or route alone cannot
 * prove a successful reverse image search.
 * Evaluate only data already obtained by the normal collector.
 */
(function(root,factory){
 const api=factory();
 if(root)root.JingSouResultConfirmation=api;
 if(typeof module==="object"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
function validHttpURL(value){
 try{
  if(typeof value!=="string"||value.length>5000)return false;
  const u=new URL(value);
  return (u.protocol==="https:"||u.protocol==="http:")&&!u.username&&!u.password;
 }catch{return false;}
}
function validImage(image){
 if(!image||typeof image!=="object"||image.isSuggestion===true)return false;
 if(image.isAvatar===true||image.isNavigation===true)return false;
 return validHttpURL(image.url)||validHttpURL(image.originalUrl)||validHttpURL(image.originalCandidateUrl);
}
function check({engineId="",route=false,images=[],siteError=false,uploadInputAccepted=true}={}){
 const candidates=new Set();
 for(const image of Array.isArray(images)?images:[]){
  if(!validImage(image)||engineId&&image.engineId&&image.engineId!==engineId)continue;
  const raw=[image.originalCandidateUrl,image.originalUrl,image.url].find(validHttpURL);
  const u=new URL(raw);u.hash="";candidates.add(u.href);
 }
 if(siteError)return {confirmed:false,code:"SITE_REJECTED_UPLOAD",count:0};
 if(!route)return {confirmed:false,code:"RESULT_ROUTE_UNCONFIRMED",count:0};
 if(!uploadInputAccepted)return {confirmed:false,code:"UPLOAD_NOT_CONFIRMED",count:0};
 if(!candidates.size)return {confirmed:false,code:"RESULT_PARSE_EMPTY",count:0};
 return {confirmed:true,code:"RESULT_IMAGES_CONFIRMED",count:candidates.size};
}
return {check,validImage,validHttpURL};
});
