'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const S=require('../search-continuation'),G=require('../keyword-result-route-guard'),R=require('../search-result-readiness');
const src=fs.readFileSync('background.js','utf8'),ctx=vm.createContext({URL,JingSouSearchContinuation:S,JingSouKeywordRouteGuard:G,JingSouResultReadiness:R});
const categoryHelperStart=src.indexOf('function isKeywordSearchCategory(category){'),categoryHelperEnd=src.indexOf('\nasync function ensureKeywordResultRoute',categoryHelperStart);
vm.runInContext(src.slice(categoryHelperStart,categoryHelperEnd)+'\n'+src.slice(src.indexOf('function batchEngineDefinition('),src.indexOf('async function processBatchTask(')),ctx);
const text={id:'test',category:'keyword',template:'https://example.test/search?q={query}'},visual={id:'yandex',category:'reverse',template:'https://yandex.com/images/search?rpt=imageview&cbir_id=sample_123'};
const textUrl='https://example.test/search?q=oak',visualUrl=visual.template,owner={taskId:'t',generation:1,index:0,attempt:'old'},fresh={...owner,attempt:'new'};
const evidence={resultEvidenceConfirmed:true,writeAttemptEvidence:true,handoffMayHaveOccurred:true,baselineCount:0},digest='a'.repeat(64);
let passed=0,failed=0;
async function t(name,fn){try{await fn();passed++;console.log('PASS',name)}catch(e){failed++;console.log('FAIL',name,e.stack)}}
function fixture(url,doc,{mode='load-more',badAt=0}={}){let n=1,actions=[],receipts=[];return {actions,receipts,api:{currentUrl:async()=>url,bindPage:async(_t,_u,d)=>d||doc,collect:async()=>Array.from({length:n},(_,i)=>({url:'https://img.test/'+(n===badAt&&i===n-1?'changed':i+1)})),pagination:async()=>[],advanceDynamic:async(_t,_e,c)=>{if(c.expectedDynamicMode&&c.expectedDynamicMode!==mode)return {advanced:false,reason:'DYNAMIC_REPLAY_MODE_CHANGED'};actions.push({page:n,expected:c.expectedDynamicMode});n++;return {advanced:true,mode};}},onPage:async r=>receipts.push(r)}}
const status=(e,r,extra={})=>({[e.id]:{completedPage:r.page,completedPageUrl:r.pageUrl,completedPageDocument:r.documentId,completedPageTab:7,completedPageMode:r.mode,completedPageReplayProof:r.replayProof,...(r.replayed?{completedPageReplayed:true}:{}),...extra}});
(async()=>{
for(const [e,url,source,extra] of [[text,textUrl,'oak',{dynamicIntent:true}],[visual,visualUrl,'data:image/png;base64,AA==',{uploadIntent:true,dynamicIntent:true,uploadResultEvidence:evidence,uploadSourceDigest:digest}]])for(const mode of ['load-more','infinite-scroll'])for(let n=1;n<=5;n++)await t(`${e.category} ${mode} restart at ${n}`,async()=>{
 const f=fixture(url,'old',{mode});await S.collect(7,e,f.api,{maxPages:n,captureReplayProof:true,onPage:f.onPage});
 const row={sourceImage:source,engineStatuses:{[e.id]:extra}};for(const r of f.receipts)ctx.commitBatchPageReceipts(row,[e],status(e,r,extra),owner);
 const persisted=JSON.parse(JSON.stringify(row)),plan=ctx.batchResumeLinks(persisted,[e],fresh).get(e.id);A.ok(plan,'missing durable resume plan');A.equal(plan.page,n);
 const x=fixture(url,'new',{mode});const out=await S.collect(8,e,x.api,{maxPages:5,replay:plan,allowReverseReplay:e.category==='reverse',captureReplayProof:true,onPage:x.onPage});
 A.equal(out.visitedPages,5);A.equal(x.receipts[0].replayed,true);A.equal(x.receipts[0].newImages.length,0);A.equal(x.actions.length,4);A.ok(x.actions.slice(0,n-1).every(a=>a.expected===mode));A.ok(x.actions.slice(n-1).every(a=>a.expected===undefined));A.equal(x.receipts.reduce((sum,r)=>sum+r.newImages.length,0),5-n);
 for(const r of x.receipts)ctx.commitBatchPageReceipts(persisted,[e],status(e,r,extra),fresh);
 A.equal(persisted.pageCheckpoints[0].page,5);A.equal(persisted.pageCheckpoints[0].replayProofs.length,5);
 const y=ctx.batchResumeLinks(JSON.parse(JSON.stringify(persisted)),[e],{...fresh,attempt:'again'}).get(e.id);A.equal(y.page,5);
});
for(const mode of ['load-more','infinite-scroll'])await t('replay mode mismatch zero actions '+mode,async()=>{const f=fixture(textUrl,'old',{mode});await S.collect(7,text,f.api,{maxPages:2,captureReplayProof:true,onPage:f.onPage});const x=fixture(textUrl,'new',{mode:mode==='load-more'?'infinite-scroll':'load-more'});await A.rejects(S.collect(8,text,x.api,{replay:{url:textUrl,proofs:f.receipts.map(r=>r.replayProof)},onPage:x.onPage}),/DYNAMIC_REPLAY/);A.equal(x.actions.length,0);A.equal(x.receipts.length,0);});
await t('page cap cannot turn into sixth explicit link',()=>{const row={sourceImage:'oak',pageCheckpoints:[{...owner,engineId:text.id,definition:ctx.batchEngineDefinition(text),page:5,url:textUrl+'&page=5',nextUrl:textUrl+'&page=6'}]};A.equal(ctx.batchResumeLinks(row,[text],fresh).size,0);});
console.log('TOTAL',passed,'PASS',failed,'FAIL');if(failed)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
