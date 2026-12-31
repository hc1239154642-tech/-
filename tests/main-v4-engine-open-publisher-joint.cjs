'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
async function exercise(g,b,A,URL){
 const cut=(s,a,z)=>{const i=s.indexOf(a),j=s.indexOf(z,i+1);if(i<0||j<=i)throw Error('anchor '+a);return s.slice(i,j)};
 const compile=(s,name,env)=>new Function(...Object.keys(env),s+'\nreturn '+name)(...Object.values(env));
 const rows=[];const t=async(name,fn)=>{try{await fn();rows.push({name,pass:true})}catch(e){rows.push({name,pass:false,error:String(e.message||e)})}};
 const defer=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject}};
 for(const variant of ['focus','busy','fallback','generation','task','late-error','late-focus'])await t('open existing '+variant,async()=>{
  const state={taskId:'T',taskCreatedAt:1,sourceImage:'ref',searchValue:'q',selected:new Set(['x']),engineCategory:'reverse'},node={textContent:'old'},calls=[],reply=defer();
  const run=compile(cut(g,'async function openEnginePage(','function asGalleryUploadEngine('),'openEnginePage',{state,$:()=>node,isCustomReverseEngine:()=>false,retryEngine:()=>calls.push('retry'),chrome:{runtime:{sendMessage:async m=>{calls.push(m);return reply.promise}}}});
  const promise=run({id:'bing',category:'reverse',name:'Bing'});
  if(['generation','late-error','late-focus'].includes(variant))state.taskCreatedAt++;
  if(variant==='task')state.taskId='U';
  if(['generation','task','late-error','late-focus'].includes(variant))node.textContent='new';
  if(variant==='late-error')reply.reject(Error('old error'));
  else reply.resolve({ok:true,focused:['focus','late-focus'].includes(variant),busy:variant==='busy'});
  await promise;
  A.equal(calls.filter(x=>x==='retry').length,variant==='fallback'?1:0);
  if(['generation','task','late-error','late-focus'].includes(variant))A.equal(node.textContent,'new');
  else if(variant==='focus')A.ok(node.textContent.includes('已打开'));
  else if(variant==='busy')A.ok(node.textContent.includes('正在启动'));
 });
 for(const variant of ['stable','generation','source','query','selection','task','late-success','late-error'])await t('open manual/design '+variant,async()=>{
  const state={taskId:'T',taskCreatedAt:1,sourceImage:'ref',searchValue:'q',selected:new Set(['x']),engineCategory:'reverse'},node={textContent:'old'},calls=[],read=defer(),reply=defer();
  const run=compile(cut(g,'async function openEnginePage(','function asGalleryUploadEngine('),'openEnginePage',{state,$:()=>node,isCustomReverseEngine:()=>true,galleryEngineValue:()=>read.promise,customReverseSummary:()=> 'opened',chrome:{runtime:{sendMessage:async m=>{calls.push(m);return reply.promise}}}});
  const promise=run({id:'custom',category:'reverse',name:'custom'});
  if(variant==='generation')state.taskCreatedAt++;if(variant==='source')state.sourceImage='other';if(variant==='query')state.searchValue='other';if(variant==='selection')state.selected.add('y');if(variant==='task')state.taskId='U';
  if(!['stable','late-success','late-error'].includes(variant))node.textContent='new';
  read.resolve('data:image/png;base64,AA==');await Promise.resolve();await Promise.resolve();
  if(variant.startsWith('late-')){state.taskCreatedAt++;node.textContent='new';}
  if(variant==='late-error')reply.reject(Error('old error'));else reply.resolve({ok:true});
  await promise;
  A.equal(calls.length,['stable','late-success','late-error'].includes(variant)?1:0);A.equal(node.textContent,variant==='stable'?'opened':'new');
 });
 for(const variant of ['valid','legacy','wrong-generation','generation-during-read','reassigned','shared','wrong-route','busy'])await t('worker focus '+variant,async()=>{
  const initial={taskId:'T',createdAt:1,engineTabs:{bing:7},engineStatuses:{bing:{status:'done'}}};let reads=0,writes=0;
  const next={...initial,engineTabs:{...initial.engineTabs}};
  if(variant==='generation-during-read')next.createdAt=2;
  if(variant==='reassigned')next.engineTabs.bing=9;
  if(variant==='shared')next.engineTabs.yandex=7;
  if(variant==='busy')next.engineStatuses={bing:{status:'continuing'}};
  const fn=compile(cut(b,'async function focusGalleryEnginePage(','async function retryGalleryEngineOnce('),'focusGalleryEnginePage',{URL,collectorTabOwners:new Map([[7,{taskId:'T',engineId:'bing'}]]),confirmedGalleryTab:async()=>undefined,readGalleryTask:async()=>++reads===1?initial:next,ENGINE_CATALOG:[{id:'bing'}],isExistingEngineResultRoute:(_e,u)=>u==='https://bing.test/results',uploadHome:()=> 'https://bing.test/',isGalleryEngineBusy:()=>false,chrome:{tabs:{get:async()=>variant==='busy'?null:{id:7,url:variant==='wrong-route'?'https://foreign.test/':'https://bing.test/results'},update:async()=>{writes++}}}});
  let result,err;try{result=await fn('T','bing',variant==='legacy'?undefined:variant==='wrong-generation'?2:1)}catch(e){err=e}
  if(['wrong-generation','generation-during-read','reassigned'].includes(variant)){A.ok(err);A.equal(writes,0);}else{A.equal(!!err,false);A.equal(writes,['valid','legacy'].includes(variant)?1:0);if(variant==='busy')A.equal(result.busy,true);}
 });
 for(const variant of ['permission-denied','permission-switch','permission-error-switch','fetch-switch','commit-switch','stable'])await t('publisher '+variant,async()=>{
  const state={taskId:'T',taskCreatedAt:1,images:[{resultId:'a',url:'https://i.test/a',sourcePage:'https://p.test/a'}]},nodes={},reads=[],permission=defer();let writes=0;
  const $=id=>nodes[id]??(nodes[id]={disabled:false,textContent:'old'});
  const env={state,$,URL,getImageSourcePage:x=>x.sourcePage,resultSelectionId:x=>x.resultId,chrome:{permissions:{request:()=>permission.promise},storage:{local:{}}},navigator:{locks:{}},JingSouGalleryQuality:{publicHttpsUrl:()=>true,commitGalleryEvidence:async()=>{writes++;if(variant==='commit-switch'){state.taskCreatedAt++;$('#publisherIndexStatus').textContent='new';return null;}return {images:state.images}}},AbortController:class{constructor(){this.signal={}}abort(){}},setTimeout:()=>1,clearTimeout(){},TextDecoder:class{decode(){return ''}},DOMParser:class{parseFromString(){return {querySelector:()=>null,querySelectorAll:()=>[],body:{textContent:'text'}}}},fetch:async u=>{reads.push(u);if(variant==='fetch-switch'){state.taskCreatedAt++;$('#publisherIndexStatus').textContent='new';}return {ok:true,headers:{get:k=>k==='content-type'?'text/html':null},body:{getReader:()=>({read:async()=>({done:true}),cancel:async()=>{}})}};},invalidatePixelEvidence(){},clearSearchFeedback(){},render(){}};
  const fn=compile(cut(g,'async function indexPublisherPages(','// Browser user-click initiation.'),'indexPublisherPages',env);
  const promise=fn(null,state.images);if(variant.includes('permission')&&variant.includes('switch')){state.taskCreatedAt++;$('#publisherIndexStatus').textContent='new';}
  if(variant==='permission-error-switch')permission.reject(Error('old error'));else permission.resolve(variant!=='permission-denied');await promise;
  A.equal($('#indexPublisherPages').disabled,false);
  if(variant.includes('switch'))A.equal($('#publisherIndexStatus').textContent,'new');
  if(variant.startsWith('permission'))A.equal(reads.length,0);
  if(variant==='fetch-switch')A.equal(writes,0);
  if(variant==='stable')A.equal(writes,1);
 });
 return rows;
}
exercise(fs.readFileSync('gallery.js','utf8'),fs.readFileSync('background.js','utf8'),A,URL).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});


// Initial engine setup failures retain the exact failing substage and a sanitized code.
{
 const source=fs.readFileSync('background.js','utf8');
 const a=source.indexOf('function safeInitFailureCode('),b=source.indexOf('\nfunction recordEngineDiagnostic(',a);
 A.ok(a>=0&&b>a,'safe init error projection remains directly testable');
 const safe=new Function(source.slice(a,b)+'\nreturn safeInitFailureCode;')();
 A.equal(safe({code:'ERR_BLOCKED_BY_CLIENT'}),'ERR_BLOCKED_BY_CLIENT');
 A.equal(safe({code:'COLLECTOR_GROUP_READ_FAILED'}),'INIT_COLLECTOR_GROUP_READ_FAILED');
 A.equal(safe({name:'TypeError',message:'private path'}),'INIT_TYPE_ERROR');
 A.equal(safe(new Error('private URL and user text')),'INIT_ERROR');
 const a2=source.indexOf('const searchEngine = async');
 const b2=source.indexOf('const directEngines=',a2);
 A.ok(a2>=0&&b2>a2,'production engine runner remains locatable');
 const runner=source.slice(a2,b2);
 for(const phase of ['ENGINE_PREFLIGHT','SAFE_POINT','COLLECTOR_TAB_CREATE','COLLECTOR_TAB_TRACE','COLLECTOR_PAGE_READY'])
  A.ok(runner.includes('failurePhase="'+phase+'"'),'init phase recorded: '+phase);
 A.match(runner,/stage:"ENGINE_INIT_"\+failurePhase\+"_FAILED"/);
}

(async()=>{
 const source=fs.readFileSync('gallery.js','utf8');
 const extract=(start,end)=>{const a=source.indexOf(start),b=source.indexOf(end,a+start.length);A.ok(a>=0&&b>a,'gallery source function exists: '+start);return source.slice(a,b);};
 const engineValue=extract('async function galleryEngineValue(engine) {','async function readGalleryImage(');
 const state={engineCategory:'keyword',images:[{id:'r1',url:'https://img.example/preview.jpg',originalUrl:'https://img.example/original.jpg'}],selected:new Set(['r1']),sourceImage:'',searchValue:'a keyword'};
 const valueFn=new Function('state','$','resultSelectionId','readGalleryImage','isCustomReverseEngine',engineValue+'\nreturn galleryEngineValue;')(
  state,()=>({checked:true}),image=>image.id,async()=> 'data:image/png;base64,AA==',()=>false);
 A.equal(await valueFn({id:'google-lens',category:'reverse',mode:'url'}),'https://img.example/original.jpg','reverse search reads the selected gallery image even when the source task was keyword search');
 A.equal(await valueFn({id:'yandex-kz',category:'reverse',mode:'url'}),'data:image/png;base64,AA==','file-only reverse engines still receive a prepared image');
 state.engineCategory='reverse';
 A.equal(await valueFn({id:'google-images',category:'keyword',mode:'keyword'}),'','do not treat a reverse-image source URL as a keyword query');
 const groupSource=extract('async function openEngineGroup(name,items){','function textTaskCategory(');
 const stateForGroup={taskId:'T',taskCreatedAt:9,sourceImage:'ref',searchValue:'q',selected:new Set(['img']),running:false};
 const summary={textContent:''},calls=[];
 const chrome={runtime:{sendMessage:async message=>{
  calls.push(message);
  if(message.type==='focusGalleryEnginePage')return {ok:true,focused:false,busy:false};
  if(message.type==='openSearches')return {ok:true,count:message.engines.length};
  if(message.type==='openCustomReverseSearches')return {ok:true,results:message.engineIds.map(id=>({name:id,status:'opened'}))};
  return {ok:false};
 }}};
 const normalizeGalleryTaskCategory=value=>value==='design'?'keyword':value==='reverse'||value==='keyword'?value:null;
  const groupFn=new Function('state','$','isCustomReverseEngine','galleryEngineValue','asGalleryUploadEngine','chrome','normalizeGalleryTaskCategory',groupSource+'\nreturn openEngineGroup;')(
   stateForGroup,()=>summary,engine=>engine.custom===true,
   async engine=>engine.mode==='assist'?'data:image/png;base64,AA==':'https://img.example/original.jpg',
   engine=>({...engine,prepared:true}),chrome,normalizeGalleryTaskCategory);
  const accepted=await groupFn('Google',[{id:'google-lens',category:'reverse',mode:'url'},
  {id:'google-lens-jp',category:'reverse',mode:'url'},
  {id:'yandex-kz',category:'reverse',mode:'assist'},
  {id:'custom-a',category:'reverse',mode:'assist',custom:true},
  {id:'custom-b',category:'reverse',mode:'assist',custom:true}]);
 A.equal(accepted,true,'all independent category/mode buckets can be submitted');
 const builtInCalls=calls.filter(row=>row.type==='openSearches');
 A.equal(builtInCalls.length,2,'built-in URL and file-input engines are submitted in separate batches');
 A.deepEqual(builtInCalls[0].engines.map(row=>row.id),['google-lens','google-lens-jp'],'same-mode built-in engines share one grouped request');
 A.equal(builtInCalls[0].groupTitle,'Google · 以图搜图');
 const customCall=calls.find(row=>row.type==='openCustomReverseSearches');
 A.deepEqual(customCall.engineIds,['custom-a','custom-b'],'custom reverse engines use their dedicated batch runner');
 A.equal(customCall.taskId,'T');
 A.match(summary.textContent,/5\/5/,'group summary reports actual accepted engine count');
  calls.length=0;
  const legacyAccepted=await groupFn('Legacy keyword group',[
   {id:'legacy-design-query',category:'design',mode:'keyword'},
   {id:'pending-design-candidate',category:'design',mode:'keyword',registryClass:'candidate',registryStatus:'pending-review',enabled:false,executable:false}
  ]);
  A.equal(legacyAccepted,true,'historical design query engines remain group-searchable as keyword engines');
  const legacyOpen=calls.find(row=>row.type==='openSearches');
  A.ok(legacyOpen,'legacy design formal engine remains in the keyword group');
  A.deepEqual(legacyOpen.engines.map(row=>[row.id,row.category]),[['legacy-design-query','keyword']],'legacy categories normalize before dispatch and pending candidates are excluded');
  A.equal(legacyOpen.groupTitle,'Legacy keyword group · 关键词');
  const runningState={...stateForGroup,selected:new Set(['img']),running:false};
 const runningCalls=[];
 const runningChrome={runtime:{sendMessage:async message=>{runningCalls.push(message);if(message.type==='focusGalleryEnginePage'){runningState.running=true;return {ok:true,focused:false,busy:false};}return {ok:true,count:1};}}};
 const runningFn=new Function("state","$","isCustomReverseEngine","galleryEngineValue","asGalleryUploadEngine","chrome","normalizeGalleryTaskCategory",groupSource+String.fromCharCode(10)+"return openEngineGroup;")(
   runningState,()=>summary,()=>false,async()=>"https://img.example/original.jpg",engine=>engine,runningChrome,normalizeGalleryTaskCategory);
  A.equal(await runningFn("Google",[{id:"google-lens",category:"reverse",mode:"url"}]),false,"task state transition invalidates the pending group-open operation");
 A.equal(runningCalls.some(row=>row.type==="openSearches"),false,"do not create untracked tabs after the task enters running state");
 const continuationSource=fs.readFileSync('gallery.js','utf8');
  const selectedContinuationStart=continuationSource.indexOf('async function continueSelectedEngine()'),selectedContinuationEnd=continuationSource.indexOf('\nfunction stopGalleryContinuation()',selectedContinuationStart);
  const taskContinuationStart=continuationSource.indexOf('function taskContinuationEngines()'),taskContinuationEnd=continuationSource.indexOf('\nasync function continueTaskEngines()',taskContinuationStart);
  A.ok(selectedContinuationStart>=0&&selectedContinuationEnd>selectedContinuationStart&&taskContinuationStart>=0&&taskContinuationEnd>taskContinuationStart,'gallery continuation entry points exist');
  const normalizerStart=continuationSource.indexOf('function normalizeGalleryTaskCategory('),normalizerEnd=continuationSource.indexOf('\nfunction inferEngineCategory(',normalizerStart);
  const normalizer=new Function(continuationSource.slice(normalizerStart,normalizerEnd)+'\nreturn normalizeGalleryTaskCategory;')();
  const continueState={taskId:'T',taskCreatedAt:10,activeEngineId:'legacy-design-query',
   engineStatuses:{'legacy-design-query':{status:'done'},'reverse-formal':{status:'done'},'pending-design-candidate':{status:'done'},'unknown-category':{status:'done'}},
   images:[{engineId:'legacy-design-query'},{engineId:'reverse-formal'},{engineId:'pending-design-candidate'},{engineId:'unknown-category'}],
   engineCatalog:[
    {id:'legacy-design-query',category:'design',mode:'keyword'},
    {id:'reverse-formal',category:'reverse',mode:'url'},
    {id:'pending-design-candidate',category:'design',mode:'manual',registryClass:'candidate',registryStatus:'pending-review',executable:false},
    {id:'unknown-category',category:'other',mode:'manual'}
   ]};
  const continuationCalls=[],continuationStatus={textContent:''};
  const continueFns=new Function('state','$','stopGalleryContinuation','isCustomReverseEngine','collectExistingEngineFromGallery','normalizeGalleryTaskCategory',
   continuationSource.slice(selectedContinuationStart,selectedContinuationEnd)+'\n'+continuationSource.slice(taskContinuationStart,taskContinuationEnd)+
   '\nreturn {continueSelectedEngine,taskContinuationEngines};')(
    continueState,()=>continuationStatus,()=>false,e=>e.custom===true,
    engine=>{continuationCalls.push(engine.id);return Promise.resolve(true);},normalizer);
  A.deepEqual(continueFns.taskContinuationEngines().engines.map(e=>e.id),['legacy-design-query','reverse-formal'],
   'legacy design query remains eligible for continuation while pending candidates and unknown categories are excluded');
  A.deepEqual(continueFns.taskContinuationEngines().skipped.sort(),['pending-design-candidate','unknown-category']);
  await continueFns.continueSelectedEngine();
  A.deepEqual(continuationCalls,['legacy-design-query'],'selected legacy design query uses its original engine and task identity');
  const categoryStart=source.indexOf('const categoryMode=$("#engineStripCategory")');
 A.ok(categoryStart>=0,'gallery exposes the explicit engine category selector');
 A.match(source.slice(categoryStart,categoryStart+500),/categoryMode/);
 A.match(source,/engine\.category !== "reverse"\) return state\.engineCategory==="reverse"\?"":state\.searchValue/);
 A.match(source,/async function openEngineGroup\(name,items\)/,'group action is independently available');
 const groupHandler=source.match(/openButton\.addEventListener\('click',event=>\{([\s\S]*?)\}\);/);
 A.ok(groupHandler,'group action keeps its own click listener separate from tile gestures');
 A.match(groupHandler[1],/event\.preventDefault\(\);event\.stopPropagation\(\)/,'group action suppresses summary/default propagation');
 A.match(groupHandler[1],/!sourceConsoleGroupsReady/,'group action refuses stale DOM while the gallery is refreshing');
 A.match(groupHandler[1],/engineGroupSelectionContext/,'group action checks the rendered task identity');
 A.ok(groupHandler[1].indexOf('engineGroupSelectionContext')<groupHandler[1].indexOf('void openEngineGroup(name,items)'),'task identity is checked before dispatching the group action');
 A.match(source,/void retryEngine\(engine\)/,'right-click tile preserves the established retry action');
 A.match(source,/engine\.category===state\.engineCategory\)return retryEngine\(engine\)/,'same-category missing-page fallback still uses retry');
})().catch(error=>{console.error(error);process.exitCode=1;});

{
 const source=fs.readFileSync('gallery.js','utf8');
 const categoryStart=source.indexOf('function textTaskCategory('),categoryEnd=source.indexOf('\nasync function renderSourceConsole()',categoryStart);
 A.ok(categoryStart>=0&&categoryEnd>categoryStart,'gallery task category projection exists');
 const normalizerStart=source.indexOf('function normalizeGalleryTaskCategory('),normalizerEnd=source.indexOf('\nfunction inferEngineCategory(',normalizerStart);
 const category=new Function(source.slice(normalizerStart,normalizerEnd)+'\n'+source.slice(categoryStart,categoryEnd)+'\nreturn {category:textTaskCategory,normalize:normalizeGalleryTaskCategory};')();
 A.equal(category.category('task','keyword'),'keyword','keyword tasks remain in the keyword domain');
 A.equal(category.category('task','design'),'keyword','historical design tasks project into the keyword domain');
 A.equal(category.category('task','text'),'keyword','historical text-mode tasks project into the keyword domain');
 A.equal(category.normalize('design'),'keyword');A.equal(category.normalize('reverse'),'reverse');A.equal(category.normalize('keyword'),'keyword');A.equal(category.normalize('unknown'),null);
 A.equal(category.category('task','reverse'),'reverse','reverse tasks remain reverse-only by default');
 A.equal(category.category('reverse','keyword'),'reverse','explicit reverse selector works from a keyword task');
 const retryStart=source.indexOf('async function retryEngine(engine,options={})'),retryEnd=source.indexOf('\n\nfunction refreshGalleryTextFilterState()',retryStart);
 A.ok(retryStart>=0&&retryEnd>retryStart,'gallery retry path remains testable');
 A.match(source.slice(retryStart,retryEnd),/selectedSnapshot===JSON\.stringify\(\[\.\.\.state\.selected\]\)/,'cross-category selected image is fenced against selection changes');
}

{
 const bugChain=require('../diagnostic-bugchain.js');
 const fields=['run-id','runtime-state','manager-identity','evidence-refs','attempt-history','private-url'];
 const report=bugChain.buildReport({taskId:'mismatch-task',events:[{
  taskId:'mismatch-task',engineId:'bing-visual',stage:'ENGINE_RUN_COMMIT_READBACK_MISMATCH',
  status:'failed',errorCode:'ENGINE_RUN_COMMIT_READBACK_MISMATCH',mismatchFields:fields
 }]});
 A.equal(report.chains.length,1);
 A.equal(report.chains[0].timeline[0].errorCode,'ENGINE_RUN_COMMIT_READBACK_MISMATCH');
 A.deepEqual(report.chains[0].timeline[0].mismatchFields,fields.slice(0,5),'only known readback mismatch fields survive BugChain export');
 const logReport=bugChain.buildReport({taskId:'mismatch-task',logs:[{
  taskId:'mismatch-task',engineId:'bing-visual',stage:'ENGINE_RUN_COMMIT_READBACK_MISMATCH',
  status:'failed',errorCode:'ENGINE_RUN_COMMIT_READBACK_MISMATCH',mismatchFields:fields
 }]});
 A.deepEqual(logReport.chains[0].timeline[0].mismatchFields,fields.slice(0,5),'diagnostic log preserves mismatch fields too');
}

{
 const source=fs.readFileSync('gallery.js','utf8');
 const categoryStart=source.indexOf('function textTaskCategory('),categoryEnd=source.indexOf('\nasync function renderSourceConsole()',categoryStart);
 A.ok(categoryStart>=0&&categoryEnd>categoryStart,'gallery task category projection exists');
 const normalizerStart=source.indexOf('function normalizeGalleryTaskCategory('),normalizerEnd=source.indexOf('\nfunction inferEngineCategory(',normalizerStart);
 const category=new Function(source.slice(normalizerStart,normalizerEnd)+'\n'+source.slice(categoryStart,categoryEnd)+'\nreturn {category:textTaskCategory,normalize:normalizeGalleryTaskCategory};')();
 A.equal(category.category('task','keyword'),'keyword','keyword tasks remain in the keyword domain');
 A.equal(category.category('task','design'),'keyword','historical design tasks project into the keyword domain');
 A.equal(category.category('task','text'),'keyword','historical text-mode tasks project into the keyword domain');
 A.equal(category.normalize('design'),'keyword');A.equal(category.normalize('reverse'),'reverse');A.equal(category.normalize('keyword'),'keyword');A.equal(category.normalize('unknown'),null);
 A.equal(category.category('task','reverse'),'reverse','reverse tasks remain reverse-only by default');
 A.equal(category.category('reverse','keyword'),'reverse','explicit reverse selector works from a keyword task');
 const retryStart=source.indexOf('async function retryEngine(engine,options={})'),retryEnd=source.indexOf('\n\nfunction refreshGalleryTextFilterState()',retryStart);
 A.ok(retryStart>=0&&retryEnd>retryStart,'gallery retry path remains testable');
 A.match(source.slice(retryStart,retryEnd),/selectedSnapshot===JSON\.stringify\(\[\.\.\.state\.selected\]\)/,'cross-category selected image is fenced against selection changes');
}

{
 const bugChain=require('../diagnostic-bugchain.js');
 const fields=['run-id','runtime-state','manager-identity','evidence-refs','attempt-history','private-url'];
 const report=bugChain.buildReport({taskId:'mismatch-task',events:[{
  taskId:'mismatch-task',engineId:'bing-visual',stage:'ENGINE_RUN_COMMIT_READBACK_MISMATCH',
  status:'failed',errorCode:'ENGINE_RUN_COMMIT_READBACK_MISMATCH',mismatchFields:fields
 }]});
 A.equal(report.chains.length,1);
 A.equal(report.chains[0].timeline[0].errorCode,'ENGINE_RUN_COMMIT_READBACK_MISMATCH');
 A.deepEqual(report.chains[0].timeline[0].mismatchFields,fields.slice(0,5),'only known readback mismatch fields survive BugChain export');
 const logReport=bugChain.buildReport({taskId:'mismatch-task',logs:[{
  taskId:'mismatch-task',engineId:'bing-visual',stage:'ENGINE_RUN_COMMIT_READBACK_MISMATCH',
  status:'failed',errorCode:'ENGINE_RUN_COMMIT_READBACK_MISMATCH',mismatchFields:fields
 }]});
 A.deepEqual(logReport.chains[0].timeline[0].mismatchFields,fields.slice(0,5),'diagnostic log preserves mismatch fields too');
}

{
 const backgroundSource=fs.readFileSync('background.js','utf8');
 A.match(backgroundSource,/const retryFailureStage=failureCode==="ENGINE_RUN_COMMIT_READBACK_MISMATCH"\?failureCode:"ENGINE_RETRY_PIPELINE_FAILED"/);
 A.match(backgroundSource,/stage:retryFailureStage,status:"failed"/);
 A.match(backgroundSource,/mismatchFields:Array\.isArray\(error\.details\)\?error\.details:\[\]/);
}

(async()=>{
 const backgroundSource=fs.readFileSync('background.js','utf8');
 const start=backgroundSource.indexOf('async function traceCollectorTab(');
 const end=backgroundSource.indexOf('\nasync function traceCollectorDocument(',start);
 A.ok(start>=0&&end>start,'traceCollectorTab production function exists');
 const body=backgroundSource.slice(start,end);
 async function runTrace({tabReads,groupRead,changeOwnerAt}){
  const owners=new Map(),groupRefs=new Map(),events=[];
  let reads=0,uuid=0;
  const chrome={
   tabs:{get:async id=>{reads++;if(changeOwnerAt===reads)owners.set(id,{taskId:'replacement-task',engineId:'replacement-engine'});
    return tabReads(reads);}},
   tabGroups:{get:async id=>groupRead(id,reads)}
  };
  const trace=new Function('collectorTabOwners','collectorGroupTraceRefs','crypto','recordBugTraceBatch','chrome',
   body+'\nreturn traceCollectorTab;')(
    owners,groupRefs,{randomUUID:()=>('id-'+(++uuid))},async rows=>{events.push(...rows);},chrome);
  const result=await trace(7,'trace-task','bing-visual');
  return {result,events,reads};
 }
 const tab=(groupId=9)=>({id:7,windowId:1,groupId});
 const readFailure=await runTrace({tabReads:()=>tab(),groupRead:async()=>{throw Error('group read denied');}});
 A.equal(readFailure.result,false);
 A.equal(readFailure.events.at(-1).stage,'COLLECTOR_GROUP_UNAVAILABLE');
 A.equal(readFailure.events.at(-1).errorCode,'COLLECTOR_GROUP_READ_FAILED');
 const missing=await runTrace({tabReads:()=>tab(),groupRead:async()=>null});
 A.equal(missing.events.at(-1).errorCode,'COLLECTOR_GROUP_PLACEMENT_CHANGED');
 const moved=await runTrace({tabReads:n=>tab(n===1?9:10),groupRead:async()=>({windowId:1})});
 A.equal(moved.events.at(-1).errorCode,'COLLECTOR_GROUP_PLACEMENT_CHANGED');
 const ownerFirst=await runTrace({tabReads:()=>tab(),groupRead:async()=>({windowId:1}),changeOwnerAt:1});
 A.equal(ownerFirst.events.at(-1).stage,'COLLECTOR_TAB_OWNERSHIP_CHANGED');
 A.equal(ownerFirst.events.at(-1).errorCode,'COLLECT_TAB_OWNER_CHANGED_DURING_TRACE');
 const ownerSecond=await runTrace({tabReads:()=>tab(),groupRead:async()=>({windowId:1}),changeOwnerAt:2});
 A.equal(ownerSecond.events.at(-1).stage,'COLLECTOR_TAB_OWNERSHIP_CHANGED');
 A.equal(ownerSecond.events.at(-1).errorCode,'COLLECT_TAB_OWNER_CHANGED_DURING_TRACE');
 console.log('PASS collector tab trace records group read, missing group, moved tab and owner replacement failures');
})().catch(error=>{console.error(error);process.exitCode=1;});
