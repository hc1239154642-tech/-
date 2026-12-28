/* Independent authorization review and sanitized API request audit. Never stores credentials, image bytes or raw responses. */
(function(root){
'use strict';
const REVIEW_KEY='jingsouV4ApiReviewRecordsN1',AUDIT_KEY='jingsouV4ApiAuditEventsN1';
const REVIEW_LOCK='jingsou:v4-api-review:v1',AUDIT_LOCK='jingsou:v4-api-audit:v1';
const MAX_REVIEWS=120,MAX_AUDIT=1000;
const providers=Object.freeze({
 adobe:Object.freeze({id:'v4-adobe-stock-api',name:'Adobe Stock',origin:'https://stock.adobe.io',
  docs:['https://developer.adobe.com/stock/docs/getting-started/','https://developer.adobe.com/stock/docs/api/11-search-reference','https://developer.adobe.com/stock/docs/getting-started/03-api-authentication','https://developer.adobe.com/stock/docs/getting-started/apps/05-search-for-assets'],
  authMethod:'API Key 必需（本客户端使用 x-api-key）；Authorization Bearer 可用于用户/组织许可状态，但当前客户端不调用许可端点。',
  scope:'当前客户端仅 POST /Rest/Media/1/Search/Files，使用 similar_image=1 上传相似图；不调用许可、购买或下载接口。',
  searchCapability:'相似图片搜索；返回资产 ID、缩略图地址及详情链接。'
 }),
 vision:Object.freeze({id:'v4-google-cloud-vision',name:'Google Cloud Vision',origin:'https://vision.googleapis.com',
  docs:['https://docs.cloud.google.com/vision/docs/detecting-web','https://docs.cloud.google.com/vision/docs/request','https://docs.cloud.google.com/vision/docs/reference/rest/v1/images/annotate'],
  authMethod:'官方支持 API Key 或 OAuth Bearer；当前客户端仅使用 x-goog-api-key API Key。',
  scope:'当前客户端仅 POST /v1/images:annotate，单张图片、WEB_DETECTION、最多请求50条结果。',
  searchCapability:'Web Detection：返回网页实体与相似图片线索；不是素材库许可或原图下载服务。'
 }),
 shutterstock:Object.freeze({id:'v4-shutterstock-api',name:'Shutterstock',origin:'https://api.shutterstock.com',
  docs:['https://www.shutterstock.com/developers/documentation','https://api-reference.shutterstock.com/?language=en','https://www.shutterstock.com/developers/documentation/searching'],
  authMethod:'Bearer Token；供应商文档要求应用获准启用 Computer Vision 能力。',
  scope:'当前客户端 POST /v2/cv/images 上传图片，再 GET /v2/cv/similar/images 查询相似结果。',
  searchCapability:'Computer Vision 相似图片/视频搜索；服务端启用权限、配额及可用范围须人工核实。'
 }),
 cloudinary:Object.freeze({id:'v4-cloudinary',name:'Cloudinary Visual Search',origin:'https://api.cloudinary.com',
  docs:['https://cloudinary.com/documentation/visual_search','https://cloudinary.com/documentation/admin_api'],
  authMethod:'官方账户 API Key / API Secret；密钥必须保存在受保护的服务端，不应嵌入浏览器扩展。',
  scope:'仅审查用户自有 Cloudinary 账户及已建立索引的媒体资源；不等同于全网图片反向搜索。',
  searchCapability:'自有媒体库视觉相似检索；需核实账户产品计划、索引配置、权限及 API 可用性。'
 })
});
const checkKeys=['officialDocs','terms','privacy','authentication','permissionScope','searchCapability','imageHandling','retention','licenseDownload','pricingQuota','rateLimit','automationPolicy'];
const reviewKeys=['reviewId','revision','provider','createdAt','updatedAt','decision','reviewer','termsUrl','privacyUrl','authMethod','scope','searchCapability','imageHandling','retention','licenseDownload','pricingQuota','rateLimit','automationPolicy','evidenceUrls','notes','checks'];
const stages=new Set(['CONSENT_CONFIRMED','PERMISSION_GRANTED','NETWORK_SLOT_REQUESTED','NETWORK_SLOT_ACQUIRED','NETWORK_SLOT_REJECTED','REQUEST_STARTED','RESPONSE_RECEIVED','RESPONSE_VALIDATED','REQUEST_FAILED','RESULTS_PARSED','TASK_COMPLETED','CANCELLED','AUDIT_WRITE_FAILED']);
const errorCodes=new Set(['HTTP_400','HTTP_401','HTTP_403','HTTP_404','HTTP_413','HTTP_429','HTTP_4XX','HTTP_5XX','HTTP_OTHER','NETWORK_ERROR','ABORTED','INVALID_RESPONSE','INVALID_ROUTE','ADMISSION_REJECTED','PERMISSION_DENIED','AUDIT_WRITE_FAILED']);
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x);
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const textSafe=(x,max=2000)=>typeof x==='string'&&x.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(x)&&!/(?:Bearer\s+[A-Za-z0-9._~+\/=\-]{8,}|AIza[0-9A-Za-z_\-]{20,}|(?:api[_-]?key|client[_-]?secret|access[_-]?token)\s*[:=]\s*\S+)/i.test(x);
function httpsUrl(raw){if(raw==='')return '';if(!textSafe(raw,2048))throw Error('审查证据 URL 无效');let u;try{u=new URL(raw);}catch{throw Error('审查证据 URL 无效');}if(u.protocol!=='https:'||u.username||u.password||u.hash)throw Error('审查证据 URL 必须是无凭据的 HTTPS 地址');return u.href;}
function kindForId(id){return Object.keys(providers).find(kind=>providers[kind].id===id);}
function provider(kind){if(!Object.hasOwn(providers,kind))throw Error('未知授权 API');return providers[kind];}
function emptyReview(kind,now=Date.now()){
 const p=provider(kind);
 return {reviewId:crypto.randomUUID(),revision:1,provider:kind,createdAt:now,updatedAt:now,decision:'pending',reviewer:'',
  termsUrl:'',privacyUrl:'',authMethod:p.authMethod,scope:p.scope,searchCapability:p.searchCapability,
  imageHandling:'本客户端会将所选测试图片字节发送给该供应商；不保存图片字节或原始请求正文。供应商留存期限尚待核实。',
  retention:'',licenseDownload:'当前客户端只保存预览地址与素材 ID，不下载或认证原图；许可与下载权利尚待核实。',
  pricingQuota:'',rateLimit:'',automationPolicy:'',evidenceUrls:[],notes:'',
  checks:Object.fromEntries(checkKeys.map(k=>[k,false]))};
}
function validateReview(x){
 if(!x||Object.keys(x).sort().join(',')!==reviewKeys.slice().sort().join(',')||!uuid(x.reviewId)||!int(x.revision,1,100000)||!Object.hasOwn(providers,x.provider)||
  !int(x.createdAt,0,8640000000000000)||!int(x.updatedAt,x.createdAt,8640000000000000)||!['pending','approved','rejected'].includes(x.decision)||
  !textSafe(x.reviewer,120)||!textSafe(x.authMethod)||!textSafe(x.scope)||!textSafe(x.searchCapability)||!textSafe(x.imageHandling)||
  !textSafe(x.retention)||!textSafe(x.licenseDownload)||!textSafe(x.pricingQuota)||!textSafe(x.rateLimit)||!textSafe(x.automationPolicy)||!textSafe(x.notes,4000)||
  !Array.isArray(x.evidenceUrls)||x.evidenceUrls.length>30||x.evidenceUrls.some(v=>!httpsUrl(v))||
  !x.checks||Object.keys(x.checks).sort().join(',')!==checkKeys.slice().sort().join(',')||checkKeys.some(k=>typeof x.checks[k]!=='boolean'))throw Error('API_REVIEW_RECORD_INVALID');
 const termsUrl=httpsUrl(x.termsUrl),privacyUrl=httpsUrl(x.privacyUrl);
 if(x.decision==='approved'){
  const required=['officialDocs','terms','privacy','authentication','permissionScope','searchCapability','imageHandling','retention','licenseDownload','pricingQuota','rateLimit','automationPolicy'];
  if(required.some(k=>x.checks[k]!==true)||!termsUrl||!privacyUrl||!x.reviewer.trim()||
   ['authMethod','scope','searchCapability','imageHandling','retention','licenseDownload','pricingQuota','rateLimit','automationPolicy'].some(k=>!x[k].trim())||x.evidenceUrls.length<2)
   throw Error('API_REVIEW_APPROVAL_EVIDENCE_INCOMPLETE');
 }
 if(x.decision==='rejected'&&!x.notes.trim())throw Error('API_REVIEW_REJECTION_REASON_REQUIRED');
 return {...x,termsUrl,privacyUrl,checks:{...x.checks},evidenceUrls:[...x.evidenceUrls]};
}
function canonical(value){if(Array.isArray(value))return value.map(canonical);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));return value;}
function sameRows(a,b){return JSON.stringify(canonical(a))===JSON.stringify(canonical(b));}
function uniqueRows(rows,keys,code){for(const key of keys){const seen=new Set();for(const row of rows){const k=key(row);if(seen.has(k))throw Error(code);seen.add(k);}}return rows;}
function reviewRows(raw){if(raw===undefined||raw===null)return [];if(!Array.isArray(raw)||raw.length>MAX_REVIEWS)throw Error('API_REVIEW_STORE_INVALID');return uniqueRows(raw.map(validateReview),[x=>x.reviewId,x=>JSON.stringify([x.provider,x.revision])],'API_REVIEW_STORE_DUPLICATE');}
async function saveReview(storage,locks,input,now=Date.now(),expectedReviewId=undefined){
 if(!storage?.get||!storage?.set||!locks?.request)throw Error('API_REVIEW_STORAGE_UNAVAILABLE');
 return locks.request(REVIEW_LOCK,async()=>{
  const key=(await storage.get(REVIEW_KEY))[REVIEW_KEY],rows=reviewRows(key),previous=rows.filter(x=>x.provider===input.provider).sort((a,b)=>b.revision-a.revision)[0];
  if(expectedReviewId!==undefined&&(previous?.reviewId??null)!==expectedReviewId)throw Error('API_REVIEW_REVISION_CHANGED');
  const next=validateReview({...input,reviewId:crypto.randomUUID(),revision:(previous?.revision||0)+1,createdAt:now,updatedAt:now});
  const all=reviewRows([...rows,next].slice(-MAX_REVIEWS));
  await storage.set({[REVIEW_KEY]:all});
  const check=reviewRows((await storage.get(REVIEW_KEY))[REVIEW_KEY]);
  if(!sameRows(check,all))throw Error('API_REVIEW_READBACK_FAILED');
  return next;
 });
}
async function listReviews(storage){return reviewRows((await storage.get(REVIEW_KEY))[REVIEW_KEY]);}
function auditEvent(input){
 const keys=['eventId','taskId','provider','at','sequence','stage','method','origin','path','httpStatus','contentType','responseBytes','resultCount','errorCode','admission'];
 const kind=kindForId(input?.provider);
 if(!input||Object.keys(input).sort().join(',')!==keys.slice().sort().join(',')||!uuid(input.eventId)||!uuid(input.taskId)||!kind||
  !int(input.at,0,8640000000000000)||!int(input.sequence,1,100000)||!stages.has(input.stage)||
  !(input.method===null||['GET','POST'].includes(input.method))||!(input.origin===null||input.origin===providers[kind].origin)||
  !(input.path===null||typeof input.path==='string'&&input.path.startsWith('/')&&input.path.length<=160&&!input.path.includes('?'))||
  !(input.httpStatus===null||int(input.httpStatus,100,599))||!textSafe(input.contentType||'',120)||
  !(input.responseBytes===null||int(input.responseBytes,0,2*1024*1024))||!(input.resultCount===null||int(input.resultCount,0,200))||
  !(input.errorCode===null||errorCodes.has(input.errorCode))||!['none','requested','acquired','rejected'].includes(input.admission))throw Error('API_AUDIT_EVENT_INVALID');
 return {...input};
}
function auditRows(raw){if(raw===undefined||raw===null)return [];if(!Array.isArray(raw)||raw.length>MAX_AUDIT)throw Error('API_AUDIT_STORE_INVALID');return uniqueRows(raw.map(auditEvent),[x=>x.eventId,x=>JSON.stringify([x.taskId,x.sequence])],'API_AUDIT_STORE_DUPLICATE');}
async function appendAudit(storage,locks,input){
 if(!storage?.get||!storage?.set||!locks?.request)throw Error('API_AUDIT_STORAGE_UNAVAILABLE');
 const event=auditEvent(input);
 return locks.request(AUDIT_LOCK,async()=>{
  const raw=(await storage.get(AUDIT_KEY))[AUDIT_KEY],rows=auditRows(raw);
  if(rows.some(x=>x.eventId===event.eventId||x.taskId===event.taskId&&x.sequence===event.sequence))throw Error('API_AUDIT_STORE_DUPLICATE');
  const next=auditRows([...rows,event].slice(-MAX_AUDIT));
  await storage.set({[AUDIT_KEY]:next});
  const check=auditRows((await storage.get(AUDIT_KEY))[AUDIT_KEY]);
  if(!sameRows(check,next))throw Error('API_AUDIT_READBACK_FAILED');
  return event;
 });
}
async function listAudit(storage){return auditRows((await storage.get(AUDIT_KEY))[AUDIT_KEY]);}
function exportBundle(reviews,audit){return {schema:'jingsou-v4-independent-api-review-1',productionApproval:false,exportedAt:Date.now(),reviews:reviewRows(reviews),auditEvents:auditRows(audit)};}
const LEGACY_GOVERNANCE_KEY='jingsouApiGovernanceV1';
const legacyKeys=['schema','engineId','officialUrl','docsUrl','termsUrl','authType','capability','originalPermission','downloadPermission','commercialPermission','quota','rateLimit','dataRetention','evidenceDate','reviewer','reviewNotes','status','updatedAt','liveVerified','adapterVerified','executable'];
function legacyDraft(raw,kind,now=Date.now()){
 provider(kind);
 if(raw===undefined)return null;
 if(!raw||Object.keys(raw).sort().join(',')!=='records,schema'||raw.schema!==1||!Array.isArray(raw.records)||raw.records.length>100)throw Error('API_LEGACY_STORE_INVALID');
 const seen=new Set();
 for(const x of raw.records){
  if(!x||Object.keys(x).sort().join(',')!==legacyKeys.slice().sort().join(',')||x.schema!==1||!kindForId(x.engineId)||seen.has(x.engineId))throw Error('API_LEGACY_STORE_INVALID');
  seen.add(x.engineId);
 }
 const row=raw.records.find(x=>x.engineId===providers[kind].id);
 if(!row)return null;
 const textField=(x,max)=>{if(!textSafe(x,max)||!x.trim())throw Error('API_LEGACY_EVIDENCE_INVALID');return x;};
 const urlField=x=>{const normalized=httpsUrl(x);if(!normalized)throw Error('API_LEGACY_EVIDENCE_INVALID');const u=new URL(normalized);if(u.search||u.port)throw Error('API_LEGACY_EVIDENCE_INVALID');return normalized;};
 if(!['api-key','oauth2','bearer-token','subscription-key','none','unknown'].includes(row.authType)||!['reverse-image','keyword-image','stock-search','product-image','visual-index','unknown'].includes(row.capability)||
  ['originalPermission','downloadPermission','commercialPermission'].some(k=>!['yes','no','limited','unknown'].includes(row[k]))||
  !['incomplete','pending-review','rejected','verified'].includes(row.status)||!int(row.evidenceDate,0,8640000000000000)||!int(row.updatedAt,0,8640000000000000)||
  row.liveVerified!==false||row.adapterVerified!==false||row.executable!==false)throw Error('API_LEGACY_EVIDENCE_INVALID');
 const base=emptyReview(kind,now),official=urlField(row.officialUrl),docs=urlField(row.docsUrl),terms=urlField(row.termsUrl);
 const oldReviewer=textField(row.reviewer,100),oldNotes=textField(row.reviewNotes,4000);
 const notes='旧版审查资料（仅供人工复核，不继承许可或审核结论）\n原状态：'+row.status+'；原审查人：'+oldReviewer+'；证据日期：'+new Date(row.evidenceDate).toISOString()+'；原更新时间：'+new Date(row.updatedAt).toISOString()+'\n原说明：'+oldNotes;
 return validateReview({...base,termsUrl:terms,evidenceUrls:[...new Set([official,docs,terms])],
  authMethod:'旧版记录：'+row.authType+'；待复核。 '+base.authMethod,
  searchCapability:'旧版记录：'+row.capability+'；待复核。 '+base.searchCapability,
  licenseDownload:'旧版记录（待复核）：原图 '+row.originalPermission+'；下载 '+row.downloadPermission+'；商用 '+row.commercialPermission+'。',
  retention:textField(row.dataRetention,2000),pricingQuota:textField(row.quota,2000),rateLimit:textField(row.rateLimit,2000),notes});
}
async function readLegacyDraft(storage,kind){return legacyDraft((await storage.get(LEGACY_GOVERNANCE_KEY))[LEGACY_GOVERNANCE_KEY],kind);}
const api={REVIEW_KEY,AUDIT_KEY,LEGACY_GOVERNANCE_KEY,providers,kindForId,checkKeys,emptyReview,validateReview,saveReview,listReviews,appendAudit,listAudit,auditEvent,exportBundle,legacyDraft,readLegacyDraft};
if(typeof module==='object'&&module.exports)module.exports=api;else root.V4ApiReview=api;
})(globalThis);
