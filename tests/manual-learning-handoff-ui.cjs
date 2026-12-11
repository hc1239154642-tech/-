'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
const learner=fs.readFileSync('resource/learner.js','utf8'),learnerState=fs.readFileSync('resource/learner-state.js','utf8'),html=fs.readFileSync('resource/learner.html','utf8'),options=fs.readFileSync('options.js','utf8'),guide=fs.readFileSync('resource/learner-guide.js','utf8'),css=fs.readFileSync('resource/learner.css','utf8');
A.match(learnerState,/function readRegistrations\(/);A.match(learnerState,/async function loadRegistrations\(/);
A.match(learner,/async function openManualCandidateContext\([\s\S]*?JingSouManualLearningBridge\.read/);
A.match(learner,/JingSouManualLearningBridge\.consume\(chrome\.storage\.session,navigator\.locks,token,tabId\)/);
A.match(learner,/await bind\(\)[\s\S]*?JingSouManualLearningBridge\.consume/);
A.match(learner,/manualCandidateContext\.formalExecutorEligible/);A.match(learner,/function assertManualCandidateAutomationAllowed\(action\)\{\s*if\(manualGrantContext&&action!==\x27图片候选交接\x27\)throw Error\([^\n]+\);\s*if\(manualCandidatePending\|\|/);A.match(learner,/const manualCandidateOnly=manualCandidatePending\|\|Boolean\(manualCandidateContext/);A.match(learner,/const manualOnly=manualCandidateOnly\|\|Boolean\(manualGrantContext\)/);A.match(learner,/manualCandidatePending=true;controls\(\);[\s\S]*?await bind\(\)/);A.match(learner,/manualCandidateContext=consumed;manualCandidatePending=false/);A.match(learner,/人工候选交接未完成：[\s\S]*?controls\(\);\}/);
A.match(learner,/该官方候选当前仅允许人工交接/);
A.match(learner,/\$\('testUpload'\)\.disabled=[^;]*\|\|manualOnly;/);
A.match(learner,/\$\('checkUpload'\)\.disabled=[^;]*\|\|manualOnly;/);A.match(learner,/\$\('testUpload'\)\.onclick=\(\)=>run\(async\(\)=>\{assertManualCandidateAutomationAllowed/);A.match(learner,/\$\('checkUpload'\)\.onclick=\(\)=>run\(async\(\)=>\{assertManualCandidateAutomationAllowed/);
A.match(learner,/useActionChainCollection[\s\S]*?manualOnly/);A.match(learner,/learnSearchFirst[\s\S]*?assertManualCandidateAutomationAllowed/);A.match(learner,/learnPaginationFirst[\s\S]*?assertManualCandidateAutomationAllowed/);A.match(learner,/trialScopedSequence[\s\S]*?assertManualCandidateAutomationAllowed/);
A.match(learner,/discoverForms[\s\S]*?manualOnly/);
A.match(learner,/format:'jingsou-manual-candidate-action-chain'[\s\S]*?productionImport:false/);
A.match(learner,/manualCandidate:\{id:manualCandidateContext\.candidateId/);
A.match(html,/id="manualCandidateContext"/);
A.match(html,/id="learnedUploadProductization" hidden/);A.match(html,/id="learnerGuidedPath"/);A.match(html,/id="handoffLearnedKeyword"/);A.match(html,/learner-guide\.js/);A.match(css,/\.learner-guided-path/);A.match(guide,/keywordTemplateReady/);A.match(guide,/uploadPromotionReady/);A.doesNotMatch(guide,/\.click\(\)/);A.match(learner,/basePack=C\.pageChainEvidence[\s\S]*?productionImport:false/);
A.doesNotMatch(html,/exportManualUploadRuleCandidate/);
A.match(html,/manual-learning-bridge\.js/);
A.match(options,/学习器已在后台打开，正在核对官网标签并绑定/);
const guardedActions=['handoffLearnedKeyword','discoverForms','testUpload','checkUpload','ackUploadIntent','discover','pick','pickFieldAction','saveExperience','export','handoff','useActionChainDraft','useActionChainCollection','learnPaginationFirst','learnPaginationSecond','learnSearchFirst','learnSearchSecond','trialWorkflowTrigger','useMarkedUpload','compileScopedLearning','useScopedCollection','reviewScopedPlan','reviewScopedBindings','trialScopedDisclosure','trialScopedSequence','verifyScopedBusiness','learnPublicImageSize','verifyScopedImage','verifyPublisherImage','useObservedNextPage','applyWorkflowPublisherImages','buildWorkflow','applyWorkflowStageReviews','saveWorkflowRevision','loadWorkflowRevision','joinActionArchives','bindWorkflowSamples'];
for(const id of guardedActions)A.match(learner,new RegExp("\\$\\('" + id + "'\\)\\.onclick=\\(\\)=>run\\(async\\(\\)=>\\{\\s*assertManualCandidateAutomationAllowed"));
A.match(learner,/async function currentForm\(\)\{assertManualCandidateAutomationAllowed/);A.match(learner,/async function sendFormTemplateToSettings\(template\)[\s\S]*?B\.formHandoff\(\(await chrome\.storage\.session\.get\(key\)\)\[key\],token\)/);A.match(learner,/learnedKeywordTemplate=loaded\.keywordCandidate\?\{origin:loaded\.keywordCandidate\.site,template:loaded\.keywordCandidate\.template,at:loaded\.keywordCandidate\.createdAt\}:null/);A.match(learner,/handoffLearnedKeyword[\s\S]*?assertManualCandidateAutomationAllowed/);
A.match(learner,/\$\('sample'\)\.onclick=\(\)=>run\(\(\)=>\{assertManualCandidateAutomationAllowed/);
A.match(learner,/\$\('registerUpload'\)\.onclick=\(\)=>run\(async\(\)=>\{[\s\S]*?manualCandidateContext\.formalExecutorEligible/);A.match(learner,/\$\('importWorkflowDraft'\)\.onchange=\(\)=>\{[\s\S]*?assertManualCandidateAutomationAllowed/);
A.equal((learner.match(/assertManualCandidateAutomationAllowed\(/g)||[]).length,44);
A.match(learner,/\['refreshWorkflowHistory','loadWorkflowRevision','saveWorkflowRevision','workflowHistory','bindWorkflowSamples'\]\)if\(\$\(id\)\)\$\(id\)\.disabled=busy\|\|!target\|\|manualOnly/);
console.log('TOTAL 68 PASS; candidate identity, manual-only observation, auto-upload/collection disabled, non-production exports');

const vm=require('node:vm');
A.match(learner,/recorded:!!actionChainResult\?\.trace&&!actionChain&&!actionTraceToken/);
function guideFixture(){
 const listeners=new Map(),elements=new Map();
 const detailIds=new Set(['learnerRecordingPanel','learnerRuleHistoryPanel','learnerAdvancedTools','learnedUploadProductization','learnerMarkerPanel']);
 const make=(id,extra={})=>({id,tagName:detailIds.has(id)?'DETAILS':'DIV',disabled:false,open:false,textContent:'',dataset:{},attrs:{},value:'keyword',...extra,
  setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,fn){listeners.set(id+':'+k,fn);},
  focus(){this.focused=true;},scrollIntoView(){this.scrolled=true;},dispatchEvent(){},closest(selector){return selector==='details'&&this.tagName==='DETAILS'?this:null;}});
 const ids=['buildWorkflow','sample','handoff','uploadFile','uploadEngineName','workflowMode','learnerGuideStatus','learnerGuideNext','learnerGuideMark','learnerGuideTools','learnerTargetPanel','learnerRecordingPanel','learnerRuleHistoryPanel','learnerAdvancedTools','learnedUploadProductization','tabChoice','startActionChain','stopActionChain','learnSearchKeyword','card','handoffLearnedKeyword','useActionChainDraft','uploadSelector','registerUpload','markFeature'];
 for(const id of ids)elements.set(id,make(id));
 const modes=['keyword','image'].map(mode=>make('mode-'+mode,{dataset:{learningMode:mode}}));
 const steps=['target','record','verify','engine'].map(key=>make('step-'+key,{dataset:{guideStep:key}}));steps.forEach(item=>elements.set(item.id,item));
 const document={getElementById:id=>elements.get(id)||null,querySelectorAll:q=>q==='[data-learning-mode]'?modes:steps};
 const window={},EventStub=function(type,options){this.type=type;this.options=options;};
 vm.runInNewContext(guide,{window,document,Event:EventStub});
 return {window,elements,modes,listeners};
}
{
 const f=guideFixture(),e=f.elements,on=(id)=>f.listeners.get(id+':click');
 f.window.JingSouLearnerGuide.update({targetBound:true,recorded:false,recording:true,mode:'keyword'});
 A.match(e.get('learnerGuideStatus').textContent,/正在记录真实网页操作/);
 A.equal(e.get('learnerGuideNext').textContent,'返回操作录制状态');
 on('learnerGuideNext')();
 A.equal(e.get('learnerRecordingPanel').open,true);A.equal(e.get('stopActionChain').focused,true);
 f.window.JingSouLearnerGuide.update({recorded:true,recording:false,keywordTemplateReady:true});
 A.equal(e.get('learnerGuideNext').textContent,'下一步：送到设置页预览');
 on('learnerGuideNext')();
 A.equal(e.get('handoffLearnedKeyword').focused,true);
 on('mode-image')();
 f.window.JingSouLearnerGuide.update({recorded:true,recording:false,mode:'image',uploadDraftReady:true,uploadDraftApplied:false});
 on('learnerGuideNext')();
 A.equal(e.get('useActionChainDraft').focused,true);
 f.window.JingSouLearnerGuide.update({uploadDraftApplied:true});
 on('learnerGuideNext')();
 A.equal(e.get('uploadFile').focused,true);
 f.window.JingSouLearnerGuide.update({manualOnly:true});
 A.equal(e.get('learnerGuideNext').disabled,true);A.equal(e.get('learnerGuideMark').disabled,true);
}
console.log('TOTAL 7 guided-state assertions PASS; recording, keyword handoff, image draft, manual-only boundary');

A.match(html,/<nav class="learner-quicknav"/);
A.match(css,/\.learner-quicknav\{position:static/);
A.match(learner,/chrome\.storage\.onChanged\?\.addListener/);
A.match(learner,/guideEngineRegistered=\{keyword:state\.keywordRegistered,image:state\.imageRegistered,imageWorkflowBound:state\.imageWorkflowBound\}/);
A.match(learner,/JingSouLearnerState\.loadRegistrations/);
A.match(learner,/const refreshKeywordEngineRegistration=refreshEngineRegistrationState/);
A.match(learner,/uploadDraftApplied:isUploadDraftApplied\(\)/);A.match(learner,/uploadDraftReceipt=\{site:target\.origin,tabId:target\.id,documentId:doc/);A.match(learner,/refreshEngineRegistrationState\(\)/);A.match(learner,/JingSouLearnerState\.loadRegistrations/);
{
 const f=guideFixture(),e=f.elements,on=id=>f.listeners.get(id+':click');
 f.window.JingSouLearnerGuide.update({targetBound:true,recorded:true,mode:'keyword',keywordTemplateReady:true,engineRegistered:false});
 on('learnerGuideNext')();A.equal(e.get('handoffLearnedKeyword').focused,true);
 f.window.JingSouLearnerGuide.update({engineRegistered:true,keywordSampleReady:false});
 A.match(e.get('learnerGuideStatus').textContent,/关键词引擎已登记/);
 A.equal(e.get('step-verify').dataset.state,'done');A.equal(e.get('step-engine').dataset.state,'done');
 on('learnerGuideNext')();A.equal(e.get('sample').focused,true);
 f.window.JingSouLearnerGuide.update({keywordSampleReady:true});
 on('learnerGuideNext')();A.equal(e.get('handoff').focused,true);
 f.window.JingSouLearnerGuide.update({mode:'image',uploadDraftReady:true,uploadDraftApplied:true,uploadPromotionReady:false,engineRegistered:false});
 on('learnerGuideNext')();A.equal(e.get('uploadFile').focused,true);
 f.window.JingSouLearnerGuide.update({uploadPromotionReady:true});
 on('learnerGuideNext')();A.equal(e.get('registerUpload').focused,true);
 f.window.JingSouLearnerGuide.update({engineRegistered:true,imageWorkflowBound:false});
 A.match(e.get('learnerGuideStatus').textContent,/兼容版上传引擎已登记/);
 A.equal(e.get('step-engine').dataset.state,'pending');
 on('learnerGuideNext')();A.equal(e.get('buildWorkflow').focused,true);
 f.window.JingSouLearnerGuide.update({imageWorkflowBound:true});
 A.match(e.get('learnerGuideStatus').textContent,/搜图引擎已登记并绑定/);
 A.equal(e.get('step-engine').dataset.state,'done');
 on('learnerGuideNext')();A.equal(e.get('uploadEngineName').focused,true);
}
console.log('PASS guided-state assertions; registered keyword/image engine progress and formal trial routing');

A.ok(css.includes(".learner-quicknav a .learner-step-copy small{display:none}"));

A.ok(html.includes('<script src="learner-state.js"></script>'));
A.match(learner,/chrome\.storage\.onChanged\?\.addListener\(\(changes,area\)=>\{if\(area==='local'&&\(changes\.customEngines\|\|changes\[JingSouLearnerState\.KEYWORD_CANDIDATE_KEY\]\)\)void refreshEngineRegistrationState\(\);\}\)/);
A.match(learner,/uploadDraftReceiptMatches/);
A.match(learner,/let gallerySource=null,[^;]*stoppedContext=null;/);
A.equal((learner.match(/\blet stoppedContext=null/g)||[]).length,1,'stopped recording context must be shared with bind and recorder handlers');
