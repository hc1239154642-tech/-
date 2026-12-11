'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('resource/learner.html','utf8'),s=fs.readFileSync('resource/learner.js','utf8');
const start=s.indexOf('function openLearningNavigationTarget('),end=s.indexOf("const learnerQuicknav=",start);
A.ok(start>=0&&end>start);const ctx=vm.createContext({});vm.runInContext(s.slice(start,end),ctx);
const root={tagName:'MAIN'},outer={tagName:'DETAILS',open:false,parentElement:root},inner={tagName:'DETAILS',open:false,parentElement:outer},target={parentElement:inner};
A.equal(ctx.openLearningNavigationTarget(target),true);A.equal(outer.open,true);A.equal(inner.open,true);
inner.open=false;outer.hidden=true;A.equal(ctx.openLearningNavigationTarget(target),false);A.equal(inner.open,false);
A.equal(ctx.openLearningNavigationTarget(null),false);
A.equal(ctx.openLearningNavigationTarget({hidden:true,parentElement:root}),false);
A.match(html,/<details class="learner-quicknav-disclosure"><summary>查看完整五阶段导航<\/summary><nav class="learner-quicknav"/);
const nav=html.match(/<nav class="learner-quicknav"[\s\S]*?<\/nav>/)?.[0];A.ok(nav,'five-stage navigation must exist');
const steps=[...nav.matchAll(/<a href="#([^"]+)" data-step="(\d+)">([\s\S]*?)<\/a>/g)].map(m=>[m[1],m[2]]);
A.deepEqual(steps,[['target','1'],['learnerPrimaryRecording','2'],['webMarkerWorkbench','3'],['pageChainList','4'],['workflowHistory','5']]);
A.match(html,/<details class="learner-stage-panel" id="learnerRecordingPanel">/);
A.match(html,/<details class="learner-stage-panel" id="learnerMarkerPanel">/);
function countButtonsAtDetailsDepth(source,wantedDepth){const re=/<\/?details[^>]*>|<button[^>]*>/gi;let depth=0,count=0,m;while((m=re.exec(source))){if(m[0].startsWith("<details"))depth++;else if(m[0].startsWith("</details"))depth--;else if(depth===wantedDepth)count++;}return count;}
function matchingDetailsEnd(source,start){
 let depth=0,pos=start;
 while(pos<source.length){
  const open=source.indexOf('<details',pos),close=source.indexOf('</details>',pos);
  if(close<0)return -1;
  if(open>=0&&open<close){depth++;pos=open+8;}
  else{depth--;pos=close+10;if(depth===0)return pos;}
 }
 return -1;
}
A.ok(html.includes('<section class="learner-stage-panel learner-stage-static" id="learnerTargetPanel"'),'stage 1 target panel exists');
A.ok(html.includes('<details class="learner-stage-panel" id="learnerCollectionPanel">'),'stage 4 collection panel exists');
A.ok(html.includes('<details class="learner-stage-panel" id="learnerRuleHistoryPanel">'),'stage 5 rule/history panel exists');
const stage4Start=html.indexOf('<details class="learner-stage-panel" id="learnerCollectionPanel">');
const stage4End=matchingDetailsEnd(html,stage4Start);
const stage5Start=html.indexOf('<details class="learner-stage-panel" id="learnerRuleHistoryPanel">');
const stage5End=matchingDetailsEnd(html,stage5Start);
A.ok(stage4Start>=0&&stage4End>stage4Start&&stage5Start>=stage4End&&stage5End>stage5Start,'stage 4 and 5 are independent panels');
const stage4=html.slice(stage4Start,stage4End),stage5=html.slice(stage5Start,stage5End);
A.ok(stage4.includes('id="learnerPageDraftManagement"'),'stage 4 draft controls are grouped in a separate advanced panel');
A.ok(countButtonsAtDetailsDepth(stage4,1)===4,'stage 4 keeps only four primary visible actions; draft management is collapsed');
A.ok(stage4.includes('id="pageChainList"')&&!stage4.includes('id="workflowHistory"'));
A.ok(stage5.includes('id="workflowHistory"')&&stage5.includes('id="workflowJson"'));
A.ok(html.includes('<details class="learner-supplemental" id="learnerAdvancedTools">'),'legacy tools are collapsed outside the five-stage primary flow');
A.ok(stage5.includes('id="learnerScopedRecordingPanel"')&&stage5.includes('id="learnerRevisionHistoryPanel"'));
const revisionStart=html.indexOf('<details class="learner-advanced-details" id="learnerRevisionHistoryPanel">');
const revisionEnd=matchingDetailsEnd(html,revisionStart);
A.ok(revisionStart>stage5Start&&revisionEnd>revisionStart&&html.slice(revisionStart,revisionEnd).includes('id="workflowHistory"'),'revision history remains reachable in its own nested panel');
A.ok(s.includes("const advanced=$('learnerAdvancedTools')")&&s.includes("productization.open=true"),'marked upload action expands the required advanced upload workflow');
A.ok(s.includes('actionTrace:trace')&&s.includes('actionMarkers:markers')&&s.includes('version:pack.version===8?8:7'),'full recording and markers are embedded in V7 or preserved V8 workflow revision');
A.ok(s.includes("node.source==='action-trace'")&&s.includes('选择证据节点／录制事件'),'stage review can select exact recorded events as evidence');
A.ok(s.includes('pack.actionTrace?7:6'),'stage verdict edits preserve the V7 evidence contract');
A.ok(s.includes("version:8,formReplay:null,uploadRuleRef")&&s.includes("workflowSource=saved.token"),'image upload registration upgrades V7 evidence into a V8 rule bound to the verified upload adapter');
A.ok(s.includes('imageExecutionCandidate')&&s.includes('saveWorkflowRevision'),'V8 registration requires a saved and validated image workflow revision');
A.match(s,/function promotionReady\(\)\{try\{[\s\S]*?jingsouLearnedUploadPromotionReady\(/,'complex upload readiness uses the shared verified promotion contract');
const promotionStart=s.indexOf('function promotionReady()'),promotionEnd=s.indexOf('\n',promotionStart);A.ok(promotionStart>=0&&promotionEnd>promotionStart,'upload promotion readiness function exists');A.doesNotMatch(s.slice(promotionStart,promotionEnd),/!currentUploadFlow\(\)/,'complex upload flows are not blanket-blocked from promotion');
A.match(s,/getElementById\(link\.getAttribute\('href'\)\.slice\(1\)\)/);
A.match(s,/learnerQuicknav\.querySelectorAll\('a'\)/);
A.match(html,/id="learnerControlHint"/);
const hintStart=s.indexOf('function updateDisabledControlHints('),hintEnd=s.indexOf('function controls()',hintStart);A.ok(hintStart>=0&&hintEnd>hintStart);
const disabled={title:'',dataset:{},attrs:{},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];if(k==='title')this.title='';}};
const preserved={title:'existing specific guidance',dataset:{},attrs:{},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];}};
const enabled={title:'auto hint',dataset:{learnerAutoHint:'true'},attrs:{'aria-description':'auto hint'},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];}};
let disabledRows=[disabled,preserved],enabledRows=[];
const hintContext=vm.createContext({document:{querySelectorAll(selector){return selector.includes('button:disabled')?disabledRows:enabledRows;}}});
vm.runInContext(s.slice(hintStart,hintEnd),hintContext);
hintContext.updateDisabledControlHints(false,false,false);
A.match(disabled.title,/选择已打开的网页/);A.match(disabled.title,/确认目标/);A.equal(disabled.attrs['aria-description'],disabled.title);
A.equal(preserved.title,'existing specific guidance');
disabledRows=[];enabledRows=[disabled];hintContext.updateDisabledControlHints(false,true,false);
A.equal(disabled.title,'');A.equal(disabled.attrs['aria-description'],undefined);A.equal(disabled.dataset.learnerAutoHint,undefined);
A.ok(html.includes('id="learnerAttachmentPanel"')&&html.includes('id="learnerAttachmentInput"'),'user attachments are present as a separate optional local panel');
A.match(html,/<input id="learnerAttachmentInput" type="file" multiple accept=/);
A.ok(html.includes('<script src="learner-attachments.js"></script>'),'local attachment controller is loaded after the learner workbench');
const attachmentSource=fs.readFileSync('resource/learner-attachments.js','utf8');
A.ok(attachmentSource.includes('MAX_FILES=20')&&attachmentSource.includes('MAX_FILE_BYTES=10*1024*1024')&&attachmentSource.includes('MAX_TOTAL_BYTES=100*1024*1024'),'attachment count and storage limits are explicit');
A.doesNotMatch(attachmentSource,/fetch\s*\(|XMLHttpRequest|FileReader|arrayBuffer\s*\(|chrome\.runtime\.sendMessage/,'attachments are stored as local blobs without parsing or external upload');
console.log('PASS quick navigation, five-stage structure, disabled-control hints and local-only attachment contract');

const reviewStart=s.indexOf('function workflowReviewIdentity('),reviewEnd=s.indexOf('let displayedWorkflowIdentity=',reviewStart);
const identity=new Function(s.slice(reviewStart,reviewEnd)+'\nreturn {workflowReviewIdentity,workflowReviewMatches};')();
const key=identity.workflowReviewIdentity('https://a.example','{"draft":1}');
A.equal(identity.workflowReviewMatches(key,'https://a.example','{"draft":1}'),true);
A.equal(identity.workflowReviewMatches(key,'https://a.example','{"draft":2}'),false);
A.equal(identity.workflowReviewMatches(key,'https://b.example','{"draft":1}'),false);
A.equal(identity.workflowReviewMatches(null,'https://a.example',''),false);
A.equal(identity.workflowReviewIdentity(undefined,'{}'),null);
A.match(s,/version:pack\.version===8\?8:pack\.actionTrace\?7:6/);
A.match(s,/workflowStageReason-/);
A.match(html,/id="workflowStepList"/);
console.log('PASS 8 reviewed draft identity and V8 preservation contracts');

{
 const start=s.indexOf('function workflowExpectedRevision('),end=s.indexOf('function clearWorkflowReview(',start);
 const promo=new Function(s.slice(start,end)+'\nreturn {workflowExpectedRevision,workflowPromotionCurrent};')();
 const rev={rev:7,sha256:'a'.repeat(64)},site='https://design.example',base={site,mode:'image',token:rev};
 A.equal(promo.workflowExpectedRevision(base,site,'image'),rev);
 A.equal(promo.workflowExpectedRevision(base,site,'keyword'),null);
 A.equal(promo.workflowExpectedRevision(base,'https://other.example','image'),null);
 A.equal(promo.workflowExpectedRevision(null,site,'image'),null);
 const snap={site,doc:'doc-7',key:'trial-7',text:'{"draft":7}'},live={...snap,ready:true};
 A.equal(promo.workflowPromotionCurrent(snap,live),true);
 for(const change of [{site:'https://other.example'},{doc:'doc-8'},{key:'trial-8'},{text:'{"draft":8}'},{ready:false}])A.equal(promo.workflowPromotionCurrent(snap,{...live,...change}),false);
 A.match(s,/workflowBase=\{site:workflowSite,mode:'image',token:saved\.token\}/);
 A.match(s,/saveWorkflowRevision\(chrome\.storage\.local,navigator\.locks,workflowText,expectedWorkflowRevision,workflowSite,promotionCurrent\)/);
 console.log('PASS V8 promotion scope: 10 identity assertions and token readback contracts');
}

{
 const a=s.indexOf('function workflowWithCurrentActionTrace('),b=s.indexOf("if($('inferWorkflow'))",a);
 const fn=s.slice(a,b),trace={sessionId:'old'},fresh={sessionId:'new'},stages=['entry','popup','submit','success','collect','pagination','original','recovery'];
 const approvals=Object.fromEntries(stages.map(k=>[k,{verdict:'confirmed',node:'action:old',reason:'previous'}]));
 const R={WORKFLOW_STAGES:stages,archiveActionSnapshot:x=>x,inferActionChain:()=>({notes:{entry:'new notes'}}),workflowDraft:pack=>{if(pack.version===7&&Object.hasOwn(pack,'uploadRuleRef'))throw Error('invalid V7 keys');if(!Array.isArray(pack.bindings)||!Array.isArray(pack.observations))throw Error('missing schema fields');if(pack.formReplay&&!pack.formReplay.method)throw Error('missing form method');if(pack.actionTrace.sessionId==='new'&&Object.values(pack.stageVerdicts).some(v=>v.node==='action:old'))throw Error('old evidence');return {pack};}};
 const run=(pack,t,markers=[])=>new Function('ResourceAdaptive','actionChainResult',fn+'\nreturn workflowWithCurrentActionTrace;')(R,{trace:t,markerReview:markers})({pack}).next.pack;
 const base={version:7,bindings:[],observations:[],formReplay:null,actionTrace:trace,actionMarkers:[],stageVerdicts:approvals,notes:{entry:'人工说明'}},v8={...base,version:8,uploadRuleRef:{ruleId:'bound'}};
 const reset=p=>Object.values(p.stageVerdicts).every(x=>x.verdict==='uncertain'&&x.node===null);
 A.equal(run(base,trace).notes.entry,'人工说明'); A.equal(run(base,trace).stageVerdicts.entry.verdict,'confirmed');
 A.ok(reset(run(base,fresh))); A.ok(reset(run(base,trace,[{kind:'upload'}])));
 A.equal(run(v8,trace).version,8); A.equal(run(v8,trace).uploadRuleRef.ruleId,'bound');
 A.equal(run(v8,fresh).version,8); A.ok(reset(run(v8,fresh)));
 A.deepEqual(run({version:1},fresh).bindings,[]); A.deepEqual(run({version:1},fresh).observations,[]);
 const form={entryUrl:'https://design.example/',node:'n'};
 A.equal(run({version:4,bindings:[],observations:[],template:'https://design.example/search?q={query}',formReplay:form},fresh).formReplay.actionUrl,'https://design.example/search?q=JINGSOU_WORKFLOW_QUERY');
 A.equal(run({version:5,bindings:[],observations:[],formReplay:{...form,method:'POST',actionUrl:'https://design.example/search'}},fresh).formReplay.method,'POST');
 console.log('PASS recording replacement, legacy schema upgrade and V8 binding review fences');
}

{
 const ids=['loadActionSample','actionSampleStage','actionSampleEvent','actionSampleExpected','actionSampleActual','actionSampleFailure','actionSampleVerdict','saveActionSample','reviewActionSamples','bindWorkflowSamples','actionSampleStatus'];
 for(const id of ids)A.ok(html.includes('id="'+id+'"'),'sample review control '+id);
 const start=s.indexOf(' let loadedSample=null;'),end=s.indexOf(" if($('joinActionArchives'))",start);
 const controls=Object.fromEntries(ids.map(id=>[id,{value:'',textContent:'',children:[],replaceChildren(){this.children=[];},append(o){this.children.push(o);}}]));controls.actionArchiveList={value:'a'};
 const archive={id:'a',revision:1,trace:{},markerReview:[]};let selected=[['a',1]],writes=0;
 const fake={actionSampleOptions:()=>({entry:[{eventId:'event-1',document:1,step:1,action:'entry'}]}),saveActionSampleReview:async(_s,_l,id,rev,stage,review)=>{A.equal(id,'a');A.equal(rev,1);A.equal(stage,'entry');A.equal(review.eventId,'event-1');writes++;selected=[['a',2]];return {...archive,revision:2,sampleReviews:[{stage,history:[review]}]};},reviewActionArchiveSamples:()=>({reports:[{site:'https://example.com',sessionCount:2,excludedCount:0,stages:[{stage:'entry',expected:2,independentSamples:2,unresolved:0,readyForHumanReview:true}]}]})};
 const context=vm.createContext({$:id=>controls[id],document:{createElement:()=>({})},run:async f=>f(),selectedArchives:async()=>[archive],archiveSelection:()=>selected,archiveList:async()=>[],ResourceAdaptive:fake,chrome:{storage:{local:{}}},navigator:{locks:{}},workflowNames:{entry:'入口'}});
 vm.runInContext(s.slice(start,end),context);
 (async()=>{controls.actionSampleStage.value='entry';await controls.loadActionSample.onclick();A.equal(controls.actionSampleEvent.value,'event-1');selected=[['a',9]];await A.rejects(controls.saveActionSample.onclick(),/重新读取/);A.equal(writes,0);selected=[['a',1]];controls.actionSampleExpected.value='预期';controls.actionSampleActual.value='实际';controls.actionSampleVerdict.value='expected';await controls.saveActionSample.onclick();A.equal(writes,1);A.match(controls.actionSampleStatus.textContent,/保存并回读/);await controls.reviewActionSamples.onclick();A.match(controls.actionSampleStatus.textContent,/2\/2/);console.log('PASS archived sample review actual UI handlers, stale selection and readback');})().catch(e=>{console.error(e);process.exitCode=1;});
}

A.match(s,/saveWorkflowRevision\(chrome\.storage\.local,navigator\.locks,text,base,site,stillCurrent,Date\.now,expected\)/);A.match(s,/ResourceAdaptive\.workflowSampleReview\(review,rows\)/);A.match(html,/id="bindWorkflowSamples"/);console.log('PASS independent samples bind through the existing revision store');
