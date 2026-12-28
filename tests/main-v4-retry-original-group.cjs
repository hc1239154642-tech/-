'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('background.js','utf8');
const start=source.indexOf('async function recoverCollectorGroup(');
const end=source.indexOf('\nasync function createRetryCollectorTab(',start);
assert.ok(start>=0&&end>start);
async function run({owned=true,url='https://lens.example/results',groupId=7,confirmed={},other=false,retained=false,foreign=false,cached=false,emptyMapping=false,retainedGroup=7,race='',onUpdate=()=>{},recheck=false,receiptValid=true,emptyTabs=false}={}){
 const tabs=new Map(emptyTabs?[]:[[10,{id:10,url,groupId,windowId:3}], [11,{id:11,url:'https://other.example/results',groupId:8,windowId:3}]]);
 const owners=new Map(owned?[[10,{taskId:'task-1',engineId:'lens'}]]:[]);
 if(retained){tabs.set(12,{id:12,url:'https://lens.example/results',groupId:retainedGroup,windowId:3});owners.set(12,{taskId:foreign?'task-other':'task-1',engineId:'lens'});}
 let reads=0;
 const ctx={collectorGroups:new Map(cached?[['task-1',7]]:[]),collectorWindows:new Map(),collectorTabOwners:owners,
 ENGINE_CATALOG:[{id:'lens'},{id:'other'}],URL,
 confirmedGalleryTab:async(_row,_engine,rows)=>receiptValid?rows[0].id:undefined,
 isExistingEngineResultRoute:(e,u)=>u==='https://'+e.id+'.example/results',
 uploadHome:e=>'https://'+e.id+'.example/',
 chrome:{tabs:{get:async id=>{
  if(!tabs.has(id))throw Error('missing');
  const tab={...tabs.get(id)};
  if(id===10){
   reads++;
   if(race==='pending'||race==='late-pending'&&reads===2)tab.pendingUrl='https://foreign.example/';
   if(race==='navigation'&&reads===2)tab.url='https://foreign.example/';
   if(race==='owner'&&reads===2)owners.set(id,{taskId:'other-task',engineId:'lens'});
   if(race==='late-group'&&reads===3)tab.groupId=8;
   if(race==='late-window'&&reads===3)tab.windowId=4;
   if(race==='late-owner'&&reads===3)owners.set(id,{taskId:'other-task',engineId:'lens'});
  }
  return tab;
 }},
 tabGroups:{get:async id=>({id,windowId:3}),update:async()=>{onUpdate()}},
 windows:{get:async id=>({id})}}};
 if(other){owners.set(11,{taskId:'task-1',engineId:'other'});}
 vm.runInNewContext(source.slice(start,end),ctx);
 return ctx.recoverCollectorGroup('task-1',confirmed,'lens',3,emptyMapping?{}:other?{lens:10,other:11}:{lens:10},recheck?{taskId:'task-1'}:null);
}
(async()=>{
 assert.equal((await run()).groupId,7,'owned initial search tab must recover original group without result receipt');
 assert.equal((await run({owned:false})).groupId,null,'unowned persisted tab ID cannot anchor group');
 const noTabs=await run({owned:false,emptyTabs:true,emptyMapping:true});
 assert.equal(noTabs.groupId,null,'deleting every search tab removes the physical group');
 assert.equal(noTabs.windowId,3,'the verified gallery window remains the replacement-group anchor');
 assert.equal((await run({url:'https://unrelated.example/'})).groupId,null,'repurposed tab cannot anchor group');
 assert.equal((await run({groupId:-1})).groupId,null,'ungrouped page cannot claim a group');
 await assert.rejects(()=>run({other:true}),/AMBIGUOUS/,'different owned groups remain ambiguous');
 assert.equal((await run({owned:false,confirmed:{lens:10}})).groupId,7,'document verified result still works after restart');
 assert.equal((await run({owned:false,retained:true,emptyMapping:true})).groupId,7,'unmapped retained failed retry anchors original group');
 assert.equal((await run({owned:false,retained:true,foreign:true,emptyMapping:true})).groupId,null,'different task retained page cannot anchor');
 await assert.rejects(()=>run({retained:true,retainedGroup:8}),/AMBIGUOUS/,'same-engine retained pages in different groups are not silently merged');
 assert.equal((await run({owned:false,cached:true,emptyMapping:true})).groupId,null,'cache alone cannot claim group');
 for(const race of ['pending','late-pending','navigation','owner','late-group','late-window','late-owner']){
  let updates=0;
  await assert.rejects(()=>run({race,onUpdate:()=>{updates++}}),/ORIGINAL_TASK_GROUP_CHANGED/,race+' cannot claim stale original group');
  assert.equal(updates,0,race+' must not modify group');
 }
 let updates=0;
 await assert.rejects(()=>run({owned:false,confirmed:{lens:10},race:'pending',onUpdate:()=>{updates++}}),/ORIGINAL_TASK_GROUP_CHANGED/,'verified tab cannot anchor during pending navigation');
 assert.equal(updates,0,'pending verified tab must not modify group');
 assert.equal((await run({owned:false,confirmed:{lens:10},recheck:true})).groupId,7,'fresh exact receipt still anchors');
 await assert.rejects(()=>run({owned:false,confirmed:{lens:10},recheck:true,receiptValid:false}),/ORIGINAL_TASK_GROUP_CHANGED/,'stale confirmed receipt must not anchor');
 console.log('PASS 21 original group recovery cases');
})().catch(e=>{console.error(e);process.exitCode=1});


async function focusOwnershipCases(){
 const a=source.indexOf('async function focusGalleryEnginePage('),b=source.indexOf('async function retryGalleryEngineOnce(',a);
 assert.ok(a>=0&&b>a);
 async function attempt({owner=null,verified=false,changed=false,pending=false}={}){
  const row={taskId:'task-1',createdAt:1,engineTabs:{lens:10},engineStatuses:{}};
  let reads=0,focused=0;const ctx={collectorTabOwners:new Map(owner?[[10,owner]]:[]),ENGINE_CATALOG:[{id:'lens'}],URL,
   readGalleryTask:async()=>{reads++;return changed&&reads===3?{...row,createdAt:2}:row},
   confirmedGalleryTab:async()=>verified?10:undefined,isExistingEngineResultRoute:()=>true,uploadHome:()=> 'https://lens.example/',
   isGalleryEngineBusy:()=>false,chrome:{tabs:{get:async()=>({id:10,url:'https://lens.example/results',pendingUrl:pending?'https://other.example/':undefined}),update:async()=>{focused++}}}};
  vm.runInNewContext(source.slice(a,b),ctx);
  const result=await ctx.focusGalleryEnginePage('task-1','lens',1);
  return {focused,result};
 }
 const owner={taskId:'task-1',engineId:'lens'};
 assert.equal((await attempt({owner})).focused,1);
 assert.equal((await attempt({verified:true})).focused,1);
 assert.equal((await attempt()).focused,0);
 assert.equal((await attempt({verified:true,owner:{taskId:'other',engineId:'lens'}})).focused,0);
 assert.equal((await attempt({owner,pending:true})).focused,0);
 await assert.rejects(()=>attempt({owner,changed:true}),/SEARCH_TASK_CHANGED/);
 console.log('PASS 6 focus ownership and generation cases');
}
focusOwnershipCases().catch(e=>{console.error(e);process.exitCode=1});


async function exercisePopupReuse(src,A){
 const start=src.indexOf('async function findPopupRetryTask('),end=src.indexOf('async function liveCollectSearches(',start);A.ok(start>=0&&end>start);
 const engine={id:'lens',category:'reverse'},row={taskId:'task',createdAt:5,engineCategory:'reverse',searchValue:'data:image/png;base64,A',sourceImage:'data:image/png;base64,A',engineStatuses:{lens:{status:'done'},bing:{status:'done'}}};
 let rows=new Map([['task',row]]),tabs=new Map([[1,'task'],[2,'task']]);
 let onRead=null;const env={galleryTabs:tabs,readGalleryTask:async id=>{const result=rows.get(id);onRead?.(id);return result;}};
 const find=new Function(...Object.keys(env),src.slice(start,end)+'\nreturn findPopupRetryTask;')(...Object.values(env));
 const run=()=>find(engine,row.searchValue,row.sourceImage);
 A.equal((await run()).taskId,'task');A.equal((await run()).createdAt,5);
 A.equal(await find(engine,'different',row.sourceImage),null);A.equal(await find(engine,row.searchValue,'different'),null);
 A.equal(await find({id:'new',category:'reverse'},row.searchValue,row.sourceImage),null);
 rows.set('task',{...row,engineStatuses:{lens:{}}});A.equal(await run(),null);rows.set('task',row);
 tabs.set(3,'other');rows.set('other',{...row,taskId:'other'});await A.rejects(run,/AMBIGUOUS/);
 tabs.delete(3);tabs.clear();A.equal(await run(),null);
 tabs.set(1,'task');onRead=()=>{tabs.set(3,'other');onRead=null;};await A.rejects(run,/GROUP_CHANGED/,'new gallery appeared during lookup');
 tabs.delete(3);onRead=()=>{tabs.clear();onRead=null;};await A.rejects(run,/GROUP_CHANGED/,'gallery closed during lookup');
 tabs.set(1,'task');onRead=()=>{rows.set('task',{...row,createdAt:6});onRead=null;};await A.rejects(run,/GROUP_CHANGED/,'replaced generation during lookup');
 return 11;
}

exercisePopupReuse(source,assert).then(n=>console.log('PASS popup reuse',n)).catch(e=>{console.error(e);process.exitCode=1});

async function exercisePreHandoffNavigation(src,A){
 const start=src.indexOf('async function inspectPreHandoffRetry('),end=src.indexOf('\n}',start)+2;
 A.ok(start>=0&&end>start);
 const url='https://de.pinterest.com/lens-search/';
 for(const mode of ['stable','pending','loading','late-pending','late-loading','late-navigation','late-removed','blocked','cancelled']){
  let reads=0,probes=0;
  const api={tabs:{get:async()=>{reads++;if(mode==='late-removed'&&reads>1)throw Error('removed');return {id:7,url:mode==='late-navigation'&&reads>1?'https://example.test/':url,status:mode==='loading'||mode==='late-loading'&&reads>1?'loading':'complete',pendingUrl:mode==='pending'||mode==='late-pending'&&reads>1?url:undefined};}},scripting:{executeScript:async({func})=>{probes++;return [{result:func()}]}}};
  const f=new Function('chrome','inspectPinterestPageState',src.slice(start,end)+'\nreturn inspectPreHandoffRetry;')(api,()=>({preHandoffBlocked:mode==='blocked'}));
  const r=await f(7,url,()=>mode!=='cancelled');
  A.equal(r.blocked,!['stable','cancelled'].includes(mode),mode);
  A.equal(r.taskCurrent,mode!=='cancelled',mode);
  if(['pending','loading'].includes(mode))A.equal(probes,0);
 }
 console.log('PASS nine pre-handoff navigation and cancellation scenarios');
}
exercisePreHandoffNavigation(source,assert).catch(e=>{console.error(e);process.exitCode=1;});


// Initial live-search engine tabs are part of the durable gallery task identity.
// This protects cross-engine gallery re-search after the MV3 worker restarts.
async function testPublishLiveEngineTabBindings(){
 const a=source.indexOf('async function publishLiveResults(');
 const b=source.indexOf('// Explicit recovery: read an EXISTING search-result tab',a);
 assert.ok(a>=0&&b>a,'publishLiveResults source range must exist');
 async function scenario({baseTabs,existingTabs={},expect,collision=false}){
  const task={taskId:'task-1',createdAt:7,images:[],engineTabs:{...existingTabs},engineStatuses:{}};
  const env={
   livePublishQueue:Promise.resolve(),
   galleryTabs:new Map([[90,'task-1']]),
   readGalleryTask:async id=>id==='task-1'?task:null,
   galleryGenerationMatches:(row,id,generation)=>row?.taskId===id&&row?.createdAt===generation,
   JingSouGalleryQuality:{retainAudit:(next)=>next},
   writeGalleryTask:async(snapshot)=>{Object.assign(task,snapshot);return true;},
   console
  };
  vm.runInNewContext(source.slice(a,b),env);
  const base={taskId:'task-1',createdAt:7,engineTabs:baseTabs};
  const operation=env.publishLiveResults(base,new Map(),{},false);
  if(collision)await assert.rejects(()=>operation,/GALLERY_TAB_ENGINE_CONFLICT/);
  else {
   await operation;
   assert.deepEqual(JSON.parse(JSON.stringify(task.engineTabs)),expect);
  }
 }
 await scenario({
  baseTabs:{'yandex-kz':101,'google-lens-hk':102},
  expect:{'yandex-kz':101,'google-lens-hk':102}
 });
 await scenario({
  baseTabs:{'bing-visual':103},
  existingTabs:{'yandex-tr':99},
  expect:{'yandex-tr':99,'bing-visual':103}
 });
 await scenario({
  baseTabs:{'google-lens-hk':104},
  existingTabs:{'yandex-kz':104},
  collision:true
 });
 console.log('PASS 3 durable live-search engine-tab publication cases');
}
testPublishLiveEngineTabBindings().catch(error=>{console.error(error);process.exitCode=1});


async function exerciseVerifiedGalleryWindowAndReplacementGroup(){
 const retryStart=source.indexOf('async function retryGalleryEngineOnce(');
 const createStart=source.indexOf('async function createRetryCollectorTab(',retryStart);
 const createEnd=source.indexOf('\nasync function retryCheckpointDigest(',createStart);
 assert.ok(retryStart>=0&&createStart>retryStart&&createEnd>createStart,'gallery retry and replacement group helpers exist');
 const retryEnd=source.indexOf('\nasync function batchSearch',retryStart);
 const retryBody=source.slice(retryStart,retryEnd);
 assert.ok(retryBody.includes('actual.searchParams.getAll("task").length===1')&&retryBody.includes('actual.searchParams.get("task")===taskId'),'gallery fallback only accepts one exact original task identity');
 assert.match(retryBody,/retryLiveEngine\(engine,taskId,value,lease,rotation,createdAt,sourceGalleryTabId,attemptId\)/,'retry orchestration must forward the gallery sender tab to retryLiveEngine');
 const liveStart=source.indexOf('async function retryLiveEngine('),liveEnd=source.indexOf('\nasync function ',liveStart+20);
 assert.ok(liveStart>=0&&liveEnd>liveStart,'retryLiveEngine source boundary');
 const liveBody=source.slice(liveStart,liveEnd);
 assert.match(liveBody,/createdAt=null,sourceGalleryTabId=null/,'retryLiveEngine must receive the source gallery tab identity explicitly');
 assert.ok(liveBody.includes('resolveRetryGalleryWindow(taskId,sourceGalleryTabId)'),'retry recovers the exact task gallery window when sender.tab is absent');
 const createCode=source.slice(createStart,createEnd);
 async function create(original,{existingGroupWindow=3}={}){
  const tabs=new Map(),groups=new Map();let nextGroup=11,groupCalls=[];
  if(Number.isInteger(original?.groupId)&&original.groupId>=0)groups.set(original.groupId,{id:original.groupId,windowId:existingGroupWindow});
  const chrome={tabs:{
   create:async args=>{const tab={id:50,url:args.url,windowId:args.windowId,groupId:-1};tabs.set(50,tab);return {...tab};},
   group:async args=>{groupCalls.push({...args});const tab=tabs.get(args.tabIds[0]);const id=Number.isInteger(args.groupId)?args.groupId:nextGroup++;tab.groupId=id;if(!groups.has(id))groups.set(id,{id,windowId:tab.windowId});return id;},
   get:async id=>{if(!tabs.has(id))throw Error('missing tab');return {...tabs.get(id)};},
   remove:async id=>tabs.delete(id)
  },tabGroups:{
   get:async id=>groups.get(id)||null,
   update:async(id,patch)=>{const row=groups.get(id);if(row)Object.assign(row,patch);return row;}
  }};
  const collectorGroups=new Map(),collectorWindows=new Map();
  const fn=new Function('chrome','collectorGroups','collectorWindows',createCode+'\nreturn createRetryCollectorTab;')(chrome,collectorGroups,collectorWindows);
  const result=await fn('https://engine.example/search',{...original},'task-1','JingSou');
  return {result,groupCalls,collectorGroups,collectorWindows,tabs};
 }
 const replacement=await create({groupId:null,windowId:3});
 assert.equal(replacement.result.groupId,11,'missing original group creates a replacement browser group');
 assert.equal(replacement.result.createdGroup,true);
 assert.equal(replacement.result.tab.groupId,11);
 assert.equal(replacement.collectorGroups.get('task-1'),11);
 assert.equal(replacement.collectorWindows.get('task-1'),3);
 assert.equal(replacement.groupCalls.length,1);
 assert.equal(Object.hasOwn(replacement.groupCalls[0],'groupId'),false,'replacement group is newly created, not merged into an unverified group');
 const reused=await create({groupId:7,windowId:3});
 assert.equal(reused.result.groupId,7,'a verified original group is still reused');
 assert.equal(reused.result.createdGroup,false);
 assert.equal(reused.groupCalls[0].groupId,7);
 await assert.rejects(()=>create({groupId:null}),/ORIGINAL_TASK_WINDOW_UNAVAILABLE/,'no verified gallery window must fail closed');
 await assert.rejects(()=>create({groupId:7,windowId:3},{existingGroupWindow:4}),/ORIGINAL_TASK_GROUP_CHANGED/,'cross-window group must fail closed');
 assert.ok(source.includes('retryGalleryEngineOnce(message.engine, message.taskId, message.value,message.rotation,message.createdAt,"shared",_sender?.tab?.id)'),'gallery retry passes the invoking gallery tab identity');
 console.log('PASS exact gallery-task window verification and same-task replacement-group recovery (4 scenarios)');
}
exerciseVerifiedGalleryWindowAndReplacementGroup().catch(e=>{console.error(e);process.exitCode=1});

async function exerciseGalleryWindowDiscovery(){
 const a=source.indexOf('async function resolveRetryGalleryWindow('),b=source.indexOf('\nasync function retryLiveEngine(',a);
 assert.ok(a>=0&&b>a,'gallery window discovery helper exists');
 const code=source.slice(a,b);
 async function run({sourceId=null,tabs=[]}={}){
  const map=new Map(tabs.map(t=>[t.id,t]));
  const chrome={runtime:{getURL:path=>'chrome-extension://jingsou/'+path},tabs:{
   get:async id=>{if(!map.has(id))throw Error('missing');return {...map.get(id)};},
   query:async()=>[...map.values()].map(t=>({...t}))
  }};
  const fn=new Function('chrome','URL',code+'\nreturn resolveRetryGalleryWindow;')(chrome,URL);
  return fn('task-1',sourceId);
 }
 const exact={id:10,url:'chrome-extension://jingsou/gallery.html?task=task-1',windowId:4,active:true};
 assert.equal(await run({tabs:[exact]}),4,'finds unique task gallery when sender.tab is absent');
 assert.equal(await run({sourceId:99,tabs:[exact]}),4,'stale sender falls back to exact task gallery');
 assert.equal(await run({sourceId:10,tabs:[exact,{...exact,id:11,windowId:7,active:false}]}),4,'valid sender disambiguates duplicate task galleries');
 assert.equal(await run({tabs:[{...exact,active:false},{...exact,id:11,windowId:7,active:true}]}),7,'one active exact task gallery is preferred');
 await assert.rejects(()=>run({tabs:[{...exact,active:false},{...exact,id:11,windowId:7,active:false}]}),/ORIGINAL_TASK_GALLERY_AMBIGUOUS/);
 assert.equal(await run({tabs:[]}),null,'missing gallery returns null and downstream tab creation remains fail-closed');
 console.log('PASS 6 gallery-window discovery and ambiguity cases');
}
exerciseGalleryWindowDiscovery().catch(e=>{console.error(e);process.exitCode=1});
