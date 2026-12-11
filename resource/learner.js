(function(){'use strict';
const $=id=>document.getElementById(id),fields=['card','title','link','cover','scopedRoot'];let target=null,doc=null,candidates=[],originalRule=null,checked=null,busy=false,listed=new Map(),uploadObservation=null,formCandidates=[];let learnedKeywordTemplate=null,guideEngineRegistered={keyword:false,image:false,imageWorkflowBound:false},uploadDraftReceipt=null,registrationRefreshGeneration=0,actionChainSourceIdentity=null;const uploadTrials=[],markers=new Map();let scopedLearning=null,scopedTrace=null,scopedHistory=[],scopedReview=null;let paginationSample=null,searchEntrySample=null;let uploadMarker=null,actionTrace=null,actionTraceToken=null,actionTraceDoc=null,actionChain=null,actionChainResult=null;
let gallerySource=null,manualCandidateContext=null,manualCandidatePending=false,manualGrantContext=null,manualGrantEvidence=null;
try{manualGrantContext=JingSouManualLearnerBridge.fromSearch(location.search);}catch(error){manualGrantContext={invalid:true,error:String(error?.message||error)};}
function assertManualCandidateAutomationAllowed(action){
 if(manualGrantContext&&action!=='图片候选交接')throw Error('当前结果页授权仅允许只读观察和人工图片候选交接；已阻止'+action+'。');
 if(manualCandidatePending||(manualCandidateContext&&manualCandidateContext.formalExecutorEligible===false))throw Error('该官方候选仅允许人工操作观察；已阻止'+action+'。请在官网手动完成操作，并使用多页面行为记录导出非执行观察证据。');
}
// Two distinct documents, same stable entry and selector, same result rule.
// Observation is not remote acceptance certification. Nothing here auto-uploads.
function currentUploadFlow(){const text=$('uploadFlow')?.value.trim();if(!text)return undefined;const raw=JSON.parse(text),r=rule();if(r.scopedRoot&&!raw.navigation)throw Error('嵌套图片结果须绑定明确同源独立结果页');const {continuation,...core}=raw;const keys=Object.keys(core).sort().join(',');if(!['steps,submitSelector','coverOrigins,steps,submitSelector','navigation,steps,submitSelector','coverOrigins,navigation,steps,submitSelector','navigation,receipt,steps,submitSelector','coverOrigins,navigation,receipt,steps,submitSelector'].includes(keys))throw Error('复杂上传操作序列须符合 steps、submitSelector、可选 coverOrigins、navigation、receipt、continuation');const {coverOrigins,...plan}=raw;return jingsouNormalizeUploadFlow({version:1,...plan,resultRule:{card:r.card,title:r.title,link:r.link,cover:r.cover,...(r.scopedRoot?{scopedRoot:r.scopedRoot}:{}),...(coverOrigins!==undefined?{coverOrigins}:{})}});}
function uploadAssociation(){const a=uploadMarker?.associationEvidence;return a&&a.relation==='visible-trigger-to-file-input-v1'&&a.inputSelector===uploadMarker.selector&&a.triggerSelector===(uploadMarker.triggerSelector||uploadMarker.selector)&&typeof a.triggerStructure==='string'&&typeof a.inputStructure==='string'&&/^[a-f0-9]{64}$/i.test(a.triggerStructureHash||'')&&/^[a-f0-9]{64}$/i.test(a.inputStructureHash||'')?a:null;}
function uploadTrialKey(){try{const entry=uploadObservation?.entryUrl||target.url;jingsouLearnedUploadDefinition(entry,$('uploadSelector').value.trim());const flow=currentUploadFlow(),association=uploadAssociation();return JSON.stringify([entry,$('uploadSelector').value.trim(),association?.triggerSelector||null,association?.method||null,rule(),...(flow?[flow]:[])]);}catch{return null;}}
function promotionReady(){try{const key=uploadTrialKey(),association=uploadAssociation(),flow=currentUploadFlow();return !!(key&&association&&jingsouLearnedUploadPromotionReady({key,rows:uploadTrials,doc,association,markerDoc:uploadMarker?.doc,checked,observation:uploadObservation,selector:$('uploadSelector').value.trim(),rule:rule(),uploadFlow:flow}));}catch{return false;}}
async function digestHex(value){const bytes=new TextEncoder().encode(value),hash=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');}
async function recordUploadTrial(added){const key=uploadTrialKey();if(!key||!doc)return;for(let i=uploadTrials.length-1;i>=0;i--)if(uploadTrials[i].key===key&&uploadTrials[i].doc===doc)uploadTrials.splice(i,1);const a=uploadAssociation();if(added<2||!a||uploadMarker?.doc!==doc||checked?.doc!==doc||checked.unique<2)return;const sample={sampleId:'sample-'+crypto.randomUUID(),documentHash:await digestHex(String(doc)),added,association:{relation:a.relation,method:a.method,triggerSelector:a.triggerSelector,inputSelector:a.inputSelector,triggerStructureHash:a.triggerStructureHash,inputStructureHash:a.inputStructureHash}};uploadTrials.push({key,doc,sample});if(uploadTrials.length>12)uploadTrials.shift();}
const say=s=>{$('status').textContent=s;};
function recordingControlsExplanation({busy,target,actionChain,actionTraceToken,actionChainResult}){
 if(busy)return '正在处理，请等待当前操作完成。';
 if(actionChain)return '正在录制；结束录制后可查看或导出候选。';
 if(actionTraceToken)return '另一项录制正在进行，请先结束后再开始统一录制。';
 if(!target)return '先在目标网页中选择标签页并点击“确认目标”，然后开始录制。';
 if(actionChainResult)return '目标已绑定；可开始新录制，或查看和导出上次候选。';
 return '目标已绑定；点击“开始统一动作录制”。结束后可导出候选。';
}
function updateDisabledControlHints(isBusy,hasTarget,isManualOnly){
 const reason=isBusy
  ?"学习台正在处理上一项操作，请等待状态恢复。"
  :!hasTarget
   ?"请先选择已打开的网页，再点击“确认目标”。"
   :isManualOnly
    ?"当前是人工候选或研究授权会话，仅允许已授权的只读观察；此操作不适用于当前会话。"
    :"尚未满足前置条件。请完成本模块要求的观察、标记、双样本核验或授权，并查看对应状态提示。";
 const selector='.learner-main button:disabled,.learner-main select:disabled,.learner-main input:disabled,.learner-main textarea:disabled';
 document.querySelectorAll(selector).forEach(control=>{
  if(!control.title||control.dataset.learnerAutoHint==='true'){
   control.title=reason;
   control.dataset.learnerAutoHint='true';
   control.setAttribute('aria-description',reason);
  }
 });
 document.querySelectorAll('.learner-main button:not(:disabled),.learner-main select:not(:disabled),.learner-main input:not(:disabled),.learner-main textarea:not(:disabled)').forEach(control=>{
  if(control.dataset.learnerAutoHint==='true'){
   control.removeAttribute('title');
   control.removeAttribute('aria-description');
   delete control.dataset.learnerAutoHint;
  }
 });
}
function controls(){
 if($('recordingControlsHint'))$('recordingControlsHint').textContent=recordingControlsExplanation({busy,target,actionChain,actionTraceToken,actionChainResult});
 const manualCandidateOnly=manualCandidatePending||Boolean(manualCandidateContext&&!manualCandidateContext.formalExecutorEligible);
  const manualOnly=manualCandidateOnly||Boolean(manualGrantContext);
 for(const [id,disabled] of [['startActionChain',busy||!target||!!actionChain||!!actionTraceToken],['stopActionChain',!actionChain],['exportActionChain',!!actionChain||!actionChainResult],['useActionChainDraft',manualOnly||busy||!!actionChain||!(actionChainResult?.inferred?.uploadDraft?.ready||actionChainResult?.inferred?.uploadDraft?.editable)||!JingSouLearnerState.actionChainSourceMatches(actionChainSourceIdentity,actionChainResult?.trace,{site:target?.origin,tabId:target?.id,documentId:doc})],['useActionChainCollection',manualOnly||busy||!!actionChain||actionChainResult?.inferred?.collectionDrafts?.length!==1||!JingSouLearnerState.actionChainSourceMatches(actionChainSourceIdentity,actionChainResult?.trace,{site:target?.origin,tabId:target?.id,documentId:doc,documentNumber:actionChainResult?.inferred?.collectionDrafts?.[0]?.document})]])if($(id))$(id).disabled=disabled;
 for(const [id,disabled] of [['startActionTrace',busy||!target||!!actionTraceToken||!!actionChain],['stopActionTrace',busy||!actionTraceToken],['inferWorkflow',busy||!target||!!actionTraceToken],['exportInferredWorkflow',busy||!target||!!actionTraceToken]])if($(id))$(id).disabled=disabled;
 for(const id of ['refreshWorkflowHistory','loadWorkflowRevision','saveWorkflowRevision','workflowHistory','bindWorkflowSamples'])if($(id))$(id).disabled=busy||!target||manualOnly;
 for(const id of ['actionArchiveList','refreshActionArchive','restoreActionArchive','deleteActionArchive'])if($(id))$(id).disabled=busy;
 for(const id of ['bind','refreshTabs','tabChoice','candidates',...fields,'experienceDecision','experienceReason'])$(id).disabled=busy;
 $('markFeature').disabled=busy||!target;if($('applyMarkerToRecording'))$('applyMarkerToRecording').disabled=busy||!!actionChain||!target||!actionChainResult||!doc||!markers.has($('markerKind').value);
 if($('applyMarkerToScopedRecording'))$('applyMarkerToScopedRecording').disabled=busy||!!scopedLearning||!!actionChain||!scopedReview||scopedReview.trace!==scopedTrace||!target||!doc||!markers.has($('markerKind').value);
 for(const [id,kind] of [['trialWorkflowTrigger','trigger'],['useMarkedUpload','upload'],['inspectMarkedImage','image'],['exportMarkedImage','image'],['handoffMarkedImage','image']])if($(id))$(id).disabled=busy||!target||!markers.has(kind)||manualCandidateOnly||
    (manualGrantContext&&(id!=='handoffMarkedImage'||!manualGrantEvidence))||(!manualGrantContext&&manualOnly);
 const attach=$('attachWorkflowMarkers');if(attach)attach.disabled=busy||!target||!markers.size||!chrome.storage.session||manualOnly;
 $('recordPageNode').disabled=busy||!target||!chrome.storage.session;
 const pageExport=$('exportPageChain');if(pageExport)pageExport.disabled=busy||!target||!chrome.storage.session||pageExport.dataset.hasEvidence!=='true';
 $('markerKind').disabled=busy||!target;$('verifyMarkers').disabled=busy||!target||!markers.size;
 $('discover').disabled=busy||!target||manualOnly;$('pick').disabled=busy||!candidates.length||manualOnly;$('sample').disabled=busy||!originalRule||manualOnly;
 $('saveExperience').disabled=busy||!checked||manualOnly;$('export').disabled=busy||!checked||checked.unique<2||manualOnly;$('handoff').disabled=$('export').disabled;
 $('pickFieldAction').disabled=busy||!originalRule||manualOnly;$('pickField').disabled=busy||manualOnly;
 $('testUpload').disabled=busy||!target||(!checked&&!$('uploadFlow')?.value.trim())||!$('uploadFile').files.length||!$('uploadSelector').value.trim()||manualOnly;
 $('checkUpload').disabled=busy||!uploadObservation?.status||uploadObservation.doc!==doc||!!uploadObservation.flow||manualOnly;
 $('ackUploadIntent').disabled=busy||!target||manualOnly;
 $('uploadSelector').disabled=busy||manualOnly;if($('uploadFlow'))$('uploadFlow').disabled=busy||manualOnly;$('uploadFile').disabled=busy||manualOnly;
 $('registerUpload').disabled=busy||!promotionReady()||manualOnly;$('uploadEngineName').disabled=busy||manualOnly;if($('handoffLearnedKeyword'))$('handoffLearnedKeyword').disabled=busy||!learnedKeywordTemplate||!target||learnedKeywordTemplate.origin!==target.origin||$('workflowMode').value!=='keyword'||$('workflowTemplate').value.trim()!==learnedKeywordTemplate.template||manualOnly;
 $('discoverForms').disabled=busy||!target||manualOnly;$('formCandidates').disabled=busy||!formCandidates.length||manualOnly;$('copyFormTemplate').disabled=busy||!formCandidates.length||manualOnly;$('handoffFormTemplate').disabled=busy||!formCandidates.length||manualOnly;
 for(const id of ['observePage','pageTransition','saveLearnerDraft','resumeLearnerDraft','deleteLearnerDraft','savePausedDraft','resumePausedDraft','deletePausedDraft','siteTags','pageType','featureTags','pagePredecessor'])$(id).disabled=busy||!target||manualOnly;
 if($('learnedUploadProductization'))$('learnedUploadProductization').hidden=manualOnly;
 if($('exportActionChain'))$('exportActionChain').textContent=manualOnly?'导出人工候选观察记录':'导出多页面操作候选';
 if($('exportInferredWorkflow'))$('exportInferredWorkflow').textContent=manualOnly?'导出人工候选八步记录':'导出推断流程';
 if($('exportScopedLearning'))$('exportScopedLearning').textContent=manualOnly?'导出人工候选范围观察':'导出多范围实际操作记录';
 if($('exportWorkflow'))$('exportWorkflow').textContent=manualOnly?'导出人工候选工作流观察':'导出网站八步行为链规则';
 for(const id of ['useObservedNextPage','applyWorkflowPublisherImages','useWorkflowForm','learnPaginationFirst','learnPaginationSecond','learnSearchFirst','learnSearchSecond','buildWorkflow','applyWorkflowStageReviews','compileScopedLearning','useScopedCollection','reviewScopedPlan','reviewScopedBindings','trialScopedDisclosure','trialScopedSequence','verifyScopedBusiness','learnPublicImageSize','verifyScopedImage','verifyPublisherImage','importWorkflowDraft','joinActionArchives'])if($(id))$(id).disabled=busy||manualOnly;
 if($('applyWorkflowStageReviews'))$('applyWorkflowStageReviews').disabled=busy||manualOnly||!workflowReviewMatches(displayedWorkflowIdentity,target?.origin,$('workflowJson')?.value);
 window.JingSouLearnerGuide?.update({mode:$('workflowMode')?.value||'keyword',targetBound:!!target,recorded:!!actionChainResult?.trace&&!actionChain&&!actionTraceToken,recording:!!actionChain||!!actionTraceToken,keywordTemplateReady:!!learnedKeywordTemplate&&learnedKeywordTemplate.origin===target?.origin,keywordSampleReady:!!checked&&checked.unique>=2&&checked.doc===doc&&$('workflowMode').value==='keyword',engineRegistered:!!guideEngineRegistered[$('workflowMode')?.value||'keyword'],imageWorkflowBound:!!guideEngineRegistered.imageWorkflowBound,uploadDraftReady:!!(actionChainResult?.inferred?.uploadDraft?.ready||actionChainResult?.inferred?.uploadDraft?.editable)&&JingSouLearnerState.actionChainSourceMatches(actionChainSourceIdentity,actionChainResult?.trace,{site:target?.origin,tabId:target?.id,documentId:doc}),uploadDraftApplied:isUploadDraftApplied(),uploadPromotionReady:promotionReady(),manualOnly});updateDisabledControlHints(busy,!!target,manualOnly);
}
function isUploadDraftApplied(){
 const candidate=actionChainResult?.inferred?.uploadDraft;
 if(!uploadDraftReceipt||!candidate||!target||!doc)return false;
 return JingSouLearnerState.uploadDraftReceiptMatches(uploadDraftReceipt,{
  site:target.origin,tabId:target.id,documentId:doc,selector:$('uploadSelector')?.value.trim()||'',
  flowText:$('uploadFlow')?.value||'',candidateSnapshot:JSON.stringify(candidate),trace:actionChainResult?.trace
 });
}
async function refreshEngineRegistrationState(){
 const bound=target,ticket=++registrationRefreshGeneration;
 if(!bound){guideEngineRegistered={keyword:false,image:false,imageWorkflowBound:false};controls();return null;}
 const loaded=await JingSouLearnerState.loadRegistrations(chrome.storage.local,bound.origin,null,site=>ResourceAdaptive.workflowHistory(chrome.storage.local,site));
 if(target!==bound||ticket!==registrationRefreshGeneration)return null;
 learnedKeywordTemplate=loaded.keywordCandidate?{origin:loaded.keywordCandidate.site,template:loaded.keywordCandidate.template,at:loaded.keywordCandidate.createdAt}:null;
 const state=loaded.state;
 guideEngineRegistered={keyword:state.keywordRegistered,image:state.imageRegistered,imageWorkflowBound:state.imageWorkflowBound};
 controls();return loaded;
}
const refreshKeywordEngineRegistration=refreshEngineRegistrationState;
chrome.storage.onChanged?.addListener((changes,area)=>{if(area==='local'&&(changes.customEngines||changes[JingSouLearnerState.KEYWORD_CANDIDATE_KEY]))void refreshEngineRegistrationState();});
function clearMarkers(){const compare=$('compareGallerySourceImage');if(compare)compare.hidden=!(gallerySource?.tabId===target?.id&&gallerySource?.sourceUrl===target?.url&&gallerySource);markers.clear();if(uploadMarker)$('uploadSelector').value='';uploadMarker=null;$('markerEvidence').textContent='';if($('workflowImageStatus'))$('workflowImageStatus').textContent='';}
function invalidate(){checked=null;uploadObservation=null;$('samples').textContent='';controls();}
function safe(tab){try{const u=new URL(tab.url);return Number.isInteger(tab.id)&&['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&tab.status==='complete'&&!tab.pendingUrl?{id:tab.id,url:u.href,origin:u.origin}:null;}catch{return null;}}
async function run(fn){if(scopedLearning){say('请先结束授权多范围记录');return;}if(actionChain){say('请先结束多页面操作记录');return;}if(busy)return;busy=true;controls();try{await fn();}catch(e){say('未完成：'+e.message);}finally{busy=false;controls();}}
function readResourceSiteScope(params){
 if(!params.has('resourceSiteOrigin'))return null;
 const invalid={invalid:true};
 if(params.getAll('resourceSiteOrigin').length!==1||['manualGrant','manualEngine','manualHandoff','gallerySelection','tab'].some(k=>params.has(k)))return invalid;
 try{const raw=params.get('resourceSiteOrigin'),u=new URL(raw);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password&&u.origin===raw?{origin:u.origin}:invalid;}catch{return invalid;}
}
function resourceSiteCandidates(scope,tabs){
 return scope?.invalid?[]:scope?tabs.filter(t=>t.origin===scope.origin):tabs;
}
const resourceSiteScope=readResourceSiteScope(new URLSearchParams(location.search));
async function refresh(){
 const choice=$('tabChoice'),prior=choice.value;listed.clear();choice.replaceChildren();
 const tabs=resourceSiteCandidates(resourceSiteScope,(await chrome.tabs.query({})).map(safe).filter(Boolean));
 if(resourceSiteScope){const o=document.createElement('option');o.value='';o.textContent='请选择同站网页';choice.append(o);}
 for(const t of tabs){listed.set(t.id,t);const o=document.createElement('option');o.value=String(t.id);o.textContent=t.origin+' · 标签 '+t.id;choice.append(o);}
 if(resourceSiteScope){
  const out=$('resourceSiteScopeHint');out.hidden=false;
  if(resourceSiteScope.invalid){out.textContent='网站学习交接参数无效或与其他授权交接冲突，请从资源工作台重新打开。';return;}
  if(prior&&listed.has(Number(prior)))choice.value=prior;else if(tabs.length===1)choice.value=String(tabs[0].id);
  out.textContent='本站学习范围：'+resourceSiteScope.origin+'；'+(tabs.length?'请选择同站标签后点击确认目标；尚未绑定或授权。':'没有已加载同站标签。请手动打开网站并刷新列表。');
 }else{const requested=new URLSearchParams(location.search).get('tab');if(requested&&listed.has(Number(requested)))choice.value=requested;}
}
async function refreshPageChain(){if($('workflowProbeStatus'))$('workflowProbeStatus').textContent='';const box=$('pageChainList');if(!box)return;box.replaceChildren();const parent=$('pagePredecessor');if(parent)parent.replaceChildren(new Option('无前序页面（新链）',''));const exportButton=$('exportPageChain');if(exportButton){exportButton.dataset.hasEvidence='false';exportButton.disabled=true;}if(!chrome.storage.session){box.textContent='当前浏览器不支持会话行为链存储。';return;}try{const C=ResourceCollector,rows=C.pageChainList((await chrome.storage.session.get(C.LEARN_PAGE_CHAIN_KEY))[C.LEARN_PAGE_CHAIN_KEY]).filter(x=>!target||x.origin===target.origin);if(exportButton){exportButton.dataset.hasEvidence=String(rows.length>0);exportButton.disabled=!target||!rows.length;}const labels={home:'首页',search:'搜索页',detail:'详情页',upload:'上传页',category:'分类页',other:'其他页面'},transitions={start:'行为链起点','manual-navigation':'手动导航','spa-state-observed':'SPA结构变化','search-submit-observed':'观察到搜索提交','pagination-observed':'观察到分页','detail-opened':'观察到打开详情','upload-result-observed':'观察到上传后结果','category-opened':'观察到进入分类'};for(const row of rows){const previous=rows.find(x=>x.id===row.from),line=document.createElement('p');line.textContent=new Date(row.at).toLocaleTimeString()+' · 标签 '+row.tabId+' · '+(previous?labels[previous.role]+' → ':'')+labels[row.role]+' · '+transitions[row.transition]+' · '+row.features.join('/')+' · DOM '+row.nodeCount+(row.truncated?'（截断）':'')+' · '+row.revisionHash.slice(0,10);box.append(line);if(parent){const option=new Option(new Date(row.at).toLocaleTimeString()+' · 标签 '+row.tabId+' · '+labels[row.role]+' · '+row.revisionHash.slice(0,8),row.id);parent.add(option);}}if(!rows.length)box.textContent='当前网站尚无页面观察节点。';if(target){const last=[...rows].reverse().find(x=>x.tabId===target.id)||rows.at(-1);if(parent)parent.value=last?.id||'';if($('pageTransition'))$('pageTransition').value=last?'manual-navigation':'start';}}catch(e){box.textContent='行为链读取失败，禁止写入：'+e.message;}}
async function bind(){if(actionChain)throw Error('先结束多页面记录');if(actionTraceToken)throw Error('先结束当前操作记录，再切换目标');if(manualGrantContext?.invalid)throw Error(manualGrantContext.error||'人工结果页授权参数无效');if(resourceSiteScope?.invalid||resourceSiteScope&&!$('tabChoice').value)throw Error('请选择有效的同站网页');const chosen=listed.get(Number($('tabChoice').value));if(!chosen)throw Error('请选择有效目标');if(manualGrantContext&&chosen.id!==manualGrantContext.tabId)throw Error('请选择研究实验室授权的原结果页标签');const current=safe(await chrome.tabs.get(chosen.id));if(!current||current.url!==chosen.url)throw Error('网页已变化，请刷新列表');if(resourceSiteScope&&current.origin!==resourceSiteScope.origin)throw Error('网页已离开本站学习范围，请重新选择');if(manualCandidateContext&&(current.id!==manualCandidateContext.officialTabId||current.origin!==manualCandidateContext.targetOrigin))throw Error('人工候选必须保留原官网标签及来源');actionTrace=null;actionTraceToken=null;actionTraceDoc=null;actionChainSourceIdentity=null;actionChainResult=null;stoppedContext=null;if($('actionTraceStatus'))$('actionTraceStatus').textContent='';if($('uploadFlow'))$('uploadFlow').value='';if(target?.origin!==current.origin){clearWorkflowReview();paginationSample=null;searchEntrySample=null;if($('learnPaginationStatus'))$('learnPaginationStatus').textContent='';workflowControlRefs.length=0;workflowObservedEdges.length=0;workflowBefore=null;workflowBase=null;if($('workflowHistory'))$('workflowHistory').replaceChildren();if($('workflowRevisionStatus'))$('workflowRevisionStatus').textContent='';if($('workflowPairStatus'))$('workflowPairStatus').textContent='';for(const key of ['workflowTemplate','workflowEntryUrl','workflowPostAction','workflowPageParam','workflowJson','workflowStatus',...ResourceAdaptive.WORKFLOW_STAGES.map(k=>'workflowNote-'+k)]){const el=$(key);if(el){if(key==='workflowStatus')el.textContent='';else el.value='';}}if($('workflowMode'))$('workflowMode').value='keyword';if($('workflowPageCount'))$('workflowPageCount').value='1';}target=current;guideEngineRegistered={keyword:false,image:false,imageWorkflowBound:false};uploadDraftReceipt=null;doc=null;manualGrantEvidence=null;learnedKeywordTemplate=null;if($('workflowProbeStatus'))$('workflowProbeStatus').textContent='';clearMarkers();candidates=[];originalRule=null;clearForms();setLabels({siteTags:[],pageType:'unknown',features:[]});$('pageEvidence').textContent='';invalidate();$('candidates').replaceChildren();for(const f of fields)$(f).value='';$('target').textContent=current.origin+' · 标签 '+current.id;JingSouEngineRuleSeedUI.mount($('engineSeedLibrary'),{target:target.url,onProbe:row=>{if(busy)throw Error('学习器忙');return runProbe(row);},onLearn:row=>{if(busy)throw Error('学习器忙');return learnFromSeed(row);}});say('目标已绑定；只读检查须已有访问权限。');if(manualGrantContext){try{const observedUrl=await read(()=>location.href,[]);if(observedUrl!==current.url)throw Error('结果页网址已变化');await verifyManualGrant();$('manualGrantPanel').hidden=false;$('manualGrantStatus').textContent='已绑定研究实验室人工结果页授权：'+manualGrantContext.engineId+'；点选图片前会再次核对标签、文档、路径和权限。';}catch(error){manualGrantEvidence=null;$('manualGrantPanel').hidden=false;$('manualGrantStatus').textContent='人工结果页授权绑定失败：'+String(error?.message||error);throw error;}}else if($('manualGrantStatus'))$('manualGrantStatus').textContent='';await refreshPageChain();await refreshEngineRegistrationState();}
async function verifyManualGrant(){
 if(!manualGrantContext)return null;
 try{
  if(manualGrantContext.invalid)throw Error(manualGrantContext.error||'人工结果页授权参数无效');
  if(!target||!doc)throw Error('请先绑定研究实验室授权的原结果页');
  const evidence=await JingSouManualLearnerBridge.verify(manualGrantContext,{chrome,target,documentId:doc});
  manualGrantEvidence=evidence;return evidence;
 }catch(error){
  manualGrantEvidence=null;
  if($('manualGrantStatus'))$('manualGrantStatus').textContent='人工结果页授权已失效或页面身份变化：'+String(error?.message||error);
  controls();throw error;
 }
}
async function read(fn,args,extraOrigins=[]){if(!target)throw Error('缺少目标');const origins=[...new Set([target.origin,...extraOrigins])].map(o=>o+'/*'),allowed=()=>chrome.permissions.contains({origins});if(!await allowed())throw Error('未授权目标网站或 CDN');const r=await ResourceCollector.executeBound(chrome,target.id,target.url,fn,args,{documentId:doc,beforeAction:allowed});if(!await allowed())throw Error('网站或 CDN 授权已变化');doc=r.documentId;return r.result;}
async function runProbe(row){assertManualCandidateAutomationAllowed('源码探测');busy=true;controls();try{if(!JingSouEngineRuleSeeds.forOrigin([row],target.url).length)throw Error('非同源样本');const plan=JingSouReverseRuleExtractor.probePlan(JingSouReverseRuleExtractor.build(JingSouEngineRuleSeeds.current()),row.id,target.url);const p=await read(JingSouEngineRuleSeeds.probe,[target.url,plan.result,plan.upload,plan]);return '只读观察：'+JSON.stringify(p)+'；不代表上传或结果已认证。';}finally{busy=false;controls();}}
function rule(){return ResourceCollector.validateSelectors(ResourceCollector.rule(Object.fromEntries(fields.map(f=>[f,$(f).value.trim()]))),document);}
async function check(r){invalidate();const result=await read(ResourceCollector.extract,[target.url,r]);if(!Array.isArray(result)||result.length>200)throw Error('采样回执无效');const unique=new Set(result.map(x=>x.url)).size;checked={rule:r,rows:result.length,unique,covered:result.filter(x=>!!x.cover).length,doc};$('samples').textContent=`有效行 ${checked.rows} · 独立链接 ${unique} · 封面 ${checked.covered}\n`+result.slice(0,5).map(x=>x.title).join('\n');say('只读采样完成；不是正式认证。');controls();}
function resetCandidates(){invalidate();originalRule=null;candidates=[];$('candidates').replaceChildren();}
async function showCandidates(rows,source=null){if(!Array.isArray(rows)||rows.length>8)throw Error('候选无效');const raw=(await chrome.storage.local.get(ResourceAdaptive.KEY))[ResourceAdaptive.KEY];try{candidates=ResourceAdaptive.rank(raw,target.url,rows);if(source)candidates=candidates.filter(c=>!c.negative);}catch(e){if(source)throw Error('经验库异常，无法核对反例');candidates=rows;}for(const [i,c] of candidates.entries()){const o=document.createElement('option');o.value=String(i);o.textContent=(source?'[源码 '+source+'] ':'')+c.rule.card+' · '+c.count+' 条';$('candidates').append(o);}say('发现 '+candidates.length+' 个候选；请选择。');}
async function learnFromSeed(row){assertManualCandidateAutomationAllowed('源码学习');busy=true;controls();try{
 const X=JingSouReverseRuleExtractor,lib=X.build(JingSouEngineRuleSeeds.current()),plan=X.probePlan(lib,row.id,target.url);if(!plan.result)throw Error('此引擎无明确结果解析元数据');
 const currentFeedback=(await chrome.storage.local.get(X.FEEDBACK_KEY))[X.FEEDBACK_KEY],exact=lib.rows.find(r=>r.id===row.id);if(X.rankRows([exact],currentFeedback,'result',lib)[0].feedbackRejected)throw Error('当前源码结果规则已被标记反例');
 if(!await chrome.permissions.contains({origins:[target.origin+'/*']}))throw Error('未授权目标网站；请先扫描当前页面');
 resetCandidates();const rows=await read(ResourceCollector.discover,[target.url,plan.result]);await showCandidates(rows,row.id);
 return candidates.length?'已生成 '+candidates.length+' 个同源采集候选；请选定、核验并送工作台双样本验证，未保存正式规则。':'未发现符合通用采集器条件的容器；专用解析器不能直接转换为正式采集规则。';
 }finally{busy=false;controls();}}
function clearForms(){formCandidates=[];$('formCandidates').replaceChildren();$('formEvidence').textContent='';$('formStatus').textContent='';}
function safeFormRows(result){if(!result||!Array.isArray(result.candidates)||result.candidates.length>16||!Array.isArray(result.descriptions)||result.descriptions.length>16)throw Error('搜索入口回执无效');return result.candidates.map(x=>{if(x.method!=='GET'||typeof x.field!=='string'||x.field.length>512)throw Error('搜索入口回执无效');const {template}=JingSouBookmarks.formEntry(x.template,target.origin);return {template,field:x.field};});}
$('discoverForms').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动发现搜索表单');clearForms();if(!target)throw Error('先确认目标');if(!await chrome.permissions.request({origins:[target.origin+'/*']}))throw Error('未授权');const result=await read(ResourceCollector.discoverSearchForms,[target.url]);formCandidates=safeFormRows(result);for(const [i,row] of formCandidates.entries()){const option=document.createElement('option');option.value=String(i);option.textContent=row.template;$('formCandidates').append(option);}$('formStatus').textContent=`GET 候选 ${formCandidates.length}；未处理 POST ${Number(result.post)||0}；跳过 ${Number(result.skipped)||0}。未执行搜索。`;$('formEvidence').textContent=result.descriptions.map(x=>{try{const u=new URL(x);return u.origin===target.origin&&!u.search&&!u.hash&&!u.username&&!u.password?u.href:'';}catch{return '';}}).filter(Boolean).join('\n');});
async function currentForm(){assertManualCandidateAutomationAllowed('读取并复用自动搜索表单');const row=formCandidates[Number($('formCandidates').value)];if(!row)throw Error('请选择候选');const fresh=safeFormRows(await read(ResourceCollector.discoverSearchForms,[target.url]));if(!fresh.some(x=>x.template===row.template&&x.field===row.field))throw Error('页面结构已变化，重新扫描');return row;}
$('copyFormTemplate').onclick=()=>run(async()=>{const row=await currentForm();await navigator.clipboard.writeText(row.template);$('formStatus').textContent='已复制候选模板；尚未认证、注册或执行。';});
async function sendFormTemplateToSettings(template){
 const B=JingSouBookmarks,key=B.FORM_HANDOFF_KEY;if(!target||!chrome.storage.session||!navigator.locks?.request)throw Error('临时交接不可用');
 const bound={id:target.id,url:target.url,origin:target.origin},token=crypto.randomUUID(),data={token,at:Date.now(),origin:bound.origin,template};
 B.formHandoff(data,token);
 await navigator.locks.request(key,async()=>{
  const old=(await chrome.storage.session.get(key))[key];if(old&&Date.now()-old.at<=B.FORM_HANDOFF_TTL)throw Error('已有尚未接收的搜索候选，请先处理');
  const current=safe(await chrome.tabs.get(bound.id));if(!current||current.url!==bound.url||current.origin!==bound.origin||target?.id!==bound.id||target?.url!==bound.url)throw Error('目标网页已变化，请重新绑定');
  await chrome.storage.session.set({[key]:data});B.formHandoff((await chrome.storage.session.get(key))[key],token);
 });
 await chrome.tabs.create({url:chrome.runtime.getURL('options.html')+'?formHandoff='+encodeURIComponent(token)});
}
$('handoffFormTemplate').onclick=()=>run(async()=>{const row=await currentForm();if(!confirm('将同源 GET 搜索模板送到设置页预览？不会执行或启用搜索。'))return;await sendFormTemplateToSettings(row.template);$('formStatus').textContent='已发送临时候选，尚未注册或启用。';});
$('handoffLearnedKeyword').onclick=()=>run(async()=>{
 assertManualCandidateAutomationAllowed('交接已验证关键词引擎候选');
 const learned=learnedKeywordTemplate;if(!learned||!target||learned.origin!==target.origin||learned.template!==$('workflowTemplate').value.trim()||$('workflowMode').value!=='keyword')throw Error('关键词样本或目标网页已变化，请重新学习');
 if(!confirm('将两个不同关键词提炼的 HTTPS 搜索模板送到设置页预览？需要你复核名称和分类后手动保存；不会自动启用或部署规则。'))return;
 await sendFormTemplateToSettings(learned.template);
 say('关键词引擎候选已送到设置页待确认；尚未保存或启用。正式采集规则仍需资源工作台双样本试运行与部署。');
});
function labels(){return ResourceCollector.draftLabels({siteTags:[...$('siteTags').selectedOptions].map(o=>o.value),pageType:$('pageType').value,features:[...$('featureTags').selectedOptions].map(o=>o.value)});}
function setLabels(v){for(const [id,values] of [['siteTags',v.siteTags],['featureTags',v.features]])for(const o of $(id).options)o.selected=values.includes(o.value);$('pageType').value=v.pageType;}
$('observePage').onclick=()=>run(async()=>{if(!target)throw Error('先确认目标');$('pageEvidence').textContent='';if(!await chrome.permissions.request({origins:[target.origin+'/*']}))throw Error('未授权');const counts=await read(ResourceCollector.observePageFeatures,[target.url,ResourceCollector.PAGE_FEATURE_GROUPS]);$('pageEvidence').textContent=JSON.stringify(counts,null,2);say('结构计数仅供人工标记，不代表规则通过。');});
$('refreshPageChain').onclick=()=>run(refreshPageChain);
$('exportPageChain').onclick=()=>run(async()=>{if(!target||!chrome.storage.session)throw Error('当前没有可导出的行为链');const C=ResourceCollector,stored=(await chrome.storage.session.get(C.LEARN_PAGE_CHAIN_KEY))[C.LEARN_PAGE_CHAIN_KEY],basePack=C.pageChainEvidence(stored,target.origin),pack=manualCandidateContext?{...basePack,manualCandidate:{id:manualCandidateContext.candidateId,name:manualCandidateContext.engineName,evidenceUrl:manualCandidateContext.evidenceUrl,officialUrl:manualCandidateContext.targetUrl,formalExecutorEligible:false},productionImport:false,status:'pending-review'}:basePack,blob=new Blob([JSON.stringify(pack,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=JingSouExportNames.filename(manualCandidateContext?'人工候选页面链观察证据':'多页面行为链证据',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);say('已导出 '+pack.nodeCount+' 个页面节点；仅供人工核验，不是可执行规则。');});
// Editable data-only workflow draft. The original collector, not this UI, owns execution.
const workflowControlRefs=[],workflowObservedEdges=[];let workflowBefore=null,workflowBase=null;
const workflowNames={entry:'搜索入口',popup:'弹窗/展开',submit:'提交搜索',success:'搜索成功',collect:'结果采集',pagination:'分页',original:'来源图片／原图',recovery:'错误恢复'};
// Bind the displayed verdict controls to the exact reviewed draft and site.
function workflowReviewIdentity(site,text){return typeof site==='string'&&site&&typeof text==='string'&&text.trim()?JSON.stringify([site,text]):null;}
function workflowReviewMatches(identity,site,text){return identity!==null&&identity===workflowReviewIdentity(site,text);}
let displayedWorkflowIdentity=null;
// The editor's scoped base is not itself the journal's revision token.
function workflowExpectedRevision(base,site,mode){
 return base?.site===site&&base.mode===mode?base.token:null;
}
function workflowPromotionCurrent(snapshot,state){
 return !!snapshot&&state.site===snapshot.site&&state.doc===snapshot.doc&&state.key===snapshot.key&&state.text===snapshot.text&&state.ready===true;
}
function clearWorkflowReview(){
 displayedWorkflowIdentity=null;
 $('workflowStageReviewControls')?.replaceChildren();
 $('workflowStepList')?.replaceChildren();
 if($('workflowStepHint'))$('workflowStepHint').textContent='生成或校验当前网站草稿后，选择八步节点。';
 if($('applyWorkflowStageReviews'))$('applyWorkflowStageReviews').disabled=true;
}
function workflowVerdictLabel(stage){
 const label=({confirmed:'人工确认', 'not-applicable':'不适用', rejected:'不符合', missing:'缺失证据', uncertain:'待确认', unreviewed:'未判定'})[stage.manualVerdict]||'待确认';
 return label+(stage.missingEvidence&&stage.manualVerdict!=='missing'?' · 证据不足':'');
}
function renderWorkflowStageControls(review){
 const host=$('workflowStageReviewControls'),nav=$('workflowStepList');if(!host)return;host.replaceChildren();nav?.replaceChildren();
 displayedWorkflowIdentity=workflowReviewIdentity(review.pack.site,$('workflowJson').value);
 const verdicts=[['uncertain','待确认'],['confirmed','人工确认'],['not-applicable','不适用'],['rejected','不符合'],['missing','缺失证据']];
 for(const stage of review.stages){
  const row=document.createElement('div');row.className='workflow-stage-review-row';row.dataset.stage=stage.id;
  const title=document.createElement('strong');title.textContent=workflowNames[stage.id]||stage.id;row.append(title);
  const verdict=document.createElement('select');verdict.id='workflowStageVerdict-'+stage.id;verdict.setAttribute('aria-label',title.textContent+'人工判定');
  for(const [value,label] of verdicts){const option=document.createElement('option');option.value=value;option.textContent=label;verdict.append(option);}
  verdict.value=stage.manualVerdict==='unreviewed'?'uncertain':stage.manualVerdict;row.append(verdict);
  const evidence=document.createElement('select');evidence.id='workflowStageEvidence-'+stage.id;evidence.setAttribute('aria-label',title.textContent+'证据节点');
  const empty=document.createElement('option');empty.value='';empty.textContent='选择证据节点／录制事件';evidence.append(empty);
  for(const node of stage.evidenceOptions||[]){const option=document.createElement('option');option.value=node.id;option.textContent=node.source==='action-trace'?'录制事件 · 文档 '+node.document+' · 第 '+node.step+' 步 · '+node.transition:node.id+' · '+node.role+' · '+node.transition;evidence.append(option);}
  evidence.value=stage.evidenceNode||'';row.append(evidence);
  const status=document.createElement('span');status.textContent='机器观察：'+(stage.machineObserved?'有':'无')+'；推断候选：'+(stage.inferredCandidate?'有':'无')+'；缺失证据：'+(stage.missingEvidence?'是':'否');row.append(status);
  const note=$('workflowNote-'+stage.id);
  if(note)note.value=review.pack.notes?.[stage.id]||'';
  const reason=document.createElement('input');reason.type='text';reason.maxLength=400;reason.id='workflowStageReason-'+stage.id;reason.placeholder='判定理由（不适用时必填）';reason.setAttribute('aria-label',title.textContent+'判定理由');reason.value=review.pack.stageVerdicts?.[stage.id]?.reason||'';row.append(reason);
  host.append(row);
  if(nav){
   const button=document.createElement('button');button.type='button';button.dataset.stage=stage.id;
   button.textContent=title.textContent+' · '+workflowVerdictLabel(stage);
   button.addEventListener('click',()=>selectWorkflowStep(stage.id));nav.append(button);
  }
 }
 if(nav&&review.stages.length)selectWorkflowStep(review.stages[0].id);
}
function selectWorkflowStep(id){
 const host=$('workflowStageReviewControls'),nav=$('workflowStepList');if(!host||!nav)return;
 const rows=[...host.querySelectorAll('[data-stage]')];if(!rows.some(row=>row.dataset.stage===id))return;
 for(const row of rows)row.hidden=row.dataset.stage!==id;
 for(const button of nav.querySelectorAll('button[data-stage]'))button.setAttribute('aria-pressed',String(button.dataset.stage===id));
 if($('workflowStepHint'))$('workflowStepHint').textContent='当前节点：'+(workflowNames[id]||id)+'；其余节点判定保留，应用后统一核验。';
}
function showWorkflow(review){
 if($('workflowPublisherImages'))$('workflowPublisherImages').value=String(review.pack.rule?.publisherImageLimit||0);
 $('workflowStatus').textContent=review.stages.map(x=>workflowNames[x.id]+'：'+({'observed':'机器已观察','candidate':'推断候选','pending':'缺少证据','manual-review':'待人工核验','pause-manual-review':'暂停、人工核对'}[x.state]||x.state)+'；人工判定：'+workflowVerdictLabel(x)).join('\n')+'\n'+(review.imageExecutionCandidate?'可绑定当前已验证的图片上传执行器（V8）；正式运行仍逐次核验规则身份和页面状态。':review.projection?(review.pack.formReplay?('可进入原生 '+(review.pack.formReplay.method||'GET')+' 表单试运行；须双样本核验后正式部署。'):'可进入正式 GET＋采集子流程核验；其余步骤未自动执行。'):review.reasons.join('；'))+'\n结构化控件引用：'+(review.pack.bindings?.length||0)+'；仅供复核，不自动点击。\n人工操作前后观察：'+review.observations.length+'；人工观察≠认证。';
 const steps=ResourceAdaptive.workflowEdgeReview(review),labels={expected:'人工符合预期',unexpected:'异常／失败',uncertain:'尚未确认',unobserved:'待观察','needs-controls':'待补控件／有效节点'},transitions={'manual-navigation':'手动导航','spa-state-observed':'页面状态变化','search-submit-observed':'提交搜索','pagination-observed':'分页','detail-opened':'打开详情','upload-result-observed':'上传后结果','category-opened':'进入分类'};
 $('workflowStatus').textContent+='\n逐边观察（仅人工证据）：'+(steps.length?'\n'+steps.map(e=>e.step+'. '+(transitions[e.transition]||e.transition)+'：'+labels[e.state]+(e.signals?.modalOpened?' · 弹窗出现':'')+(e.signals?.modalClosed?' · 弹窗关闭':'')+(e.signals?.busyAppeared?' · 忙碌出现':'')+(e.signals?.busyCleared?' · 忙碌消退':'')+(e.signals?.alertPresent?' · 有警示':'')).join('\n'):'尚无后续节点');
 if(review.legacyReview){const old=review.legacyReview; $('workflowStatus').textContent+='\n旧版 V6 资料（只读）：'+old.sessions.length+' 份动作会话，'+old.annotations.length+' 份人工样本。原始文件或历史修订保留；不会继承审核结论或独立样本身份。'+old.annotations.map(a=>'\n'+(workflowNames[a.step]||a.step)+' · r'+a.revision+' · '+a.verdict+'；预期：'+a.expectedOutcome+'；实际：'+a.actualOutcome+(a.failureReason?'；失败原因：'+a.failureReason:'')).join('');}
 renderWorkflowStageControls(review);
}
function currentWorkflow(){const r=ResourceAdaptive.parseWorkflow($('workflowJson').value);if(!target||r.pack.site!==target.origin)throw Error('草稿来源与绑定网站不一致');if(r.pack.rule)ResourceCollector.validateSelectors(r.pack.rule,document);return r;}
if($('useObservedNextPage'))$('useObservedNextPage').onclick=()=>run(async()=>{
 assertManualCandidateAutomationAllowed('生成自动分页规则');
 const {pack}=currentWorkflow();
 if(!pack.rule?.pagination||!pack.formReplay||pack.formReplay.method==='POST')throw Error('请先生成正式 GET 数字分页草稿');
 const path=ResourceAdaptive.workflowPath(pack.evidence,pack.terminal);
 const nextNodes=new Set(path.filter(node=>node.transition==='pagination-observed').map(node=>node.id));
 const selectors=new Set();
 for(const edge of pack.observations||[]){
  if(edge.verdict!=='expected'||!nextNodes.has(edge.after.node)||!edge.before.receipt.controls.some(control=>control.feature==='pagination'&&control.state==='structural-match'))continue;
  const ref=edge.before.refs.find(ref=>ref.feature==='pagination');
  if(ref&&/ > a:nth-of-type\([1-9]\d{0,4}\)$/.test(ref.selector))selectors.add(ref.selector);
 }
 if(selectors.size!==1)throw Error('需要唯一的、人工确认符合预期的下一页链接观察');
 const [nextSelector]=selectors;
 const rule=ResourceCollector.rule({...pack.rule,pagination:{...pack.rule.pagination,nextSelector}});
 const previousRule=pack.previousRule&&JSON.stringify(ResourceCollector.rule(pack.previousRule))!==JSON.stringify(rule)?pack.previousRule:null;
 const review=ResourceAdaptive.workflowDraft({...pack,rule,previousRule});
 $('workflowJson').value=JSON.stringify(review.pack,null,2);
 $('workflowNextPageSelector').value=nextSelector;
 showWorkflow(review);
 say('已引用草稿中的下一页链接。部署时仍需在两个关键词的实际结果页核对目标。');
});
if($('applyWorkflowPublisherImages'))$('applyWorkflowPublisherImages').onclick=()=>run(async()=>{
 assertManualCandidateAutomationAllowed('修改自动来源图片核验规则');
 const {pack}=currentWorkflow(),value=$('workflowPublisherImages').value;
 if(!['0','1','2','3'].includes(value))throw Error('请选择有效的来源图片核验数量');
 if(!pack.rule||!pack.formReplay)throw Error('请先建立包含正式表单和采集规则的行为链草稿');
 const nextRule={...pack.rule};
 if(value==='0')delete nextRule.publisherImageLimit;
 else nextRule.publisherImageLimit=Number(value);
 const rule=ResourceCollector.rule(nextRule);
 const previousRule=pack.previousRule&&JSON.stringify(ResourceCollector.rule(pack.previousRule))!==JSON.stringify(rule)?pack.previousRule:null;
 const review=ResourceAdaptive.workflowDraft({...pack,rule,previousRule});
 $('workflowJson').value=JSON.stringify(review.pack,null,2);
 showWorkflow(review);
 say(value==='0'?'已在草稿中关闭来源图片核验。':'已写入草稿：核验前 '+value+' 个不同详情页。保存修订后，部署仍需双样本核验。');
});
if($('useWorkflowForm'))$('useWorkflowForm').onclick=()=>run(async()=>{const row=await currentForm();$('workflowMode').value='keyword';$('workflowTemplate').value=row.template;if($('workflowPostAction'))$('workflowPostAction').value='';say('已引用当前同源 GET 候选，仍需核验。');});
// Explicit attachment: re-read the chosen live node and all markers under the existing document fence.
if($('attachWorkflowMarkers'))$('attachWorkflowMarkers').onclick=()=>run(async()=>{
 if(!target||!chrome.storage.session||!markers.size)throw Error('请先记录当前页面并点选功能控件');
 const C=ResourceCollector,A=ResourceAdaptive,url=target.url,tabId=target.id,boundDoc=doc,selected=$('pagePredecessor').value,stored=(await chrome.storage.session.get(C.LEARN_PAGE_CHAIN_KEY))[C.LEARN_PAGE_CHAIN_KEY],node=C.pageChainList(stored).find(n=>n.id===selected);
 if(!node||node.origin!==target.origin||node.tabId!==tabId||node.urlHash!==await C.draftUrlHash(url)||node.truncated||!boundDoc)throw Error('选择的页面节点不是当前有效页面');
 const first=await read(C.observePageRevision,[url,C.PAGE_FEATURE_GROUPS]);if(first.truncated||first.revisionHash!==node.revisionHash||doc!==boundDoc)throw Error('页面结构已变化，请重新记录节点');
 const proposed=[];for(const [feature,r] of markers){if(feature==='trigger')continue;if(!node.features.includes(feature))throw Error('控件类型未登记在当前页面节点：'+feature);const receipt=await read(C.markPageFeature,[url,feature,r.token,'verify']);if(r.doc!==boundDoc||doc!==boundDoc||receipt?.status!=='current'||receipt.selector!==r.selector)throw Error('控件已失效：'+feature);proposed.push({node:node.id,feature,selector:r.selector});}
 const last=await read(C.observePageRevision,[url,C.PAGE_FEATURE_GROUPS]);if(last.truncated||last.revisionHash!==first.revisionHash||doc!==boundDoc)throw Error('复核期间页面已变化');
 if(!proposed.length)throw Error('没有可关联的页面功能控件');A.workflowBindings(proposed,[node]);const replace=new Set(proposed.map(b=>b.feature));const currentRows=C.pageChainList((await chrome.storage.session.get(C.LEARN_PAGE_CHAIN_KEY))[C.LEARN_PAGE_CHAIN_KEY]),activeIds=new Set(currentRows.map(n=>n.id));if(target?.id!==tabId||target.url!==url||doc!==boundDoc||$('pagePredecessor').value!==selected||JSON.stringify(currentRows.find(n=>n.id===node.id))!==JSON.stringify(node))throw Error('页面节点已失效');const next=workflowControlRefs.filter(b=>activeIds.has(b.node)&&!(b.node===node.id&&replace.has(b.feature))).concat(proposed);if(next.length>168)throw Error('控件引用超限');workflowControlRefs.splice(0,workflowControlRefs.length,...next);say('已关联 '+proposed.length+' 个结构控件；未认证、未执行，请生成八步草稿保存。');
});
// Two actual stable result pages, then feed the inferred numeric rule into the
// existing workflow compiler. Never navigate or click on behalf of the learner.
if($('learnPaginationFirst'))$('learnPaginationFirst').onclick=()=>run(async()=>{
 assertManualCandidateAutomationAllowed('自动提取分页结果');
 if(!target||$('workflowMode').value!=='keyword'||$('workflowEntryUrl').value.trim()||$('workflowPostAction').value.trim())throw Error('请先绑定关键词 GET 结果页（非原生表单重放）');
 const template=JingSouBookmarks.normalizeSearchTemplate($('workflowTemplate').value.trim()),r=rule(),url=target.url,tab=target.id;const rows=await read(ResourceCollector.extract,[url,r]),documentId=doc,confirmation=await read(ResourceCollector.extract,[url,r]);
 if(!documentId||doc!==documentId||target.url!==url||target.id!==tab||!Array.isArray(rows)||rows.length<2||rows.length>200||new Set(rows.map(x=>x.url)).size<2||JSON.stringify(rows)!==JSON.stringify(confirmation))throw Error('第一页采集不稳定或不足两条独立结果');
 paginationSample={template,rule:r,url,tab,documentId,rows,confirmation,at:Date.now()};$('learnPaginationStatus').textContent='已记录第一页（仅当前学习器内存）；请人工翻到下一页，刷新标签列表并重新绑定同一标签，再提炼分页。';
});
if($('learnPaginationSecond'))$('learnPaginationSecond').onclick=()=>run(async()=>{
 assertManualCandidateAutomationAllowed('自动提取第二页结果');
 const first=paginationSample;if(!first||!target||Date.now()-first.at>600000||target.id!==first.tab||$('workflowMode').value!=='keyword'||$('workflowEntryUrl').value.trim()||$('workflowPostAction').value.trim()||$('workflowTemplate').value.trim()!==first.template)throw Error('请在同一标签、同一 GET 模板下重新采集第一页（10分钟内）');
 if(fields.some(f=>$(f).value.trim())&&JSON.stringify(rule())!==JSON.stringify(first.rule))throw Error('采集规则已修改，重新采集第一页');
 const url=target.url,rows=await read(ResourceCollector.extract,[url,first.rule]),documentId=doc,confirmation=await read(ResourceCollector.extract,[url,first.rule]);if(doc!==documentId||target.url!==url||target.id!==first.tab)throw Error('第二页文档变化');
 const learned=ResourceCollector.learnNumericPagination(first.template,first,{url,documentId,rows,confirmation},first.rule,JingSouBookmarks.normalizeSearchTemplate);if(!confirm('已找到唯一数字分页参数并观察至少两条新增结果。引用到既有行为链规则？仍需正式双样本核验。'))return;
 invalidate();originalRule=first.rule;for(const f of fields)$(f).value=first.rule[f]||'';$('workflowTemplate').value=learned.template;$('workflowPageParam').value=learned.rule.pagination.param;$('workflowPageCount').value=String(learned.rule.pagination.pages);paginationSample=null;
 $('learnPaginationStatus').textContent='已引用实测分页 '+learned.rule.pagination.param+'；新增 '+learned.evidence.added+' 条。请保留人工分页页面节点，生成八步规则并走正式双样本核验。';say('已提炼并交接实际数字分页；尚未正式部署。');
});
// Two real results pages, one declared keyword parameter. Never store the test terms.
if($('learnSearchFirst'))$('learnSearchFirst').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动提取首个关键词搜索结果');if(!target)throw Error('请先绑定第一个真实搜索结果页');if($('workflowMode').value!=='keyword')throw Error('请先选择关键词搜索引擎学习模式');const keyword=$('learnSearchKeyword').value,r=rule(),url=target.url,rows=await read(ResourceCollector.extract,[url,r]),documentId=doc,confirmation=await read(ResourceCollector.extract,[url,r]);if(!keyword.trim()||!documentId||doc!==documentId||rows.length<2||JSON.stringify(rows)!==JSON.stringify(confirmation))throw Error('第一个样本不稳定');searchEntrySample={keyword,rule:r,url,documentId,rows,confirmation,at:Date.now()};$('learnSearchKeyword').value='';say('已记录第一个独立搜索样本；请用另一关键词搜索并重新绑定结果页。');});
if($('learnSearchSecond'))$('learnSearchSecond').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动提取第二个关键词搜索结果');const first=searchEntrySample;if(!target||!first||Date.now()-first.at>600000)throw Error('缺少近期第一个样本');if($('workflowMode').value!=='keyword')throw Error('请先选择关键词搜索引擎学习模式');const keyword=$('learnSearchKeyword').value,url=target.url,rows=await read(ResourceCollector.extract,[url,first.rule]),documentId=doc,confirmation=await read(ResourceCollector.extract,[url,first.rule]);if(doc!==documentId)throw Error('第二样本文档已变化');const learned=ResourceCollector.learnVerifiedSearchTemplate(first,{keyword,url,documentId,rows,confirmation},first.rule,JingSouBookmarks.normalizeSearchTemplate);if(!confirm('引用实际双关键词提炼的搜索模板及采集草稿？仍须通过正式部署门禁。'))return;
const bound={origin:target.origin,tabId:target.id,documentId:doc},candidate={schema:'jingsou-keyword-registration-candidate-1',site:target.origin,template:learned.template,createdAt:Date.now()},key=JingSouLearnerState.KEYWORD_CANDIDATE_KEY;
await chrome.storage.local.set({[key]:candidate});
const saved=(await chrome.storage.local.get(key))[key];
if(target?.origin!==bound.origin||target?.id!==bound.tabId||doc!==bound.documentId||!JingSouLearnerState.keywordCandidateMatches(saved,bound.origin,learned.template))throw Error('关键词模板候选持久化读回不一致或目标网页已变化');
learnedKeywordTemplate={origin:bound.origin,template:learned.template,at:candidate.createdAt};guideEngineRegistered.keyword=false;await refreshKeywordEngineRegistration();searchEntrySample=null;$('learnSearchKeyword').value='';invalidate();originalRule=learned.rule;for(const f of fields)$(f).value=learned.rule[f]||'';$('workflowTemplate').value=learned.template;say('已从实际独立结果样本提炼搜索入口并交接行为链编辑器。');});
if($('buildWorkflow'))$('buildWorkflow').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('生成可执行八步工作流草稿');if($('workflowProbeStatus'))$('workflowProbeStatus').textContent='';if(!target||!chrome.storage.session)throw Error('请先绑定网站');const C=ResourceCollector,A=ResourceAdaptive,stored=(await chrome.storage.session.get(C.LEARN_PAGE_CHAIN_KEY))[C.LEARN_PAGE_CHAIN_KEY],evidence=C.pageChainEvidence(stored,target.origin);const mode=$('workflowMode').value,template=$('workflowTemplate').value.trim()||null;let candidate=null;if(fields.some(f=>$(f).value.trim())){candidate=rule();const pages=Number($('workflowPageCount').value);if(pages>1)candidate=C.rule({...candidate,pagination:{param:$('workflowPageParam').value.trim(),pages,...($('workflowNextPageSelector')?.value.trim()?{nextSelector:$('workflowNextPageSelector').value.trim()}:{})}});}else if(Number($('workflowPageCount').value)>1)throw Error('分页需要采集规则');const notes=Object.fromEntries(A.WORKFLOW_STAGES.map(k=>[k,$('workflowNote-'+k).value.trim()])),raw={format:A.WORKFLOW_FORMAT,version:1,site:target.origin,mode,template,rule:candidate,previousRule:null,evidence,terminal:$('pagePredecessor').value,notes};const pathIds=new Set(A.workflowPath(evidence,raw.terminal).map(n=>n.id)),bindings=workflowControlRefs.filter(b=>pathIds.has(b.node));if(bindings.length){raw.version=2;raw.bindings=bindings;}const observations=workflowObservedEdges.filter(v=>pathIds.has(v.before.node)&&pathIds.has(v.after.node));if(observations.length){raw.version=3;raw.observations=observations;}const entryUrl=$('workflowEntryUrl')?.value?.trim();if(entryUrl){const path=A.workflowPath(evidence,raw.terminal),edge=path.find(n=>n.transition==='search-submit-observed');const entry=C.pageChainList(stored).find(n=>n.id===edge?.from);if(!entry||entry.urlHash!==await C.draftUrlHash(entryUrl))throw Error('V4 入口地址与实际观察节点不一致');raw.version=4;raw.bindings=bindings;raw.observations=observations;raw.formReplay={entryUrl,node:entry.id};const disclosure=$('workflowEntryDisclosure')?.value.trim();if(disclosure)raw.formReplay.disclosure=disclosure;const post=$('workflowPostAction')?.value?.trim();if(post){raw.version=5;raw.formReplay={...raw.formReplay,method:'POST',actionUrl:post};}}else if($('workflowPostAction')?.value?.trim())throw Error('POST 必须填写已观察入口');const review=A.workflowDraft(raw);$('workflowJson').value=JSON.stringify(review.pack,null,2);showWorkflow(review);say('已生成行为链草稿，未保存正式规则。');});
async function snapshotWorkflowNode(){
 const C=ResourceCollector,A=ResourceAdaptive,review=currentWorkflow(),selected=$('pagePredecessor').value,plan=A.workflowPreflightPlan(review,selected),url=target.url,tabId=target.id,draft=$('workflowJson').value;
 if(!chrome.storage.session)throw Error('页面节点存储不可用');
 const load=async()=>C.pageChainList((await chrome.storage.session.get(C.LEARN_PAGE_CHAIN_KEY))[C.LEARN_PAGE_CHAIN_KEY]).find(n=>n.id===selected),node=await load();
 if(!node||node.origin!==target.origin||node.tabId!==tabId||node.urlHash!==await C.draftUrlHash(url)||node.revisionHash!==plan.revisionHash||node.truncated||node.transitionEvidenceVersion!==1)throw Error('动作预检目标不是当前有效页面');
 if(!await chrome.permissions.request({origins:[target.origin+'/*']}))throw Error('未授权目标网站');
 const first=await read(C.observePageRevision,[url,C.PAGE_FEATURE_GROUPS]),boundDoc=doc;if(!boundDoc||first.truncated||first.revisionHash!==plan.revisionHash)throw Error('页面结构已变化，请重新记录节点');
 const receipt=C.workflowControlReceipt(await read(C.inspectWorkflowControls,[url,plan.refs]),plan.refs),last=await read(C.observePageRevision,[url,C.PAGE_FEATURE_GROUPS]);
 const reread=await load();if(doc!==boundDoc||last.truncated||last.revisionHash!==first.revisionHash||target.id!==tabId||target.url!==url||$('pagePredecessor').value!==selected||$('workflowJson').value!==draft||JSON.stringify(reread)!==JSON.stringify(node))throw Error('动作预检期间页面或草稿已变化');
 return {review,origin:target.origin,snapshot:{node:selected,at:Date.now(),refs:plan.refs,receipt}};
}
if($('probeWorkflowNode'))$('probeWorkflowNode').onclick=()=>run(async()=>{
 const out=$('workflowProbeStatus');out.textContent='';const {snapshot:{receipt}}=await snapshotWorkflowNode();
 const labels={'structural-match':'结构匹配（未认证）',missing:'缺失',ambiguous:'不唯一','type-mismatch':'类型不符',blocked:'受保护控件',disabled:'禁用',hidden:'隐藏','manual-review':'暂停人工核对'};
 out.textContent=receipt.controls.map(x=>x.feature+'：'+labels[x.state]).join('\n')+'\n弹窗信号：'+(receipt.modal?'有':'未观察到')+'；忙碌信号：'+(receipt.busy?'有':'未观察到')+'；警示信号：'+(receipt.alert?'有':'未观察到')+'。\n仅本次只读观察，不证明可点击、搜索成功或原图身份。';say('当前节点动作预检完成；不授予执行权限。');
});
// Explicit human-operated pair; keep only in the current learner until export.
if($('captureWorkflowBefore'))$('captureWorkflowBefore').onclick=()=>run(async()=>{if(workflowBefore)throw Error('已有待完成操作观察，请完成或取消');const x=await snapshotWorkflowNode();workflowBefore={origin:x.origin,snapshot:x.snapshot};$('workflowVerdict').value='uncertain';$('workflowPairStatus').textContent='已记录操作前状态；请手动操作，记录并关联下一节点，重新生成草稿后记录操作后状态。十分钟有效。';say('已记录操作前状态，未执行任何动作。');});
if($('cancelWorkflowBefore'))$('cancelWorkflowBefore').onclick=()=>run(async()=>{workflowBefore=null;$('workflowPairStatus').textContent='已取消待配对观察；未修改规则。';});
if($('captureWorkflowAfter'))$('captureWorkflowAfter').onclick=()=>run(async()=>{const before=workflowBefore;if(!before||before.origin!==target?.origin||Date.now()-before.snapshot.at>600000)throw Error('没有有效的操作前状态，请取消后重新记录');const x=await snapshotWorkflowNode(),pack=x.review.pack,edge={before:before.snapshot,after:x.snapshot,verdict:$('workflowVerdict').value};const next=ResourceAdaptive.updateWorkflowObservation(pack,edge);if(workflowBefore!==before)throw Error('待配对观察已变化');$('workflowJson').value=JSON.stringify(next.pack,null,2);const pathIds=new Set(ResourceAdaptive.workflowPath(next.pack.evidence,next.pack.terminal).map(n=>n.id));workflowObservedEdges.splice(0,workflowObservedEdges.length,...workflowObservedEdges.filter(v=>!pathIds.has(v.after.node)),...next.pack.observations);workflowBefore=null;showWorkflow(next);const sig=ResourceAdaptive.workflowObservationSummary(edge);$('workflowPairStatus').textContent='已配对人工观察（非自动执行回执）：'+JSON.stringify(sig)+'；结果控件存在不代表搜索成功。';say('已记录操作前后状态；请导出规则包保存。');});
if($('reviseWorkflowVerdict'))$('reviseWorkflowVerdict').onclick=()=>run(async()=>{if(workflowBefore)throw Error('请先完成或取消待配对观察');const review=currentWorkflow(),node=$('pagePredecessor').value,verdict=$('workflowVerdict').value,next=ResourceAdaptive.reviseWorkflowObservationVerdict(review.pack,node,verdict);if(!confirm('仅修订所选行为边的人工判定？不改变原始前后证据，不代表重新操作或认证；请另存新修订。'))return;$('workflowJson').value=JSON.stringify(next.pack,null,2);const pathIds=new Set(ResourceAdaptive.workflowPath(next.pack.evidence,next.pack.terminal).map(n=>n.id));workflowObservedEdges.splice(0,workflowObservedEdges.length,...workflowObservedEdges.filter(v=>!pathIds.has(v.after.node)),...next.pack.observations);showWorkflow(next);$('workflowPairStatus').textContent='已修订人工判定，原始前后证据不变；请另存新修订。';say('草稿判定已修订，未执行网页动作。');});
if($('workflowJson'))$('workflowJson').oninput=()=>{clearWorkflowReview();if($('workflowProbeStatus'))$('workflowProbeStatus').textContent='';};
// This observer owns only one explicitly chosen tab while the learner is open.
// It never navigates, fills, submits, registers scripts globally or replays.
if($('startActionChain')){
 let stoppedContext=null;
 // Capture snapshots only after explicit opt-in at start. Serial writes use the shared archive lock.
 const renderActionChainReview=result=>{
  const host=$('actionChainStageReview');if(!host)return;host.replaceChildren();
  const review=result?.inferred?.stageReview;if(!review){host.hidden=true;return;}host.hidden=false;
  const labels={entry:'① 搜索入口',popup:'② 点击后与弹窗',submit:'③ 关键词/图片提交',success:'④ 搜索成功判定',collect:'⑤ 结果采集',pagination:'⑥ 翻页与续采',original:'⑦ 原图获取',recovery:'⑧ 错误恢复'};
  const intro=document.createElement('p');intro.textContent='八步候选审查 · '+String(result.trace?.site||'当前网站')+'。观察到事件不等于证明；每一步均须补齐独立证据。';host.append(intro);
  if(result.inferred.gaps?.some(g=>g.pausedGap)){const warning=document.createElement('p');warning.textContent='存在录制暂停区间；暂停期间的动作未观察，不建立跨暂停因果关系，上传草稿须重新完整录制。';host.append(warning);}
  if(result.markerReview?.length){const observations=document.createElement('p');observations.textContent='分文档人工标记（只读、未认证）：'+result.markerReview.map(m=>m.documentId+' · '+m.kind+' · '+m.selector).join('；');host.append(observations);}
  for(const row of review.stages||[]){
   const details=document.createElement('details');details.className='action-chain-stage';
   const head=document.createElement('summary'),count=Number(row.candidateCount)||0;
   head.textContent=(labels[row.stage]||row.stage)+' · '+(count?'观察候选 '+count:'未观察到')+' · 证明未建立 · 执行阻断';details.append(head);
   const candidates=document.createElement('p'),items=Array.isArray(row.candidates)?row.candidates:[];
   candidates.textContent=items.length?'观察候选：'+items.map(x=>'文档'+x.document+' 步骤'+x.step+' '+String(x.action||'')+' '+String(x.selector||'（无选择器）')).join('；'):'尚无观察候选';details.append(candidates);
   if(row.manualCandidates?.length){const manual=document.createElement('p');const labels={'matches-observation':'与观察一致','different-observation':'与观察不同，须复核','manual-only':'人工补充，尚未观察'};manual.textContent='人工修正候选：'+row.manualCandidates.map(m=>m.documentId+' '+m.kind+' '+(labels[m.comparison]||'待复核')).join('；');details.append(manual);}
   const required=document.createElement('p');required.textContent='仍需证明：'+(Array.isArray(row.requiredEvidence)?row.requiredEvidence:[]).join('；');details.append(required);host.append(details);
  }
  const gate=document.createElement('p');gate.textContent='缺失证明 '+(review.missingProofs?.length||0)+' 项；未认证、未部署、不可执行。';host.append(gate);
 };
 const checkpoint=session=>{if(!session.archiveId||session.archiveFailed)return;const snapshot=session.model.result(),markerReview=[...session.markerReview.values()];session.archivePending=session.archivePending.then(async()=>{if(session.archiveFailed)return;session.archiveRevision=await ResourceAdaptive.saveActionArchive(chrome.storage.local,navigator.locks,session.archiveId,snapshot,session.archiveRevision,Date.now,markerReview,session.sourceReference);}).catch(e=>{session.archiveFailed=true;say('学习历史未保存：'+e.message+'；当前记录仍可手工导出。');});};
 const showChain=()=>{if(actionChainResult?.trace)actionChainResult.evidenceReview=ResourceAdaptive.actionEvidenceReview(actionChainResult.trace);renderActionChainReview(actionChainResult);$('actionChainStatus').textContent=JSON.stringify(actionChainResult,null,2);controls();};
 const stopChain=async(reason='stopped')=>{const session=actionChain;if(!session||session.stopping)return;session.stopping=true;clearTimeout(session.timer);chrome.tabs.onUpdated.removeListener(session.updated);chrome.tabs.onRemoved.removeListener(session.removed);chrome.permissions.onRemoved?.removeListener(session.permissionRemoved);try{await session.pending;const t=safe(await chrome.tabs.get(session.tab));if(!session.revoked&&t?.origin===session.site&&session.last&&await chrome.permissions.contains({origins:[session.site+'/*']})){const r=await ResourceCollector.executeBound(chrome,t.id,t.url,ResourceCollector.observeActionTrace,[t.url,session.last.token,'stop'],{documentId:session.last.doc,beforeAction:()=>chrome.permissions.contains({origins:[session.site+'/*']})});if(['stopped','expired','limit','context-changed'].includes(r.result?.state)){const sender={tab:{id:t.id},frameId:0,documentId:session.last.doc,url:t.url};for(const [i,event] of r.result.events.entries())session.model.receive({type:'jingsouActionChain',token:session.last.token,kind:'event',seq:i+1,event},sender);session.model.receive({type:'jingsouActionChain',token:session.last.token,kind:r.result.state,seq:r.result.events.length,event:null},sender);}}}catch{/* navigation, expiry, or permission loss leaves an explicit gap */}finally{chrome.runtime.onMessage.removeListener(session.receive);session.model.finish(reason);checkpoint(session);await session.archivePending;actionChainSourceIdentity={site:session.site,tabId:session.tab,documentId:session.last?.doc||null,segmentId:session.last?session.documentRefs.get(session.last.doc)?.documentId||null:null,sessionId:session.sessionId};actionChainResult={...(session.sourceReference?{sourceReference:session.sourceReference}:{}),trace:session.model.result(),markerReview:[...session.markerReview.values()]};actionChainResult.inferred=ResourceAdaptive.inferActionChain(actionChainResult.trace,actionChainResult.markerReview||[]);stoppedContext={session,result:actionChainResult};actionChain=null;showChain();say('多页面观察已结束；缺失证据不可自动执行。');}};
 $('startActionChain').onclick=()=>run(async()=>{if(!target||!target.url.startsWith('https:')||actionTraceToken||!chrome.tabs.onUpdated||!chrome.tabs.onRemoved||!chrome.runtime.onMessage)throw Error('当前环境不支持多页面记录');if(!await chrome.permissions.request({origins:[target.origin+'/*']}))throw Error('未授权');if(!confirm('在当前标签页、同一网站连续记录最多2分钟？跨站、敏感页面停止；不记录字段值、文件内容或地址，不自动执行。'))return;
  let sourceReference;
  if(typeof gallerySource!=='undefined'&&gallerySource&&(gallerySource.tabId===target.id||gallerySource.sourceUrl===target.url)){
   const sourceTargetId=target.id,sourceTargetUrl=target.url;
   const recordingSource={...gallerySource},sourceSignature=JSON.stringify(recordingSource);
   await verifyGallerySource(recordingSource);
   if(target?.id!==sourceTargetId||target?.url!==sourceTargetUrl||JSON.stringify(gallerySource)!==sourceSignature)throw Error('录制目标或图库来源已变化');
   sourceReference=ResourceAdaptive.validateActionSourceReference({taskId:recordingSource.taskId,createdAt:recordingSource.createdAt,engineId:recordingSource.engineId,resultId:recordingSource.resultId});
  }
  const sessionId=crypto.randomUUID(),session={sessionId,sourceReference,tab:target.id,site:target.origin,model:ResourceAdaptive.createActionChain(target.origin,target.id,Date.now(),sessionId),pending:Promise.resolve(),last:null,stopping:false,paused:false,markerReview:new Map(),documentRefs:new Map(),archivePending:Promise.resolve(),archiveRevision:0,archiveFailed:false,archiveId:null};if($('persistActionChain')?.checked&&chrome.storage?.local&&typeof navigator!=='undefined'&&navigator.locks)session.archiveId=sessionId;actionChain=session;actionChainSourceIdentity=null;stoppedContext=null;checkpoint(session);actionChainResult=null;renderActionChainReview(null);
  const allowed=()=>chrome.permissions.contains({origins:[session.site+'/*']});
  const attach=async()=>{if(session.stopping||Date.now()>=session.model.deadline)return;const t=safe(await chrome.tabs.get(session.tab));if(!t)return;if(t.origin!==session.site||!await allowed()){void stopChain('scope-ended');return;}const bound=await ResourceCollector.executeBound(chrome,t.id,t.url,()=>location.href,[],{beforeAction:allowed});if(session.stopping)return;if(session.model.hasDocument(bound.documentId)){if(session.last?.doc!==bound.documentId)void stopChain('document-revisited');return;}const token=crypto.randomUUID();session.model.attach(token,bound.documentId);session.documentRefs.set(bound.documentId,{documentId:session.model.result().segments.at(-1).documentId,url:t.url});checkpoint(session);session.last={token,doc:bound.documentId};const r=await ResourceCollector.executeBound(chrome,t.id,t.url,ResourceCollector.observeActionTrace,[t.url,token,'start-chain',session.model.deadline-Date.now(),true,session.paused],{documentId:bound.documentId,beforeAction:allowed});if(r.result?.state!=='recording')throw Error('记录未启动');};
  const schedule=()=>{session.pending=session.pending.then(attach).catch(()=>{if(!session.stopping)void stopChain('observation-interrupted');});};
  // Marker controls share this recorder's exact sender, token and document.
  // No command is sent to arbitrary tabs or adopted after a navigation.
  const control=async(m,sender)=>{
   const last=session.last,kind=m.kind;
   const active=()=>actionChain===session&&!session.stopping&&!session.revoked&&session.last===last&&Date.now()<session.model.deadline;
   if(!last||!active()||m.token!==last.token||sender?.tab?.id!==session.tab||sender.frameId!==0||sender.documentId!==last.doc||!['trigger','search','upload','results','image','detail','pagination','filter','pause','resume','stop'].includes(kind)||session.controlPending)throw Error('学习记录上下文已变化或正在点选');
   session.controlPending=true;
   try{
    const t=safe(await chrome.tabs.get(session.tab));if(!active()||!t||t.origin!==session.site||sender.url!==t.url||!await allowed())throw Error('目标页面或授权已变化');
    const beforeAction=async()=>active()&&await allowed();
    const bound=await ResourceCollector.executeBound(chrome,t.id,t.url,()=>location.href,[],{documentId:last.doc,beforeAction});if(!active()||bound.documentId!==last.doc)throw Error('目标文档已变化');
    if(kind==='stop'){await stopChain();return {ok:true};}
    if(kind==='pause'||kind==='resume'){
     const paused=kind==='pause';
     try{const r=await ResourceCollector.executeBound(chrome,t.id,t.url,ResourceCollector.observeActionTrace,[t.url,last.token,paused?'pause-chain':'resume-chain'],{documentId:last.doc,beforeAction});
      if(!active()||!await allowed()||r.documentId!==last.doc||r.result?.state!=='recording'||r.result.paused!==paused)throw Error('暂停状态未确认');
      session.paused=paused;$('actionChainStatus').textContent=paused?'录制已暂停；暂停期间不记录，继续录制后会标明观察缺口。':'已继续录制；暂停缺口保留，须复核完整行为链。';checkpoint(session);return {ok:true,paused};
     }catch(error){void stopChain('observation-interrupted');throw error;}
    }
    const trace=session.model.result(),documentId=trace.segments.at(-1)?.documentId;
    // The live draft stays bound to its original document; other documents
    // contribute only sanitized review observations to the same session.
    const live=target?.id===t.id&&target.url===t.url&&(!doc||doc===last.doc);
    const token=crypto.randomUUID();
    const picked=await ResourceCollector.executeBound(chrome,t.id,t.url,ResourceCollector.markPageFeature,[t.url,kind,token,'pick',Math.max(100,Math.min(30000,session.model.deadline-Date.now()))],{documentId:last.doc,beforeAction});
    const r=picked.result;if(!active()||!await allowed()||picked.documentId!==last.doc||r?.status!=='selected')throw Error('未取得当前文档点选证据');
    const [observation]=ResourceAdaptive.validateActionMarkers([{documentId,kind,selector:r.selector,triggerSelector:kind==='upload'&&typeof r.triggerSelector==='string'?r.triggerSelector:null}],trace);
    if(!active())throw Error('记录上下文已变化');
    document.createDocumentFragment().querySelector(observation.selector);session.markerReview.set(documentId+':'+kind,observation);
    if(live&&target?.id===t.id&&target.url===t.url&&(!doc||doc===last.doc)){doc=last.doc;if(kind==='image'&&$('workflowImageStatus'))$('workflowImageStatus').textContent='';markers.set(kind,{token,selector:observation.selector,triggerSelector:observation.triggerSelector,status:'待复核',doc});showMarkers();}
    checkpoint(session);controls();return {ok:true};
   }finally{session.controlPending=false;}
  };
  session.receive=(m,sender,reply)=>{if(m?.type==='jingsouActionChainControl'){if(typeof reply!=='function')return;void control(m,sender).then(reply,error=>reply({ok:false,error:String(error?.message||error)}));return true;}if(session.revoked)return;if(session.model.receive(m,sender)&&!session.stopping){checkpoint(session);if(session.model.full())void stopChain('limit');else if(['context-changed','limit','expired'].includes(m.kind)&&session.last?.token===m.token)void stopChain(m.kind);}};
  session.updated=(id,change,tab)=>{if(id!==session.tab||session.stopping)return;if(change.url){try{if(new URL(change.url).origin!==session.site){void stopChain('scope-ended');return;}}catch{void stopChain('scope-ended');return;}}if(change.status==='complete'||change.url&&tab?.status==='complete')schedule();};
  session.removed=id=>{if(id===session.tab)void stopChain('tab-closed');};session.permissionRemoved=()=>{session.revoked=true;void stopChain('permission-changed');};
  chrome.runtime.onMessage.addListener(session.receive);chrome.tabs.onUpdated.addListener(session.updated);chrome.tabs.onRemoved.addListener(session.removed);chrome.permissions.onRemoved?.addListener(session.permissionRemoved);session.timer=setTimeout(()=>void stopChain('expired'),120000);schedule();await session.pending;if(actionChain===session){await chrome.tabs.update(session.tab,{active:true});$('actionChainStatus').textContent='连续记录中；默认无需标记。需要时展开网页工具栏的人工标记，同站换页后可继续录制、点选及结束。新文档标记仅进入分文档审查，须重新绑定复核后才可用于规则。';}
 });
 $('stopActionChain').onclick=()=>stopChain();
 if($('applyMarkerToRecording'))$('applyMarkerToRecording').onclick=()=>run(async()=>{
  const context=stoppedContext,result=actionChainResult,kind=$('markerKind').value,marker=markers.get(kind),bound=target,documentId=doc;
  const ref=context?.session.documentRefs.get(documentId);
  const current=()=>stoppedContext===context&&actionChainResult===result&&target===bound&&doc===documentId&&markers.get(kind)===marker&&!actionChain;
  if(!context||context.result!==result||!marker||!documentId||marker.doc!==documentId||!ref||bound?.id!==context.session.tab||bound.url!==ref.url||bound.origin!==result.trace.site)throw Error('仅可修正刚结束的同一录制文档；请重新绑定已记录页面并点选，历史记录须重新录制核验');
  const checked=await read(ResourceCollector.markPageFeature,[bound.url,kind,marker.token,'verify']);
  if(!current()||checked?.status!=='current'||checked.selector!==marker.selector||kind==='upload'&&(checked.triggerSelector||null)!==(marker.triggerSelector||null))throw Error('点选回执已失效，请重新点选');
  const observation={documentId:ref.documentId,kind,selector:checked.selector,triggerSelector:kind==='upload'?(checked.triggerSelector||null):null};
  const next=[...context.session.markerReview.values()].filter(m=>m.documentId!==ref.documentId||m.kind!==kind).concat(observation);
  const clean=ResourceAdaptive.validateActionMarkers(next,result.trace),inferred=ResourceAdaptive.inferActionChain(result.trace,clean);
  if(!current())throw Error('录制或标记上下文已变化');
  context.session.markerReview.set(ref.documentId+':'+kind,observation);result.markerReview=clean;result.inferred=inferred;
  checkpoint(context.session);await context.session.archivePending;showChain();say('已将当前只读标记补入本次录制并重新分析；未认证或部署。'+(context.session.archiveFailed?' 本机历史写入失败，请导出当前记录。':''));
 });
 const archiveRows=async()=>ResourceAdaptive.actionArchiveRows((await chrome.storage.local.get(ResourceAdaptive.ACTION_ARCHIVE_KEY))[ResourceAdaptive.ACTION_ARCHIVE_KEY]);
 const archiveList=async()=>{const list=$('actionArchiveList');const rows=await archiveRows();list.replaceChildren();for(const r of rows){const o=document.createElement('option');o.value=r.id;o.dataset.revision=String(r.revision);o.textContent=new Date(r.at).toLocaleString()+' · '+r.trace.site+' · '+r.trace.state;list.append(o);}return rows;};
 const archiveSelection=()=>[...$('actionArchiveList').selectedOptions].map(o=>[o.value,Number(o.dataset.revision)]);
 const selectedArchives=async(expected=archiveSelection())=>{
  const rows=await archiveRows();
  if(JSON.stringify(archiveSelection())!==JSON.stringify(expected))throw Error('历史选择已变化，请重新选择');
  return expected.map(([id,revision])=>{const row=rows.find(r=>r.id===id);if(!row||row.revision!==revision)throw Error('历史已变化，请刷新');return row;});
 };
 if($('inspectLearningContexts'))$('inspectLearningContexts').onclick=()=>run(async()=>{const f=$('repairFeature').value,selector=$('repairSelector').value.trim();if(!target)throw Error('先绑定目标');const r=await read(ResourceCollector.inspectLearningContexts,[target.url,selector?{feature:f,selector}:null]);$('learningContextStatus').textContent=JSON.stringify(r,null,2);say('已只读检查控件范围与候选；不自动替换或执行。');});
 if($('refreshActionArchive'))$('refreshActionArchive').onclick=()=>run(archiveList);
 if($('restoreActionArchive'))$('restoreActionArchive').onclick=()=>run(async()=>{
  const expected=archiveSelection(),bound=target,rows=await selectedArchives(expected);
  if(rows.length!==1||rows[0].trace.site!==bound?.origin||target!==bound)throw Error('先绑定原网站并选择一份记录');
  const origins=[bound.origin+'/*'];
  if(!await chrome.permissions.contains({origins}))throw Error('原网站未授权');
  if(!confirm('仅恢复历史候选，不恢复认证或自动执行？'))return;
  const [fresh]=await selectedArchives(expected);
  const live=safe(await chrome.tabs.get(bound.id));
  if(target!==bound||live?.url!==bound.url||!await chrome.permissions.contains({origins})||target!==bound||JSON.stringify(archiveSelection())!==JSON.stringify(expected))throw Error('历史或目标页面已变化，请重新绑定并选择');
  const trace=ResourceAdaptive.restoreActionArchive(fresh),markerReview=fresh.markerReview||[];
  const next={trace,markerReview,...(fresh.sourceReference?{sourceReference:fresh.sourceReference}:{})};
  next.inferred=ResourceAdaptive.inferActionChain(trace,markerReview);
  stoppedContext=null;actionChainSourceIdentity=null;actionChainResult=next;showChain();
 });
 if($('deleteActionArchive'))$('deleteActionArchive').onclick=()=>run(async()=>{const rows=await selectedArchives();if(rows.length!==1||!confirm('删除选中的本地学习历史？若该样本已绑定正式规则，删除或过期将要求重新采样和核验。'))return;await ResourceAdaptive.deleteActionArchive(chrome.storage.local,navigator.locks,rows[0].id,rows[0].revision);await archiveList();});
 // Use the existing archive, revision and storage lock. A review never edits the replay rule.
 let loadedSample=null;
 const sampleStatus=text=>{if($('actionSampleStatus'))$('actionSampleStatus').textContent=text;};
 const showSampleStage=()=>{
  const row=loadedSample,stage=$('actionSampleStage').value,event=$('actionSampleEvent');
  event.replaceChildren();
  if(!row)return;
  const options=ResourceAdaptive.actionSampleOptions(row.trace,row.markerReview||[])[stage]||[];
  for(const item of options){const option=document.createElement('option');option.value=item.eventId;option.textContent='文档'+item.document+' · 步骤'+item.step+' · '+item.action;event.append(option);}
  const history=row.sampleReviews?.find(r=>r.stage===stage)?.history||[],last=history.at(-1);
  if(last)event.value=last.eventId;else if(options.length)event.value=options[0].eventId;
  for(const [key,id] of [['expectedOutcome','actionSampleExpected'],['actualOutcome','actionSampleActual'],['failureReason','actionSampleFailure']])$(id).value=last?.[key]||'';
  $('actionSampleVerdict').value=last?.verdict||'uncertain';
  sampleStatus(options.length?'当前阶段修订 '+history.length+'/10；仅人工观察，不授权执行。':'当前阶段缺少完整录制事件，不能标为独立样本。');
 };
 const loadSample=async()=>{
  const rows=await selectedArchives();
  if(rows.length!==1)throw Error('请选择一份学习历史');
  loadedSample=rows[0];showSampleStage();
 };
 if($('loadActionSample'))$('loadActionSample').onclick=()=>run(loadSample);
 if($('actionSampleStage'))$('actionSampleStage').onchange=()=>{if(loadedSample)showSampleStage();};
 if($('saveActionSample'))$('saveActionSample').onclick=()=>run(async()=>{
  const row=loadedSample,stage=$('actionSampleStage').value;
  if(!row||JSON.stringify(archiveSelection())!==JSON.stringify([[row.id,row.revision]]))throw Error('请选择并重新读取当前样本');
  const review={eventId:$('actionSampleEvent').value,expectedOutcome:$('actionSampleExpected').value.trim(),actualOutcome:$('actionSampleActual').value.trim(),failureReason:$('actionSampleFailure').value.trim(),verdict:$('actionSampleVerdict').value};
  const saved=await ResourceAdaptive.saveActionSampleReview(chrome.storage.local,navigator.locks,row.id,row.revision,stage,review);
  await archiveList();$('actionArchiveList').value=saved.id;loadedSample=saved;showSampleStage();
  sampleStatus('人工样本已保存并回读；修订历史保留，未认证或部署。');
 });
 if($('reviewActionSamples'))$('reviewActionSamples').onclick=()=>run(async()=>{
  const rows=await selectedArchives(),report=ResourceAdaptive.reviewActionArchiveSamples(rows);
  sampleStatus(report.reports.map(site=>site.site+' · 独立会话 '+site.sessionCount+' · 排除 '+site.excludedCount+'\n'+site.stages.map(s=>(workflowNames[s.stage]||s.stage)+'：'+s.expected+'/'+s.independentSamples+' 符合预期，未决 '+s.unresolved+(s.readyForHumanReview?'（候选齐备）':'（待补）')).join('\n')).join('\n\n')+'\n仅供人工复核；不表示已完成正式试运行。');
 });
 if($('bindWorkflowSamples'))$('bindWorkflowSamples').onclick=()=>run(async()=>{
  assertManualCandidateAutomationAllowed('绑定独立样本到正式规则草稿');
  const expected=archiveSelection(),review=currentWorkflow(),site=review.pack.site,mode=review.pack.mode,text=$('workflowJson').value,base=workflowExpectedRevision(workflowBase,site,mode);
  const rows=await selectedArchives(expected);
  const candidate=ResourceAdaptive.workflowSampleReview(review,rows);
  if(!candidate.readyForFormalReview){sampleStatus(candidate.stages.map(s=>(workflowNames[s.stage]||s.stage)+'：'+(s.ready?'齐备':'待补')+' · 独立样本 '+s.expected+'/'+s.independentSamples).join('\n')+'\n当前八步判定或双样本尚未齐备，未保存修订。');return;}
  if(!confirm(mode==='image'?'将选中独立样本绑定到原已验证的 V8 图片引擎？仅同步原引擎修订凭据，不新增引擎、不改变上传或采集规则、不执行搜索。':'将选中独立样本快照绑定到本站新规则修订？已有正式规则须重新核验部署；本操作不上传、不搜索、不授权执行。'))return;
  const stillCurrent=()=>target?.origin===site&&$('workflowJson').value===text&&JSON.stringify(archiveSelection())===JSON.stringify(expected);
  if(!stillCurrent())throw Error('草稿或样本选择已变化');
  const saved=await ResourceAdaptive.saveWorkflowRevision(chrome.storage.local,navigator.locks,text,base,site,stillCurrent,Date.now,expected);
  workflowBase={site,mode,token:saved.token};await refreshWorkflowHistory();$('workflowHistory').value=String(saved.rev);
  sampleStatus('独立样本已绑定并回读 r'+saved.rev+'；'+(mode==='image'?'原已验证图片引擎引用已同步，未改变上传/采集规则。':'须经原正式执行器重新核验及部署。')+' 绑定样本变更、删除或过期均需重新核验。');
  $('workflowRevisionStatus').textContent='r'+saved.rev+' 已绑定独立样本；'+(mode==='image'?'原引擎引用已同步。':'未自动部署。');
 });
 if($('joinActionArchives'))$('joinActionArchives').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('合并跨站历史动作归档');const rows=await selectedArchives();if(!confirm('按列表顺序组合历史观察（跨站/跨标签仅人工关联，不能证明跳转或执行）？'))return;const bundle={...ResourceAdaptive.joinActionArchives(rows),independentSampleReview:ResourceAdaptive.reviewActionArchiveSamples(rows)};renderActionChainReview(null);$('actionChainStatus').textContent=JSON.stringify(bundle,null,2);const blob=new Blob([JSON.stringify(bundle,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=JingSouExportNames.filename('多范围学习历史候选',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);});

 $('useActionChainDraft').onclick=()=>run(async()=>{
  assertManualCandidateAutomationAllowed('将观察结果转成自动上传草稿');
  const candidate=actionChainResult?.inferred?.uploadDraft,trace=actionChainResult?.trace,source=actionChainSourceIdentity;
  if(!(candidate?.ready||candidate?.editable)||!trace||!source||!target)throw Error('缺少可交接的原始录制身份');
  const currentUrl=await read(()=>location.href,[]);
  if(currentUrl!==target.url||!JingSouLearnerState.actionChainSourceMatches(source,trace,{site:target.origin,tabId:target.id,documentId:doc,documentNumber:1}))throw Error('候选来自其他标签或文档，必须在原始录制文档重新绑定并核验');
  if(!confirm('将候选上传控件和操作序列填入现有草稿？展开后的控件仍须人工检查，null 字段必须手动填写后才能校验；不会上传、注册或执行。'))return;
  const flowText=JSON.stringify(candidate.plan,null,2),candidateSnapshot=JSON.stringify(candidate);
  $('uploadSelector').value=candidate.selector;$('uploadFlow').value=flowText;
  uploadDraftReceipt={site:target.origin,tabId:target.id,documentId:doc,selector:candidate.selector,flowText,candidateSnapshot,trace};
  uploadObservation=null;uploadTrials.length=0;
  if(!isUploadDraftApplied()){uploadDraftReceipt=null;throw Error('草稿应用回执与当前来源身份不一致，请重新应用候选');}
  say('候选已应用并生成来源回执；来源网站、标签、文档、录制会话或草稿字段变化都会使回执失效。');
 });
 $('useActionChainCollection').onclick=()=>run(async()=>{
  assertManualCandidateAutomationAllowed('将观察结果转成自动采集草稿');
  const drafts=actionChainResult?.inferred?.collectionDrafts,candidate=drafts?.[0],trace=actionChainResult?.trace,source=actionChainSourceIdentity;
  if(drafts?.length!==1||!candidate||!trace||!source||!target)throw Error('需唯一且完整的采集候选及原始录制身份');
  const currentUrl=await read(()=>location.href,[]);
  if(currentUrl!==target.url||!JingSouLearnerState.actionChainSourceMatches(source,trace,{site:target.origin,tabId:target.id,documentId:doc,documentNumber:candidate.document}))throw Error('采集候选来自其他标签或文档，请在原始结果页重新绑定核验');
  if(!confirm('将结构采集候选填入现有草稿？请在正确结果页重新核验，未部署正式规则。'))return;
  const ruleCandidate=ResourceCollector.validateSelectors(ResourceCollector.rule(candidate.rule),document);
  invalidate();uploadTrials.length=0;originalRule=ruleCandidate;for(const f of fields)$(f).value=ruleCandidate[f]||'';
  say('已引用同文档采集草稿；请主动执行现有只读采样与双样本核验。');
 });
 $('exportActionChain').onclick=()=>run(async()=>{if(!actionChainResult||!confirm('导出多页面操作候选及缺失证据？不是执行授权。'))return;const trace=ResourceAdaptive.archiveActionSnapshot(actionChainResult.trace),recording={...actionChainResult,trace,inferred:ResourceAdaptive.inferActionChain(trace,actionChainResult.markerReview||[])};const manualCandidate=manualCandidateContext?{id:manualCandidateContext.candidateId,name:manualCandidateContext.engineName,evidenceUrl:manualCandidateContext.evidenceUrl,officialUrl:manualCandidateContext.targetUrl,formalExecutorEligible:false}:null,artifact=manualCandidate?{format:'jingsou-manual-candidate-action-chain',version:1,productionImport:false,status:'pending-review',candidate:manualCandidate,recording}:recording,blob=new Blob([JSON.stringify(artifact,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=JingSouExportNames.filename(manualCandidate?'人工候选操作观察记录':'多页面操作序列候选',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);});
}
if($('startActionTrace'))$('startActionTrace').onclick=()=>run(async()=>{if(!target||actionTraceToken)throw Error('请绑定目标或先结束记录');if(!await chrome.permissions.request({origins:[target.origin+'/*']}))throw Error('未授权');if(!confirm('开始在当前网站记录2分钟只读结构操作？不会记录输入值或文件信息，不自动执行。'))return;actionTrace=null;const token=crypto.randomUUID(),r=await read(ResourceCollector.observeActionTrace,[target.url,token,'start']);if(r?.state!=='recording')throw Error('记录未启动');actionTraceToken=token;actionTraceDoc=doc;await chrome.tabs.update(target.id,{active:true});$('actionTraceStatus').textContent='记录已启动，完成手动操作后返回此窗口结束。';});
if($('stopActionTrace'))$('stopActionTrace').onclick=()=>run(async()=>{if(!actionTraceToken)throw Error('没有当前文档操作记录');const token=actionTraceToken,boundDoc=actionTraceDoc;actionTraceToken=null;actionTraceDoc=null;actionTrace=null;if(doc!==boundDoc)throw Error('文档已变化，记录已放弃，请重新绑定');const r=await read(ResourceCollector.observeActionTrace,[target.url,token,'stop']);if(!['stopped','expired','limit'].includes(r?.state))throw Error('操作记录上下文已丢失');actionTrace=r;$('actionTraceStatus').textContent=JSON.stringify(r,null,2);});
if($('applyWorkflowStageReviews'))$('applyWorkflowStageReviews').onclick=()=>run(async()=>{
 assertManualCandidateAutomationAllowed('写入自动工作流阶段判定');
 if(!workflowReviewMatches(displayedWorkflowIdentity,target?.origin,$('workflowJson').value))throw Error('草稿已变化，请先校验八步规则再应用人工判定');
 const {pack}=currentWorkflow(),stageVerdicts={};
 for(const stage of ResourceAdaptive.WORKFLOW_STAGES){const verdict=$('workflowStageVerdict-'+stage)?.value||'uncertain',node=$('workflowStageEvidence-'+stage)?.value||null,reason=$('workflowStageReason-'+stage)?.value.trim()||'';stageVerdicts[stage]={verdict,node,reason};}
 let formReplay=pack.formReplay||null;
 if(formReplay&&!formReplay.method)formReplay={...formReplay,method:'GET',actionUrl:pack.template?.replace('{query}','JINGSOU_WORKFLOW_QUERY')||''};
 const next=ResourceAdaptive.workflowDraft({...pack,version:pack.version===8?8:pack.actionTrace?7:6,bindings:pack.bindings||[],observations:pack.observations||[],formReplay,stageVerdicts});
 $('workflowJson').value=JSON.stringify(next.pack,null,2);showWorkflow(next);
 say(next.projection?'八步人工判定已保存；仍须双独立样本、负例和正式执行器回执。':'八步判定已保存，但未确认步骤继续阻断正式执行器：'+next.reasons.join('；'));
});
function workflowWithCurrentActionTrace(review){
 const pack=review.pack,trace=ResourceAdaptive.archiveActionSnapshot(actionChainResult.trace),markers=actionChainResult.markerReview||[],inferred=ResourceAdaptive.inferActionChain(trace,markers);
 const sameEvidence=!!pack.actionTrace&&JSON.stringify(ResourceAdaptive.archiveActionSnapshot(pack.actionTrace))===JSON.stringify(trace)&&JSON.stringify(pack.actionMarkers||[])===JSON.stringify(markers);
 // A replacement trace is not the same reviewed sample, even on the same site.
 // Keep the existing V8 upload adapter reference but invalidate human approvals.
 const stageVerdicts=sameEvidence&&pack.stageVerdicts?pack.stageVerdicts:Object.fromEntries(ResourceAdaptive.WORKFLOW_STAGES.map(stage=>[stage,{verdict:'uncertain',node:null,reason:''}]));
 let formReplay=pack.formReplay??null;
 if(formReplay&&!formReplay.method)formReplay={...formReplay,method:'GET',actionUrl:pack.template?.replace('{query}','JINGSOU_WORKFLOW_QUERY')||''};
 const next=ResourceAdaptive.workflowDraft({...pack,version:pack.version===8?8:7,bindings:pack.bindings||[],observations:pack.observations||[],formReplay,actionTrace:trace,actionMarkers:markers,notes:sameEvidence?pack.notes:inferred.notes,stageVerdicts});
 return {next,inferred,reviewReset:!sameEvidence};
}
if($('inferWorkflow'))$('inferWorkflow').onclick=()=>run(async()=>{if(actionChain||actionTraceToken)throw Error('先结束统一动作录制');if(!actionChainResult?.trace)throw Error('请先完成统一动作录制');if(actionChainResult.trace.site!==target?.origin)throw Error('录制来源与当前绑定网站不一致');const review=currentWorkflow(),{next,inferred}=workflowWithCurrentActionTrace(review);$('workflowJson').value=JSON.stringify(next.pack,null,2);showWorkflow(next);for(const k of ResourceAdaptive.WORKFLOW_STAGES)$('workflowNote-'+k).value=next.pack.notes[k];$('actionTraceStatus').textContent=JSON.stringify(inferred,null,2);say('已将完整录制事件、人工标记和八步说明绑定到同一 V'+next.pack.version+' 规则草稿；更换录制或标记后须重新确认八步判定；尚未取得执行授权。');});
if($('exportInferredWorkflow'))$('exportInferredWorkflow').onclick=()=>run(async()=>{if(actionChain||actionTraceToken)throw Error('先结束统一动作录制');if(!actionChainResult?.trace)throw Error('请先完成统一动作录制');if(actionChainResult.trace.site!==target?.origin)throw Error('录制来源与当前绑定网站不一致');const review=currentWorkflow(),{next,inferred}=workflowWithCurrentActionTrace(review);if(!confirm('导出包含完整录制证据、人工标记、八步判定和缺失证明的 V'+next.pack.version+' 规则包？更换证据后的判定须重新确认；导出不等于执行授权。'))return;$('workflowJson').value=JSON.stringify(next.pack,null,2);showWorkflow(next);const artifact=manualCandidateContext?{format:'jingsou-action-sequence-candidate',version:3,workflow:next.pack,inferred,manualCandidate:{id:manualCandidateContext.candidateId,name:manualCandidateContext.engineName,evidenceUrl:manualCandidateContext.evidenceUrl,officialUrl:manualCandidateContext.targetUrl,formalExecutorEligible:false},productionImport:false,status:'pending-review'}:next.pack;const blob=new Blob([JSON.stringify(artifact,null,2)],{type:'application/json'});if(blob.size>ResourceAdaptive.WORKFLOW_LIMIT)throw Error('统一行为链规则包超限');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=JingSouExportNames.filename(manualCandidateContext?'人工候选八步观察记录':'网站八步行为链规则-V'+next.pack.version,chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);say('已导出带完整录制证据的行为链规则包；正式导入仍须重新核验。');});
if($('reviewWorkflow'))$('reviewWorkflow').onclick=()=>run(async()=>showWorkflow(currentWorkflow()));
if($('exportWorkflow'))$('exportWorkflow').onclick=()=>run(async()=>{const review=currentWorkflow();showWorkflow(review);const pack=manualCandidateContext?{...review.pack,manualCandidate:{id:manualCandidateContext.candidateId,name:manualCandidateContext.engineName,evidenceUrl:manualCandidateContext.evidenceUrl,officialUrl:manualCandidateContext.targetUrl,formalExecutorEligible:false},productionImport:false,status:'pending-review'}:review.pack;const blob=new Blob([JSON.stringify(pack,null,2)],{type:'application/json'});if(blob.size>ResourceAdaptive.WORKFLOW_LIMIT)throw Error('行为链规则包超限');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=JingSouExportNames.filename(manualCandidateContext?'人工候选工作流观察':'网站八步行为链规则',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);say('已请求导出行为链规则包；不自动执行或部署。');});
if($('importWorkflowDraft'))$('importWorkflowDraft').onchange=()=>{
 const input=$('importWorkflowDraft'),file=input.files?.[0];
 input.value='';
 if(!file)return;
 return run(async()=>{
  assertManualCandidateAutomationAllowed('导入外部自动执行规则草稿');
  if(!target)throw Error('请先绑定规则所属网站');
  if(workflowBefore)throw Error('请先完成或取消待配对观察');
  const bound=target,editor=$('workflowJson'),prior=editor.value,A=ResourceAdaptive;
  if(file.size>A.WORKFLOW_LIMIT)throw Error('行为链规则包超限');
  const review=A.parseWorkflowForReview(await file.text());
  const {site,mode,rule}=review.pack;
  if(site!==bound.origin)throw Error('规则来源与当前绑定网站不一致');
  if(rule)ResourceCollector.validateSelectors(rule,document);
  const {heads}=await A.workflowHistory(chrome.storage.local,site);
  if(target!==bound||editor.value!==prior||workflowBefore)throw Error('工作台目标或草稿已变化，请重新选择文件');
  if((prior.trim()||review.legacyReview)&&!confirm(review.legacyReview?'旧版资料只作人工复核，原文件保留；载入待审草稿并重新确认八步？':'用导入文件替换编辑区里的草稿？已保存的修订会保留。'))return;
  editor.value=JSON.stringify(review.pack,null,2);
  workflowBase={site,mode,token:heads[mode]};
  if($('workflowProbeStatus'))$('workflowProbeStatus').textContent='';
  showWorkflow(review);
  $('workflowRevisionStatus').textContent='已打开外部草稿'+(heads[mode]?'，本地版本基准 r'+heads[mode].rev:'')+'。保存新修订后才可重新核验部署。';
  say('规则已载入编辑区。');
 });
};
// Reopen only the portable JSON, never the live controls, document, or upload state.
async function refreshWorkflowHistory(){
 if(!target)throw Error('请先绑定网站');const site=target.origin,A=ResourceAdaptive,data=await A.workflowHistory(chrome.storage.local,site),list=$('workflowHistory');if(target?.origin!==site)throw Error('目标已变化');list.replaceChildren(new Option('请选择已保存修订',''));for(const row of [...data.rows].reverse()){
  const option=new Option('r'+row.rev+' · '+(row.pack.mode==='keyword'?'关键词':'以图搜图')+' · '+new Date(row.at).toLocaleString(),String(row.rev));
  option.dataset.site=site;
  option.dataset.savedAt=String(row.at);
  list.append(option);
 }$('workflowRevisionStatus').textContent='本网站 '+data.rows.length+' 个草稿修订；读取不会恢复执行权限。';return data;
}
if($('refreshWorkflowHistory'))$('refreshWorkflowHistory').onclick=()=>run(refreshWorkflowHistory);
if($('loadWorkflowRevision'))$('loadWorkflowRevision').onclick=()=>run(async()=>{
 assertManualCandidateAutomationAllowed('加载自动工作流修订');
 if(!target)throw Error('请先绑定网站');const site=target.origin,selected=$('workflowHistory').value,data=await ResourceAdaptive.workflowHistory(chrome.storage.local,site),row=data.rows.find(x=>String(x.rev)===selected);if(!row||target?.origin!==site)throw Error('请选择本站修订');if(!confirm('读取 r'+row.rev+' 到 JSON 编辑区？不会恢复网页、上传或执行状态。旧版本须另存为新修订。'))return;
 const review=ResourceAdaptive.parseWorkflowForReview(JSON.stringify(row.pack));if(review.pack.rule)ResourceCollector.validateSelectors(review.pack.rule,document);workflowBefore=null;workflowBase={site,mode:row.pack.mode,token:data.heads[row.pack.mode]};$('workflowJson').value=JSON.stringify(review.pack,null,2);showWorkflow(review);$('workflowRevisionStatus').textContent='已读取 r'+row.rev+'，当前版本基准 r'+data.heads[row.pack.mode].rev+'；仅恢复 JSON 草稿。';say('已读取持久草稿；必须重新核验真实页面。');
});
if($('saveWorkflowRevision'))$('saveWorkflowRevision').onclick=()=>run(async()=>{
 assertManualCandidateAutomationAllowed('保存自动工作流修订');
 const review=currentWorkflow(),site=review.pack.site,mode=review.pack.mode,text=$('workflowJson').value,base=workflowExpectedRevision(workflowBase,site,mode);if(!confirm('将当前 JSON 草稿另存为本站新修订？不保存实时控件、上传状态或执行许可。'))return;
 const r=await ResourceAdaptive.saveWorkflowRevision(chrome.storage.local,navigator.locks,text,base,site,async()=>target?.origin===site&&$('workflowJson').value===text);workflowBase={site,mode,token:r.token};await refreshWorkflowHistory();$('workflowHistory').value=String(r.rev);$('workflowRevisionStatus').textContent=(r.status==='saved'?'已保存并回读 ':'未变化 ' )+'r'+r.rev+'；仅草稿，不自动部署。';say('持久化修订已确认。');
});
$('pagePredecessor').onchange=()=>{if($('workflowProbeStatus'))$('workflowProbeStatus').textContent='';if(!$('pagePredecessor').value)$('pageTransition').value='start';else if($('pageTransition').value==='start')$('pageTransition').value='manual-navigation';};
$('recordPageNode').onclick=()=>run(async()=>{if(!target||!chrome.storage.session)throw Error('多页面行为链存储不可用');if(!await chrome.permissions.request({origins:[target.origin+'/*']}))throw Error('未授权');const role=$('pageType').value;if(!['home','search','detail','upload','category'].includes(role))throw Error('请先选择明确的页面类型');const C=ResourceCollector,observed=await read(C.observePageRevision,[target.url,C.PAGE_FEATURE_GROUPS]),boundDoc=doc,tabId=target.id,url=target.url,origin=target.origin,features=labels().features,rows=C.pageChainList((await chrome.storage.session.get(C.LEARN_PAGE_CHAIN_KEY))[C.LEARN_PAGE_CHAIN_KEY]),parentId=$('pagePredecessor').value,previous=parentId?rows.find(x=>x.id===parentId&&x.origin===origin):null;if(parentId&&!previous)throw Error('所选前序页面已失效，请刷新行为链');let transition=$('pageTransition').value;if(!previous&&transition!=='start')throw Error('新行为链必须选择“新行为链起点”');if(previous&&transition==='start')throw Error('已选择前序页面，请选择对应页面关系');const row={id:crypto.randomUUID(),at:Date.now(),tabId,origin,urlHash:await C.draftUrlHash(url),revisionHash:observed.revisionHash,role,features,nodeCount:observed.nodes,truncated:observed.truncated,from:previous?.id||null,transition,transitionEvidenceVersion:1};const result=await C.storePageObservation(chrome.storage.session,navigator.locks,row,async()=>{const again=await read(C.observePageRevision,[url,C.PAGE_FEATURE_GROUPS]);return target?.id===tabId&&target.url===url&&doc===boundDoc&&again.revisionHash===observed.revisionHash;});await refreshPageChain();say((result.status==='saved'?'已记录页面节点 ':'已记录 ')+result.total+'/24；仅为人工观察链，不是可执行规则。');});
function showMarkers(){ $('markerEvidence').textContent=[...markers].map(([kind,r])=>kind+' · '+r.status+' · '+r.selector+(r.triggerSelector?' · 由可见触发器关联：'+r.triggerSelector:'')).join('\n'); }
$('markerKind').onchange=controls;
$('markFeature').onclick=()=>run(async()=>{const kind=$('markerKind').value;if(!await chrome.permissions.request({origins:[target.origin+'/*']}))throw Error('未授权');await read(()=>location.href,[]);const token=crypto.randomUUID();await chrome.tabs.update(target.id,{active:true});const r=await read(ResourceCollector.markPageFeature,[target.url,kind,token]);if(r?.status!=='selected'||typeof r.selector!=='string'||r.selector.length>512)throw Error('未取得点选证据：'+(r?.status||'unknown'));document.createDocumentFragment().querySelector(r.selector);if(kind==='image'&&$('workflowImageStatus'))$('workflowImageStatus').textContent='';markers.set(kind,{token,selector:r.selector,triggerSelector:typeof r.triggerSelector==='string'?r.triggerSelector:null,status:'待复核',doc});showMarkers();say(kind==='upload'&&r.triggerSelector?'已将可见上传按钮关联到真实文件控件；仍需复核。':'已取得临时点选结构；未执行控件，未认证。');});
$('verifyMarkers').onclick=()=>run(async()=>{for(const [kind,r] of markers){r.status='待复核';}showMarkers();for(const [kind,r] of markers){try{const result=await read(ResourceCollector.markPageFeature,[target.url,kind,r.token,'verify']);r.status=doc===r.doc&&result?.status==='current'&&result.selector===r.selector?'结构一致（未认证）':'已失效';}catch{r.status='已失效';}}showMarkers();say('点选结构复核完成；仅结构证据，不代表结果归属或正式规则。');});

// Session-only trial actions reuse the live marker identity and document fence.
async function liveMarker(kind,mode){const r=markers.get(kind);if(!target||!r||!doc||r.doc!==doc)throw Error('请先点选当前文档的对应控件');const x=await read(ResourceCollector.markPageFeature,[target.url,kind,r.token,mode]);return {r,x};}
if($('trialWorkflowTrigger'))$('trialWorkflowTrigger').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动点击网站搜索或弹窗控件');if(!markers.has('trigger'))throw Error('请先点选弹窗/展开按钮');if(!confirm('在当前网站实际点击一次刚点选的弹窗/展开按钮？网站可能执行其他操作，不自动重试。'))return;const r=markers.get('trigger');if(!doc||r.doc!==doc)throw Error('控件文档已变化');await JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'learner:trigger:'+target.id,async()=>{await chrome.tabs.update(target.id,{active:true});markers.delete('trigger');showMarkers();invalidate();let x;try{x=await read(ResourceCollector.markPageFeature,[target.url,'trigger',r.token,'click-trigger']);}catch{throw Error('点击回执不确定，请人工核对，不自动重试');}if(x?.status!=='click-dispatched')throw Error('未确认点击：'+(x?.status||'unknown'));say('按钮点击已交接；请核对弹窗并记录操作后节点，不代表搜索成功。');},{wait:false});});
if($('useMarkedUpload'))$('useMarkedUpload').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('生成自动上传控件规则');const {r,x}=await liveMarker('upload','verify');if(x?.status!=='current'||x.selector!==r.selector||!x.associationEvidence||typeof x.associationEvidence.triggerStructure!=='string'||typeof x.associationEvidence.inputStructure!=='string')throw Error('上传控件已失效');const evidence=x.associationEvidence;uploadMarker={...r,associationEvidence:{...evidence,triggerStructureHash:await digestHex(evidence.triggerStructure),inputStructureHash:await digestHex(evidence.inputStructure)}};$('uploadSelector').value=r.selector;uploadObservation=null;const advanced=$('learnerAdvancedTools');if(advanced)advanced.open=true;const productization=$('learnedUploadProductization');if(productization){productization.hidden=false;productization.open=true;}say('已引用当前点选上传控件；上传规则试运行面板已展开，仍须选择测试图并明确确认交接。');});
if($('inspectMarkedImage'))$('inspectMarkedImage').onclick=()=>run(async()=>{const out=$('workflowImageStatus');out.textContent='';const {x}=await liveMarker('image','image-read');const Q=JingSouGalleryQuality;if(x?.status!=='image-observed'||!Q.publicHttpsUrl(x.url)||!Number.isSafeInteger(x.width)||!Number.isSafeInteger(x.height)||x.width<=0||x.height<=0)throw Error('没有可用的已加载 HTTPS 图片');const result=Q.classify({url:x.url,width:x.width,height:x.height});out.textContent=JSON.stringify({url:x.url,width:x.width,height:x.height,quality:result.status,originalVerified:false},null,2);say('已读取当前图片候选及自然尺寸；未证明原图身份，不写入规则或图库。');});

if($('exportMarkedImage'))$('exportMarkedImage').onclick=()=>run(async()=>{if(!confirm('将当前详情页和图片的公开地址、观察尺寸保存为本地 JSON？仅供图库人工比对，不认证原图；请勿分享私人地址。'))return;const {x}=await liveMarker('image','image-read'),pack=JingSouGalleryQuality.learnerImageEvidence(target.url,x),blob=new Blob([JSON.stringify(pack,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=JingSouExportNames.filename('学习器图片观察证据',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);say('已导出图片观察证据；请在对应正式图库选中一张同来源图片后导入核验。');});

function applyDraft(d){if($('uploadFlow'))$('uploadFlow').value='';clearMarkers();resetCandidates();clearForms();uploadTrials.length=0;$('uploadSelector').value='';$('uploadFile').value='';$('uploadStatus').textContent='';$('pageEvidence').textContent='';setLabels(d.labels);for(const f of fields)$(f).value=d.rule?.[f]||'';originalRule=d.rule;}
async function pausedContext(){if(!target)throw Error('先确认目标');const C=ResourceCollector,hash=await C.draftUrlHash(target.url),rows=C.pausedDraftList((await chrome.storage.local.get(C.LEARN_PAUSED_KEY))[C.LEARN_PAUSED_KEY]),old=rows.find(x=>x.urlHash===hash)||null;if(old&&old.origin!==target.origin)throw Error('持久草稿网站身份不符');return {C,hash,old};}
$('savePausedDraft').onclick=()=>run(async()=>{const {C,hash,old}=await pausedContext(),chosen=labels(),r=fields.some(f=>$(f).value.trim())?rule():null,entry=C.pausedLearnerDraft({at:Date.now(),origin:target.origin,urlHash:hash,labels:chosen,rule:r});if(!confirm('将人工标签和结构候选保存到本机（30天有效）？不会保存网页结果或执行资格。'+(old?'将替换此网址现有草稿。':'')))return;await read(()=>location.href,[]);const bound=doc,id=target.id;await C.updatePausedDraft(chrome.storage.local,navigator.locks,hash,old,entry,async()=>{await read(()=>location.href,[]);return doc===bound&&target.id===id&&JSON.stringify(labels())===JSON.stringify(chosen)&&JSON.stringify(fields.some(f=>$(f).value.trim())?rule():null)===JSON.stringify(r);});say('持久暂停草稿已保存并回读；恢复必须重新绑定和核验。');});
$('resumePausedDraft').onclick=()=>run(async()=>{const {C,hash,old}=await pausedContext();if(!old)throw Error('未找到当前网址的有效持久草稿');if(old.rule)C.validateSelectors(old.rule,document);if(!confirm('恢复当前网址的人工标签和候选规则？将清除当前临时核验与上传状态，不自动执行。'))return;if(!navigator.locks?.request)throw Error('持久草稿锁不可用');await navigator.locks.request(C.LEARN_PAUSED_KEY,async()=>{await read(()=>location.href,[]);const current=C.pausedDraftList((await chrome.storage.local.get(C.LEARN_PAUSED_KEY))[C.LEARN_PAUSED_KEY]).find(x=>x.urlHash===hash);if(JSON.stringify(current)!==JSON.stringify(old))throw Error('持久草稿已变化，请重新读取');await read(()=>location.href,[]);applyDraft(old);});say('持久暂停草稿已恢复；新文档须重新采样，不恢复认证。');});
$('deletePausedDraft').onclick=()=>run(async()=>{const {C,hash,old}=await pausedContext();if(!confirm('仅删除此网址的持久草稿？不修改正式规则、经验库或会话草稿。'))return;await C.updatePausedDraft(chrome.storage.local,navigator.locks,hash,old,null,async()=>{const live=safe(await chrome.tabs.get(target.id));return !!live&&live.id===target.id&&live.url===target.url&&await C.draftUrlHash(live.url)===hash;});say('当前网址持久草稿删除已回读。');});
$('saveLearnerDraft').onclick=()=>run(async()=>{if(!target||!chrome.storage.session)throw Error('会话草稿不可用');const chosen=labels(),r=fields.some(f=>$(f).value.trim())?rule():null;if(!confirm('保存本标签标记和候选选择器？不会保存页面链接、结果或上传状态。已有本标签草稿将被替换。'))return;await read(()=>location.href,[]);const savedDoc=doc,hash=await ResourceCollector.draftUrlHash(target.url),tabId=target.id;
 await ResourceCollector.storeLearnerDraft(chrome.storage.session,navigator.locks,{at:Date.now(),tabId,documentId:savedDoc,urlHash:hash,labels:chosen,rule:r},async()=>{await read(()=>location.href,[]);return doc===savedDoc&&target.id===tabId;});say('本标签会话草稿已保存并回读；未保存认证或执行状态。');});
$('resumeLearnerDraft').onclick=()=>run(async()=>{if(!target||!chrome.storage.session)throw Error('会话草稿不可用');const C=ResourceCollector,raw=(await chrome.storage.session.get(C.LEARN_DRAFT_KEY))[C.LEARN_DRAFT_KEY],d=C.draftList(raw).find(x=>x.tabId===target.id);if(!d||d.urlHash!==await C.draftUrlHash(target.url))throw Error('未找到当前网址的有效草稿');if(d.rule)C.validateSelectors(d.rule,document);if(!confirm('恢复候选草稿并清除当前临时核验状态？必须重新采样。'))return;if(!await chrome.permissions.contains({origins:[target.origin+'/*']}))throw Error('未授权目标网站');const receipt=await C.executeBound(chrome,target.id,target.url,()=>location.href,[],{documentId:d.documentId,beforeAction:()=>chrome.permissions.contains({origins:[target.origin+'/*']})});if(receipt.documentId!==d.documentId||receipt.result!==target.url)throw Error('草稿文档已变化');doc=receipt.documentId;applyDraft(d);say('草稿已恢复；须重新扫描或核验当前规则，不能恢复上传或认证。');});
$('deleteLearnerDraft').onclick=()=>run(async()=>{if(!target||!chrome.storage.session||!navigator.locks?.request)throw Error('会话草稿不可用');if(!confirm('仅清除当前标签的会话草稿？不修改正式规则或经验库。'))return;const C=ResourceCollector,k=C.LEARN_DRAFT_KEY;await navigator.locks.request(k,async()=>{const prior=C.draftList((await chrome.storage.session.get(k))[k]),next=prior.filter(x=>x.tabId!==target.id);if(next.length===prior.length)return;await chrome.storage.session.set({[k]:next});if(JSON.stringify(C.draftList((await chrome.storage.session.get(k))[k]))!==JSON.stringify(next))throw Error('草稿清除未确认');});say('本标签草稿已清除；正式规则未修改。');});
$('refreshTabs').onclick=()=>run(refresh);$('bind').onclick=()=>run(bind);$('discover').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动发现结果采集结构');resetCandidates();if(!target)throw Error('先确认目标');const granted=await chrome.permissions.request({origins:[target.origin+'/*']});if(!granted)throw Error('未授权');await showCandidates(await read(ResourceCollector.discover,[target.url]));});
$('pick').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('提取并应用结果采集规则');const c=candidates[Number($('candidates').value)];if(!c)throw Error('候选不存在');originalRule=ResourceCollector.rule(c.rule);for(const f of fields)$(f).value=originalRule[f]||'';await check(rule());});for(const f of fields)$(f).oninput=invalidate;$('sample').onclick=()=>run(()=>{assertManualCandidateAutomationAllowed('采样并提取搜索结果');return check(rule());});$('pickFieldAction').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动提取结果字段选择器');if(!target||!originalRule)throw Error('先选择候选');const field=$('pickField').value,r=rule();if(r.scopedRoot)throw Error('嵌套字段请重新提炼或直接编辑根路径');if(!['title','link','cover'].includes(field))throw Error('无效字段');await chrome.tabs.update(target.id,{active:true});const result=await read(ResourceCollector.pickCandidate,[target.url,[r.card],30000,field]);if(result?.status!=='selected'||typeof result.selector!=='string'||result.selector.length>512)throw Error('未选定字段');document.createDocumentFragment().querySelector(result.selector);$(field).value=result.selector;await check(rule());});
$('saveExperience').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('保存可复用的自动采集经验');if(!checked||checked.doc!==doc||!originalRule)throw Error('规则未核验');const decision=$('experienceDecision').value,reason=$('experienceReason').value;if(!confirm('保存当前网页计数、规则及人工判定？不保存采样标题、链接或图片。'))return;const snapshot=checked,upload=uploadObservation;await check(snapshot.rule);if(doc!==snapshot.doc)throw Error('目标文档变化');const r=checked.rule,candidate=decision==='corrected'?originalRule:r;const observation={at:Date.now(),rows:checked.rows,unique:checked.unique,covered:checked.covered,reason};if(upload?.status&&upload.doc===doc&&JSON.stringify(upload.rule)===JSON.stringify(r)&&upload.selector===$('uploadSelector').value.trim()){observation.controls=[{kind:'upload',selector:upload.selector,verified:true}];observation.upload={selector:upload.selector,baseline:upload.before.size,status:upload.status,added:upload.added};}await read(()=>location.href,[]);const db=await ResourceAdaptive.record(chrome.storage.local,navigator.locks,{site:target.origin,candidate,rule:r,decision,observation});if(decision==='rejected')recordUploadTrial(0);say('本地经验已保存并回读：'+db.entries.length+' 条；未部署正式规则。');});
$('export').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('导出正式规则草稿');if(!checked||checked.unique<2)throw Error('样本不足');await check(checked.rule);if(checked.unique<2)throw Error('当前样本不足');const data=ResourceAdaptive.makeDraftPack(target.origin,checked.rule),blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=JingSouExportNames.filename('网站学习规则草稿-Recovery',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);say('已请求导出，仍需正式双样本核验。');});
$('handoff').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('交接正式采集规则');if(!checked||checked.unique<2)throw Error('样本不足');await check(checked.rule);if(checked.unique<2||!chrome.storage.session||!navigator.locks?.request)throw Error('样本不足或不支持临时交接');if(!confirm('发送当前同源草稿到资源工作台？不会直接保存正式规则。'))return;const key=ResourceAdaptive.HANDOFF_KEY,token=crypto.randomUUID(),pack=ResourceAdaptive.makeDraftPack(target.origin,checked.rule),data={token,at:Date.now(),pack};await ResourceAdaptive.storeHandoff(chrome.storage.session,navigator.locks,data,async()=>{await read(()=>location.href,[]);return !!checked&&checked.doc===doc;});await chrome.tabs.create({url:chrome.runtime.getURL('resource/hub.html')+'?handoff='+encodeURIComponent(token)});say('临时草稿已发送，请在同源站点主动接收并双页面核验。');});
$('ackUploadIntent').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('清除上传待核对记录');if(!target)throw Error('先确认目标');const C=ResourceCollector,origin=target.origin,old=await C.readUploadIntent(chrome.storage.local,origin);if(!old){$('uploadStatus').textContent='当前网站没有待核对上传。';return;}if(!confirm('请先人工确认网站是否已接收此前测试图片。清除待核对记录不会撤销已发生的上传，也不会自动重试。确认已核对？'))return;await C.acknowledgeLearnerUploadIntent(chrome.storage.local,navigator.locks,origin,old.token);$('uploadStatus').textContent='已人工核对并清除待核对记录；不代表上传成功。';});
$('uploadFile').onchange=controls;$('uploadSelector').oninput=()=>{uploadDraftReceipt=null;uploadMarker=null;uploadObservation=null;controls();};if($('uploadFlow'))$('uploadFlow').oninput=()=>{uploadDraftReceipt=null;uploadMarker=null;uploadObservation=null;controls();};
$('testUpload').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动上传测试图片');if($('scopedRoot')?.value.trim()&&!currentUploadFlow()?.navigation)throw Error('嵌套图片结果须绑定明确同源独立结果页');if(await ResourceCollector.readUploadIntent(chrome.storage.local,target.origin))throw Error('该网站存在未核对上传，请先人工核对');const file=$('uploadFile').files[0],selector=$('uploadSelector').value.trim(),r=rule(),flow=currentUploadFlow(),boundMarker=flow?null:uploadMarker;if(boundMarker&&(boundMarker.doc!==doc||boundMarker.selector!==selector))throw Error('点选上传身份已变化');if(!file||file.size>2*1024*1024||file.size<8||!['image/png','image/jpeg'].includes(file.type)||!selector||selector.length>512)throw Error('测试图或选择器无效');document.createDocumentFragment().querySelector(selector);const head=new Uint8Array(await file.slice(0,8).arrayBuffer());if(file.type==='image/png'&&![137,80,78,71,13,10,26,10].every((v,i)=>head[i]===v)||file.type==='image/jpeg'&&!(head[0]===255&&head[1]===216&&head[2]===255))throw Error('文件头与格式不符');if(!confirm('将选定的非敏感测试图片实际交给 '+target.origin+' 的唯一文件控件？可能由网站自动上传，不自动重试。'))return;const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('测试图读取失败'));reader.readAsDataURL(file);});$('uploadFile').value='';uploadObservation=null;const locks=navigator.locks;if(!locks?.request)throw Error('共享网络锁不可用');await JingSouNetworkAdmission.run(chrome.storage.local,locks,'learner:'+target.id,async()=>{const before=flow?.navigation?[]:await read(ResourceCollector.extract,[target.url,r]);if(flow?.navigation)await read(()=>location.href,[]);if(!Array.isArray(before))throw Error('基线读取失败');if(flow){originalRule=r;checked={rule:r,rows:before.length,unique:new Set(before.map(x=>x.url)).size,covered:before.filter(x=>!!x.cover).length,doc};}else if(checked?.doc!==doc)throw Error('采样文档已变化');await recordUploadTrial(0);uploadObservation={doc,rule:r,selector,before:new Set(before.map(x=>x.url)),...(flow?{flow:true}:{})};$('uploadStatus').textContent='已开始交接；若结果不确定请勿重传。';try{const receipt=await ResourceCollector.withLearnerUploadIntent(chrome.storage.local,locks,target.origin,()=>flow?ResourceCollector.executeUploadFlow(chrome,target.id,target.url,selector,data,flow,{documentId:doc}):ResourceCollector.executeUploadBound(chrome,target.id,target.url,selector,data,{documentId:doc,markerToken:boundMarker?.token||null}));if(flow?.navigation){const current=safe(await chrome.tabs.get(target.id));if(!current||current.url!==flow.navigation.resultUrl||receipt.resultUrl!==current.url)throw Error('跨文档上传结果页不符');uploadObservation.entryUrl=target.url;target=current;clearMarkers();$('uploadSelector').value=selector;}doc=receipt.documentId;uploadObservation.doc=doc;uploadObservation.status=receipt.status;if(flow){const rows=await read(ResourceCollector.extract,[target.url,flow.resultRule],flow.resultRule.coverOrigins||[]),stable=new Set(receipt.stableUrls||[]),covers=new Map(receipt.stableCovers||[]),matched=new Set(rows.filter(x=>!flow.resultRule.cover||covers.get(x.url)===x.cover).map(x=>x.url).filter(x=>stable.has(x)));if(matched.size<2)throw Error('试运行结果复读失败');checked={rule:r,rows:rows.length,unique:new Set(rows.map(x=>x.url)).size,covered:rows.filter(x=>!!x.cover).length,doc};uploadObservation.added=matched.size;uploadObservation.stableUrls=[...matched];if(flow.resultRule.cover)uploadObservation.stableCovers=receipt.stableCovers;await recordUploadTrial(matched.size);$('uploadStatus').textContent='复杂上传执行完成，双读确认新增 '+receipt.added+' 条；仍须人工核对待核对记录。';return;}}catch(error){uploadObservation=null;throw error;}uploadObservation.added=null;$('uploadStatus').textContent='文件事件已交接；不是网站接收证明。可手动检查新增结果，人工核对后清除待核对记录。';},{wait:false});});
$('checkUpload').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动提取并核验搜索结果');const obs=uploadObservation;if(!obs?.status||obs.flow||obs.doc!==doc||JSON.stringify(obs.rule)!==JSON.stringify(rule()))throw Error('观察上下文已变化');const rows=await read(ResourceCollector.extract,[target.url,obs.rule]);if(!Array.isArray(rows))throw Error('结果观察无效');const added=new Set(rows.map(x=>x.url).filter(x=>!obs.before.has(x))).size;obs.status=added?'new-results-observed':'no-new-results';obs.added=added;await recordUploadTrial(added);$('uploadStatus').textContent='新增不同资源 '+added+' 条；不等于上传成功认证，不自动重试。';});
$('registerUpload').onclick=()=>run(async()=>{
 if(manualCandidateContext&&!manualCandidateContext.formalExecutorEligible)throw Error('该官方候选当前仅允许人工交接；不得试上传、自动采集或注册正式执行器。');
 if(!promotionReady())throw Error('须在同一稳定入口的两个独立文档分别试上传并观察至少两条新增不同结果');
 const name=$('uploadEngineName').value.trim(),url=uploadObservation?.entryUrl||target.url,selector=$('uploadSelector').value.trim(),boundDoc=doc,key=uploadTrialKey(),uploadFlow=currentUploadFlow(),association=uploadAssociation(),samples=uploadTrials.filter(t=>t.key===key).slice(-2).map(t=>t.sample),upgradeExpected=await jingsouLegacyUploadUpgradeTarget((await chrome.storage.local.get('customEngines')).customEngines??[],url,selector),engineId=upgradeExpected?.id||'custom-'+crypto.randomUUID(),uploadRule=await jingsouBuildLearnedUploadRule({site:new URL(url).origin,triggerSelector:association.triggerSelector,inputSelector:selector,samples,revision:upgradeExpected?.revision||1});
 if(!name||name.length>100)throw Error('请输入自定义搜图网站名称');
 const workflowCandidate=$('workflowJson')?.value.trim()?currentWorkflow():null,bindWorkflow=workflowCandidate?.pack.mode==='image'&&workflowCandidate.pack.version>=7;
 const workflowSite=new URL(url).origin,promotion={site:workflowSite,doc:boundDoc,key,text:$('workflowJson')?.value||''};
 const promotionCurrent=()=>workflowPromotionCurrent(promotion,{site:target?.origin,doc,key:uploadTrialKey(),text:$('workflowJson')?.value||'',ready:promotionReady()});
 const expectedWorkflowRevision=workflowExpectedRevision(workflowBase,workflowSite,'image');
 if(bindWorkflow&&!uploadFlow?.resultRule)throw Error('要绑定八步图片行为链，必须先完成正式结果采集规则与上传流程');
 if(bindWorkflow&&JSON.stringify(ResourceCollector.rule(uploadFlow.resultRule))!==JSON.stringify(ResourceCollector.rule(workflowCandidate.pack.rule)))throw Error('八步行为链的采集规则与上传执行器结果规则不一致，请先统一规则');
 if(!confirm(upgradeExpected?'重新核验并升级原有历史上传引擎？保留原引擎 ID、分组和选择关系，不新增引擎。旧规则保留；复杂流程须按原结构重新核验。':'将 '+url+' 的已观察控件加入现有自定义搜图列表？仅在主动选择该引擎时使用。若当前已有 V7 图片行为链，将先升级为绑定上传规则的 V8 修订。'))return;
 await ResourceAdaptive.withCandidateReview(chrome.storage.local,navigator.locks,url,rule(),async()=>{
  let workflowSource=null,workflowText=null;
  if(!promotionCurrent())throw Error('登记前目标、上传试验或草稿已变化');
  if(bindWorkflow){
   const uploadRuleRef={engineId,ruleId:uploadRule.ruleId,revision:uploadRule.revision,sha256:uploadRule.sha256},bound=ResourceAdaptive.workflowDraft({...workflowCandidate.pack,version:8,formReplay:null,uploadRuleRef});
   if(!bound.imageExecutionCandidate)throw Error('八步图片行为链尚有阻断：'+bound.reasons.join('；'));
   workflowText=JSON.stringify(bound.pack,null,2);
   const saved=await ResourceAdaptive.saveWorkflowRevision(chrome.storage.local,navigator.locks,workflowText,expectedWorkflowRevision,workflowSite,promotionCurrent);
   if(!promotionCurrent())throw Error('草稿修订已保存，但现场已变化；未登记引擎，请重新读取修订并核验');
   workflowSource=saved.token;workflowBase={site:workflowSite,mode:'image',token:saved.token};
   $('workflowJson').value=workflowText;promotion.text=workflowText;showWorkflow(bound);
  }
  return jingsouRegisterLearnedUpload(chrome.storage.local,navigator.locks,{name,url,selector,id:engineId,uploadRule,upgradeExpected,...(workflowSource?{workflowSource}:{}),...(uploadFlow?{uploadFlow}:{}),verify:async()=>{
   if(!promotionCurrent())return false;
   if(workflowSource)await ResourceAdaptive.workflowExecutionFence(chrome.storage.local,workflowText,workflowSource);
   if(uploadFlow?.resultRule.coverOrigins&&!await chrome.permissions.contains({origins:uploadFlow.resultRule.coverOrigins.map(o=>o+'/*')}))return false;
   const rows=await read(ResourceCollector.extract,[target.url,uploadFlow?.resultRule||rule()],uploadFlow?.resultRule.coverOrigins||[]),covers=new Map(uploadObservation.stableCovers||[]);
   if(doc!==boundDoc||!Array.isArray(rows)||rows.length>200||new Set(rows.filter(x=>!uploadFlow?.resultRule.cover||covers.get(x.url)===x.cover).map(x=>x.url).filter(x=>uploadFlow?uploadObservation.stableUrls?.includes(x):!uploadObservation.before.has(x))).size<2)return false;
   await read(()=>location.href,[],uploadFlow?.resultRule.coverOrigins||[]);
   if(!promotionCurrent())return false;
   if(workflowSource)await ResourceAdaptive.workflowExecutionFence(chrome.storage.local,workflowText,workflowSource);
   return promotionCurrent();
  }});
 });
 await refreshEngineRegistrationState();
 $('uploadStatus').textContent=bindWorkflow?'已登记并绑定 V8 八步图片行为链与当前上传规则；正式运行仍逐次核验规则身份、回执和页面状态。':'已登记为兼容旧版上传规则；尚未绑定 V8 八步行为链，仍需继续完成统一学习交接。';
});
if($('startScopedLearning')){
 const scopedPause=$('pauseScopedLearning');
 const syncScopedPause=()=>{if(scopedPause){scopedPause.disabled=!scopedLearning||scopedLearning.snapshot().state!=='recording';scopedPause.textContent=scopedLearning?.snapshot().paused?'继续录制':'暂停录制';}};
 const finishScoped=(session,receipt,error=null)=>{
  if(scopedLearning!==session)return;
  if(receipt){scopedTrace=receipt.trace;scopedHistory=receipt.history||[];scopedReview=receipt.trace.state==='stopped'&&!receipt.storageError?{session,trace:scopedTrace}:null;$('scopedLearningStatus').textContent=JSON.stringify(receipt,null,2);}
  else {scopedReview=null;$('scopedLearningStatus').textContent='记录结束未确认：'+String(error?.message||error||'无结束回执')+'；请恢复最近检查点核对。';}
  scopedLearning=null;syncScopedPause();controls();
 };
 const watchScoped=session=>{scopedReview=null;scopedLearning=session;syncScopedPause();session.completion.then(receipt=>finishScoped(session,receipt),error=>finishScoped(session,null,error));};
 if(scopedPause)scopedPause.onclick=async()=>{const session=scopedLearning;if(!session||scopedPause.disabled)return;scopedPause.disabled=true;try{const receipt=await session.setPaused(!session.snapshot().paused);if(scopedLearning!==session)return;$('scopedLearningStatus').textContent=receipt.paused?'所有当前授权文档已暂停；暂停期间不接纳新标签。':'当前授权文档已继续录制；暂停前后证据不能合并为因果链。';}catch(e){if(scopedLearning===session)$('scopedLearningStatus').textContent='状态未确认：'+e.message+'；请核对录制状态。';}finally{if(scopedLearning===session)syncScopedPause();}};
 $('startScopedLearning').onclick=()=>run(async()=>{if(!target||actionTraceToken||actionChain)throw Error('先绑定目标并结束其他记录');const S=JingSouScopedLearning,allowed=S.origins($('scopedOrigins').value,target.origin),network=$('scopedNetwork').checked;if(!confirm('记录当前绑定标签和其打开的已授权子标签？不记录字段值或地址，不自动执行；新的记录替换最近检查点。'))return;if(!await chrome.permissions.request({permissions:['webNavigation',...(network?['webRequest']:[])],origins:allowed.map(o=>o+'/*')}))throw Error('未授权');scopedTrace=null;scopedHistory=[];const session=await S.start(chrome,ResourceCollector,{tab:target.id,allowed,network,locks:navigator.locks,id:crypto.randomUUID(),notify:message=>{$('scopedLearningStatus').textContent=message;syncScopedPause();}});watchScoped(session);if(session.snapshot().state==='recording')$('scopedLearningStatus').textContent='已开始授权范围实际记录；返回学习器暂停或结束。';await chrome.tabs.update(target.id,{active:true});});
 $('stopScopedLearning').onclick=async()=>{const session=scopedLearning;if(!session)return;try{finishScoped(session,await session.stop());}catch(e){finishScoped(session,null,e);}};
 if($('applyMarkerToScopedRecording'))$('applyMarkerToScopedRecording').onclick=()=>run(async()=>{
  const context=scopedReview,bound=target,documentId=doc,kind=$('markerKind').value,marker=markers.get(kind);
  const current=()=>scopedReview===context&&scopedTrace===context?.trace&&target===bound&&doc===documentId&&markers.get(kind)===marker&&!scopedLearning&&!actionChain;
  if(!context||!bound||!documentId||!marker||!current())throw Error('请绑定刚结束录制的原网页并重新点选');
  const receipt=await context.session.reviseMarker({tabId:bound.id,documentId,url:bound.url,kind,marker,current});
  if(!current())throw Error('当前页面已切换，请恢复最近检查点查看已保存的修订');
  scopedTrace=receipt.trace;scopedHistory=receipt.history||[];scopedReview={session:context.session,trace:scopedTrace};
  $('scopedLearningStatus').textContent=JSON.stringify(receipt,null,2);say('已补入文档 '+receipt.documentOrder+' 的只读标记；不改变原始录制或执行权限。');
 });
 $('restoreScopedLearning').onclick=()=>run(async()=>{const saved=(await chrome.storage.local.get(JingSouScopedLearning.KEY))[JingSouScopedLearning.KEY];if(!saved?.trace)throw Error('暂无检查点');scopedTrace={...saved.trace,deployable:false,liveVerified:false};scopedHistory=saved.history||[];$('scopedLearningStatus').textContent=JSON.stringify(scopedTrace,null,2);});
 $('deleteScopedLearning').onclick=()=>run(async()=>{if(!confirm('删除本机最近的多范围学习记录？'))return;await navigator.locks.request(JingSouScopedLearning.KEY,async()=>{await chrome.storage.local.remove(JingSouScopedLearning.KEY);if((await chrome.storage.local.get(JingSouScopedLearning.KEY))[JingSouScopedLearning.KEY]!==undefined)throw Error('删除未确认');});scopedTrace=null;scopedHistory=[];$('scopedLearningStatus').textContent='本机最近检查点已删除。';});
 $('compileScopedLearning').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('编译多范围自动执行草稿');if(!scopedTrace||!target)throw Error('先绑定网站并读取实际记录');const rows=JingSouScopedLearning.compileSupported(scopedTrace,ResourceAdaptive).filter(x=>x.site===target.origin);if(rows.length!==1)throw Error('当前网站没有唯一、完整且受现有执行器支持的单文档子流程');const row=rows[0];if(row.collectionDrafts.length>1)throw Error('存在多个采集结构，不自动选择');if(!confirm('仅将受支持的单文档子流程填入原有规则编辑器，仍须试运行并验证；其他范围操作不自动编译。'))return;if(row.collectionDrafts.length===1){const r=ResourceCollector.validateSelectors(ResourceCollector.rule(row.collectionDrafts[0].rule),document);invalidate();originalRule=r;for(const f of fields)$(f).value=r[f]||'';}if(row.uploadDraft?.editable){$('uploadSelector').value=row.uploadDraft.selector;$('uploadFlow').value=JSON.stringify(row.uploadDraft.plan,null,2);uploadObservation=null;uploadTrials.length=0;} $('scopedLearningStatus').textContent=JSON.stringify(row,null,2);say('已交给原有规则草稿和核验路径；不是正式部署。');});
 const reviewControls=()=>{if(!target||!scopedTrace)throw Error('先绑定网页并读取实际记录');return JingSouScopedLearning.scopedReviewCandidates(scopedTrace,Number($('scopedDocumentOrder').value),target.origin);};
 if($('listScopedReviewControls'))$('listScopedReviewControls').onclick=()=>run(async()=>{
  const rows=reviewControls();$('scopedLearningStatus').textContent=JSON.stringify(rows,null,2);say('只列出所选历史文档的控件编号；人工标记仅供重新点选与复核。');
 });
 $('repairScopedControl').onclick=()=>run(async()=>{
  const bound=target,trace=scopedTrace,boundDoc=doc,order=Number($('scopedDocumentOrder').value),number=Number($('scopedEventNumber').value);
  const e=reviewControls().find(row=>row.number===number);
  if(!boundDoc||!e)throw Error('请绑定当前文档并选择有效控件编号');
  const current=()=>target===bound&&scopedTrace===trace&&doc===boundDoc&&Number($('scopedDocumentOrder').value)===order&&Number($('scopedEventNumber').value)===number;
  const r=await read(JingSouScopedLearning.resolveScopedSelector,[bound.url,e.selector,e.control,true]);
  if(!current())throw Error('目标文档或历史选择已变化');
  $('scopedLearningStatus').textContent=JSON.stringify({documentOrder:order,number,source:e.source,kind:e.kind,observed:e.selector,result:r,reviewOnly:true,requiresRevalidation:true},null,2);
  say(e.source==='marker'?'人工标记仅检查结构路径；须重新点选验证功能身份，未改变规则。':'已复核所选历史文档的控件结构；唯一修正仍须复验身份，未覆盖正式规则。');
 });
 if($('resumeScopedLearning'))$('resumeScopedLearning').onclick=()=>run(async()=>{if(!target||actionTraceToken||actionChain)throw Error('先绑定目标并结束其他记录');const S=JingSouScopedLearning,saved=(await chrome.storage.local.get(S.KEY))[S.KEY];if(!saved?.id||!saved.trace?.documents?.some(d=>d.site===target.origin))throw Error('当前网站没有对应的历史学习记录');const allowed=S.origins($('scopedOrigins').value,target.origin),network=$('scopedNetwork').checked;if(!confirm('重新授权当前网页，接续记录并保留旧会话边界？不会恢复旧令牌。'))return;if(!await chrome.permissions.request({permissions:['webNavigation',...(network?['webRequest']:[])],origins:allowed.map(o=>o+'/*')}))throw Error('未授权');const session=await S.start(chrome,ResourceCollector,{tab:target.id,allowed,network,locks:navigator.locks,id:crypto.randomUUID(),resumeId:saved.id,notify:message=>{$('scopedLearningStatus').textContent=message;syncScopedPause();}});watchScoped(session);if(session.snapshot().state==='recording')$('scopedLearningStatus').textContent='已重新绑定并接续记录；历史会话与本次记录分开。';await chrome.tabs.update(target.id,{active:true});});
 if($('useScopedCollection'))$('useScopedCollection').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动提取多范围搜索结果');if(!target||!scopedTrace)throw Error('先绑定网页并读取记录');const S=JingSouScopedLearning,plan=S.compileScopedPlan(scopedTrace,ResourceAdaptive),order=Number($('scopedDocumentOrder').value),d=plan.documents.find(x=>x.order===order);if(!d||d.frame!=='top'||d.site!==target.origin||d.collection.length!==1)throw Error('请选择同源顶层唯一采集规则；第三方框架仍只读复核');const candidate=ResourceCollector.validateSelectors(ResourceCollector.rule(d.collection[0].rule),document),before=await read(ResourceCollector.extract,[target.url,candidate]),bound=doc,after=await read(ResourceCollector.extract,[target.url,candidate]);if(!bound||doc!==bound||!Array.isArray(before)||new Set(before.map(x=>x.url)).size<2||JSON.stringify(before)!==JSON.stringify(after))throw Error('当前文档未得到稳定采集样本');if(!confirm('引用实际双读的采集草稿？正式部署仍需两个不同搜索样本。'))return;invalidate();originalRule=candidate;for(const f of fields)$(f).value=candidate[f]||'';await check(candidate);say('采集草稿已引用，可保存修订并交接正式双样本核验。');});
 if($('reviewScopedPlan'))$('reviewScopedPlan').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动复核多范围采集计划');if(!target||!scopedTrace)throw Error('先绑定网页、读取记录');const S=JingSouScopedLearning,plan=S.compileScopedPlan(scopedTrace,ResourceAdaptive),selected=plan.documents.filter(d=>d.order===Number($('scopedDocumentOrder').value));if(selected.length!==1)throw Error('请选择明确的历史文档序号');const review=await S.probeScopedPlan(chrome,{...plan,documents:selected},target.id,S.resolveScopedSelector,{extract:ResourceCollector.extract});$('scopedLearningStatus').textContent=JSON.stringify({plan,review},null,2);say('已运行当前范围只读核验；不自动提交或部署。');});
 if($('listScopedFrames'))$('listScopedFrames').onclick=()=>run(async()=>{const S=JingSouScopedLearning;if(!await chrome.permissions.contains({permissions:['webNavigation']}))throw Error('先授权导航观察');const rows=[];for(const t of (await chrome.tabs.query({})).slice(0,100)){if(!S.safePage(t.url)||!await chrome.permissions.contains({origins:[S.site(t.url)+'/*']}))continue;for(const f of (await chrome.webNavigation.getAllFrames({tabId:t.id})||[]).slice(0,64)){if(S.safePage(f.url)&&!f.errorOccurred&&(!f.documentLifecycle||f.documentLifecycle==='active')&&await chrome.permissions.contains({origins:[S.site(f.url)+'/*']}))rows.push({tabId:t.id,frameId:f.frameId,site:S.site(f.url)});if(rows.length>=128)break;}if(rows.length>=128)break;}$('scopedLearningStatus').textContent=JSON.stringify(rows,null,2);});
 if($('reviewScopedBindings'))$('reviewScopedBindings').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动复核多范围采集绑定');if(!target||!scopedTrace)throw Error('先绑定网页、读取记录');const S=JingSouScopedLearning,plan=S.compileScopedPlan(scopedTrace,ResourceAdaptive),bindings=JSON.parse($('scopedBindings').value);const review=await S.probeScopedPlan(chrome,plan,target.id,S.resolveScopedSelector,{bindings,extract:ResourceCollector.extract});$('scopedLearningStatus').textContent=JSON.stringify({plan,review},null,2);say('已按当前文档映射实际复核，不自动提交或部署。');});
 if($('trialScopedDisclosure'))$('trialScopedDisclosure').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动试验网站参数提交');if(!target||!scopedTrace)throw Error('先绑定网页、读取记录');const S=JingSouScopedLearning,plan=S.compileScopedPlan(scopedTrace,ResourceAdaptive),order=Number($('scopedDocumentOrder').value),action=Number($('scopedActionOrder').value),bindings=JSON.parse($('scopedBindings').value);if(!Array.isArray(bindings)||bindings.filter(b=>b.order===order).length!==1)throw Error('需要唯一当前文档映射');const b=bindings.find(b=>b.order===order);if(!Number.isInteger(b.tabId)||!Number.isInteger(b.frameId)||!plan.documents.find(d=>d.order===order)?.steps.some(s=>s.order===action&&s.disclosureTrial))throw Error('没有完整的已观察弹窗操作');if(!confirm('实际点击所选标签及框架中的明确弹窗按钮一次？网站可能产生其他操作；不自动提交或重试。'))return;await JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'learner:scoped-disclosure:'+b.tabId,async()=>{await chrome.tabs.update(b.tabId,{active:true});const r=await S.trialScopedDisclosure(chrome,plan,{...b,action,confirmed:true});$('scopedLearningStatus').textContent=JSON.stringify(r,null,2);say('单次试验：'+r.state+'；不代表搜索成功。');},{wait:false});});
 if($('trialScopedSequence'))$('trialScopedSequence').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动执行多步骤网站操作');if(!target||!scopedTrace)throw Error('先绑定网页、读取记录');const S=JingSouScopedLearning,plan=S.compileScopedPlan(scopedTrace,ResourceAdaptive),bindings=JSON.parse($('scopedBindings').value),actions=JSON.parse($('scopedSequence').value);if(!confirm('按映射连续试验已观察的弹窗和显式参数字段？网站可能自动发出请求；不主动提交、上传、导航或重试。'))return;$('scopedSequence').value='';await JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'learner:scoped-sequence',async()=>{const r=await S.trialScopedSequence(chrome,plan,{bindings,actions,confirmed:true,activate:tabId=>chrome.tabs.update(tabId,{active:true})});$('scopedLearningStatus').textContent=JSON.stringify(r,null,2);say('连续试验：'+r.state+'；不代表搜索成功。');},{wait:false});});
 if($('verifyScopedBusiness'))$('verifyScopedBusiness').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动读取网站业务结果回执');if(!target||!doc)throw Error('先绑定目标网页');const contract=JSON.parse($('scopedBusinessContract').value);if(!confirm('读取指定的公开同源 JSON 回执两次？不会携带登录凭据或提交请求。'))return;const boundDoc=doc,origin=target.origin;const current=async()=>{try{return doc===boundDoc&&target.origin===origin&&await read(()=>true,[])===true&&doc===boundDoc;}catch{return false;}};const r=await JingSouScopedLearning.verifyBusinessReceipt(contract,{site:origin,quality:JingSouGalleryQuality,permitted:o=>chrome.permissions.contains({origins:[o+'/*']}),current});$('scopedLearningStatus').textContent=JSON.stringify(r,null,2);$('scopedBusinessContract').value='';say('已复核明确业务回执契约；当前操作关联及权威语义仍须核对。');});
 if($('learnPublicImageSize'))$('learnPublicImageSize').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动读取高清图片候选');if(!target)throw Error('先绑定学习网站');const pairs=JSON.parse($('learnPublicImagePairs').value),H=JingSouHDRules,Q=JingSouGalleryQuality;if(!Array.isArray(pairs)||pairs.length!==2)throw Error('需要两组公开预览及大图地址');const origins=[...new Set(pairs.flatMap(x=>[x.preview,x.candidate]).map(u=>Q.publicHttpsUrl(u)?.origin).filter(Boolean))];if(origins.length!==1||!confirm('实际读取这两个独立图片对，双读像素及内容后保存公开尺寸候选规则？不认证原图。'))return;if(!await chrome.permissions.request({origins:origins.map(o=>o+'/*')}))throw Error('图片来源未授权');const options={load:JingSouHDBackground.descriptor,similarity:JingSouVisualScore.similarity,permitted:o=>chrome.permissions.contains({origins:[o+'/*']})};await JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'learner:public-image-size',async()=>{const r=await H.learnPublicSizeRule(pairs,options);await H.saveLearnedSizeRule(chrome.storage.local,navigator.locks,r,async()=>JSON.stringify(await H.learnPublicSizeRule(pairs,options))===JSON.stringify(r));$('learnPublicImagePairs').value='';$('scopedLearningStatus').textContent=JSON.stringify(r,null,2);say('已保存经过实际双图片核验的候选转换，正式图库重新核验每个候选。');},{wait:false});});
 if($('verifyScopedImage'))$('verifyScopedImage').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动读取高清图片候选');if(!target||!markers.has('image'))throw Error('先点选并复核当前图片');if(!confirm('使用已有公开站点规则读取至多三个高清候选并比较实际内容？不自动下载。'))return;const {x}=await liveMarker('image','image-read');if(x?.status!=='image-observed')throw Error('没有已加载的图片');const Q=JingSouGalleryQuality,H=JingSouHDRules,urls=[x.url,...H.candidates(x.url).slice(0,3).map(r=>r.url)],origins=[...new Set(urls.map(u=>Q.publicHttpsUrl(u)?.origin).filter(Boolean))].map(o=>o+'/*');if(!origins.length||!await chrome.permissions.request({origins}))throw Error('未授权图片来源');const result=await JingSouScopedLearning.verifyImageCandidate(x.url,{quality:Q,hd:H,visual:JingSouVisualScore,load:JingSouHDBackground.descriptor,expectedSha256:$('scopedImageHash')?.value.trim()||null,permitted:origin=>chrome.permissions.contains({origins:[origin+'/*']})});const after=await liveMarker('image','image-read');if(after.x?.url!==x.url||after.x?.width!==x.width||after.x?.height!==x.height)throw Error('图片已变化，比较无效');$('scopedLearningStatus').textContent=JSON.stringify(result,null,2);say('已实际比较候选图片；源文件真实性仍需权威来源。');});
 if($('verifyPublisherImage'))$('verifyPublisherImage').onclick=()=>run(async()=>{assertManualCandidateAutomationAllowed('自动读取发布方图片资源');if(!target||!markers.has('image'))throw Error('先点选并复核当前图片');const {x}=await liveMarker('image','image-read');if(x?.status!=='image-observed')throw Error('没有已加载图片');const C=ResourceCollector,Q=JingSouGalleryQuality,S=JingSouScopedLearning,source=target.url;const declaration=await read(C.inspectPublisherImageDeclaration,[source,x.url]);if(!declaration.claims.length)throw Error('详情页未声明该图片；不能当作来源认证');if(!confirm('核验本站声明图片的实际字节及尺寸（两次读取）？不会认定作者或权威原图。'))return;const current=async()=>{const after=await liveMarker('image','image-read');if(after.x?.url!==x.url||after.x?.width!==x.width||after.x?.height!==x.height)return false;return JSON.stringify(await read(C.inspectPublisherImageDeclaration,[source,x.url]))===JSON.stringify(declaration);};const result=await JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'learner:publisher-image',()=>S.verifyPublisherImage(declaration,{quality:Q,observedDimensions:{width:x.width,height:x.height},load:JingSouHDBackground.descriptor,permitted:origin=>chrome.permissions.contains({origins:[origin+'/*']}),current}),{current,wait:false});$('scopedLearningStatus').textContent=JSON.stringify(result,null,2);say('已核对来源网页声明和实际图像字节；权威原图与版权仍未认证。');});
 $('exportScopedLearning').onclick=()=>run(async()=>{if(!scopedTrace)throw Error('先结束记录或读取检查点');const url=URL.createObjectURL(new Blob([JSON.stringify({...scopedTrace,...(scopedHistory.length?{history:scopedHistory}: {}),...(manualCandidateContext?{manualCandidate:{id:manualCandidateContext.candidateId,name:manualCandidateContext.engineName,evidenceUrl:manualCandidateContext.evidenceUrl,officialUrl:manualCandidateContext.targetUrl,formalExecutorEligible:false},productionImport:false,status:'pending-review'}:{})},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=JingSouExportNames.filename(manualCandidateContext?'人工候选多范围观察记录':'多范围实际操作记录',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);});
}

const embeddedLearner=new URLSearchParams(location.search).get('embed')==='learner';
if(embeddedLearner){
 $('returnToResourceHub').hidden=true;
 const standalone=$('openLearnerStandalone');
 standalone.hidden=false;
 standalone.onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('resource/learner.html')+(target?'?tab='+encodeURIComponent(target.id):'')});
}
$('handoffMarkedImage').onclick=()=>run(async()=>{
 assertManualCandidateAutomationAllowed('图片候选交接');
 if(!target||!doc||!chrome.storage.session||!navigator.locks?.request)throw Error('缺少当前文档身份或一次性交接存储');
 const bound={tabId:target.id,url:target.url,documentId:doc};
 const manualEvidence=manualGrantContext?await verifyManualGrant():null;
 const {x}=await liveMarker('image','image-relation-read');
 const Q=JingSouGalleryQuality;
 if(x?.status!=='image-observed'||!Q.publicHttpsUrl(x.url)||!Number.isSafeInteger(x.width)||!Number.isSafeInteger(x.height)||x.width<1||x.height<1)throw Error('缺少有效的已加载图片观察');
 const currentUrl=await read(()=>location.href,[]);
 if(currentUrl!==bound.url||target?.id!==bound.tabId||doc!==bound.documentId)throw Error('来源页面已变化，请重新绑定并点选图片');
 let provenance;
 if(gallerySource&&target.id===gallerySource.tabId&&target.url===gallerySource.sourceUrl){
  const {tabId,...selection}=gallerySource;
  await verifyGallerySource(selection);
  provenance=selection;
 }
 const observed=await liveMarker('image','image-relation-read');
 if(observed.x?.status!=='image-observed'||observed.x.url!==x.url||observed.x.width!==x.width||observed.x.height!==x.height||observed.x.detailCandidateUrl!==x.detailCandidateUrl||
    JSON.stringify(observed.x.cardStructure??null)!==JSON.stringify(x.cardStructure??null)||
    target?.id!==bound.tabId||target.url!==bound.url||doc!==bound.documentId)throw Error('候选图片或页面文档已变化');
 const latestManualEvidence=manualGrantContext?await verifyManualGrant():null;
 if(manualEvidence&&JSON.stringify(manualEvidence)!==JSON.stringify(latestManualEvidence))throw Error('人工结果页授权在图片观察期间已变化');
 const record=JingSouImageCandidateHandoff.make({sourcePage:bound.url,sourceTabId:bound.tabId,sourceDocumentId:bound.documentId,imageUrl:x.url,width:x.width,height:x.height,provenance,detailCandidateUrl:x.detailCandidateUrl,cardStructure:x.cardStructure,...(manualEvidence?{manualContext:manualEvidence}:{})});
 const token=await JingSouImageCandidateHandoff.put(chrome.storage.session,navigator.locks,record);
 const opened=await chrome.tabs.create({url:chrome.runtime.getURL('visual-v4/index.html')+'?embed=evidence&imageHandoff='+encodeURIComponent(token)});
 if(!Number.isInteger(opened?.id))throw Error('候选已暂存，但视觉证据工作台未能打开；5分钟内可从原学习台重新交接');
 say('图片候选已送入视觉证据工作台；状态为未核验，未导入正式图库，也未下载原图。');
});
async function verifyGallerySource(row){
 const H=JingSouImageCandidateHandoff;
 const snapshot=await JingSouGalleryQuality.readGalleryEvidence(chrome.storage.local,navigator.locks,{taskId:row.taskId,createdAt:row.createdAt,current:()=>true});
 if(!H.matchesGallerySelection(row,snapshot))throw Error('原图库任务或图片已变化');
}
async function waitForManualTarget(tabId,timeoutMs=15000){
 const initial=await chrome.tabs.get(tabId).catch(()=>null);if(initial?.status==='complete')return initial;
 return new Promise((resolve,reject)=>{
  let finished=false;
  const finish=(fn,value)=>{if(finished)return;finished=true;clearTimeout(timer);chrome.tabs.onUpdated.removeListener(updated);fn(value);};
  const timer=setTimeout(()=>finish(reject,Error('官网页面加载超时，请重新打开人工交接')),timeoutMs);
  const updated=(id,change,tab)=>{if(id===tabId&&(change.status==='complete'||tab?.status==='complete'))finish(resolve,tab);};
  chrome.tabs.onUpdated.addListener(updated);
  chrome.tabs.get(tabId).then(tab=>{if(tab?.status==='complete')finish(resolve,tab);},error=>finish(reject,error));
 });
}
async function openManualCandidateContext(){
 const params=new URLSearchParams(location.search),token=params.get('manualHandoff');if(!token)return;
 manualCandidatePending=true;controls();
 const panel=$('manualCandidateContext'),status=$('manualCandidateStatus');if(panel)panel.hidden=false;
 try{
  if(!JingSouManualLearningBridge||!chrome.storage?.session||!navigator?.locks?.request)throw Error('当前浏览器不支持一次性学习交接');
  const tabId=Number(params.get('tab'));if(!Number.isSafeInteger(tabId)||tabId<0)throw Error('官网标签身份无效');
  const context=await JingSouManualLearningBridge.read(chrome.storage.session,token,tabId);
  const tab=await waitForManualTarget(tabId),current=safe(tab);if(!current||current.origin!==context.targetOrigin)throw Error('官网发生跨站跳转，拒绝绑定学习器');
  await refresh();if(!listed.has(tabId))throw Error('官网标签未进入可绑定列表');
  const latest=safe(await chrome.tabs.get(tabId));if(!latest||latest.origin!==context.targetOrigin||latest.url!==listed.get(tabId).url)throw Error('官网标签身份已变化');
  $('tabChoice').value=String(tabId);await bind();
  const consumed=await JingSouManualLearningBridge.consume(chrome.storage.session,navigator.locks,token,tabId);
  if(consumed.candidateId!==context.candidateId||consumed.engineId!==context.engineId)throw Error('候选身份回读不一致');
  manualCandidateContext=consumed;manualCandidatePending=false;if(panel)panel.hidden=false;
  if(status)status.textContent='已绑定 '+consumed.engineName+'（'+consumed.candidateId+'）；候选仍为待核验状态。';
  $('manualCandidateInstruction').textContent=consumed.instruction+' 请在官网自行选择图片、上传并完成检索，再回到本学习台使用“开始多页面操作记录”记录人工行为。人工候选不允许扩展自动上传、自动提交或结果采集；只能导出带候选身份的非执行观察记录。';
  const evidence=$('manualCandidateEvidence');evidence.href=consumed.evidenceUrl;evidence.textContent='查看官方能力证据';
  $('manualCandidateExecutorGate').textContent='正式执行资格：关闭。官方资料只允许人工交接；学习结果不得自动进入正式执行器。';
  $('target').textContent=target.origin+' · 标签 '+target.id+' · 人工候选 '+consumed.candidateId;
  $('status').textContent='已完成一次性人工候选交接；请使用现有多页面行为记录和双样本学习流程。';controls();
 }catch(error){if(panel)panel.hidden=false;if(status)status.textContent='人工候选交接未完成：'+String(error?.message||error)+'。请刷新页面并重新从统一管理器发起。';controls();}
}
async function openGalleryContext(){
 const params=new URLSearchParams(location.search),token=params.get('gallerySelection');
 if(!token)return;
 const panel=$('galleryLearningContext'),out=$('galleryLearningSource');
 panel.hidden=false;
 try{
  const row=await JingSouImageCandidateHandoff.readGallerySelection(chrome.storage.session,token);
  await verifyGallerySource(row);
  if(!JingSouGalleryQuality.publicHttpsUrl(row.sourceUrl)||!JingSouGalleryQuality.publicHttpsUrl(row.imageUrl))throw Error('来源地址不在公开地址范围');
  gallerySource=row;
  out.textContent=row.engineId+' · '+row.resultId+' · '+new URL(row.sourceUrl).hostname;
  const back=$('returnToLearningGallery');
  back.href=chrome.runtime.getURL('gallery.html')+'?task='+encodeURIComponent(row.taskId);
  back.hidden=false;
  const open=$('openGalleryLearningSource');
  open.disabled=false;
  open.onclick=()=>run(async()=>{
   await verifyGallerySource(row);
   const tab=await chrome.tabs.create({url:row.sourceUrl});
   if(!Number.isInteger(tab?.id))throw Error('来源标签未打开');
   gallerySource={...row,tabId:tab.id};
   $('compareGallerySourceImage').hidden=true;
   out.textContent='已打开来源标签 '+tab.id+'。加载完成后请刷新列表并绑定该标签。';
  });
 }catch(error){out.textContent='图库来源不可用：'+error.message;}
}
$('compareGallerySourceImage').onclick=()=>run(async()=>{
 if(!gallerySource||target?.id!==gallerySource.tabId||target.url!==gallerySource.sourceUrl)throw Error('请先绑定原图库的来源详情页');
 const {tabId,...selection}=gallerySource,Q=JingSouGalleryQuality,C=ResourceCollector;
 const previewOrigin=new URL(selection.imageUrl).origin;
 const origins=[...new Set([target.origin,previewOrigin])].map(o=>o+'/*');
 if(!await chrome.permissions.request({origins}))throw Error('来源页或预览图未授权');
 const allowed=()=>chrome.permissions.contains({origins});
 const out=$('galleryLearningSource');
 const H=JingSouImageCandidateHandoff;
 await JingSouNetworkAdmission.run(chrome.storage.local,navigator.locks,'learner:gallery-source-image',async()=>{
  await verifyGallerySource(selection);
  const declaration=await read(C.inspectPublisherImageDeclaration,[target.url], [previewOrigin]);
  if(!Q.publicHttpsUrl(declaration.url)||declaration.url===selection.imageUrl)throw Error('详情页未提供不同的公开候选图');
  const load=async url=>{
   if(!await allowed())throw Error('来源访问授权已变化');
   return JingSouHDBackground.descriptor(url,{digest:true});
  };
  const preview=await load(selection.imageUrl),candidate=await load(declaration.url);
  const result=JingSouHDRules.comparePreview(preview,candidate,JingSouVisualScore.similarity);
  if(result.status!=='SIMILAR_CANDIDATE')throw Error('候选未通过像素和内容核验：'+result.status);
  const previewAgain=await load(selection.imageUrl),candidateAgain=await load(declaration.url);
  if(preview.sha256!==previewAgain.sha256||candidate.sha256!==candidateAgain.sha256)throw Error('图片内容在核验期间变化');
  await verifyGallerySource(selection);
  const latest=await read(C.inspectPublisherImageDeclaration,[target.url], [previewOrigin]);
  if(JSON.stringify(latest)!==JSON.stringify(declaration))throw Error('详情页声明已变化');
  const record=H.make({sourcePage:selection.sourceUrl,sourceTabId:tabId,sourceDocumentId:doc,
   imageUrl:declaration.url,width:candidate.width,height:candidate.height,provenance:selection,
   byteObservation:{method:'independent-double-read-sha256-v1',previewSha256:preview.sha256,candidateSha256:candidate.sha256,
    byteLength:candidate.byteLength,mimeType:candidate.mimeType,finalUrl:candidate.finalUrl,width:candidate.width,height:candidate.height}});
  const token=await H.put(chrome.storage.session,navigator.locks,record);
  const tab=await chrome.tabs.create({url:chrome.runtime.getURL('visual-v4/index.html')+'?embed=evidence&imageHandoff='+token});
  if(!Number.isInteger(tab?.id))throw Error('候选已暂存，证据工作台未打开');
  out.textContent='观察到较大相似候选 '+candidate.width+'×'+candidate.height+'，请在视觉证据工作台接收。';
 },{wait:false});
});
function invalidateIdleTarget(tabId){
 if(busy||actionChain||actionTraceToken||scopedLearning||target?.id!==tabId)return;
 target=null;doc=null;manualGrantEvidence=null;clearWorkflowReview();if($('manualGrantStatus')&&manualGrantContext)$('manualGrantStatus').textContent='授权标签页已变化，请重新绑定并核验。';clearMarkers();invalidate();
 say('目标页面已变化，请刷新列表并重新绑定。');
 $('target').textContent='页面已变化，等待重新绑定';
 controls();
}
chrome.tabs?.onUpdated?.addListener((tabId,change)=>{if(change.url||change.status==='loading')invalidateIdleTarget(tabId);});
chrome.tabs?.onRemoved?.addListener(invalidateIdleTarget);
function openLearningNavigationTarget(element){
 if(!element||element.hidden)return false;
 for(let parent=element.parentElement;parent;parent=parent.parentElement){
  if(parent.hidden)return false;
 }
 for(let parent=element.parentElement;parent;parent=parent.parentElement){
  if(parent.tagName==='DETAILS')parent.open=true;
 }
 return true;
}
const learnerQuicknav=document.querySelector('.learner-quicknav');
learnerQuicknav?.addEventListener('click',event=>{
 const link=event.target.closest('a[href^="#"]');
 if(!link)return;
 const target=document.getElementById(link.getAttribute('href').slice(1));
 if(!openLearningNavigationTarget(target)){event.preventDefault();return;}
 learnerQuicknav.querySelectorAll('a').forEach(item=>item.removeAttribute('aria-current'));
 link.setAttribute('aria-current','step');
});
controls();run(async()=>{await refresh();if(resourceSiteScope)return;await openManualCandidateContext();await openGalleryContext();});
})();
