/* R15 Recovery: declarative evidence, NOT an executable adapter registry.
 * Source-derived entries retain exact engine IDs and unknown fields stay unknown.
 */
(function(root){'use strict';
const FORMAT='jingsou-reverse-rule-experience',VERSION=1,FEEDBACK_FORMAT='jingsou-reverse-rule-feedback-recovery',FEEDBACK_KEY='jingsouReverseRuleFeedbackRecoveryV1',MAX_FEEDBACK=500;
const FACETS=['entry','keyword','visual-entry','popup','semantics','upload','method','structure','limits','result-route','result','pagination','negative','errors','recovery','evidence'];
const DECISIONS=['useful','needs-review','reject'];
const copy=x=>JSON.parse(JSON.stringify(x));
function stable(x){if(x===null||typeof x!=='object')return JSON.stringify(x);if(Array.isArray(x))return '['+x.map(stable).join(',')+']';return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}';}
const safeOrigin=s=>{const u=new URL(s);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('无效网站身份');return u.origin;};
function build(seeds){
 if(seeds?.format!=='jingsou-engine-rule-seeds'||seeds.version!==1||!Array.isArray(seeds.rows)||seeds.rows.length>500)throw Error('源规则库无效');
 const visual=root.JingSouVisualEntry?.referenceMetadata(),confirm=root.JingSouUploadConfirmation?.referenceMetadata();
 if(!visual||!confirm)throw Error('缺少实际适配器元数据');
 const ids=new Set();const rows=seeds.rows.map(seed=>{
  if(!seed||typeof seed.id!=='string'||!seed.id||ids.has(seed.id)||safeOrigin(seed.origin)!==seed.origin)throw Error('源引擎身份无效');ids.add(seed.id);
  const row=copy(seed),reverse=seed.category==='reverse',family=reverse?root.JingSouEngineCapabilities?.describe(seed)?.family:null;
  const spec=reverse?visual.specific[family==='sogou'?'sogou':seed.id==='baidu'?'baidu':family]||null:null;
  const runtimeId=reverse?root.JingSouUploadRules?.canonicalEngineId?.(seed.id):null;
  const inherited=runtimeId&&runtimeId!==seed.id?root.JingSouUploadRules?.engines?.[runtimeId]:null;
  const runtimeUpload=seed.upload||(inherited?{selectors:[...inherited.selectors],timeoutMs:inherited.timeoutMs,...(typeof inherited.needsLensOpen==='boolean'?{needsLensOpen:inherited.needsLensOpen}:{})}:null);
  const inheritedResult=family==='google'&&runtimeId==='google-lens'?root.JingSouResolveResultRule(seed.id):null;
  const runtimeResult=seed.result||(inheritedResult?{...inheritedResult,runtimeEngineId:runtimeId}:null);
  const siteEntry=reverse?visual.siteEntry?.[seed.id]:null;
  const ref=(value,source,scope='engine-id')=>({state:value===null?'unknown':'source-reference',value,source,scope,liveVerified:false});
  const limitRule=root.JingSouUploadRules?.limits?.[seed.id];
  const limitEvidence=reverse?(root.JingSouUploadRules?.limitEvidence?.[seed.id]||root.JingSouUploadRules?.limitEvidence?.[family]):null;
  const limitValue=limitRule||limitEvidence||null;
  // Registered regional copies are still family references, not independent observations.
  const resultFamily=runtimeId&&runtimeId!==seed.id||seed.id==='bing-images'||seed.id==='pinterest'||/^(?:google-(?:hk|jp|uk|de|fr|ca|au)-images|yandex(?:-(?:ru|tr|kz|by|uz|az|md|am))?-images|bing-images-(?:us|uk|de|fr|jp|ca|au|hk)|pinterest-(?:us|uk|de|fr|jp|ca|au|hk))$/.test(seed.id)||family==='yandex'&&seed.id!=='yandex';
  const methods=[...(seed.mode==='url'?['url-template']:[]),...(runtimeUpload||['jjkjnet-visual','znzmo-visual'].includes(seed.id)?['file-input']:[]),...(seed.id==='jjkjnet-visual'?['drag-drop']:[])];
  const facets={
   entry:ref({template:seed.template,home:seed.home,origin:seed.origin},['engines.js']),
   keyword:ref(seed.mode==='keyword'?{token:'{query}',template:seed.template}:null,['engines.js']),
   'visual-entry':ref(siteEntry?{selectors:siteEntry,routeRestricted:true}:family==='pinterest'&&visual.pinterest?{selectors:visual.pinterest.cameraSelector,semantic:visual.pinterest.cameraLabel,partialStructuralObservation:true,routeRestricted:true}:spec?{selectors:spec.button}:seed.id==='jjkjnet-visual'?{selectors:'#upload_sotu_btn'}:family==='yandex'?{selectors:"[class*='CbirButton' i],[class*='SearchByImage' i]"}:null,['adapters/visual-entry.js','adapters/upload-runtime.js'],!siteEntry&&(spec||family==='yandex'||family==='pinterest')?'adapter-family':'engine-id'),
   popup:ref(seed.id==='3d66-image'?{conditional:true,verifyAfterOpen:true,selectors:"#newNavUploaderInput,.related-search-upload input[type=file]",singleEntryOwner:true}:family==='pinterest'&&visual.pinterest?{conditional:true,verifyAfterOpen:true,visibleText:visual.pinterest.panelLabel,expandedAttribute:'aria-expanded'}:spec?.panel?{selectors:spec.panel,verifyAfterOpen:true}:reverse&&['pinterest','yandex'].includes(family)?{conditional:true,verifyAfterOpen:true}:null,['adapters/visual-entry.js'],'adapter-family'),
   semantics:ref(reverse?{sharedPatterns:visual.labels,additionalCandidateTerms:['以图搜图','按图搜索','上传图片'],scope:'candidate-only'}:null,['adapters/visual-entry.js'],'shared-policy'),
   upload:ref(runtimeUpload?{...runtimeUpload,policy:seed.uploadPolicy,...(!seed.upload?{runtimeEngineId:runtimeId}:{})}:null,!seed.upload&&runtimeUpload?['adapters/upload-rules.js','adapters/upload-runtime.js','search-engine-capabilities.js']:['adapters/upload-rules.js','search-engine-capabilities.js'],runtimeUpload&&runtimeId!==seed.id?'adapter-family':'engine-id'),
   method:ref(reverse&&seed.uploadPolicy!=='blocked-web'&&methods.length?{methods,requireExplicitHandoff:true}:null,['engines.js','adapters/upload-runtime.js']),
   structure:ref(reverse?{openShadowRoots:true,sameOriginFrames:'adapter-dependent',crossOriginFrames:false}:null,['adapters/visual-entry.js','adapters/upload-runtime.js'],'shared-policy'),
   limits:ref(limitValue,limitValue?['adapters/upload-rules.js','adapters/upload-runtime.js',...(limitValue.source?[limitValue.source]:[]),...(limitValue.additionalSources||[])]:['adapters/upload-runtime.js'],!limitRule&&limitEvidence&&!root.JingSouUploadRules?.limitEvidence?.[seed.id]?'adapter-family':'engine-id'),
   'result-route':ref(reverse?{requireRecognizedRoute:true,landingNotResult:true}:null,['adapters/upload-result-session.js','adapters/result-confirmation.js'],'shared-policy'),
   result:ref(runtimeResult?{...runtimeResult,originalIsCandidate:true}:null,['adapters/result-rules.js','background.js',...(runtimeResult?.parserReference?[runtimeResult.parserReference]:[])],resultFamily&&runtimeResult?'adapter-family':'engine-id'),
   pagination:ref(runtimeResult?{existingContinuation:true,siteSpecificMechanism:runtimeResult.continuation||'unknown',...(runtimeResult.continuationEvidence?{evidence:runtimeResult.continuationEvidence}:{}),...(runtimeResult.continuationNote?{note:runtimeResult.continuationNote}:{}),automaticDeployment:false}:null,runtimeResult?.continuation?['search-continuation.js','adapters/result-rules.js',...(runtimeResult?.continuationEvidence?[runtimeResult.continuationEvidence]:[])]:['search-continuation.js'],runtimeResult?.continuation?'engine-id':'shared-policy'),
   negative:ref(reverse?{pattern:visual.negative,excludeCapture:true,excludeAudioVideo:true,loginAndCaptchaRequireUser:true}:null,['adapters/visual-entry.js','adapters/upload-confirmation.js'],'shared-policy'),
   errors:ref(reverse?{codes:confirm.errors}:null,['adapters/upload-confirmation.js'],'shared-policy'),
   recovery:ref(reverse?{uncertainHandoffReplay:false,existingResultReadOnly:true,preHandoffRetry:'existing-policy-only'}:null,['adapters/upload-confirmation.js','adapters/read-recovery.js'],'shared-policy'),
   evidence:ref(reverse?{stages:confirm.events,fileSetNotAcceptance:true,requireNewResults:true}:null,['adapters/upload-confirmation.js','adapters/upload-result-session.js'],'shared-policy')
  };
  return {...row,facets,deployable:false,liveVerified:false};
 });return copy({format:FORMAT,version:VERSION,rows,deployable:false,liveVerified:false});
}
function validateLibrary(lib){if(lib?.format!==FORMAT||lib.version!==VERSION||lib.deployable!==false||lib.liveVerified!==false||!Array.isArray(lib.rows)||lib.rows.length>500)throw Error('无效逆向资料库');const ids=new Set();for(const r of lib.rows){if(typeof r?.id!=='string'||ids.has(r.id)||safeOrigin(r.origin)!==r.origin||r.liveVerified!==false||r.deployable!==false||Object.keys(r.facets||{}).length!==FACETS.length||FACETS.some(f=>!r.facets[f]||r.facets[f].liveVerified!==false||!['unknown','source-reference'].includes(r.facets[f].state)||!Array.isArray(r.facets[f].source)||!['engine-id','adapter-family','shared-policy'].includes(r.facets[f].scope)||(r.facets[f].state==='unknown')!==(r.facets[f].value===null)))throw Error('无效逆向资料行');ids.add(r.id);}return copy(lib);}
function coverage(lib){
 const rows=validateLibrary(lib).rows,facets=FACETS.map(f=>{let sourceReference=0,unknown=0,sharedPolicy=0,adapterFamily=0,engineId=0;for(const row of rows){const item=row.facets[f];if(item.state==='unknown'){unknown++;continue;}sourceReference++;if(item.scope==='shared-policy')sharedPolicy++;else if(item.scope==='adapter-family')adapterFamily++;else if(item.scope==='engine-id')engineId++;}return {facet:f,sourceReference,unknown,sharedPolicy,adapterFamily,engineId,liveVerified:rows.filter(r=>r.facets[f].liveVerified===true).length};});
 return {engines:rows.length,deployable:rows.filter(r=>r.deployable===true).length,liveVerified:rows.filter(r=>r.liveVerified===true).length,facets,perEngine:rows.map(r=>({id:r.id,unknown:FACETS.filter(f=>r.facets[f].state==='unknown'),sourceReference:FACETS.filter(f=>r.facets[f].state==='source-reference')}))};
}
// Imported observations propose review dimensions only; never bind an engine or grant deployment.
function reviewPageChain(library,pack,now=Date.now()){
 const C=root.ResourceCollector||(typeof module==='object'&&module.exports?require('./collector'):null);if(!C)throw Error('缺少行为链证据校验器');
 const p=C.readPageChainEvidence(JSON.stringify(pack),now),facets=new Set(['evidence']),map={search:['keyword'],results:['result'],image:['result'],detail:['result'],pagination:['pagination'],upload:['upload'],filter:['semantics']};
 for(const n of p.nodes){for(const f of n.features)for(const x of map[f])facets.add(x);if(n.transition==='spa-state-observed')facets.add('structure');if(n.role==='search')facets.add('result-route');}
 const requested=FACETS.filter(f=>facets.has(f)),engines=validateLibrary(library).rows.filter(r=>r.origin===p.origin).map(r=>({id:r.id,name:r.name,unknown:requested.filter(f=>r.facets[f].state==='unknown'),sourceReference:requested.filter(f=>r.facets[f].state==='source-reference')}));
 return {origin:p.origin,exportedAt:p.exportedAt,nodeCount:p.nodeCount,legacyNodes:p.nodes.filter(n=>n.transitionEvidenceVersion===0).length,truncatedNodes:p.nodes.filter(n=>n.truncated).length,facets:requested,engines,deployable:false,liveVerified:false};
}
function sourceSignature(r){return stable({id:r.id,origin:r.origin,template:r.template,home:r.home,upload:r.upload,result:r.result,facets:Object.fromEntries(Object.entries(r.facets).map(([k,{scope,...v}])=>[k,v])),uploadPolicy:r.uploadPolicy});}
function toCandidate(lib,id,url){const r=validateLibrary(lib).rows.find(x=>x.id===id);if(!r||!root.JingSouEngineRuleSeeds.forOrigin([r],url).length)throw Error('候选与网站不一致');return {engineId:r.id,origin:r.origin,signature:sourceSignature(r),facets:copy(r.facets),deployable:false,liveVerified:false};}
function validateCandidate(candidate,lib,url){const expected=toCandidate(lib,candidate?.engineId,url);if(stable(expected)!==stable(candidate))throw Error('候选来源或版本已改变');return expected;}
function filter(lib,{query='',category='all',url=null}={}){let rows=validateLibrary(lib).rows;if(url)rows=root.JingSouEngineRuleSeeds.forOrigin(rows,url);const q=String(query).trim().toLowerCase();return rows.filter(r=>(category==='all'||r.category===category)&&(!q||[r.id,r.name,r.origin].some(v=>String(v).toLowerCase().includes(q))));}
// Source reference -> bounded, read-only observation plan. Only the exact current
// catalog row may supply selectors. This does not produce an executable upload rule.
function probePlan(library,id,url){
 const r=validateLibrary(library).rows.find(x=>x.id===id);
 if(!r||!root.JingSouEngineRuleSeeds.forOrigin([r],url).length)throw Error('样本与当前网站不一致');
 const current=build(root.JingSouEngineRuleSeeds.current()).rows.find(x=>x.id===id);
 if(!current||stable(current)!==stable(r))throw Error('源规则已变化');
 const f=current.facets;
 return {id:current.id,entry:f['visual-entry'].value?.selectors||null,popup:f.popup.value?.selectors||null,
  semantic:current.category==='reverse',blocked:current.uploadPolicy==='blocked-web',result:f.result.value?.itemSelector||null,
  upload:f.upload.value?.selectors||[],patterns:f.semantics.value?.sharedPatterns||[],negative:f.negative.value?.pattern||null};
}
function blankFeedback(){return {format:FEEDBACK_FORMAT,version:1,entries:[]};}
function validateFeedback(raw){if(raw===undefined)return blankFeedback();if(raw?.format!==FEEDBACK_FORMAT||raw.version!==1||Object.keys(raw).sort().join(',')!=='entries,format,version'||!Array.isArray(raw.entries)||raw.entries.length>MAX_FEEDBACK)throw Error('反馈库无效');for(const [i,r] of raw.entries.entries()){if(!r||Object.keys(r).sort().join(',')!=='at,decision,engineId,facet,rev,sourceSignature'||r.rev!==i+1||typeof r.engineId!=='string'||r.engineId.length>100||!FACETS.includes(r.facet)||!DECISIONS.includes(r.decision)||!Number.isSafeInteger(r.at)||r.at<0||typeof r.sourceSignature!=='string'||r.sourceSignature.length>64000)throw Error('反馈记录无效');}return copy(raw);}
function appendFeedback(raw,library,record,{facet,decision,at=Date.now()}={}){const db=validateFeedback(raw),current=validateLibrary(library).rows.find(x=>x.id===record?.id);if(!current||sourceSignature(current)!==sourceSignature(record)||FACETS.some(f=>current.facets[f].scope!==record.facets[f]?.scope)||!FACETS.includes(facet)||!DECISIONS.includes(decision)||!Number.isSafeInteger(at)||at<0||db.entries.length>=MAX_FEEDBACK)throw Error('反馈目标或来源版本已变化，或库已满');db.entries.push({rev:db.entries.length+1,engineId:current.id,facet,decision,sourceSignature:sourceSignature(current),at});return validateFeedback(db);}
async function recordFeedback(storage,locks,library,record,options){if(!locks?.request)throw Error('反馈锁不可用');return locks.request(FEEDBACK_KEY,async()=>{const next=appendFeedback((await storage.get(FEEDBACK_KEY))[FEEDBACK_KEY],library,record,options);await storage.set({[FEEDBACK_KEY]:next});const actual=validateFeedback((await storage.get(FEEDBACK_KEY))[FEEDBACK_KEY]);if(stable(actual)!==stable(next))throw Error('反馈回读不一致');return actual;});}
function feedbackStats(raw,id=null){const db=validateFeedback(raw),rows=id?db.entries.filter(x=>x.engineId===id):db.entries;return {total:rows.length,useful:rows.filter(x=>x.decision==='useful').length,needsReview:rows.filter(x=>x.decision==='needs-review').length,rejected:rows.filter(x=>x.decision==='reject').length,remaining:MAX_FEEDBACK-db.entries.length};}
// A newer source signature invalidates positive evidence, but cannot silently
// erase a human rejection. Only a later explicit decision on the exact current
// source may clear that veto. Keep the existing feedback format and raw history.
function rankRows(rows,feedback,facet='all',library=null){
 const db=validateFeedback(feedback),current=library?new Map(validateLibrary(library).rows.map(r=>[r.id,sourceSignature(r)])):new Map(rows.map(r=>[r.id,sourceSignature(r)])),versions=new Map(),latest=new Map();
 for(const e of db.entries){
  if((facet!=='all'&&facet!==e.facet)||!current.has(e.engineId))continue;
  const key=e.engineId+'\0'+e.facet;
  if(!versions.has(key))versions.set(key,new Map());
  const history=versions.get(key),prior=history.get(e.sourceSignature);
  // A request for review is not an acceptance of an unresolved rejection.
  if(e.decision!=='needs-review'||prior!=='reject')history.set(e.sourceSignature,e.decision);
 }
 for(const [key,history] of versions){
  const id=key.slice(0,key.indexOf('\0')),signature=current.get(id),exact=history.get(signature);
  const unresolved=[...history.entries()].some(([sig,d])=>sig!==signature&&d==='reject');
  if(exact==='useful'||exact==='reject')latest.set(key,{decision:exact,stale:false});
  else if(unresolved)latest.set(key,{decision:'reject',stale:true});
  else if(exact)latest.set(key,{decision:exact,stale:false});
 }
 return rows.map((r,index)=>{
  let score=0,rejected=false,needsRecheck=false;
  for(const [key,d] of latest)if(key.startsWith(r.id+'\0')){
   score+=d.decision==='useful'?1:d.decision==='needs-review'?-1:-2;
   rejected||=d.decision==='reject';needsRecheck||=d.stale;
  }
  return {...r,feedbackScore:score,feedbackRejected:rejected,feedbackNeedsRecheck:needsRecheck,index};
 }).sort((a,b)=>Number(a.feedbackRejected)-Number(b.feedbackRejected)||b.feedbackScore-a.feedbackScore||a.index-b.index).map(({index,...r})=>r);
}
// Keyword templates must also respect the current human evidence. The same
// lock as recordFeedback covers final validation and the caller's commit.
function assertTemplateReference(library,record,feedback){
 const current=validateLibrary(library).rows.find(r=>r.id===record?.id);
 if(!current||current.mode!=='keyword'||!['keyword','design'].includes(current.category)||stable(current)!==stable(record))throw Error('关键词模板来源或版本已变化');
 const db=validateFeedback(feedback);
 if(['entry','keyword'].some(f=>rankRows([current],db,f,library)[0].feedbackRejected))throw Error('当前关键词模板存在人工反例');
 return current;
}
async function withTemplateReference(storage,locks,record,commit){
 if(!locks?.request||typeof commit!=='function')throw Error('关键词模板反馈锁不可用');
 return locks.request(FEEDBACK_KEY,async()=>{
  const library=build(root.JingSouEngineRuleSeeds.current()),feedback=(await storage.get(FEEDBACK_KEY))[FEEDBACK_KEY];
  return commit(assertTemplateReference(library,record,feedback));
 });
}
function exportPackage(library,feedback){return {format:'jingsou-reverse-rule-experience-export',version:1,library:validateLibrary(library),feedback:validateFeedback(feedback),deployable:false,liveVerified:false};}
// Browser and Node share same production adapter metadata, no external calls.
const api={FORMAT,VERSION,FEEDBACK_FORMAT,FEEDBACK_KEY,MAX_FEEDBACK,FACETS,DECISIONS,build,validateLibrary,coverage,reviewPageChain,probePlan,toCandidate,validateCandidate,filter,blankFeedback,validateFeedback,appendFeedback,recordFeedback,feedbackStats,rankRows,assertTemplateReference,withTemplateReference,exportPackage,sourceSignature};if(typeof module==='object'&&module.exports)module.exports=api;root.JingSouReverseRuleExtractor=api;
})(globalThis);
