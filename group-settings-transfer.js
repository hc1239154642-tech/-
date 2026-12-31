/* Portable local group settings, v1.20.2.
 * Data-only JSON, never executes imported content.
 * No search history, image bytes, authentication, cookies or rules.
 */
(function(root,factory){
 const api=factory(root);
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouGroupTransfer=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(root){
"use strict";
const SCHEMA="jingsou-site-settings-v2";
const LEGACY_SCHEMA="jingsou-group-settings-v1";
const CATEGORIES=["keyword","reverse"];
const REVERSE_BRANDS=["google","bing","yandex","pinterest"];
const DEFAULT_PREFERRED={google:"google-lens",bing:"bing-visual",yandex:"yandex-kz",pinterest:"pinterest-lens"};
function brandOfEngineId(id){
 if(id==="google-lens"||id.startsWith("google-lens-"))return "google";
 if(id==="bing-visual"||id.startsWith("bing-visual-"))return "bing";
 if(id==="yandex"||id.startsWith("yandex-"))return "yandex";
 if(id==="pinterest-lens"||id.startsWith("pinterest-lens-"))return "pinterest";
 return null;
}
function normalizeBrandOrder(value){
 if(value===undefined)return [...REVERSE_BRANDS];
 if(!Array.isArray(value)||value.length!==REVERSE_BRANDS.length||new Set(value).size!==REVERSE_BRANDS.length||value.some(x=>!REVERSE_BRANDS.includes(x)))throw Error("INVALID_REVERSE_BRAND_ORDER");
 return [...value];
}
function normalizePreferred(value){
 if(value===undefined)return {...DEFAULT_PREFERRED};
 if(!plain(value)||Object.keys(value).some(k=>!REVERSE_BRANDS.includes(k)))throw Error("INVALID_PREFERRED_REVERSE_ENGINES");
 const out={...DEFAULT_PREFERRED};
 for(const brand of REVERSE_BRANDS)if(Object.hasOwn(value,brand)){
  const engine=id(value[brand]);
  if(brandOfEngineId(engine)!==brand)throw Error("INVALID_PREFERRED_REVERSE_ENGINE");
  out[brand]=engine;
 }
 return out;
}
const MAX_FILE_BYTES=1024*1024;
const RAW_STORAGE_SCHEMA="jingsou-raw-site-storage-snapshot-v1";
function backupByteLength(report){
 let bytes=0;
 for(const ch of JSON.stringify(report,null,2)){const n=ch.codePointAt(0);bytes+=n<=0x7f?1:n<=0x7ff?2:n<=0xffff?3:4;}
 return bytes;
}
function plain(value){if(value===null||typeof value!=="object"||Array.isArray(value))return false;const proto=Object.getPrototypeOf(value);return proto===null||(Object.getPrototypeOf(proto)===null&&Object.prototype.toString.call(value)==="[object Object]");}
function label(value,max=300){if(typeof value!=="string")throw Error("INVALID_GROUP_LABEL");
 const result=value.trim();if(!result||result.length>max||/[\x00-\x1f\x7f]/.test(result))throw Error("INVALID_GROUP_LABEL");return result;}
function group(value){const result=label(value);if(result==="未分组")throw Error("RESERVED_GROUP_NAME");return result;}
function id(value){if(typeof value!=="string"||!/^[-a-zA-Z0-9_]{2,100}$/.test(value))throw Error("INVALID_ENGINE_ID");return value;}
function unique(items){return [...new Set(items)];}
function visibilityKeys(value){
 if(!Array.isArray(value)||value.length>1000||value.some(k=>typeof k!=="string"||!/^(?:deleted:[-a-zA-Z0-9_]{2,100}|id:[-a-zA-Z0-9_]{2,100}|site:[-a-zA-Z0-9_]{2,100}(?::[-a-zA-Z0-9_]{2,100})?)$/.test(k)))throw Error("INVALID_HIDDEN_ENGINE_KEYS");
 return unique(value);
}
function validTemplate(value,category){
 if(typeof value!=="string"||value.length>2000)throw Error("INVALID_ENGINE_TEMPLATE");
 if(category==="reverse"&&!value.includes("{query}"))return value;
 if(!value.includes("{query}"))throw Error("INVALID_ENGINE_TEMPLATE");
 let url;try{url=new URL(value.replaceAll("{query}","example"));}catch{throw Error("INVALID_ENGINE_TEMPLATE");}
 if(url.protocol!=="https:"||url.username||url.password)throw Error("INVALID_ENGINE_TEMPLATE");
 return value;
}
function safeReverseUrl(value){
 if(typeof value!=="string"||value.length>2000||!value.trim())throw Error("INVALID_REVERSE_URL");
 let url;try{url=new URL(value.replaceAll("{imageUrl}","https://example.org/image.jpg"));}
 catch{throw Error("INVALID_REVERSE_URL");}
 if(url.protocol!=="https:"||url.username||url.password)throw Error("INVALID_REVERSE_URL");
 return value;
}
// Guard metadata is part of the execution contract, not presentation data.
// Older backups without discovery remain readable, but cannot downgrade an
// already-guarded engine on merge/replace. Never copy unrecognized metadata.
function safeDiscovery(raw,template,category){
 if(!plain(raw)||category==='reverse')throw Error('INVALID_DISCOVERY_CONTRACT');
 const B=root?.JingSouBookmarks||(typeof module==='object'&&module.exports?require('./bookmark-import.js'):null);
 if(!B)throw Error('DISCOVERY_VALIDATOR_UNAVAILABLE');
 const source=raw.source;
 if(['contextsearch-get','opensearch-get','learned-form-get'].includes(source)){
  if(B.normalizeSearchTemplate(template)!==template)throw Error('INVALID_DISCOVERY_TEMPLATE');
  if(source==='learned-form-get')B.formEntry(template,new URL(template).origin);
  return {source};
 }
 if(source==='google-site-fallback'){
  if(typeof raw.scope!=='string'||!B.googleSiteTemplate(raw.scope)||B.googleSiteTemplate(raw.scope)!==template)throw Error('INVALID_DISCOVERY_SCOPE');
  const result={source,scope:raw.scope};
  if(raw.originSource!==undefined){if(!['bookmark','current-tabs','google-pse-filter'].includes(raw.originSource))throw Error('INVALID_DISCOVERY_ORIGIN');result.originSource=raw.originSource;}
  if(raw.pseLabels!==undefined){if(!Array.isArray(raw.pseLabels)||raw.pseLabels.length>12||raw.pseLabels.some(x=>typeof x!=='string'||!x||x.length>300||/[\x00-\x1f\x7f]/.test(x)))throw Error('INVALID_DISCOVERY_LABEL');result.pseLabels=[...raw.pseLabels];}
  if(raw.pseScore!==undefined){if(!Number.isFinite(raw.pseScore)||raw.pseScore<=0||raw.pseScore>1)throw Error('INVALID_DISCOVERY_SCORE');result.pseScore=raw.pseScore;}
  if(raw.pseMode!==undefined){if(raw.pseMode!=='FILTER')throw Error('INVALID_DISCOVERY_MODE');result.pseMode=raw.pseMode;}
  for(const k of ['scopeApproximate','includeSubdomains'])if(raw[k]!==undefined){if(typeof raw[k]!=='boolean')throw Error('INVALID_DISCOVERY_FLAG');if(raw[k])result[k]=true;}
  return result;
 }
 if(source==='imu-domain-r5'){
  // Preserve the observed identity used by the IMU catalog; execution still
  // checks the engine id and exact URL contract. Do not import arbitrary fields.
  if(category!=='keyword'||typeof raw.sourceHost!=='string'||!/^[-a-z0-9.]{1,253}$/i.test(raw.sourceHost)||!Number.isSafeInteger(raw.line)||raw.line<1||raw.observedSamples!==2)throw Error('INVALID_IMU_DISCOVERY');
  if(B.normalizeSearchTemplate(template)!==template)throw Error('INVALID_DISCOVERY_TEMPLATE');
  return {source,sourceHost:raw.sourceHost,line:raw.line,observedSamples:2};
 }
 throw Error('UNKNOWN_DISCOVERY_CONTRACT');
}
// Portable settings carry configuration, not locally reviewed execution evidence.
const LOCAL_LEARNING_FIELDS=['uploadRule','uploadRuleHistory','uploadRuleStatus','activeUploadRuleRevision','uploadRuleReceipt','workflowSource'];
const hasLocalLearning=e=>!!e&&LOCAL_LEARNING_FIELDS.some(k=>Object.hasOwn(e,k));
function canonicalResourceSettings(settings){
 const migration=root?.JingSouResourceCategoryMigration;
 if(typeof migration?.normalizeSettings==="function")return migration.normalizeSettings(settings);
 if(Array.isArray(settings?.customEngines)&&settings.customEngines.some(engine=>engine?.category==="design"))
  throw Error("RESOURCE_CATEGORY_MIGRATION_UNAVAILABLE");
 const next={...settings};
 if(settings?.enabled&&Object.hasOwn(settings.enabled,"design")){
  if(!Array.isArray(settings.enabled.design))throw Error("ENABLED_CATEGORY_STORAGE_INVALID");
  if(settings.enabled.design.length)throw Error("PENDING_CANDIDATE_REGISTRY_UNAVAILABLE");
  next.enabled={...settings.enabled};delete next.enabled.design;
 }
 return next;
}
function safeCustom(e,localExport=false){
 if(!localExport&&hasLocalLearning(e))throw Error("学习上传证据不能通过分组配置导入，请在学习台重新核验");
 if(e?.uploadFlow!==undefined)throw Error("复杂上传规则须在学习器重新核验，不允许由分组设置导入或静默降级");
 if(!plain(e))throw Error("INVALID_CUSTOM_ENGINE");
 const canonical=e.category==="design"?canonicalResourceSettings({customEngines:[e]}).customEngines[0]:e;
 const category=CATEGORIES.includes(canonical.category)?canonical.category:null;
 if(!category)throw Error("INVALID_ENGINE_CATEGORY");
 const output={id:id(canonical.id),name:label(canonical.name,120),category,mode:canonical.mode==="assist"?"assist":canonical.mode==="url"?"url":"keyword",
 color:/^#[0-9a-fA-F]{6}$/.test(canonical.color||"")?canonical.color:"#64748b"};
 if(category!=="reverse"){
  output.mode="keyword";output.template=validTemplate(e.template,category);
 }else{
  if(e.mode!=="url"&&e.mode!=="assist")throw Error("INVALID_REVERSE_MODE");
  output.mode=e.mode;
  if(e.mode==="url"){
   if(typeof e.template!=="string"||e.template.split("{imageUrl}").length!==2)
     throw Error("INVALID_REVERSE_TEMPLATE");
   output.template=safeReverseUrl(e.template);
  }else{
   output.home=safeReverseUrl(e.home);
   if(e.uploadSelector!==undefined){
    if(typeof e.uploadSelector!=="string"||e.uploadSelector.length>300||
       /[\x00-\x1f\x7f]/.test(e.uploadSelector))throw Error("INVALID_UPLOAD_SELECTOR");
    output.uploadSelector=e.uploadSelector;
   }
  }
 }
 if(canonical.groupPath)output.groupPath=group(canonical.groupPath);
 if(canonical.discovery!==undefined)output.discovery=safeDiscovery(canonical.discovery,output.template,category);
 return output;
}
function normalize(input,builtinIds=[]){
 if(!plain(input)||![SCHEMA,LEGACY_SCHEMA].includes(input.schema))throw Error("UNSUPPORTED_GROUP_BACKUP");
 const includesReverse=input.schema===SCHEMA;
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
 if(!plain(d.enabled))throw Error("INVALID_ENABLED");
 const migrated=canonicalResourceSettings({customEngines:d.customEngines,enabled:d.enabled});
 const customEngines=migrated.customEngines.map(e=>{
  if(!includesReverse&&e?.category==="reverse")throw Error("REVERSE_ENGINE_NOT_IN_LEGACY_BACKUP");
  const safe=safeCustom(e);
  if(known.has(safe.id))throw Error("CUSTOM_ENGINE_ID_COLLIDES_WITH_BUILTIN");
  return safe;
 });
 if(unique(customEngines.map(x=>x.id)).length!==customEngines.length)throw Error("DUPLICATE_CUSTOM_ENGINE");
 if(!plain(d.enabled))throw Error("INVALID_ENABLED");
 const enabled={};
 for(const category of CATEGORIES){
  const values=migrated.enabled?.[category]||[];
  if(!Array.isArray(values)||values.length>600)throw Error("INVALID_ENABLED");
  enabled[category]=unique(values.map(id));
 }
 const result={keywordGroups,keywordBuiltinGroups,customEngines,enabled};
 if(includesReverse){
  if(!Array.isArray(d.reverseEngineOrder)||d.reverseEngineOrder.length>500)
   throw Error("INVALID_REVERSE_ORDER");
  result.reverseEngineOrder=unique(d.reverseEngineOrder.map(id));
  result.reverseBrandOrder=normalizeBrandOrder(d.reverseBrandOrder);
  result.preferredReverseEngines=normalizePreferred(d.preferredReverseEngines);
  result.includesReverse=true;
  if(Object.prototype.hasOwnProperty.call(d,"hiddenEngineKeys"))result.hiddenEngineKeys=visibilityKeys(d.hiddenEngineKeys);
 }
 return result;
}
function normalizeRawStorageSnapshot(report,builtinIds=[]){
 if(!plain(report)||report.schema!==RAW_STORAGE_SCHEMA||typeof report.createdAt!=="string"||!plain(report.data))
  throw Error("INVALID_RAW_STORAGE_SNAPSHOT");
 let iso;try{iso=new Date(report.createdAt).toISOString();}catch{throw Error("INVALID_RAW_STORAGE_SNAPSHOT");}
 if(iso!==report.createdAt||backupByteLength(report)>MAX_FILE_BYTES)throw Error("INVALID_RAW_STORAGE_SNAPSHOT");
 const d=report.data,allowed=new Set(["keywordGroups","keywordBuiltinGroups","customEngines","enabled","reverseEngineOrder","reverseBrandOrder","preferredReverseEngines","hiddenEngineKeys","lastGroupImportSnapshot"]);
 if(Object.keys(d).some(k=>!allowed.has(k)))throw Error("INVALID_RAW_STORAGE_KEYS");
 for(const key of ["keywordGroups","keywordBuiltinGroups","customEngines","enabled"])
  if(!Object.hasOwn(d,key))throw Error("INVALID_RAW_STORAGE_REQUIRED_KEY");
 if(!Array.isArray(d.customEngines))throw Error("INVALID_CUSTOM_ENGINES");
 let skippedLearningEngines=0;
 const portable=[];
 for(const engine of d.customEngines){
  if(!plain(engine))throw Error("INVALID_CUSTOM_ENGINE");
  if(hasLocalLearning(engine)||engine.uploadFlow!==undefined){skippedLearningEngines++;continue;}
  portable.push(safeCustom(engine,true));
 }
 const normalized=normalize({schema:SCHEMA,data:{
  keywordGroups:d.keywordGroups,keywordBuiltinGroups:d.keywordBuiltinGroups,
  customEngines:portable,enabled:d.enabled,
  reverseEngineOrder:Object.hasOwn(d,"reverseEngineOrder")?d.reverseEngineOrder:[],
  reverseBrandOrder:Object.hasOwn(d,"reverseBrandOrder")?d.reverseBrandOrder:[...REVERSE_BRANDS],
  preferredReverseEngines:Object.hasOwn(d,"preferredReverseEngines")?d.preferredReverseEngines:{...DEFAULT_PREFERRED},
  hiddenEngineKeys:Object.hasOwn(d,"hiddenEngineKeys")?d.hiddenEngineKeys:[]
 }},builtinIds);
 return {...normalized,rawCreatedAt:iso,skippedLearningEngines};
}
function exportSettings(stored,builtinIds=[]){
 const migrated=canonicalResourceSettings({customEngines:stored.customEngines||[],enabled:stored.enabled||{}});
 const raw={
  schema:SCHEMA,createdAt:new Date().toISOString(),
  data:{
   keywordGroups:Array.isArray(stored.keywordGroups)?stored.keywordGroups:[],
   keywordBuiltinGroups:stored.keywordBuiltinGroups||{},
   customEngines:migrated.customEngines.filter(x=>CATEGORIES.includes(x.category)).map(e=>safeCustom(e,true)),
   reverseEngineOrder:Array.isArray(stored.reverseEngineOrder)?stored.reverseEngineOrder:[],
   reverseBrandOrder:Array.isArray(stored.reverseBrandOrder)?stored.reverseBrandOrder:[...REVERSE_BRANDS],
   preferredReverseEngines:stored.preferredReverseEngines||{...DEFAULT_PREFERRED},
   enabled:migrated.enabled||{},
   hiddenEngineKeys:Array.isArray(stored.hiddenEngineKeys)?stored.hiddenEngineKeys:[]
  }
 };
 const report={...raw,data:normalize(raw,builtinIds)};
 if(backupByteLength(report)>MAX_FILE_BYTES)throw Error("BACKUP_FILE_LIMIT");
 return report;
}
function mergeSettings(current,incoming,{replace=false,reverseBuiltinIds=[],preserveBuiltinIds=[]}={}){
 // Legacy v1 imports must preserve existing reverse engines and their order.
 // V2 imports include all categories; merge/replace applies to reverse too.
 current=canonicalResourceSettings({ ...current, customEngines:Array.isArray(current.customEngines)?current.customEngines:[], enabled:current.enabled||{} });
 const prior=Array.isArray(current.customEngines)?current.customEngines:[];
 const extended=incoming.includesReverse===true;
 // A portable group backup must never remove or downgrade a locally trialled
 // complex upload contract (even through replace mode).
 if(extended&&prior.some(e=>e?.uploadFlow!==undefined&&(replace||incoming.customEngines.some(x=>x.id===e.id))))throw Error("复杂上传规则须在学习器核验与管理，禁止通过分组导入覆盖或删除");
 const reverse=extended?[]:prior.filter(x=>x.category==="reverse");
 const protectedIds=new Set(reverse.map(e=>e.id));
 if(incoming.customEngines.some(e=>protectedIds.has(e.id)))throw Error("LEGACY_REVERSE_ENGINE_ID_COLLISION");
 const currentMutable=extended?prior:prior.filter(x=>x.category!=="reverse");
 const oldById=new Map(currentMutable.map(e=>[e.id,e]));
 if(incoming.customEngines.some(hasLocalLearning))throw Error("学习上传证据不能通过分组配置导入，请在学习台重新核验");
 // Match portable config by exact local engine identity. A same-route metadata
 // import can rename/regroup a verified engine, but must retain all local proof.
 // A replacement that removes or changes a reviewed entry is not a portable
 // settings operation; make the user manage that evidence in the learner.
 if(currentMutable.some(e=>hasLocalLearning(e)&&currentMutable.filter(x=>x.id===e.id).length!==1))throw Error('LEARNED_ENGINE_CONFIG_ID_AMBIGUOUS');
 if(replace&&currentMutable.some(e=>hasLocalLearning(e)&&!incoming.customEngines.some(x=>x.id===e.id)))throw Error('学习上传规则及历史须在学习台管理，禁止通过分组替换删除');
 const portable=incoming.customEngines.map(e=>{
  const old=oldById.get(e.id);
  if(old?.discovery&&(e.discovery?.source!==old.discovery.source||e.template!==old.template||e.discovery?.scope!==old.discovery.scope))throw Error('GUARDED_ENGINE_CONTRACT_CONFLICT');
  if(!hasLocalLearning(old))return e;
  if(old.category!=='reverse'||old.mode!=='assist'||e.category!==old.category||e.mode!==old.mode||e.home!==old.home||e.uploadSelector!==old.uploadSelector||e.template!==old.template||e.uploadFlow!==undefined)throw Error('学习上传规则与导入入口不一致，请在学习台重新核验');
  const next={...old,name:e.name,color:e.color};
  if(e.groupPath)next.groupPath=e.groupPath;else delete next.groupPath;
  return next;
 });
 const customEngines=replace?[...portable]:[...currentMutable];
 if(!replace){
  const byId=new Map(customEngines.map((e,i)=>[e.id,i]));
  for(const engine of portable){
   if(byId.has(engine.id))customEngines[byId.get(engine.id)]=engine;
   else{byId.set(engine.id,customEngines.length);customEngines.push(engine);}
  }
 }
 const legacyProtectedIds=new Set([...reverseBuiltinIds,...preserveBuiltinIds]);
 const legacyReverseGroups=!extended?Object.fromEntries(Object.entries(current.keywordBuiltinGroups||{}).filter(([id])=>legacyProtectedIds.has(id))):{};
 const incomingGroups=extended?incoming.keywordBuiltinGroups:Object.fromEntries(Object.entries(incoming.keywordBuiltinGroups||{}).filter(([id])=>!legacyProtectedIds.has(id)));
 const keywordBuiltinGroups=replace?{...legacyReverseGroups,...incomingGroups}:
   {...(current.keywordBuiltinGroups||{}),...incomingGroups};
 const protectedGroups=extended?[]:[...Object.values(legacyReverseGroups),...reverse.map(e=>e.groupPath)].filter(Boolean);
 const keywordGroups=replace?unique([...incoming.keywordGroups,...protectedGroups]):
   unique([...(current.keywordGroups||[]),...incoming.keywordGroups]);
 const oldEnabled=current.enabled||{};
 const enabled={...oldEnabled,
  keyword:replace?incoming.enabled.keyword:unique([...(oldEnabled.keyword||[]),...incoming.enabled.keyword])};
 delete enabled.design;
 if(extended)enabled.reverse=replace?incoming.enabled.reverse:
   unique([...(oldEnabled.reverse||[]),...incoming.enabled.reverse]);
 const reverseEngineOrder=extended?
   (replace?incoming.reverseEngineOrder:
     unique([...(current.reverseEngineOrder||[]),...incoming.reverseEngineOrder])):
   (current.reverseEngineOrder||[]);
 const reverseBrandOrder=extended?incoming.reverseBrandOrder:normalizeBrandOrder(current.reverseBrandOrder);
 const preferredReverseEngines=extended?{...normalizePreferred(current.preferredReverseEngines),...incoming.preferredReverseEngines}:normalizePreferred(current.preferredReverseEngines);
 const finalEngines=[...reverse,...customEngines];
 // Only clean known custom IDs; unknown built-ins must remain compatible
 // with backups from other versions. Legacy imports never change reverse.
 const knownCustomIds=new Set([...prior,...incoming.customEngines].map(e=>e.id));
 const finalCategory=new Map(finalEngines.map(e=>[e.id,e.category]));
 const matchesCategory=(id,category)=>!knownCustomIds.has(id)||finalCategory.get(id)===category;
 for(const category of CATEGORIES){
  if(category==="reverse"&&!extended)continue;
  enabled[category]=(enabled[category]||[]).filter(id=>matchesCategory(id,category));
 }
 const result={customEngines:finalEngines,keywordBuiltinGroups,
  keywordGroups,enabled,reverseEngineOrder:extended?reverseEngineOrder.filter(id=>matchesCategory(id,"reverse")):reverseEngineOrder,
  reverseBrandOrder,preferredReverseEngines};
 if(Array.isArray(incoming.hiddenEngineKeys))result.hiddenEngineKeys=visibilityKeys(replace?incoming.hiddenEngineKeys:[...(current.hiddenEngineKeys||[]),...incoming.hiddenEngineKeys]);
 else if(Array.isArray(current.hiddenEngineKeys))result.hiddenEngineKeys=visibilityKeys(current.hiddenEngineKeys);
 // Reject an import transaction that would make the next backup invalid.
 // Do not silently truncate existing groups or selected websites.
 if(result.keywordGroups.length>300)throw Error("MERGED_GROUP_LIMIT");
 if(Object.keys(result.keywordBuiltinGroups).length>500)throw Error("MERGED_BUILTIN_GROUP_LIMIT");
 if(result.customEngines.length>300)throw Error("MERGED_CUSTOM_ENGINE_LIMIT");
 if(CATEGORIES.some(category=>(result.enabled[category]||[]).length>600))throw Error("MERGED_ENABLED_LIMIT");
 if(result.reverseEngineOrder.length>500)throw Error("MERGED_REVERSE_ORDER_LIMIT");
 if(backupByteLength({schema:SCHEMA,createdAt:new Date().toISOString(),data:{...result,includesReverse:true}})>MAX_FILE_BYTES)throw Error("MERGED_BACKUP_FILE_LIMIT");
 return result;
}
// Local imports retain a verified rollback snapshot without triggering a download.
// The caller holds the shared configuration lock throughout this transaction.
async function commitLocalImport(storage,current,next,stillApproved=()=>true,clock=Date.now){
 const keys=['keywordGroups','keywordBuiltinGroups','customEngines','enabled','reverseEngineOrder','reverseBrandOrder','preferredReverseEngines','hiddenEngineKeys'];
 const backupKey='lastGroupImportSnapshot';
 const canonical=value=>Array.isArray(value)?value.map(canonical):plain(value)?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
 const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
 const pick=(value,fields)=>Object.fromEntries(fields.filter(k=>Object.hasOwn(value,k)).map(k=>[k,value[k]]));
 if(!storage?.get||!storage?.set||!plain(current)||!plain(next)||Object.keys(next).some(k=>!keys.includes(k)))throw Error('GROUP_IMPORT_CONTEXT_INVALID');
 const before=structuredClone(pick(current,keys)),changes=structuredClone(next),at=clock();
 if(!Number.isSafeInteger(at)||at<0)throw Error('GROUP_IMPORT_CONTEXT_INVALID');
 const backup={at,data:before};
 if(!stillApproved()||!same(pick(await storage.get(keys),keys),before)||!stillApproved())throw Error('GROUP_IMPORT_CONTEXT_CHANGED');
 await storage.set({[backupKey]:backup});
 const saved=await storage.get([...keys,backupKey]);
 if(!same(saved[backupKey],backup))throw Error('GROUP_IMPORT_BACKUP_NOT_CONFIRMED');
 if(!stillApproved()||!same(pick(saved,keys),before))throw Error('GROUP_IMPORT_CONTEXT_CHANGED');
 try{
  await storage.set(changes);
  if(!stillApproved())throw Error('GROUP_IMPORT_CONTEXT_CHANGED');
  const read=await storage.get([...keys,backupKey]);
  if(same(pick(read,keys),{...before,...changes})&&same(read[backupKey],backup))return changes;
  throw Error('GROUP_IMPORT_READBACK_NOT_CONFIRMED');
 }catch(error){
  let observed;
  try{observed=await storage.get([...keys,backupKey]);}
  catch{throw Error('GROUP_IMPORT_ROLLBACK_STATE_UNREADABLE');}
  if(!same(observed[backupKey],backup))throw Error('GROUP_IMPORT_ROLLBACK_CONFLICT');
  const owned=keys.every(key=>{
   const actual=pick(observed,[key]),oldValue=pick(before,[key]),newValue=pick(changes,[key]);
   return same(actual,oldValue)||same(actual,newValue);
  });
  if(!owned)throw Error('GROUP_IMPORT_ROLLBACK_CONFLICT');
  try{
   await storage.set(before);
   const absent=keys.filter(key=>!Object.hasOwn(before,key));
   if(absent.length){
    if(typeof storage.remove!=="function")throw Error('GROUP_IMPORT_ROLLBACK_REMOVE_UNAVAILABLE');
    await storage.remove(absent);
   }
   const restored=await storage.get([...keys,backupKey]);
   if(!same(pick(restored,keys),before)||!same(restored[backupKey],backup))
    throw Error('GROUP_IMPORT_ROLLBACK_NOT_CONFIRMED');
  }catch(rollbackError){
   throw Error('GROUP_IMPORT_ROLLBACK_NOT_CONFIRMED: '+String(rollbackError?.message||rollbackError));
  }
  throw Error('GROUP_IMPORT_WRITE_FAILED_ROLLED_BACK: '+String(error?.message||error));
 }
}
return {SCHEMA,LEGACY_SCHEMA,MAX_FILE_BYTES,backupByteLength,normalize,normalizeRawStorageSnapshot,exportSettings,mergeSettings,commitLocalImport};
});
