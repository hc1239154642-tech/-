'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),R=require('../resource/adaptive'),C=require('../resource/collector'),H=require('../resource/core');
const site='https://design.example',at=Date.now()-100,id=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),node=(i,role,features,from,transition)=>({id:id(i),at:at+i,revisionHash:String(i).repeat(64),role,features:[...features].sort(),nodeCount:10,truncated:false,from,transition,sameUrlAsPrevious:false,transitionEvidenceVersion:1});
const template=site+'/search?q={query}&page=1',rule=C.rule({card:'.card',title:'h2',link:'a',cover:'',pagination:{param:'page',pages:3}}),rows=[node(1,'home',['search'],null,'start'),node(2,'search',['results','pagination'],id(1),'search-submit-observed'),node(3,'search',['results'],id(2),'pagination-observed')];
const pack={format:R.WORKFLOW_FORMAT,version:1,site,mode:'keyword',template,rule,previousRule:null,evidence:{format:'jingsou-page-chain-evidence',version:1,origin:site,exportedAt:at+10,nodeCount:3,nodes:rows},terminal:id(3),notes:Object.fromEntries(R.WORKFLOW_STAGES.map(k=>[k,'']))};
const sites=[{id:'0',url:site}],templates={'0':template},text=JSON.stringify(pack),plan=(p=text,s=sites,t=templates,e={},exp=undefined,a='wood',b='stone')=>R.workflowTrialPlan(p,s,t,e,exp,a,b);
const dispatch=R.parseWorkflow(text).executionPlan;A.equal(dispatch.format,'jingsou-workflow-execution-plan');A.deepEqual(dispatch.stages.map(x=>x.stage),R.WORKFLOW_STAGES);A.equal(dispatch.stages.find(x=>x.stage==='submit').executor,'same-origin-get-template');A.equal(dispatch.stages.find(x=>x.stage==='collect').executor,'resource-collector');A.equal(dispatch.stages.find(x=>x.stage==='pagination').executor,'bounded-numeric-pagination');A.equal(dispatch.stages.find(x=>x.stage==='recovery').executor,'pause-manual-review');A.equal(dispatch.failurePolicy.sideEffectReplay,'forbidden');
let n=0;const t=async(name,fn)=>{await fn();console.log('PASS',++n,name)};
const source=fs.readFileSync(require.resolve('../resource/hub'),'utf8');
function fn(start,end){const a=source.indexOf(start),b=source.indexOf(end,a);A.ok(a>=0&&b>a);return source.slice(a,b)}
async function trial(mode='ok',scrolling=false,payload=pack){
 const text=JSON.stringify(payload),templates={'0':payload.template};let submissions=0;
 const els={keyword:{value:'wood'},multiRuleSecond:{value:'stone'},workflowTrial:{},workflowTrialScroll:{checked:scrolling},workflowTrialRecover:{checked:false},workflowTrialStatus:{textContent:''}},tabs=[],created=[];let reads=0,permissions=0,admissions=0,checks=0,mutated=false,scrolls=0;
 const store={};const make=(url,i)=>[{title:'A',url:site+'/item-'+i+'a'},{title:'B',url:site+'/item-'+i+'b'}];
 const revision={rev:1,parent:null,at:Date.now(),pack:R.parseWorkflow(text).pack},changedRevision={...revision,rev:2,parent:1,pack:{...revision.pack,notes:{...revision.pack.notes,entry:'changed'}}};
 const ctx=vm.createContext({ResourceAdaptive:R,ResourceCollector:{...C,validateSelectors:r=>r},ResourceHub:H,tree:H.normalize([{title:'fixture',url:site}]),rules:templates,collectRules:{},loaded:true,busy:false,$:k=>els[k],document:{},URL,Date,JSON,Set,Error,Promise,setTimeout:(f)=>f(),canonical:x=>JSON.stringify(x),same:(a,b)=>JSON.stringify(a)===JSON.stringify(b),confirm:()=>mode!=='cancel',assertBase:async()=>{checks++;if(mode==='stale'&&created.length>0)throw Error('stale');},navigator:{locks:{request:async(k,o,f)=>f({name:k})}},JingSouNetworkAdmission:{run:async(s,l,o,f,opts)=>{admissions++;A.equal(o,'resource:workflow-trial');await opts.current();if(mode==='busy')throw Error('busy');return f();}},chrome:{storage:{local:{get:async k=>k===R.WORKFLOW_JOURNAL_KEY&&['old-draft','revision-change','tracked','new-head'].includes(mode)?{[k]:mode==='new-head'&&!created.length?undefined:{version:1,entries:mode==='old-draft'||mode==='revision-change'&&created.length?[revision,changedRevision]:[revision]}}:{[k]:structuredClone(store[k])},set:async o=>Object.assign(store,structuredClone(o))}},permissions:{request:async()=>{permissions++;return mode!=='denied'},contains:async()=>mode!=='revoked'},tabs:{query:async()=>structuredClone(tabs),create:async({url})=>{created.push(url);const id=created.length;const tab={id,url,status:'complete'};tabs.push(tab);return tab},get:async id=>{const tab=tabs.find(t=>t.id===id);if(mode==='redirect'&&id===1)return {...tab,url:site+'/login'};return structuredClone(tab)}},scripting:{executeScript:async o=>{const tab=tabs.find(t=>t.id===o.target.tabId),id=mode==='same-doc'?'doc':'doc-'+tab.id+(tab.submitted?'-result':''); if(o.func===C.submitWorkflowGetForm){A.deepEqual(o.target.documentIds,[id]);submissions++;if(mode==='form-unknown')return [];tab.url=mode==='form-redirect'?site+'/unexpected':o.args[4];tab.submitted=true;return [{frameId:0,documentId:id,result:{status:o.args[5]?'native-post-dispatched':'native-get-dispatched'}}];} if(o.func===C.extractScrolling){scrolls++;const initial=make(tab.url,mode==='late-growth'?99:tab.id),items=mode==='no-growth'?initial:[...initial,{title:'New',url:site+'/new'}];return [{frameId:0,documentId:mode==='scroll-doc'?'wrong':id,result:{initial,items}}];}if(o.func===C.extract){reads++;let idx=mode==='same-results'?1:tab.id;if(mode==='repeat-page'&&tab.id>2)idx=1;if((mode==='changed'&&reads>4||mode==='form-recovery'&&reads>2)&&!mutated){mutated=true;idx=999;}return [{frameId:0,documentId:id,result:scrolls&&tab.id===1&&mode!=='lost-growth'?[...make(tab.url,idx),{title:'New',url:site+(mode==='foreign-readback'?'/unexpected':'/new')}]:make(tab.url,idx)}]}return [{frameId:0,documentId:id,result:tab.url}];}}}});
 // Load the actual event handler and the same capture / verification / page open functions used by deployment.
 vm.runInContext(fn("if($('workflowTrial'))","if($('multiRuleExport'))")+fn('async function captureRuleSample(','function renderCollector(')+fn('function uniqueResultTab(','async function readResultTab(')+fn('async function pageTab(','async function collectSite('),ctx);
 const invoke=()=>els.workflowTrial.onchange({target:{files:[{size:Buffer.byteLength(text),text:async()=>text}],value:'fixture'}});await invoke();const initial=els.workflowTrialStatus.textContent,checkpoint=structuredClone(store[R.WORKFLOW_TRIAL_KEY]);if(mode==='changed'||mode==='redirect'||mode==='no-growth'||mode==='form-unknown'||mode==='form-redirect'||mode==='form-recovery'){mode='ok';els.workflowTrialRecover.checked=true;await invoke();return {status:initial,recovery:els.workflowTrialStatus.textContent,checkpoint,final:store[R.WORKFLOW_TRIAL_KEY],created,reads,permissions,admissions,scrolls,submissions};}return {status:initial,checkpoint,created,reads,permissions,admissions,scrolls,submissions};
}
(async()=>{
 await t('exact sample plan uses two keywords and two bounded numeric pages',()=>{const r=plan();A.equal(r.pages.length,4);A.deepEqual(r.pages,[site+'/search?q=wood&page=1',site+'/search?q=stone&page=1',site+'/search?q=wood&page=2',site+'/search?q=wood&page=3']);});
 await t('same normalized keywords, unknown registry, stale rule and negative feedback fail before dispatch',()=>{A.throws(()=>plan(text,sites,templates,{},undefined,'Ａ','a'));A.throws(()=>plan(text,[],templates));A.throws(()=>plan(text,sites,{'0':site+'/wrong?q={query}'}));A.throws(()=>plan(text,sites,templates,{'0':{...rule,card:'.old'}}));const exp=R.append({version:1,entries:[]},{site,candidate:rule,rule,decision:'rejected'});A.throws(()=>plan(text,sites,templates,{},exp),/反例/);});
 await t('workflow cannot promote image submission, incomplete or forged action',()=>{for(const p of [{...pack,mode:'image',template:null},{...pack,terminal:id(1)},{...pack,action:'click'}])A.throws(()=>plan(JSON.stringify(p)));});
 await t('explicit trial opens four exact pages, captures and rechecks eight bound samples without deployment',async()=>{const r=await trial();A.match(r.status,/样本核验通过/);A.equal(r.created.length,4);A.equal(r.reads,8);A.equal(r.admissions,1);});
 for(const [mode,expected] of [['cancel',0],['denied',0],['revoked',0],['busy',0],['stale',1],['redirect',1],['same-doc',4],['same-results',4],['repeat-page',4],['changed',4]])await t(mode+' does not certify and does not retry',async()=>{const r=await trial(mode);A.doesNotMatch(r.status,/样本核验通过/);A.equal(r.created.length,expected,JSON.stringify(r));});
 await t('opt-in scroll uses one bound scroll action and one fresh readback; no additional tabs',async()=>{const r=await trial('ok',true);A.match(r.status,/窗口滚动观察：新增 1 条/);A.equal(r.scrolls,1);A.equal(r.created.length,4);A.equal(r.reads,9);});
 for(const mode of ['no-growth','late-growth','scroll-doc','lost-growth','foreign-readback'])await t(mode+' scroll receipt cannot certify or replay',async()=>{const r=await trial(mode,true);A.doesNotMatch(r.status,/样本核验通过/);A.equal(r.scrolls,1);A.equal(r.created.length,4);});
 await t('exact saved head is named in trial receipt; stale draft blocked before navigation',async()=>{const ok=await trial('tracked');A.match(ok.status,/草稿修订 r1/);const stale=await trial('old-draft');A.equal(stale.created.length,0);A.match(stale.status,/不是当前已保存修订/);});
 await t('saved revision changes during trial and newly saved scope stop without retry',async()=>{for(const mode of ['revision-change','new-head']){const r=await trial(mode);A.equal(r.created.length,1,JSON.stringify(r));A.doesNotMatch(r.status,/样本核验通过/);}});
 await t('cancelled scroll trial dispatches nothing',async()=>{const r=await trial('cancel',true);A.equal(r.scrolls,0);A.equal(r.created.length,0);});
 await t('interrupted complete GET trial is reverified from existing pages only',async()=>{const r=await trial('changed');A.equal(r.checkpoint.state,'failed');A.match(r.recovery,/恢复只读复核/);A.equal(r.created.length,4);A.equal(r.final.state,'verified');A.equal(r.final.recovered,true);});
 await t('missing pages during recovery never open replacement tabs',async()=>{const r=await trial('redirect');A.doesNotMatch(r.recovery,/样本核验通过/);A.equal(r.created.length,1);A.equal(r.final.state,'failed');});
 await t('uncertain scroll is not replayed during GET recovery',async()=>{const r=await trial('no-growth',true);A.equal(r.scrolls,1);A.match(r.recovery,/恢复只读复核，未重放滚动/);A.doesNotMatch(r.recovery,/窗口滚动观察/);A.equal(r.final.recovered,true);});
 const refs=[{feature:'search',selector:'body > form:nth-of-type(1) > input:nth-of-type(1)'},{feature:'results',selector:'body > main:nth-of-type(1)'}],snapshot=i=>({node:id(i+1),at:at+i+1,refs:[refs[i]],receipt:{modal:false,busy:false,alert:false,controls:[{feature:refs[i].feature,state:'structural-match'}]}});
 const v4={...pack,version:4,template:site+'/search?q={query}',rule:C.rule({...rule,pagination:undefined}),bindings:refs.map((r,i)=>({node:id(i+1),...r})),observations:[{before:snapshot(0),after:snapshot(1),verdict:'expected'}],formReplay:{entryUrl:site+'/',node:id(1)}};
 const v4plan=(p=v4,a='wood',b='stone')=>R.workflowTrialPlan(JSON.stringify(p),sites,{'0':v4.template},{},undefined,a,b);
 await t('V4 compiles a native form candidate and two exact result URLs; no imported authorization',()=>{const r=v4plan();A.deepEqual(r.formReplay,{entryUrl:site+'/',selector:refs[0].selector,key:'q',queries:['wood','stone']});A.equal(r.pages.length,2);A.equal(R.parseWorkflow(JSON.stringify(v4)).liveVerified,false);});
 await t('V4 rejects off-origin entry, wrong node, missing observation and incompatible encodings',()=>{for(const p of [{...v4,formReplay:{...v4.formReplay,entryUrl:'https://other.example/'}},{...v4,formReplay:{...v4.formReplay,node:id(2)}},{...v4,observations:[]},{...v4,formReplay:{...v4.formReplay,entryUrl:site+'/login'}},{...v4,formReplay:{...v4.formReplay,entryUrl:site+'/?token=x'}}])A.throws(()=>v4plan(p));A.throws(()=>v4plan(v4,'two words','stone'));});
 await t('actual workbench handler opens two fresh entry pages and uses bound form replay, then rechecks independent results',async()=>{const r=await trial('ok',false,v4);A.match(r.status,/V4 表单实际交接/);A.match(r.status,/样本核验通过/);A.deepEqual(r.created,[site+'/',site+'/']);A.equal(r.submissions,2);A.equal(r.reads,4);A.equal(r.checkpoint.state,'verified');});
 await t('uncertain native form receipt or unexpected redirect never replays or advances',async()=>{for(const mode of ['form-unknown','form-redirect']){const r=await trial(mode,false,v4);A.doesNotMatch(r.status,/样本核验通过/);A.equal(r.submissions,1);A.equal(r.created.length,1);A.equal(r.final.state,'failed');}});
 await t('read-only V4 recovery never resubmits a previously dispatched form',async()=>{const r=await trial('form-recovery',false,v4);A.equal(r.checkpoint.state,'failed');A.match(r.recovery,/恢复只读复核/);A.equal(r.created.length,2);A.equal(r.submissions,2);A.equal(r.final.state,'verified');});
 const v5={...v4,version:5,formReplay:{...v4.formReplay,method:'POST',actionUrl:site+'/query'}};
 await t('V5 compiler preserves explicit POST action and exact independently encoded result URLs',()=>{const r=v4plan(v5,'landscape design','园林设计');A.equal(r.formReplay.method,'POST');A.equal(r.formReplay.actionUrl,site+'/query');A.equal(r.urls[0],site+'/search?q=landscape%20design');A.equal(R.parseWorkflow(JSON.stringify(v5)).projection,'keyword-post-collection');A.equal(R.parseWorkflow(JSON.stringify(v5)).liveVerified,false);A.equal(R.parseWorkflow(JSON.stringify(v4)).executionPlan.stages.find(x=>x.stage==='submit').executor,'native-get-form');A.equal(R.parseWorkflow(JSON.stringify(v5)).executionPlan.stages.find(x=>x.stage==='submit').executor,'native-post-form');});
 await t('V5 plan rejects missing method, invalid action, credentials, query, fragment, sensitive path, wrong origin or pagination',()=>{for(const formReplay of [{...v5.formReplay,method:'GET'},{...v5.formReplay,actionUrl:site+'/query?x=1'},{...v5.formReplay,actionUrl:site+'/query#x'},{...v5.formReplay,actionUrl:'https://other.example/query'},{...v5.formReplay,actionUrl:'https://name:secret@design.example/query'},{...v5.formReplay,actionUrl:site+'/checkout'},{...v5.formReplay,actionUrl:site+':444/query'}])A.throws(()=>v4plan({...v5,formReplay}));A.throws(()=>v4plan({...v5,rule}));});
 await t('POST redirect numeric pages compile only with observed next link; one keyword per form',()=>{const p={...v5,template,rule:C.rule({...rule,pagination:{...rule.pagination,nextSelector:'a[rel=next]'}})};const r=R.workflowTrialPlan(JSON.stringify(p),sites,templates,{},undefined,'wood','stone');A.equal(r.formReplay.method,'POST');A.equal(r.formReplay.pageParam,'page');A.equal(r.pages.length,6);A.deepEqual(r.pageGroups,[[1,2,3].map(n=>site+'/search?q=wood&page='+n),[1,2,3].map(n=>site+'/search?q=stone&page='+n)]);A.equal(R.parseWorkflow(JSON.stringify(p)).executionPlan.stages.find(x=>x.stage==='pagination').executor,'bounded-numeric-pagination');for(const bad of [{...p,rule:C.rule({...p.rule,pagination:rule.pagination})},{...p,terminal:id(2)},{...p,template:template.replace('page=','token='),rule:C.rule({...p.rule,pagination:{...p.rule.pagination,param:'token'}})}])A.throws(()=>R.workflowTrialPlan(JSON.stringify(bad),sites,{'0':bad.template},{},undefined,'wood','stone'));});
 await t('V5 actual trial handler dispatches two POST actions through common executor',async()=>{const r=await trial('ok',false,v5);A.match(r.status,/V5 POST 表单实际交接/);A.match(r.status,/样本核验通过/);A.equal(r.submissions,2);A.equal(r.checkpoint.state,'verified');});
 await t('V5 unknown receipt or redirect never replays on read-only recovery',async()=>{for(const mode of ['form-unknown','form-redirect']){const r=await trial(mode,false,v5);A.equal(r.submissions,1);A.equal(r.created.length,1);A.equal(r.final.state,'failed');}});
 await t('V5 uncertain result sample recovery is read-only and preserves dispatch count',async()=>{const r=await trial('form-recovery',false,v5);A.equal(r.checkpoint.state,'failed');A.match(r.recovery,/恢复只读复核/);A.equal(r.submissions,2);A.equal(r.final.state,'verified');});
 const makeStageVerdicts=review=>Object.fromEntries(review.stages.map(stage=>[stage.id,stage.evidenceOptions?.length?{verdict:'confirmed',node:stage.evidenceOptions[0].id,reason:'人工已核对该证据节点'}:{verdict:'not-applicable',node:null,reason:'人工核对后确认该站点不涉及此步骤'}]));
 const v6Get={...v4,version:6,formReplay:{...v4.formReplay,method:'GET',actionUrl:v4.template.replace('{query}','JINGSOU_WORKFLOW_QUERY')},stageVerdicts:makeStageVerdicts(R.parseWorkflow(JSON.stringify(v4)))};
 const v6Post={...v5,version:6,stageVerdicts:makeStageVerdicts(R.parseWorkflow(JSON.stringify(v5)))};
 await t('historical V6 journal and portable samples remain readable, not deployable, without rewriting history',async()=>{
  const legacyFrom=base=>{const {stageVerdicts,...rest}=base,sessionId=id(71),sampleId=id(72),first={revision:1,at:at+12,expectedOutcome:'expected entry',actualOutcome:'first observation',failureReason:'missing popup',verdict:'unexpected'},second={...first,revision:2,at:at+13,actualOutcome:'second observation',failureReason:'',verdict:'expected'};return {...rest,version:6,actionSessions:[{sessionId,site,recordMode:'single-document',state:'stopped',documentCount:1,eventCount:2,at:at+11,traceSignature:'old-trace-signature'}],annotations:[{...second,sampleId,sessionId,recordMode:'single-document',step:'entry',nodeIds:[id(1)],history:[first,second]}]};};
  const original=[legacyFrom(v4),legacyFrom(v5),legacyFrom({...pack,version:3,template:null,rule:null,bindings:[],observations:[],formReplay:null}),legacyFrom({...pack,version:3,mode:'image',template:null,rule:null,bindings:[],observations:[],formReplay:null})];
  for(const [i,p] of original.entries()){
   const before=JSON.stringify(p),r=R.parseWorkflowForReview(before);A.equal(JSON.stringify(p),before);A.equal(r.projection,null);A.ok(!r.imageExecutionCandidate);A.equal(r.legacyReview.deployable,false);A.equal(r.legacyReview.liveVerified,false);A.deepEqual(r.legacyReview.annotations,p.annotations);A.deepEqual(r.legacyReview.sessions,p.actionSessions);A.equal(r.pack.version,p.mode==='image'?3:6);A.ok(!Object.hasOwn(r.pack,'actionSessions'));A.ok(!Object.hasOwn(r.pack,'annotations'));if(i<2)A.equal(r.pack.formReplay.method,i===0?'GET':'POST');if(i===0)A.equal(r.pack.formReplay.actionUrl,v6Get.formReplay.actionUrl);if(p.mode==='keyword')A.ok(Object.values(r.pack.stageVerdicts).every(x=>x.verdict==='missing'));
   A.throws(()=>R.parseWorkflow(before));A.throws(()=>R.requireWorkflowExecutionPlan(r));
   const legacy={version:1,entries:[{rev:1,parent:null,at:Date.now(),pack:p}]},db=structuredClone(legacy),storage={get:async k=>({[k]:structuredClone(db)}),set:async x=>{db.entries=structuredClone(x[R.WORKFLOW_JOURNAL_KEY].entries);}},locks={request:async(_key,f)=>f()};
   const h=await R.workflowHistory(storage,site);A.deepEqual(h.rows[0].pack,p);A.deepEqual(db,legacy);await A.rejects(R.workflowExecutionFence(storage,before,h.heads[p.mode]));
   const saved=await R.saveWorkflowRevision(storage,locks,JSON.stringify(r.pack),h.heads[p.mode],site);A.equal(saved.rev,2);A.deepEqual(db.entries[0],legacy.entries[0]);A.equal(db.entries[1].parent,1);A.deepEqual(db.entries[1].pack,r.pack);
   const read=await R.workflowHistory(storage,site);A.equal(read.rows.length,2);A.deepEqual(read.rows[0].pack.annotations,p.annotations);
  }
  const good=original[0];for(const mutate of [p=>p.approved=true,p=>p.actionSessions[0].site='https://other.example',p=>p.actionSessions[0].at=Date.now()+100000,p=>p.annotations[0].nodeIds=[id(999)],p=>p.annotations[0].sessionId=id(999),p=>p.annotations.push(structuredClone(p.annotations[0])),p=>p.annotations[0].history[1].verdict='uncertain',p=>p.annotations[0].actualOutcome='tampered',p=>p.formReplay.entryUrl='https://other.example/',p=>p.formReplay.method='GET']){const bad=structuredClone(good);mutate(bad);A.throws(()=>R.parseWorkflowForReview(JSON.stringify(bad)));}
  const badJournal={version:1,entries:[{rev:1,parent:null,at:Date.now(),pack:good,sampleBinding:{}}]};A.throws(()=>R.workflowJournal(badJournal),/旧版行为链不得绑定/);
  A.equal(R.parseWorkflowForReview(JSON.stringify(good),Date.now()+365*86400000).legacyReview.annotations.length,1);
  A.equal(R.parseWorkflowForReview(JSON.stringify(v6Get)).legacyReview,undefined);A.deepEqual(R.parseWorkflowForReview(JSON.stringify(v6Get)).pack,R.parseWorkflow(JSON.stringify(v6Get)).pack);
 });
 await t('V6 requires eight per-stage human verdicts and linked evidence nodes for GET and POST',()=>{for(const p of [v6Get,v6Post]){const r=R.parseWorkflow(JSON.stringify(p));A.equal(r.pack.version,6);A.equal(r.pack.stageVerdicts.entry.verdict,'confirmed');A.ok(r.stages.every(x=>typeof x.machineObserved==='boolean'&&typeof x.inferredCandidate==='boolean'&&typeof x.missingEvidence==='boolean'));A.ok(!r.reasons.some(x=>x.startsWith('八步 ')));}A.equal(R.parseWorkflow(JSON.stringify(v6Get)).executionPlan.stages.find(x=>x.stage==='submit').executor,'native-get-form');A.equal(R.parseWorkflow(JSON.stringify(v6Get)).pack.formReplay.method,'GET');A.equal(R.parseWorkflow(JSON.stringify(v6Post)).pack.formReplay.method,'POST');});
 await t('shared executor admission checks exact ordered plan, capabilities, source and recovery before form execution',()=>{
  for(const payload of [pack,v4,v5,v6Get,v6Post]){
   const review=R.parseWorkflow(JSON.stringify(payload));A.equal(R.requireWorkflowExecutionPlan(review),review.executionPlan);
   for(const mutate of [
    r=>r.executionPlan.version=2,
    r=>r.executionPlan.site='https://other.example',
    r=>r.executionPlan.mode='image',
    r=>r.executionPlan.failurePolicy.sideEffectReplay='allowed',
    r=>r.executionPlan.failurePolicy.onError='retry',
    r=>r.executionPlan.failurePolicy.revisionFence='optional',
    r=>r.executionPlan.stages.reverse(),
    r=>r.executionPlan.stages[2].executor='manual-review',
    r=>r.executionPlan.stages[3].executor='manual-review',
    r=>r.executionPlan.stages[0].requiresHumanReview=false,
    r=>r.executionPlan.stages[4].execution='manual-review',
    r=>r.executionPlan.automatedStages=[]
   ]){
    const altered=structuredClone(review);mutate(altered);
    A.throws(()=>R.requireWorkflowExecutionPlan(altered),/正式执行器/);
    if(payload.formReplay)A.throws(()=>R.workflowFormAction(altered,'wood',payload.template.replace('{query}','wood')),/正式执行器/);
   }
  }
 });
 await t('V6 incomplete, forged and unjustified not-applicable verdicts block compilation',()=>{const uncertain={...v6Get,stageVerdicts:{...v6Get.stageVerdicts,entry:{verdict:'uncertain',node:null,reason:''}}};const review=R.parseWorkflow(JSON.stringify(uncertain));A.equal(review.projection,null);A.ok(review.reasons.some(x=>x.includes('八步 entry')));const forged={...v6Get,stageVerdicts:{...v6Get.stageVerdicts,entry:{verdict:'confirmed',node:'not-a-real-node',reason:''}}};A.throws(()=>R.parseWorkflow(JSON.stringify(forged)),/匹配证据/);const na={...v6Get,stageVerdicts:{...v6Get.stageVerdicts,popup:{verdict:'not-applicable',node:null,reason:''}}};A.throws(()=>R.parseWorkflow(JSON.stringify(na)),/不适用理由/);});
 await t('V6 mandatory and configured stages cannot be marked not applicable',()=>{
  const actionUrl=template.replace('{query}','JINGSOU_WORKFLOW_QUERY');
  const reviewed=changes=>{
   const draft={...v6Get,...changes};
   return {...draft,stageVerdicts:makeStageVerdicts(R.parseWorkflow(JSON.stringify(draft)))};
  };
  const numeric=reviewed({template,rule,formReplay:{...v6Get.formReplay,actionUrl}});
  const scrolling=reviewed({rule:C.rule({...v6Get.rule,scrollPlan:{steps:2,delay:300}})});
  const sourceNodes=rows.map((row,index)=>index===1?{...row,features:['image',...row.features].sort()}:row);
  const original=reviewed({rule:C.rule({...v6Get.rule,publisherImageLimit:1}),evidence:{...pack.evidence,nodes:sourceNodes}});
  const details='body > details:nth-of-type(1)';
  const trigger={feature:'search',selector:details+' > summary:nth-of-type(1)'};
  const search={feature:'search',selector:details+' > form:nth-of-type(1) > input:nth-of-type(1)'};
  const entry={...rows[0],from:id(4),transition:'spa-state-observed',sameUrlAsPrevious:true};
  const before={...snapshot(0),node:id(4),at,refs:[trigger]};
  const after={...snapshot(0),refs:[search]};
  const popup=reviewed({
   evidence:{...pack.evidence,nodeCount:4,nodes:[{...node(4,'home',['search'],null,'start'),at},entry,...rows.slice(1)]},
   bindings:[{node:id(4),...trigger},{node:id(1),...search},{node:id(2),...refs[1]}],
   observations:[{before,after,verdict:'expected'},{before:after,after:snapshot(1),verdict:'expected'}],
   formReplay:{...v6Get.formReplay,disclosure:details}
  });
  for(const [draft,stages] of [[v6Get,['entry','submit','success','collect']],[v6Post,['entry','submit','success','collect']],
    [numeric,['pagination']],[scrolling,['pagination']],[original,['original']],[popup,['popup']]]){
   const clean=R.parseWorkflow(JSON.stringify(draft));
   A.ok(clean.projection,JSON.stringify(clean.reasons));
   const originalPlan=clean.executionPlan.stages.find(row=>row.stage==='original');
   A.equal(originalPlan.executor,draft===original?'publisher-image-verifier':'manual-review');
   A.equal(originalPlan.requiresHumanReview,draft!==original);
   for(const stage of stages){
    const altered={...draft,stageVerdicts:{...draft.stageVerdicts,[stage]:{verdict:'not-applicable',node:null,reason:'人工标记为不适用'}}};
    const review=R.parseWorkflow(JSON.stringify(altered));
    A.equal(review.pack.stageVerdicts[stage].verdict,'not-applicable');
    A.equal(review.projection,null,stage);
    A.equal(review.stages.find(row=>row.id===stage).missingEvidence,true,stage);
    A.equal(review.executionPlan.stages.find(row=>row.stage==='original').executor,'manual-review',stage);
   }
  }
  const optional={...v6Get,stageVerdicts:{...v6Get.stageVerdicts,...Object.fromEntries(
    ['popup','pagination','original','recovery'].map(stage=>[stage,{verdict:'not-applicable',node:null,reason:'该规则未配置此操作'}]))}};
  A.equal(R.parseWorkflow(JSON.stringify(optional)).projection,'keyword-get-collection');
 });
 await t('saved V6 repair draft cannot authorize an existing formal entry',async()=>{
  const values={};
  const storage={get:async key=>({[key]:structuredClone(values[key])}),set:async change=>Object.assign(values,structuredClone(change))};
  const locks={request:async(_key,fn)=>fn()};
  const repair={...v6Get,stageVerdicts:{...v6Get.stageVerdicts,entry:{verdict:'not-applicable',node:null,reason:'人工标记为不适用'}}};
  const {rev,token}=await R.saveWorkflowRevision(storage,locks,JSON.stringify(repair),null,site);
  const {rows}=await R.workflowHistory(storage,site);
  A.equal(rows[0].rev,rev);
  A.equal(rows[0].pack.stageVerdicts.entry.verdict,'not-applicable');
  values[R.JOURNAL_KEY]=R.appendJournal(undefined,[{id:'0',site,template:repair.template,rule:repair.rule,terms:[],
   workflowSource:token,formReplay:true}]);
  const target={id:'0',url:site+'/search?q=wood'};
  await A.rejects(R.formalWorkflowForm(storage,target,repair.template,repair.rule,'wood'),/规则无法编译/);
  await A.rejects(R.formalWorkflowExport(storage,target,repair.template,repair.rule),/规则无法编译/);
 });
 await t('form deployment cannot silently downgrade through a selector-only revision or historical marker loss',async()=>{const row={site,template:v5.template,rule:v5.rule,terms:[],id:'0',workflowSource:{rev:1,sha256:'a'.repeat(64)},formReplay:true};const journal=R.appendJournal(undefined,[row]);const changed=C.rule({...v5.rule,card:'.other'});const upgrade=R.manualRevisionPlan({id:'0',url:site},v5.template,v5.rule,changed);A.throws(()=>R.appendJournal(journal,upgrade),/不得被未核验/);const prior=journal.entries[0],legacy={version:1,entries:[prior,{...prior,rev:2,action:'upgrade',rule:changed,previousRule:prior.rule}]};delete legacy.entries[1].formReplay;delete legacy.entries[1].workflowSource;const storage={get:async k=>({[k]:legacy})};await A.rejects(R.formalWorkflowMarker(storage,{id:'0',url:site+'/search?q=wood'},v5.template),/禁止降级/);});
 const makeActionTrace=(mode='keyword')=>{
  const chain=R.createActionChain(site,7,at,'session-v7-'+mode),token='00000000-0000-4000-8000-000000000007',liveDoc='live-document-'+mode,sender={tab:{id:7},frameId:0,documentId:liveDoc,url:site};
  chain.attach(token,liveDoc,at+1);
  const no={alert:false,busy:false,modal:false},yesModal={...no,modal:true},events=mode==='image'?[
   ['upload-control','body > button:nth-of-type(1)',no],['modal-opened',null,yesModal],
   ['file','body > input:nth-of-type(1)',yesModal],['submit-trigger','body > button:nth-of-type(2)',yesModal],
   ['busy-started',null,{...yesModal,busy:true}],['busy-ended',null,yesModal],
   ['result-container','body > main:nth-of-type(1)',no],['result-card','body > article:nth-of-type(1)',no],
   ['result-title','body > article:nth-of-type(1) > h2:nth-of-type(1)',no],['result-link','body > article:nth-of-type(1) > a:nth-of-type(1)',no],
   ['pagination','body > nav:nth-of-type(1) > a:nth-of-type(2)',no],['image-candidate','body > article:nth-of-type(1) > img:nth-of-type(1)',no],
   ['alert-present',null,{...no,alert:true}],['alert-cleared',null,no]
  ]:[
   ['search-control','body > button:nth-of-type(1)',no],['modal-opened',null,yesModal],
   ['field','body > input:nth-of-type(1)',yesModal],['submit','body > button:nth-of-type(2)',yesModal],
   ['busy-started',null,{...yesModal,busy:true}],['busy-ended',null,yesModal],
   ['result-container','body > main:nth-of-type(1)',no],['result-card','body > article:nth-of-type(1)',no],
   ['result-title','body > article:nth-of-type(1) > h2:nth-of-type(1)',no],['result-link','body > article:nth-of-type(1) > a:nth-of-type(1)',no],
   ['pagination','body > nav:nth-of-type(1) > a:nth-of-type(2)',no],['image-candidate','body > article:nth-of-type(1) > img:nth-of-type(1)',no],
   ['alert-present',null,{...no,alert:true}],['alert-cleared',null,no]
  ];
  events.forEach(([kind,selector,signals],i)=>A.equal(chain.receive({type:'jingsouActionChain',token,kind:'event',seq:i+1,at:at+2+i,event:{kind,selector,signals}},sender,at+2+i),true,kind));
  A.equal(chain.receive({type:'jingsouActionChain',token,kind:'stopped',seq:events.length,event:null},sender,at+3+events.length),true);
  chain.finish('stopped');return chain.result();
 };
 const actionTrace=makeActionTrace('keyword'),actionMarkers=[
  {documentId:'document-1',kind:'search',selector:'body > input:nth-of-type(1)',triggerSelector:null},
  {documentId:'document-1',kind:'results',selector:'body > main:nth-of-type(1)',triggerSelector:null},
  {documentId:'document-1',kind:'pagination',selector:'body > nav:nth-of-type(1) > a:nth-of-type(2)',triggerSelector:null},
  {documentId:'document-1',kind:'image',selector:'body > article:nth-of-type(1) > img:nth-of-type(1)',triggerSelector:null}
 ];
 const uncertainVerdicts=Object.fromEntries(R.WORKFLOW_STAGES.map(stage=>[stage,{verdict:'uncertain',node:null,reason:''}]));
 const v7Draft={...v6Get,version:7,actionTrace,actionMarkers,stageVerdicts:uncertainVerdicts};
 const v7Candidates=R.parseWorkflow(JSON.stringify(v7Draft));
 const v7Verdicts=Object.fromEntries(v7Candidates.stages.map(stage=>{const event=stage.evidenceOptions.find(option=>option.source==='action-trace');return [stage.id,event?{verdict:'confirmed',node:event.id,reason:'人工核对对应录制事件'}:{verdict:'uncertain',node:null,reason:''}];}));
 const v7={...v7Draft,stageVerdicts:v7Verdicts};
 await t('V7 embeds the complete action recording and marker references in one reusable workflow revision',()=>{
  const review=R.parseWorkflow(JSON.stringify(v7));A.equal(review.pack.version,7);A.deepEqual(review.pack.actionTrace,actionTrace);A.deepEqual(review.pack.actionMarkers,actionMarkers);A.ok(review.actionTraceReview);A.ok(review.stages.every(stage=>stage.evidenceOptions.some(option=>option.source==='action-trace')));A.equal(review.projection,'keyword-get-collection');A.equal(R.workflowProjection(JSON.stringify(v7)).entries.length,1);
 });
 await t('V7 event evidence is bound to exact stage and cannot be forged or reassigned',()=>{
  const forged={...v7,stageVerdicts:{...v7.stageVerdicts,entry:{...v7.stageVerdicts.entry,node:'action:forged-event'}}};A.throws(()=>R.parseWorkflow(JSON.stringify(forged)),/匹配证据/);
  const changed=structuredClone(v7);const event=changed.actionTrace.segments[0].events.find(row=>row.eventId===changed.stageVerdicts.entry.node.slice('action:'.length));event.kind='field';event.structureSummary.kind='field';A.throws(()=>R.parseWorkflow(JSON.stringify(changed)),/匹配证据/);
  const wrongSite=structuredClone(v7);wrongSite.actionTrace.site='https://other.example';A.throws(()=>R.parseWorkflow(JSON.stringify(wrongSite)),/来源不一致/);
  const badMarker=structuredClone(v7);badMarker.actionMarkers[0].selector='#not-a-bounded-selector';A.throws(()=>R.parseWorkflow(JSON.stringify(badMarker)),/标记证据无效/);
 });
 await t('V7 image upload behavior can be saved with the same eight-stage evidence contract but cannot bypass the existing upload executor gate',async()=>{
  const trace=makeActionTrace('image'),markers=[{documentId:'document-1',kind:'upload',selector:'body > input:nth-of-type(1)',triggerSelector:'body > button:nth-of-type(1)'},{documentId:'document-1',kind:'results',selector:'body > main:nth-of-type(1)',triggerSelector:null}];
  const imageNodes=[node(1,'upload',['upload'],null,'start'),node(2,'search',['results'],id(1),'upload-result-observed')];
  const imageEvidence={format:'jingsou-page-chain-evidence',version:1,origin:site,exportedAt:at+10,nodeCount:2,nodes:imageNodes};
  const base={...v7,mode:'image',template:null,formReplay:null,evidence:imageEvidence,terminal:id(2),bindings:[],observations:[],actionTrace:trace,actionMarkers:markers,stageVerdicts:uncertainVerdicts};
  const candidate=R.parseWorkflow(JSON.stringify(base)),verdicts=Object.fromEntries(candidate.stages.map(stage=>{const event=stage.evidenceOptions.find(option=>option.source==='action-trace');return [stage.id,event?{verdict:'confirmed',node:event.id,reason:'人工核对上传行为事件'}:{verdict:'uncertain',node:null,reason:''}];}));
  const savedPack={...base,stageVerdicts:verdicts},review=R.parseWorkflow(JSON.stringify(savedPack));
  A.equal(review.pack.mode,'image');A.deepEqual(review.pack.actionTrace,trace);A.ok(review.pack.actionTrace);A.equal(review.projection,null);A.ok(review.reasons.some(reason=>reason.includes('现有学习上传规则')));
  A.equal(R.inferActionChain(trace,markers).uploadDraft.ready,false);
  const values={},storage={get:async key=>({[key]:structuredClone(values[key])}),set:async change=>Object.assign(values,structuredClone(change))},locks={request:async(_key,fn)=>fn()};
  const result=await R.saveWorkflowRevision(storage,locks,JSON.stringify(savedPack),null,site),history=await R.workflowHistory(storage,site);
  A.equal(result.status,'saved');A.deepEqual(history.rows[0].pack.actionTrace,trace);A.equal(history.rows[0].pack.stageVerdicts.recovery.verdict,'confirmed');
  await A.rejects(async()=>R.workflowProjection(JSON.stringify(savedPack)),/不能交给正式执行器/);
 });
 await t('V7 keyword deployment consumes the exact saved action-trace revision and refuses stale provenance',async()=>{
  const values={},storage={get:async key=>({[key]:structuredClone(values[key])}),set:async change=>Object.assign(values,structuredClone(change))},locks={request:async(_key,fn)=>fn()};
  const saved=await R.saveWorkflowRevision(storage,locks,JSON.stringify(v7),null,site),target={id:'0',url:site+'/search?q=wood'};
  values[R.JOURNAL_KEY]=R.appendJournal(undefined,[{id:'0',site,template:v7.template,rule:v7.rule,terms:[],workflowSource:saved.token,formReplay:true}]);
  const action=await R.formalWorkflowForm(storage,target,v7.template,v7.rule,'wood');
  A.equal(action.source.rev,saved.rev);A.equal(action.revision,1);A.deepEqual(JSON.parse(action.workflowText).actionTrace,actionTrace);
  const tampered=structuredClone(values[R.WORKFLOW_JOURNAL_KEY]);tampered.entries[0].pack.actionTrace.segments[0].events[0].kind='field';values[R.WORKFLOW_JOURNAL_KEY]=tampered;
  await A.rejects(R.formalWorkflowForm(storage,target,v7.template,v7.rule,'wood'));
 });
 await t('V8 image workflow binds one saved eight-stage revision to the exact active learned upload rule and result collector',async()=>{
 const trace=makeActionTrace('image'),markers=[{documentId:'document-1',kind:'upload',selector:'body > input:nth-of-type(1)',triggerSelector:'body > button:nth-of-type(1)'},{documentId:'document-1',kind:'results',selector:'body > main:nth-of-type(1)',triggerSelector:null}],imageNodes=[node(1,'upload',['upload'],null,'start'),node(2,'search',['results'],id(1),'upload-result-observed')],imageEvidence={format:'jingsou-page-chain-evidence',version:1,origin:site,exportedAt:at+10,nodeCount:2,nodes:imageNodes};
 const imageRule={card:'article.card',title:'h2',link:'a',cover:'img'},engineId='custom-11111111-1111-4111-8111-111111111111',uploadRuleId='upload-rule-22222222-2222-4222-8222-222222222222',sha='a'.repeat(64),ref={engineId,ruleId:uploadRuleId,revision:1,sha256:sha};
 const base={...v7,version:8,mode:'image',template:null,formReplay:null,rule:imageRule,evidence:imageEvidence,terminal:id(2),bindings:[],observations:[],actionTrace:trace,actionMarkers:markers,uploadRuleRef:ref};
 const first=R.parseWorkflow(JSON.stringify({...base,stageVerdicts:uncertainVerdicts})),verdicts=Object.fromEntries(first.stages.map(stage=>{const event=stage.evidenceOptions.find(option=>option.source==='action-trace');return [stage.id,event?{verdict:'confirmed',node:event.id,reason:'人工核对图片行为事件'}:{verdict:'not-applicable',node:null,reason:'当前网站该步骤无独立动作'}];}));
 const pack={...base,stageVerdicts:verdicts},review=R.parseWorkflow(JSON.stringify(pack));A.equal(review.imageExecutionCandidate,true);A.equal(review.projection,null);A.equal(review.executionPlan.stages.find(x=>x.stage==='submit').executor,'learned-image-upload');A.equal(review.executionPlan.stages.find(x=>x.stage==='original').executor,'manual-review');A.ok(review.executionPlan.manualStages.includes('original'));A.ok(!review.executionPlan.automatedStages.includes('original'));A.equal(R.requireWorkflowExecutionPlan(review),review.executionPlan);const wrongPlan=structuredClone(review);wrongPlan.executionPlan.stages[6].executor='publisher-image-verifier';A.throws(()=>R.requireWorkflowExecutionPlan(wrongPlan),/阶段能力不一致/);
 const uploadRule={schemaVersion:1,ruleId:uploadRuleId,revision:1,sha256:sha,site,inputSelector:'body > input:nth-of-type(1)'},flow={version:1,steps:[],submitSelector:'body > button:nth-of-type(2)',resultRule:imageRule},engine={id:engineId,category:'reverse',home:site+'/',uploadSelector:uploadRule.inputSelector,uploadRule,uploadRuleStatus:'active',activeUploadRuleRevision:1,uploadRuleReceipt:{ruleId:uploadRuleId,revision:1,sha256:sha},uploadFlow:flow};
 const values={},storage={get:async key=>({[key]:structuredClone(values[key])}),set:async change=>Object.assign(values,structuredClone(change))},locks={request:async(_key,fn)=>fn()};
 const saved=await R.saveWorkflowRevision(storage,locks,JSON.stringify(pack),null,site),fence=await R.imageWorkflowExecutionFence(storage,site,saved.token,engine,uploadRule);A.equal(fence.revision,saved.rev);A.equal(await fence.isCurrent(),true);A.equal(fence.executionPlan.stages.find(x=>x.stage==='original').requiresHumanReview,true);
 const originalJournal=structuredClone(values.resourceAdaptiveWorkflowRevisionsV1);values.resourceAdaptiveWorkflowRevisionsV1.entries[0].pack.notes.recovery='tampered same revision';A.equal(await fence.isCurrent(),false);values.resourceAdaptiveWorkflowRevisionsV1=originalJournal;
 await A.rejects(R.imageWorkflowExecutionFence(storage,site,saved.token,{...engine,id:'custom-33333333-3333-4333-8333-333333333333'},uploadRule),/身份不一致/);
 await A.rejects(R.imageWorkflowExecutionFence(storage,site,saved.token,engine,{...uploadRule,revision:2}),/身份不一致/);
 const changed={...pack,notes:{...pack.notes,recovery:'保留人工暂停，不执行副作用恢复'}};await R.saveWorkflowRevision(storage,locks,JSON.stringify(changed),saved.token,site);A.equal(await fence.isCurrent(),false);
 {
 const now=Date.now(),retag=(tr,sessionId)=>({...structuredClone(tr),sessionId,segments:tr.segments.map(seg=>({...structuredClone(seg),events:seg.events.map(event=>({...structuredClone(event),eventId:sessionId+':'+seg.documentId+':'+event.seq}))}))});
 const main=retag(trace,id(88)),second=retag(trace,id(89)),revisedPack={...pack,actionTrace:main,stageVerdicts:Object.fromEntries(Object.entries(pack.stageVerdicts).map(([stage,v])=>[stage,{...v,node:v.node?.replace(trace.sessionId,main.sessionId)??null}]))};
 const arch=(tr,num)=>({id:id(num),at:now,revision:1,trace:tr,markerReview:markers,sampleReviews:R.WORKFLOW_STAGES.filter(stage=>revisedPack.stageVerdicts[stage].verdict!=='not-applicable').map(stage=>({stage,history:[{revision:1,at:now,eventId:R.actionSampleOptions(tr,markers)[stage][0].eventId,expectedOutcome:'预期',actualOutcome:'人工观察',failureReason:'',verdict:'expected'}]}))});
 const sampleFirst=arch(main,90),sampleOther=arch(second,91),selection=[[sampleFirst.id,1],[sampleOther.id,1]],key=R.ACTION_ARCHIVE_KEY;
 const state={[key]:[sampleFirst,sampleOther]},writes=[],locksOrder=[],store={get:async k=>({[k]:structuredClone(state[k])}),set:async change=>{writes.push(Object.keys(change).sort());Object.assign(state,structuredClone(change));}},held={request:async(k,fn)=>{locksOrder.push(k);return fn();}};
 const initial=await R.saveWorkflowRevision(store,held,JSON.stringify(revisedPack),null,site,async()=>true,()=>now);
 const engineRow={...engine,mode:'assist',workflowSource:initial.token};state.customEngines=[engineRow];writes.length=0;locksOrder.length=0;
 A.equal(R.workflowSampleReview(R.workflowDraft(revisedPack,now),[sampleFirst,sampleOther],now).readyForFormalReview,true);
 const bound=await R.saveWorkflowRevision(store,held,JSON.stringify(revisedPack),initial.token,site,async()=>true,()=>now,selection);
 A.equal(bound.rev,2);A.deepEqual(writes,[[R.WORKFLOW_JOURNAL_KEY,'customEngines'].sort()]);A.deepEqual(locksOrder,[R.WORKFLOW_JOURNAL_KEY,key,'jingsou-custom-engines']);
 A.equal(state.customEngines.length,1);A.deepEqual(state.customEngines[0],{...engineRow,workflowSource:bound.token});
 const active=await R.imageWorkflowExecutionFence(store,site,bound.token,state.customEngines[0],uploadRule,now);A.equal(active.sha256,bound.token.sha256);A.equal(await active.isCurrent(),true);
 await A.rejects(()=>R.imageWorkflowExecutionFence(store,site,initial.token,engineRow,uploadRule,now),/当前已保存修订/);
 const unchanged=await R.saveWorkflowRevision(store,held,JSON.stringify(revisedPack),bound.token,site,async()=>true,()=>now,selection);A.equal(unchanged.status,'unchanged');A.equal(writes.length,1);
 const stable=structuredClone(state);state.customEngines=[];await A.rejects(()=>R.saveWorkflowRevision(store,held,JSON.stringify(revisedPack),bound.token,site,async()=>true,()=>now,selection),/原引擎不存在/);A.equal(writes.length,1);
 state.customEngines=[{...stable.customEngines[0],uploadRuleStatus:'revoked'}];await A.rejects(()=>R.saveWorkflowRevision(store,held,JSON.stringify(revisedPack),bound.token,site,async()=>true,()=>now,selection),/身份不一致/);A.equal(writes.length,1);
 state.customEngines=[{...stable.customEngines[0],workflowSource:{rev:1,sha256:'0'.repeat(64)}}];await A.rejects(()=>R.saveWorkflowRevision(store,held,JSON.stringify(revisedPack),bound.token,site,async()=>true,()=>now,selection),/规则来源不一致/);A.equal(writes.length,1);
 state.customEngines=[engineRow];const recovered=await R.saveWorkflowRevision(store,held,JSON.stringify(revisedPack),bound.token,site,async()=>true,()=>now,selection);A.equal(recovered.status,'unchanged');A.deepEqual(state.customEngines[0].workflowSource,bound.token);A.equal(writes.length,2);
 }

 });
 await t('independent archived learning samples are revision-bound and never authorize execution',async()=>{
  function sampleTrace(id,at,site='https://design.example',extra={}){
 const doc='document-1',selector='body > button:nth-of-type(1)',signals={modal:false,busy:false,alert:false};
 return {version:2,schema:'jingsou-action-recording-1',sessionId:id,site,tabId:7,startedAt:at-10,state:'stopped',deployable:false,liveVerified:false,segments:[{documentId:doc,frameId:0,startedAt:at-10,complete:true,end:'stopped',events:[{eventId:id+':'+doc+':1',documentId:doc,frameId:0,tabId:7,seq:1,at:at-9,kind:'open-trigger',selector,beforeSignals:null,afterSignals:signals,signals,structureSummary:{kind:'open-trigger',selector}}]}],...extra};
}

  const now=Date.now(),a={id:id(70),at:now,revision:1,trace:sampleTrace(id(71),now)},b={id:id(72),at:now,revision:1,trace:sampleTrace(id(73),now)},key=R.ACTION_ARCHIVE_KEY,store={[key]:[a,b]};let writes=0;
  const storage={get:async k=>({[k]:structuredClone(store[k])}),set:async v=>{writes++;Object.assign(store,structuredClone(v));}},locks={request:async(_key,fn)=>fn()};
  const input=row=>({eventId:row.trace.segments[0].events[0].eventId,expectedOutcome:'入口可定位',actualOutcome:'已观察入口',failureReason:'',verdict:'expected'});
  const before=R.reviewActionArchiveSamples([a,b],now);A.equal(before.reports[0].stages[0].independentSamples,0);
  await A.rejects(()=>R.saveActionSampleReview(storage,locks,a.id,1,'collect',input(a),()=>now),/证据或修订/);A.equal(writes,0);
  const aa=await R.saveActionSampleReview(storage,locks,a.id,1,'entry',input(a),()=>now);
  const bb=await R.saveActionSampleReview(storage,locks,b.id,1,'entry',input(b),()=>now);
  const report=R.reviewActionArchiveSamples([aa,bb],now);A.equal(report.reports[0].stages[0].independentSamples,2);A.equal(report.reports[0].stages[0].readyForHumanReview,true);A.equal(report.reports[0].readyForHumanReview,false);A.equal(report.deployable,false);A.equal(report.liveVerified,false);
  const duplicate={...aa,id:id(74)};A.equal(R.reviewActionArchiveSamples([aa,duplicate],now).reports[0].stages[0].independentSamples,0);
  const other={...bb,trace:{...bb.trace,site:'https://other.example'}};A.ok(R.reviewActionArchiveSamples([aa,other],now).reports.every(r=>!r.stages[0].readyForHumanReview));
  await A.rejects(()=>R.saveActionSampleReview(storage,locks,a.id,1,'entry',input(a),()=>now),/已变化/);
  const revised=await R.saveActionSampleReview(storage,locks,a.id,2,'entry',{...input(a),verdict:'unexpected',actualOutcome:'未成功'},()=>now);A.equal(revised.sampleReviews[0].history.length,2);A.equal(revised.sampleReviews[0].history[0].verdict,'expected');A.equal(R.reviewActionArchiveSamples([revised,bb],now).reports[0].stages[0].readyForHumanReview,false);
  const snapshot=structuredClone(store[key]);await A.rejects(()=>R.saveActionArchive(storage,locks,a.id,sampleTrace(id(75),now),3,()=>now),/不可替换/);A.deepEqual(store[key],snapshot);
  const kept=await R.saveActionArchive(storage,locks,a.id,a.trace,3,()=>now);A.equal(kept,4);A.equal(store[key].find(r=>r.id===a.id).sampleReviews[0].history.length,2);
  const incomplete={...a,id:id(76),trace:{...a.trace,state:'recovered'}};A.equal(R.reviewActionArchiveSamples([incomplete],now).reports[0].sessionCount,0);
  A.equal(R.reviewActionArchiveSamples([{...a,id:id(77),trace:{...a.trace,state:'recording'}}],now).reports[0].sessionCount,0);
  for(const end of ['expired','context-changed','limit','navigation']){
   const abnormal=structuredClone(a);abnormal.trace.segments[0].end=end;
   A.equal(R.reviewActionArchiveSamples([abnormal],now).reports[0].sessionCount,0);
  }
  const wrongOrder=structuredClone(a);wrongOrder.trace.segments[0].documentId='document-2';const ev=wrongOrder.trace.segments[0].events[0];ev.documentId='document-2';ev.eventId=wrongOrder.trace.sessionId+':document-2:1';
  A.equal(R.reviewActionArchiveSamples([wrongOrder],now).reports[0].sessionCount,0);
  const premature={...a,at:now-20};A.equal(R.reviewActionArchiveSamples([premature],now).reports[0].sessionCount,0);
  const tooEarly=structuredClone(aa);tooEarly.sampleReviews[0].history[0].at=tooEarly.trace.startedAt;A.throws(()=>R.reviewActionArchiveSamples([tooEarly],now),/证据或修订/);
  const forged=structuredClone(aa);forged.sampleReviews[0].history[0].eventId='foreign';A.throws(()=>R.reviewActionArchiveSamples([forged],now),/证据或修订/);
  A.equal(R.actionArchiveRows([a,b],now).length,2);
 });
 await t('explicit independent sample snapshot binds the exact V7 revision and refuses revised evidence without granting deployment',async()=>{
  const now=Date.now(),retag=(trace,sessionId)=>({...structuredClone(trace),sessionId,segments:trace.segments.map(seg=>({...structuredClone(seg),events:seg.events.map(event=>({...structuredClone(event),eventId:sessionId+':'+seg.documentId+':'+event.seq}))}))});
  const main=retag(actionTrace,id(80)),second=retag(actionTrace,id(81)),reviewed={...v7,actionTrace:main,stageVerdicts:Object.fromEntries(Object.entries(v7.stageVerdicts).map(([k,v])=>[k,{...v,node:v.node?.replace(actionTrace.sessionId,main.sessionId)}]))};
  const review=R.workflowDraft(reviewed),arch=(trace,num)=>({id:id(num),at:now,revision:1,trace,markerReview:actionMarkers,sampleReviews:R.WORKFLOW_STAGES.map(stage=>({stage,history:[{revision:1,at:now,eventId:R.actionSampleOptions(trace,actionMarkers)[stage][0].eventId,expectedOutcome:'预期',actualOutcome:'人工观察',failureReason:'',verdict:'expected'}]}))});
  const first=arch(main,82),other=arch(second,83),key=R.ACTION_ARCHIVE_KEY,values={[key]:[first,other]},storage={get:async k=>({[k]:structuredClone(values[k])}),set:async v=>Object.assign(values,structuredClone(v))},locks={request:async(_k,fn)=>fn()};
  const selection=[[first.id,1],[other.id,1]],candidate=R.workflowSampleReview(review,[first,other],now);
  A.equal(candidate.readyForFormalReview,true);A.equal(candidate.deployable,false);A.equal(candidate.liveVerified,false);A.ok(candidate.stages.every(s=>s.ready));
  const bad=structuredClone(other);bad.sampleReviews[0].history[0].verdict='unexpected';A.equal(R.workflowSampleReview(review,[first,bad],now).readyForFormalReview,false);
  const old=await R.saveWorkflowRevision(storage,locks,JSON.stringify(reviewed),null,site,async()=>true,()=>now),saved=await R.saveWorkflowRevision(storage,locks,JSON.stringify(reviewed),old.token,site,async()=>true,()=>now,selection);
  A.notEqual(saved.token.sha256,old.token.sha256);A.equal(saved.rev,2);
  const history=await R.workflowHistory(storage,site,now);A.deepEqual(history.rows[1].sampleBinding.archives,[first,other].map(row=>({...row,trace:R.archiveActionSnapshot(row.trace)})));A.equal(history.rows[1].pack.version,7);
  const legacyJournal={version:1,entries:structuredClone(history.rows)};legacyJournal.entries[1].sampleBinding.archives=[first,other];A.deepEqual(R.workflowJournal(legacyJournal,now),legacyJournal,'legacy revision bytes and authorization hashes remain stable');
  A.deepEqual(await R.workflowExecutionFence(storage,JSON.stringify(reviewed),saved.token,now),saved.token);
  const target={id:'0',url:site+'/search?q=wood'};
  values[R.JOURNAL_KEY]=R.appendJournal(undefined,[{id:'0',site,template:reviewed.template,rule:reviewed.rule,terms:[],workflowSource:old.token,formReplay:true}]);
  await A.rejects(()=>R.formalWorkflowForm(storage,target,reviewed.template,reviewed.rule,'wood',now),/来源修订已变化/);
  values[R.JOURNAL_KEY]=R.appendJournal(undefined,[{id:'0',site,template:reviewed.template,rule:reviewed.rule,terms:[],workflowSource:saved.token,formReplay:true}]);
  A.equal((await R.formalWorkflowForm(storage,target,reviewed.template,reviewed.rule,'wood',now)).source.rev,saved.rev);
  await R.saveActionSampleReview(storage,locks,other.id,1,'entry',{eventId:other.sampleReviews[0].history[0].eventId,expectedOutcome:'预期',actualOutcome:'失败',failureReason:'人工复核反例',verdict:'unexpected'},()=>now);
  await A.rejects(()=>R.workflowExecutionFence(storage,JSON.stringify(reviewed),saved.token,now),/样本的修订已变化/);
  await A.rejects(()=>R.formalWorkflowForm(storage,target,reviewed.template,reviewed.rule,'wood',now),/样本的修订已变化/);
  await A.rejects(()=>R.saveWorkflowRevision(storage,locks,JSON.stringify(reviewed),saved.token,site,async()=>true,()=>now,selection),/独立样本已变化/);
  const ordinary=await R.saveWorkflowRevision(storage,locks,JSON.stringify(reviewed),saved.token,site,async()=>true,()=>now);A.equal(ordinary.status,'unchanged');A.deepEqual(ordinary.token,saved.token);
  const changed={...reviewed,notes:{...reviewed.notes,entry:'修改后必须重新绑定'}};await A.rejects(()=>R.saveWorkflowRevision(storage,locks,JSON.stringify(changed),saved.token,site,async()=>true,()=>now),/重新绑定样本/);
  await R.deleteActionArchive(storage,locks,other.id,2);
  await A.rejects(()=>R.workflowExecutionFence(storage,JSON.stringify(reviewed),saved.token,now),/样本已删除或过期/);
  await A.rejects(()=>R.formalWorkflowForm(storage,target,reviewed.template,reviewed.rule,'wood',now),/样本已删除或过期/);
  values[key]=[first,other];
  await A.rejects(()=>R.workflowExecutionFence(storage,JSON.stringify(reviewed),saved.token,now+31*86400000),/样本已删除或过期/);
  const order=[],guardedLocks={request:async(k,f)=>{order.push(k);return f();}};
  const restored=await R.saveWorkflowRevision(storage,guardedLocks,JSON.stringify(changed),saved.token,site,async()=>true,()=>now,selection);
  A.deepEqual(order,[R.WORKFLOW_JOURNAL_KEY,R.ACTION_ARCHIVE_KEY]);A.equal(restored.rev,3);
  A.deepEqual(await R.workflowExecutionFence(storage,JSON.stringify(changed),restored.token,now),restored.token);
 });
 console.log('TOTAL',n,'PASS; actual workbench handlers and document fences, simulated Chrome');
})().catch(e=>{console.error(e);process.exitCode=1});

/* Archived V2 observations must obey the same document-time and edge
 * contracts as the live recorder. Preserve valid observations and event IDs. */
{
 const site='https://design.example',token='00000000-0000-4000-8000-000000000001',m=R.createActionChain(site,7,1000,'00000000-0000-4000-8000-000000000099');
 const sender={tab:{id:7},frameId:0,documentId:'doc',url:site};
 m.attach(token,'doc',1100);
 A.equal(m.receive({type:'jingsouActionChain',token,kind:'event',seq:1,event:{kind:'modal-opened',selector:null,signals:{alert:false,busy:false,modal:true}}},sender,1101),true);
 m.receive({type:'jingsouActionChain',token,kind:'stopped',seq:1,event:null},sender,1102);m.finish('stopped');
 const base=m.result(),clone=()=>structuredClone(base);
 A.deepEqual(R.validateActionSnapshot(base),base);
 const early=clone();early.segments[0].events[0].at=1099;A.throws(()=>R.validateActionSnapshot(early));
 const wrong=clone();for(const k of ['signals','afterSignals'])wrong.segments[0].events[0][k].modal=false;A.throws(()=>R.validateActionSnapshot(wrong));
 for(const kind of ['modal-opened','result-no-cover']){const altered=clone(),e=altered.segments[0].events[0];e.kind=e.structureSummary.kind=kind;e.selector=e.structureSummary.selector='body > button:nth-of-type(1)';A.throws(()=>R.validateActionSnapshot(altered));}
 const forged=clone();forged.segments[0].events[0].eventId='forged';A.throws(()=>R.validateActionSnapshot(forged));
 console.log('PASS archived recording validation: document time, signal edges and identity');
}
