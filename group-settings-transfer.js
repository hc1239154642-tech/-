/* Portable local group settings, v1.20.2.
 * Data-only JSON, never executes imported content.
 * No search history, image bytes, authentication, cookies or rules.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouGroupTransfer=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const SCHEMA="jingsou-group-settings-v1";
const CATEGORIES=["keyword","design","reverse"];
const MAX_FILE_BYTES=1024*1024;
function plain(value){return value!==null&&typeof value==="object"&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;}
function label(value,max=300){if(typeof value!=="string")throw Error("INVALID_GROUP_LABEL");
 const result=value.trim();if(!result||result.length>max||/[\x00-\x1f\x7f]/.test(result))throw Error("INVALID_GROUP_LABEL");return result;}
function group(value){const result=label(value);if(result==="未分组")throw Error("RESERVED_GROUP_NAME");return result;}
function id(value){if(typeof value!=="string"||!/^[-a-zA-Z0-9_]{2,100}$/.test(value))throw Error("INVALID_ENGINE_ID");return value;}
function unique(items){return [...new Set(items)];}
function validTemplate(value,category){
 if(typeof value!=="string"||value.length>2000)throw Error("INVALID_ENGINE_TEMPLATE");
 if(category==="reverse"&&!value.includes("{query}"))return value;
 if(!value.includes("{query}"))throw Error("INVALID_ENGINE_TEMPLATE");
 let url;try{url=new URL(value.replaceAll("{query}","example"));}catch{throw Error("INVALID_ENGINE_TEMPLATE");}
 if(url.protocol!=="https:"||url.username||url.password)throw Error("INVALID_ENGINE_TEMPLATE");
 return value;
}
function safeCustom(e){
 if(!plain(e))throw Error("INVALID_CUSTOM_ENGINE");
 const category=CATEGORIES.includes(e.category)?e.category:null;
 if(!category)throw Error("INVALID_ENGINE_CATEGORY");
 const output={id:id(e.id),name:label(e.name,120),category,mode:e.mode==="assist"?"assist":e.mode==="url"?"url":"keyword",
 color:/^#[0-9a-fA-F]{6}$/.test(e.color||"")?e.color:"#64748b"};
 if(category!=="reverse"){
  output.mode="keyword";output.template=validTemplate(e.template,category);
  if(e.groupPath)output.groupPath=group(e.groupPath);
 }else{
  // Reverse adapters have more variants and are deliberately not modified
  // by this keyword/design group backup.
  throw Error("REVERSE_ENGINE_NOT_IN_GROUP_BACKUP");
 }
 return output;
}
function normalize(input,builtinIds=[]){
 if(!plain(input)||input.schema!==SCHEMA)throw Error("UNSUPPORTED_GROUP_BACKUP");
 if(!plain(input.data))throw Error("INVALID_GROUP_BACKUP");
 const d=input.data,known=new Set(builtinIds);
 if(!Array.isArray(d.keywordGroups)||d.keywordGroups.length>300)throw Error("INVALID_GROUPS");
 const keywordGroups=unique(d.keywordGroups.map(group));
 if(!plain(d.keywordBuiltinGroups)||Object.keys(d.keywordBuiltinGroups).length>500)throw Error("INVALID_BUILTIN_GROUPS");
 const keywordBuiltinGroups={};
 for(const [key,value] of Object.entries(d.keywordBuiltinGroups)){
  if(!known.has(key))continue;
  keywordBuiltinGroups[id(key)]=group(value);
 }
 if(!Array.isArray(d.customEngines)||d.customEngines.length>300)throw Error("INVALID_CUSTOM_ENGINES");
 const customEngines=d.customEngines.map(safeCustom);
 if(unique(customEngines.map(x=>x.id)).length!==customEngines.length)throw Error("DUPLICATE_CUSTOM_ENGINE");
 if(!plain(d.enabled))throw Error("INVALID_ENABLED");
 const enabled={};
 for(const category of CATEGORIES){
  const values=d.enabled[category]||[];
  if(!Array.isArray(values)||values.length>600)throw Error("INVALID_ENABLED");
  enabled[category]=unique(values.map(id));
 }
 return {keywordGroups,keywordBuiltinGroups,customEngines,enabled};
}
function exportSettings(stored,builtinIds=[]){
 const raw={
  schema:SCHEMA,createdAt:new Date().toISOString(),
  data:{
   keywordGroups:Array.isArray(stored.keywordGroups)?stored.keywordGroups:[],
   keywordBuiltinGroups:stored.keywordBuiltinGroups||{},
   customEngines:(stored.customEngines||[]).filter(x=>x.category==="keyword"||x.category==="design"),
   enabled:stored.enabled||{}
  }
 };
 return {...raw,data:normalize(raw,builtinIds)};
}
function mergeSettings(current,incoming,{replace=false}={}){
 // Reverse engines, reverse enabled selections and all unrelated settings
 // are deliberately retained even when replacing group settings.
 const prior=Array.isArray(current.customEngines)?current.customEngines:[];
 const reverse=prior.filter(x=>x.category==="reverse");
 const currentNonReverse=prior.filter(x=>x.category!=="reverse");
 const customEngines=replace?incoming.customEngines:[...currentNonReverse];
 if(!replace){
  const byId=new Map(customEngines.map((e,i)=>[e.id,i]));
  for(const engine of incoming.customEngines){
   if(byId.has(engine.id))customEngines[byId.get(engine.id)]=engine;
   else{byId.set(engine.id,customEngines.length);customEngines.push(engine);}
  }
 }
 const keywordBuiltinGroups=replace?incoming.keywordBuiltinGroups:
   {...(current.keywordBuiltinGroups||{}),...incoming.keywordBuiltinGroups};
 const keywordGroups=replace?incoming.keywordGroups:
   unique([...(current.keywordGroups||[]),...incoming.keywordGroups]);
 const oldEnabled=current.enabled||{};
 const enabled={...oldEnabled,
  keyword:replace?incoming.enabled.keyword:unique([...(oldEnabled.keyword||[]),...incoming.enabled.keyword]),
  design:replace?incoming.enabled.design:unique([...(oldEnabled.design||[]),...incoming.enabled.design])};
 // A restored backup does not accidentally turn on every unknown extension.
 return {customEngines:[...reverse,...customEngines],keywordBuiltinGroups,keywordGroups,enabled};
}
return {SCHEMA,MAX_FILE_BYTES,normalize,exportSettings,mergeSettings};
});
