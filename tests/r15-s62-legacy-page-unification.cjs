'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(process.env.JINGSOU_TEST_SOURCE||'background.js','utf8');
const url='https://example.test/search?q=one',engine={id:'sample',name:'sample',category:'keyword'},tab={id:7,url},entry={tabId:7,engineId:'sample'};
let n=0;const pass=s=>console.log('PASS',++n,s);
function fixture(change){
 let binds=0,raw=0,stable=0,published=0,allowed=true,doc='d1',scope=[entry];
 const ctx={console:{warn:()=>{}},crypto:{randomUUID:()=> 'task-new'},chrome:{storage:{local:{get:async()=>({lastSearchTabs:scope})}},tabs:{query:async()=>[tab]}},
  requireCollectorTab:async()=>tab,ResourceCollector:{executeBound:async(_c,_t,u,_f,_a,o={})=>{A.equal(u,url);if(o.documentId&&o.documentId!==doc)throw Error('RESULT_CONTEXT_CHANGED');binds++;if(binds===1&&change==='registry-bind')allowed=false;return {documentId:doc};}},
  inspectResultPagination:()=>[],advanceSearchResultContent:()=>({advanced:false}),
  collectImagesFromTab:async()=>{raw++;if(change==='registry-read')allowed=false;if(change==='document-read')doc='d2';if(change==='scope-read')scope=[];return [{url:'https://img.test/a.png'}];},
  collectImagesWithStability:async()=>{stable++;return [{url:'https://img.test/a.png'}];},assertEngineVisible:async()=>engine,
  assertDispatchSnapshot:async()=>{if(!allowed||change==='registry-start')throw Error('REGISTRY_CHANGED');},legacyResultPolicy:()=> 'confirmed-route',appendUnmergedResult:(m,img)=>m.set(img.url,img),publishLegacyGallery:async()=>{published++;},
  ENGINE_CATALOG:[engine],readGalleryTask:async()=>({taskId:'task',createdAt:1,engineTabs:{sample:7}}),isGalleryEngineBusy:()=>false,isExistingEngineResultRoute:()=>true,JingSouRecoveryGuard:{choose:()=>({target:tab}),check:async()=>({url})},recordBugTraceBatch:async()=>{},livePublishQueue:Promise.resolve(),appendExistingEngineResults:async()=>{published++;return {added:1};}};
 vm.createContext(ctx);vm.runInContext("function isGalleryRetryGeneration(value){\n return (typeof value===\"number\"&&Number.isSafeInteger(value))||\n  (typeof value===\"string\"&&value.trim()!==\"\"&&Number.isSafeInteger(Number(value)));\n}\nfunction galleryRetryGeneration(snapshot,requested){\n if(!snapshot?.taskId)throw Error(\"GALLERY_TASK_NOT_FOUND\");\n if(!isGalleryRetryGeneration(snapshot.createdAt))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n const generation=Number(snapshot.createdAt);\n if(requested!==null&&requested!==undefined){\n  if(!isGalleryRetryGeneration(requested))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n  if(Number(requested)!==generation)throw Error(\"SEARCH_TASK_CHANGED\");\n }\n return generation;\n}\nfunction galleryGenerationMatches(row,taskId,generation){\n return row?.taskId===taskId&&isGalleryRetryGeneration(row.createdAt)&&\n  isGalleryRetryGeneration(generation)&&Number(row.createdAt)===Number(generation);\n}",ctx);
 for(const [start,end] of [['async function bindSearchPage(','// Yandex CBIR result cards'],['async function collectSearchResults(','// Each MV3 worker evaluation'],['function galleryPageReceipt(','function isExistingEngineResultRoute('],['async function collectExistingEngineResultsLocked(','async function appendExistingEngineResults(']])vm.runInContext(src.slice(src.indexOf(start),src.indexOf(end)),ctx);
 return {ctx,counts:()=>({raw,stable,published,binds})};
}
(async()=>{
 let f=fixture('registry-bind');await A.rejects(f.ctx.collectSearchResults(),/结果页/);A.equal(f.counts().raw,0);A.equal(f.counts().published,0);pass('legacy registry change during binding stops before page read');
 for(const fault of ['registry-read','document-read','scope-read']){f=fixture(fault);await A.rejects(f.ctx.collectSearchResults());A.equal(f.counts().raw,1);A.equal(f.counts().published,0);pass('legacy read rejects '+fault);}
 f=fixture('none');A.equal((await f.ctx.collectSearchResults()).count,1);A.deepEqual(f.counts(),{raw:1,stable:0,published:1,binds:2});pass('legacy preserves one raw read and two document receipts');
 const manual=f=>f.ctx.collectExistingEngineResultsLocked('sample','task',7,false,{stopped:false},{bind:()=>{},current:()=>true});
 f=fixture('registry-start');await A.rejects(manual(f),/REGISTRY_CHANGED/);A.equal(f.counts().stable,0);A.equal(f.counts().published,0);pass('manual recovery rejects changed registry before collection');
 f=fixture('registry-bind');await A.rejects(manual(f),/REGISTRY_CHANGED/);A.equal(f.counts().stable,0);A.equal(f.counts().published,0);pass('manual registry change during binding stops before collection');
 f=fixture('none');A.equal((await manual(f)).added,1);A.deepEqual(f.counts(),{raw:0,stable:1,published:1,binds:3});pass('manual keeps stable sampling with shared binding');
 console.log('TOTAL',n,'PASS; mock browser');
})().catch(e=>{console.error(e);process.exitCode=1;});
