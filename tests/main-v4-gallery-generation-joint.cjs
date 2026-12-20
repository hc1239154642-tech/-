'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
async function exercise(G,B,A){
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);if(i<0||j<=i)throw Error("missing source "+a);return s.slice(i,j)};
 const compile=(s,name,env)=>new Function(...Object.keys(env),s+'\nreturn '+name)(...Object.values(env));
 const rows=[];const t=async(name,fn)=>{try{await fn();rows.push({name,pass:true})}catch(e){rows.push({name,pass:false,error:String(e.message||e)})}};
 const E={id:'bing-visual',name:'Bing',mode:'assist',category:'reverse'};
 const retryHelpers=new Function(cut(B,'function isGalleryRetryGeneration(','async function retryGalleryEngineOnce(')+'\n'+cut(B,'const galleryRetryKey=','function markGalleryRetryCancelled(')+'\nreturn {isGalleryRetryGeneration,galleryRetryGeneration,galleryGenerationMatches,galleryRetryKey,galleryRetryGroupKey};')();
 const base=()=>({taskId:'task-001',taskCreatedAt:1,sourceImage:'data:image/png;base64,AA==',searchValue:'old',rotationDraft:null,engineSourceOverrides:{},rotationBusy:false,engineCategory:'reverse',images:[],running:false});
 const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
 for(const variant of ['unchanged','generation','task','source','query','override','late-response','late-error'])await t('retry '+variant,async()=>{
  const state=base(),summary={textContent:'initial'},gate=deferred(),response=deferred(),messages=[],ui={};
  const chrome={runtime:{sendMessage:async m=>{messages.push(m);return m.type==='closeGalleryRetryGroup'?Promise.resolve({ok:true}):response.promise;}}};
  const $=selector=>selector==='#summary'?summary:(ui[selector]||(ui[selector]={hidden:false,disabled:false,textContent:''}));
  const queueSource=cut(G,'const galleryRetryQueue=JingSouGalleryRetryQueue.create({','let engineClickTimer = null;');
  const galleryRetryQueue=compile(queueSource,'galleryRetryQueue',{JingSouGalleryRetryQueue:require('../gallery-retry-queue.js'),state,$,chrome});
  const fn=compile(cut(G,'async function retryEngine(','function refreshGalleryTextFilterState('),'retryEngine',{galleryRetryQueue,state,$,isCustomReverseEngine:()=>false,galleryRetryValue:()=>gate.promise,asGalleryUploadEngine:x=>x,alert:()=>{},chrome});
  const run=fn(E);
  if(variant==='generation')state.taskCreatedAt=2;
  if(variant==='task')state.taskId='task-002';
  if(variant==='source')state.sourceImage='different';
  if(variant==='query')state.searchValue='different';
  if(variant==='override')state.engineSourceOverrides[E.id]={dataUrl:'different'};
  gate.resolve('image');await new Promise(resolve=>setImmediate(resolve));
  if(variant.startsWith('late-')){state.taskCreatedAt=2;summary.textContent='new';}
  if(variant==='late-error')response.reject(Error('old failure'));else response.resolve({ok:true,count:3});
  await run;await galleryRetryQueue.waitForIdle('task-001',1);
  const expected=['unchanged','late-response','late-error'].includes(variant)?1:0;
  A.equal(messages.filter(message=>message.type==='retryLiveEngine').length,expected);
  if(variant==='unchanged')A.ok(summary.textContent.includes('3'));
  if(variant.startsWith('late-'))A.equal(summary.textContent,'new');
 });
 for(const variant of ['unchanged','generation','task','source','late-error'])await t('rotation '+variant,async()=>{
  const state=base(),summary={textContent:'initial'},gate=deferred();
  const fn=compile(cut(G,'async function rotateGallery(','function renderReferencePreview('),'rotateGallery',{state,$:()=>summary,readGalleryImage:async()=>state.sourceImage,JingSouImageRotation:{rotate:()=>gate.promise},renderReferencePreview:()=>{}});
  const run=fn(90);await Promise.resolve();
  if(variant==='generation'||variant==='late-error')state.taskCreatedAt=2;
  if(variant==='task')state.taskId='task-002';
  if(variant==='source')state.sourceImage='different';
  if(variant==='late-error'){summary.textContent='new';gate.reject(Error('old failure'));}
  else gate.resolve({angle:90,dataUrl:'rotated'});
  if(variant==='late-error')await run.catch(()=>{});else await run;A.equal(!!state.rotationDraft,variant==='unchanged');A.equal(state.rotationBusy,false);
  if(variant==='late-error')A.equal(summary.textContent,'new');
 });
 for(const variant of ['unchanged','generation','second-response-generation','second-response-task','late-error','cancel-selection'])await t('existing collection '+variant,async()=>{
  const state=base(),summary={textContent:'initial'},first=deferred(),second=deferred(),messages=[],set=new Set();
  const fn=compile(cut(G,'async function collectExistingEngineFromGallery(','// Retry uses the original group'),'collectExistingEngineFromGallery',{state,$:()=>summary,engineResultCollecting:set,continuationPort:null,continuationBatch:null,requestGalleryContinuation:()=>{},window:{prompt:()=>variant==='cancel-selection'?null:'1'},chrome:{runtime:{sendMessage:m=>{messages.push(m);return messages.length===1?first.promise:second.promise}}}});
  const run=fn(E,false);
  if(variant==='generation'){state.taskCreatedAt=2;summary.textContent='new';}
  if(variant==='late-error'){state.taskCreatedAt=2;summary.textContent='new';first.reject(Error('old error'));}
  else first.resolve({needsSelection:true,candidates:[{tabId:7,title:'one',label:'one'}]});
  await Promise.resolve();await Promise.resolve();
  if(variant.startsWith('second-response-')){if(variant.endsWith('task'))state.taskId='new-task';else state.taskCreatedAt=2;summary.textContent='new';}
  second.resolve({ok:true,count:3,added:1});let result;try{result=await run;}catch(error){if(variant!=='late-error')throw error;}
  const expected=['unchanged','second-response-generation','second-response-task'].includes(variant)?2:1;
  A.equal(messages.length,expected);A.equal(set.size,0);
  if(variant==='unchanged')A.equal(result,true);
  if(variant!=='unchanged'&&variant!=='cancel-selection'){A.equal(summary.textContent,'new');A.ok(result!==true);}
 });
 for(const variant of ['unchanged','generation','task'])await t('batch continuation '+variant,async()=>{
  const state=base(),summary={textContent:'initial'},button={},gate=deferred(),called=[];
  const fn=compile('let continuationBatch=null;\n'+cut(G,'async function continueTaskEngines(','const engineResultCollecting='),'continueTaskEngines',{state,$:s=>s==='#summary'?summary:button,stopGalleryContinuation:()=>false,taskContinuationEngines:()=>({engines:[E,{id:'yandex'}],skipped:[]}),collectExistingEngineFromGallery:async e=>{called.push(e.id);if(called.length===1)await gate.promise;return true;}});
  const run=fn();if(variant==='generation')state.taskCreatedAt=2;if(variant==='task')state.taskId='new';if(variant!=='unchanged')summary.textContent='new';gate.resolve();await run;
  A.equal(called.length,variant==='unchanged'?2:1);
  if(variant!=='unchanged')A.equal(summary.textContent,'new');
  A.equal(button.textContent,'续采结果');
 });
 for(const variant of ['unchanged','generation-before-frame','task-before-frame','generation-before-receipt','new-generation'])await t('first visible '+variant,async()=>{
  const state=base(),note={hidden:true,textContent:'initial'},messages=[],frames=[],reply=deferred();
  const image={engineId:E.id},img={isConnected:true,naturalWidth:300,naturalHeight:200,getBoundingClientRect:()=>({width:300,height:200,bottom:300,top:0,right:300,left:0})};
  const fn=compile('let visualFirstPending=false,visualFirstRecorded=false;\n'+cut(G,'function reportFirstVisibleImageReady(','function makeCard('),'reportFirstVisibleImageReady',{state,$:()=>note,document:{visibilityState:'visible'},window:{innerHeight:600,innerWidth:800},requestAnimationFrame:f=>frames.push(f),chrome:{runtime:{sendMessage:m=>{messages.push(m);return reply.promise}}}});
  const flush=async()=>{while(frames.length){const next=frames.shift()();if(next?.then){await Promise.resolve();return next;}}};
  fn(image,img);
  if(variant==='generation-before-frame')state.taskCreatedAt=2;
  if(variant==='task-before-frame')state.taskId='new';
  let running;while(frames.length){const next=frames.shift()();if(next?.then)running=next;}
  if(variant==='generation-before-receipt'){state.taskCreatedAt=2;note.textContent='new';}
  reply.resolve({ok:true,firstVisibleReadyMs:20});await running;
  if(variant==='new-generation'){state.taskCreatedAt=2;fn(image,img);await flush();A.equal(messages.length,2);}
  else{A.equal(messages.length,variant.endsWith('before-frame')?0:1);if(variant==='generation-before-receipt')A.equal(note.textContent,'new');}
 });
 for(const variant of ['unknown','wrong-metadata','verified-original','stale-generation','detached'])await t('preview pixels '+variant,async()=>{
  const image={resultId:'a',url:'https://example.com/preview.jpg',width:variant==='unknown'?0:6000,height:variant==='unknown'?0:4000,originalVerified:variant==='verified-original',originalWidth:8000,originalHeight:5000},raw={...image},state={...base(),images:[raw]};
  const img={isConnected:variant!=='detached',naturalWidth:300,naturalHeight:200},size={textContent:'initial'},badge={},card={classList:{remove(){}}};let rendered=0,reported=0;
  const src=cut(G,'img.addEventListener("load", () => {','if(imageSources[0])img.src=imageSources[0];');
  let onload;img.addEventListener=(_e,f)=>{onload=f;};
  if(variant==='verified-original')image.verifiedOriginalUrl='https://example.com/original.jpg';
  const imageSources=[image.url],quality={effectiveDimensions:x=>x.originalVerified?{width:x.originalWidth,height:x.originalHeight,source:'verified-original'}:{width:x.width,height:x.height,source:'preview'}};
  const fn=new Function('img','card','image','state','cardTaskId','cardCreatedAt','size','badge','reportFirstVisibleImageReady','resultSelectionId','resolutionLevel','clearTimeout','setTimeout','render','JingSouGalleryQuality','imageSourceIndex','imageSources','let dimensionsRenderTimer=null;\n'+src);
  fn(img,card,image,state,state.taskId,1,size,badge,()=>reported++,x=>x.resultId,()=>'',()=>{},f=>{rendered++;return 1},()=>{},quality,0,imageSources);
  if(variant==='stale-generation')state.taskCreatedAt=2;
  onload();
  const active=!['stale-generation','detached'].includes(variant);A.equal(raw.width,active?300:6000);A.equal(raw.height,active?200:4000);A.equal(rendered,active?1:0);
  if(variant==='verified-original')A.equal(size.textContent,'8000 × 5000 · 原图');
  if(!active)A.equal(reported,0);
 });
 for(const variant of ['matching','mismatch','legacy'])await t('worker metric '+variant,async()=>{
  const task={taskId:'task-001',createdAt:Date.now()-100};let writes=0;
  const fn=compile('let firstGalleryVisualQueue=Promise.resolve();\n'+cut(B,'function recordGalleryFirstVisible(','let bugTraceQueue='),'recordGalleryFirstVisible',{readGalleryTask:async()=>task,chrome:{storage:{local:{get:async()=>({diagnosticTraceEvents:[]})}}},recordBugTraceBatch:async()=>writes++});
  const result=await fn({taskId:task.taskId,engineId:'bing-visual',...(variant==='legacy'?{}:{createdAt:task.createdAt+(variant==='mismatch'?1:0)})});
  A.equal(result.ok,variant!=='mismatch');A.equal(writes,variant==='mismatch'?0:1);
 });
 for(const mode of ['retry','collect'])for(const variant of ['matching','mismatch','legacy'])await t('worker admission '+mode+' '+variant,async()=>{
  const task={taskId:'task-001',createdAt:1};let started=0;
  const managerTasks=new Map(),managerGroups=new Map(),managerGroupIds=new Map(),cancelled=new Set(),paused=new Set();
  const reserve=(key,managerTaskId)=>{if(managerTasks.has(key))return false;managerTasks.set(key,managerTaskId);return true;};
  const globalSearchManager={
   openTaskGroup:()=>({accepted:true}),
   addTaskGroupJob:(_id,_generation,job)=>({accepted:true,jobPromise:Promise.resolve().then(()=>job.run({isCancelled:()=>false,safePoint:()=>{}})).then(()=>({outcome:'positive'}),error=>({outcome:'failed',error:String(error?.message||error)}))}),
   pause:()=>true,closeTaskGroup:()=>({taskPromise:Promise.resolve()})
  };
  const env={
   galleryRetryGeneration:retryHelpers.galleryRetryGeneration,galleryRetryKey:retryHelpers.galleryRetryKey,galleryRetryGroupKey:retryHelpers.galleryRetryGroupKey,galleryGenerationMatches:retryHelpers.galleryGenerationMatches,
   recoveryStartup:Promise.resolve(),globalManagerSettingsReady:Promise.resolve(),crypto:require('node:crypto'),
   assertEngineVisible:async()=>E,filterNewSearchEngines:async x=>x,isCustomReverseEngine:()=>false,
   recoveryGuard:{run:async(_task,_kind,fn)=>fn({current:()=>true,retryTabId:8})},
   admitSearchNetwork:async(_key,fn,opts)=>{if(!await opts.current())return 'blocked';return fn();},
   readGalleryTask:async()=>task,writeGalleryTask:async()=>true,livePublishQueue:Promise.resolve(),
   assertDispatchSnapshot:async()=>{},assertEngineVisible:async()=>E,retryLiveEngine:async()=>{started++;return 'started'},
   collectExistingEngineResultsLocked:async()=>{started++;return 'started'},
   reserveGalleryRetry:reserve,galleryRetryManagerTasks:managerTasks,galleryRetryManagerGroups:managerGroups,galleryRetryManagerGroupIds:managerGroupIds,
   cancelledGalleryRetryKeys:cancelled,pausedGalleryRetryGroups:paused,globalSearchManager,galleryTabs:new Map(),withUploadTabFocus:(_retryTab,_gallery,fn)=>fn()
  };
  const fn=mode==='retry'?compile(cut(B,'async function retryGalleryEngineOnce(','// Recover the browser'),'retryGalleryEngineOnce',env):compile(cut(B,'async function collectExistingEngineResults(','async function collectExistingEngineResultsLocked('),'collectExistingEngineResults',env);
  const generation=variant==='legacy'?undefined:variant==='matching'?1:2;
  let result,error;
  try{result=await(mode==='retry'?fn(E,task.taskId,'image',null,generation):fn(E.id,task.taskId,null,false,{stopped:false},generation));}catch(e){error=String(e?.message||e);}
  A.equal(started,variant==='mismatch'?0:1);
  if(variant==='mismatch')A.ok(error||result==='blocked');
  else A.equal(result,'started');
 });
 return rows;
}
exercise(fs.readFileSync('gallery.js','utf8'),fs.readFileSync('background.js','utf8'),A).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
,'galleryRetryQueue',callbackSource)(state,$,queueProxy);
  queue=require('../gallery-retry-queue.js').create({onChange});
  const fn=compile(cut(G,'async function retryEngine(','function refreshGalleryTextFilterState('),'retryEngine',{galleryRetryQueue:queue,state,$:()=>summary,isCustomReverseEngine:()=>false,galleryRetryValue:()=>gate.promise,asGalleryUploadEngine:x=>x,alert:()=>{},chrome:{runtime:{sendMessage:async m=>{messages.push(m);return response.promise}}}});
  const run=fn(E);
  if(variant==='generation')state.taskCreatedAt=2;
  if(variant==='task')state.taskId='task-002';
  if(variant==='source')state.sourceImage='different';
  if(variant==='query')state.searchValue='different';
  if(variant==='override')state.engineSourceOverrides[E.id]={dataUrl:'different'};
  gate.resolve('image');await new Promise(resolve=>setImmediate(resolve));
  if(variant.startsWith('late-')){state.taskCreatedAt=2;summary.textContent='new';}
  if(variant==='late-error')response.reject(Error('old failure'));else response.resolve({ok:true,count:3});
  await run;await queue.waitForIdle('task-001',1);
  const expected=['unchanged','late-response','late-error'].includes(variant)?1:0;
  A.equal(messages.length,expected);
  if(variant==='unchanged'){A.ok(summary.textContent.includes('3'));}
  if(variant.startsWith('late-'))A.equal(summary.textContent,'new');
 });
 for(const variant of ['unchanged','generation','task','source','late-error'])await t('rotation '+variant,async()=>{
  const state=base(),summary={textContent:'initial'},gate=deferred();
  const fn=compile(cut(G,'async function rotateGallery(','function renderReferencePreview('),'rotateGallery',{state,$:()=>summary,readGalleryImage:async()=>state.sourceImage,JingSouImageRotation:{rotate:()=>gate.promise},renderReferencePreview:()=>{}});
  const run=fn(90);await Promise.resolve();
  if(variant==='generation'||variant==='late-error')state.taskCreatedAt=2;
  if(variant==='task')state.taskId='task-002';
  if(variant==='source')state.sourceImage='different';
  if(variant==='late-error'){summary.textContent='new';gate.reject(Error('old failure'));}
  else gate.resolve({angle:90,dataUrl:'rotated'});
  if(variant==='late-error')await run.catch(()=>{});else await run;A.equal(!!state.rotationDraft,variant==='unchanged');A.equal(state.rotationBusy,false);
  if(variant==='late-error')A.equal(summary.textContent,'new');
 });
 for(const variant of ['unchanged','generation','second-response-generation','second-response-task','late-error','cancel-selection'])await t('existing collection '+variant,async()=>{
  const state=base(),summary={textContent:'initial'},first=deferred(),second=deferred(),messages=[],set=new Set();
  const fn=compile(cut(G,'async function collectExistingEngineFromGallery(','// Retry uses the original group'),'collectExistingEngineFromGallery',{state,$:()=>summary,engineResultCollecting:set,continuationPort:null,continuationBatch:null,requestGalleryContinuation:()=>{},window:{prompt:()=>variant==='cancel-selection'?null:'1'},chrome:{runtime:{sendMessage:m=>{messages.push(m);return messages.length===1?first.promise:second.promise}}}});
  const run=fn(E,false);
  if(variant==='generation'){state.taskCreatedAt=2;summary.textContent='new';}
  if(variant==='late-error'){state.taskCreatedAt=2;summary.textContent='new';first.reject(Error('old error'));}
  else first.resolve({needsSelection:true,candidates:[{tabId:7,title:'one',label:'one'}]});
  await Promise.resolve();await Promise.resolve();
  if(variant.startsWith('second-response-')){if(variant.endsWith('task'))state.taskId='new-task';else state.taskCreatedAt=2;summary.textContent='new';}
  second.resolve({ok:true,count:3,added:1});let result;try{result=await run;}catch(error){if(variant!=='late-error')throw error;}
  const expected=['unchanged','second-response-generation','second-response-task'].includes(variant)?2:1;
  A.equal(messages.length,expected);A.equal(set.size,0);
  if(variant==='unchanged')A.equal(result,true);
  if(variant!=='unchanged'&&variant!=='cancel-selection'){A.equal(summary.textContent,'new');A.ok(result!==true);}
 });
 for(const variant of ['unchanged','generation','task'])await t('batch continuation '+variant,async()=>{
  const state=base(),summary={textContent:'initial'},button={},gate=deferred(),called=[];
  const fn=compile('let continuationBatch=null;\n'+cut(G,'async function continueTaskEngines(','const engineResultCollecting='),'continueTaskEngines',{state,$:s=>s==='#summary'?summary:button,stopGalleryContinuation:()=>false,taskContinuationEngines:()=>({engines:[E,{id:'yandex'}],skipped:[]}),collectExistingEngineFromGallery:async e=>{called.push(e.id);if(called.length===1)await gate.promise;return true;}});
  const run=fn();if(variant==='generation')state.taskCreatedAt=2;if(variant==='task')state.taskId='new';if(variant!=='unchanged')summary.textContent='new';gate.resolve();await run;
  A.equal(called.length,variant==='unchanged'?2:1);
  if(variant!=='unchanged')A.equal(summary.textContent,'new');
  A.equal(button.textContent,'续采结果');
 });
 for(const variant of ['unchanged','generation-before-frame','task-before-frame','generation-before-receipt','new-generation'])await t('first visible '+variant,async()=>{
  const state=base(),note={hidden:true,textContent:'initial'},messages=[],frames=[],reply=deferred();
  const image={engineId:E.id},img={isConnected:true,naturalWidth:300,naturalHeight:200,getBoundingClientRect:()=>({width:300,height:200,bottom:300,top:0,right:300,left:0})};
  const fn=compile('let visualFirstPending=false,visualFirstRecorded=false;\n'+cut(G,'function reportFirstVisibleImageReady(','function makeCard('),'reportFirstVisibleImageReady',{state,$:()=>note,document:{visibilityState:'visible'},window:{innerHeight:600,innerWidth:800},requestAnimationFrame:f=>frames.push(f),chrome:{runtime:{sendMessage:m=>{messages.push(m);return reply.promise}}}});
  const flush=async()=>{while(frames.length){const next=frames.shift()();if(next?.then){await Promise.resolve();return next;}}};
  fn(image,img);
  if(variant==='generation-before-frame')state.taskCreatedAt=2;
  if(variant==='task-before-frame')state.taskId='new';
  let running;while(frames.length){const next=frames.shift()();if(next?.then)running=next;}
  if(variant==='generation-before-receipt'){state.taskCreatedAt=2;note.textContent='new';}
  reply.resolve({ok:true,firstVisibleReadyMs:20});await running;
  if(variant==='new-generation'){state.taskCreatedAt=2;fn(image,img);await flush();A.equal(messages.length,2);}
  else{A.equal(messages.length,variant.endsWith('before-frame')?0:1);if(variant==='generation-before-receipt')A.equal(note.textContent,'new');}
 });
 for(const variant of ['unknown','wrong-metadata','verified-original','stale-generation','detached'])await t('preview pixels '+variant,async()=>{
  const image={resultId:'a',url:'https://example.com/preview.jpg',width:variant==='unknown'?0:6000,height:variant==='unknown'?0:4000,originalVerified:variant==='verified-original',originalWidth:8000,originalHeight:5000},raw={...image},state={...base(),images:[raw]};
  const img={isConnected:variant!=='detached',naturalWidth:300,naturalHeight:200},size={textContent:'initial'},badge={},card={classList:{remove(){}}};let rendered=0,reported=0;
  const src=cut(G,'img.addEventListener("load", () => {','if(imageSources[0])img.src=imageSources[0];');
  let onload;img.addEventListener=(_e,f)=>{onload=f;};
  if(variant==='verified-original')image.verifiedOriginalUrl='https://example.com/original.jpg';
  const imageSources=[image.url],quality={effectiveDimensions:x=>x.originalVerified?{width:x.originalWidth,height:x.originalHeight,source:'verified-original'}:{width:x.width,height:x.height,source:'preview'}};
  const fn=new Function('img','card','image','state','cardTaskId','cardCreatedAt','size','badge','reportFirstVisibleImageReady','resultSelectionId','resolutionLevel','clearTimeout','setTimeout','render','JingSouGalleryQuality','imageSourceIndex','imageSources','let dimensionsRenderTimer=null;\n'+src);
  fn(img,card,image,state,state.taskId,1,size,badge,()=>reported++,x=>x.resultId,()=>'',()=>{},f=>{rendered++;return 1},()=>{},quality,0,imageSources);
  if(variant==='stale-generation')state.taskCreatedAt=2;
  onload();
  const active=!['stale-generation','detached'].includes(variant);A.equal(raw.width,active?300:6000);A.equal(raw.height,active?200:4000);A.equal(rendered,active?1:0);
  if(variant==='verified-original')A.equal(size.textContent,'8000 × 5000 · 原图');
  if(!active)A.equal(reported,0);
 });
 for(const variant of ['matching','mismatch','legacy'])await t('worker metric '+variant,async()=>{
  const task={taskId:'task-001',createdAt:Date.now()-100};let writes=0;
  const fn=compile('let firstGalleryVisualQueue=Promise.resolve();\n'+cut(B,'function recordGalleryFirstVisible(','let bugTraceQueue='),'recordGalleryFirstVisible',{readGalleryTask:async()=>task,chrome:{storage:{local:{get:async()=>({diagnosticTraceEvents:[]})}}},recordBugTraceBatch:async()=>writes++});
  const result=await fn({taskId:task.taskId,engineId:'bing-visual',...(variant==='legacy'?{}:{createdAt:task.createdAt+(variant==='mismatch'?1:0)})});
  A.equal(result.ok,variant!=='mismatch');A.equal(writes,variant==='mismatch'?0:1);
 });
 for(const mode of ['retry','collect'])for(const variant of ['matching','mismatch','legacy'])await t('worker admission '+mode+' '+variant,async()=>{
  const task={taskId:'task-001',createdAt:1};let started=0;
  const managerTasks=new Map(),managerGroups=new Map(),managerGroupIds=new Map(),cancelled=new Set(),paused=new Set();
  const reserve=(key,managerTaskId)=>{if(managerTasks.has(key))return false;managerTasks.set(key,managerTaskId);return true;};
  const globalSearchManager={
   openTaskGroup:()=>({accepted:true}),
   addTaskGroupJob:(_id,_generation,job)=>({accepted:true,jobPromise:Promise.resolve().then(()=>job.run({isCancelled:()=>false,safePoint:()=>{}})).then(()=>({outcome:'positive'}),error=>({outcome:'failed',error:String(error?.message||error)}))}),
   pause:()=>true,closeTaskGroup:()=>({taskPromise:Promise.resolve()})
  };
  const env={
   galleryRetryGeneration:retryHelpers.galleryRetryGeneration,galleryRetryKey:retryHelpers.galleryRetryKey,galleryRetryGroupKey:retryHelpers.galleryRetryGroupKey,galleryGenerationMatches:retryHelpers.galleryGenerationMatches,
   recoveryStartup:Promise.resolve(),globalManagerSettingsReady:Promise.resolve(),crypto:require('node:crypto'),
   assertEngineVisible:async()=>E,filterNewSearchEngines:async x=>x,isCustomReverseEngine:()=>false,
   recoveryGuard:{run:async(_task,_kind,fn)=>fn({current:()=>true,retryTabId:8})},
   admitSearchNetwork:async(_key,fn,opts)=>{if(!await opts.current())return 'blocked';return fn();},
   readGalleryTask:async()=>task,writeGalleryTask:async()=>true,livePublishQueue:Promise.resolve(),
   assertDispatchSnapshot:async()=>{},assertEngineVisible:async()=>E,retryLiveEngine:async()=>{started++;return 'started'},
   collectExistingEngineResultsLocked:async()=>{started++;return 'started'},
   reserveGalleryRetry:reserve,galleryRetryManagerTasks:managerTasks,galleryRetryManagerGroups:managerGroups,galleryRetryManagerGroupIds:managerGroupIds,
   cancelledGalleryRetryKeys:cancelled,pausedGalleryRetryGroups:paused,globalSearchManager,galleryTabs:new Map(),withUploadTabFocus:(_retryTab,_gallery,fn)=>fn()
  };
  const fn=mode==='retry'?compile(cut(B,'async function retryGalleryEngineOnce(','// Recover the browser'),'retryGalleryEngineOnce',env):compile(cut(B,'async function collectExistingEngineResults(','async function collectExistingEngineResultsLocked('),'collectExistingEngineResults',env);
  const generation=variant==='legacy'?undefined:variant==='matching'?1:2;
  let result,error;
  try{result=await(mode==='retry'?fn(E,task.taskId,'image',null,generation):fn(E.id,task.taskId,null,false,{stopped:false},generation));}catch(e){error=String(e?.message||e);}
  A.equal(started,variant==='mismatch'?0:1);
  if(variant==='mismatch')A.ok(error||result==='blocked');
  else A.equal(result,'started');
 });
 return rows;
}
exercise(fs.readFileSync('gallery.js','utf8'),fs.readFileSync('background.js','utf8'),A).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
