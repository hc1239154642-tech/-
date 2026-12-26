'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const U=require(process.env.UPLOAD_SESSION||'../adapters/upload-result-session'),R=require(process.env.READ_RECOVERY||'../adapters/read-recovery');
const src=fs.readFileSync(process.env.BACKGROUND||'background.js','utf8');
let pass=0,fail=0;
async function check(name,fn){try{await fn();pass++;console.log('PASS',name)}catch(e){fail++;console.log('FAIL',name,e.message)}}
function setup(url='https://example.test/result',engine='demo'){
 let doc='d1',live=true,tab={id:7,url,status:'complete'},calls=0;
 const readTab=async()=>({...tab}),readDocument=async(_t,u,id)=>{calls++;if(u!==tab.url||id&&id!==doc)throw Error('RESULT_CONTEXT_CHANGED');return doc};
 const s=U.make({taskId:'t',engineId:engine,tabId:7,entryUrl:url,baseline:[],identity:x=>x.url,validImage:x=>!!x?.url,resultRoute:(_id,u)=>u.startsWith(url),isCurrent:async()=>live,readTab,readDocument});s.observe({status:'input-set'});
 return {s,readTab,readDocument,doc:()=>doc,replace:()=>{doc='d2'},patch:x=>Object.assign(tab,x),cancel:()=>{live=false},calls:()=>calls,url,img:{url:'https://img.test/a.jpg',engineId:engine}};
}
// Legacy fallback only for running this exact test against the old baseline.
const capture=async(s,url,doc)=>s.capture?s.capture(url,doc):{url,documentId:doc||'d1'};
(async()=>{
for(const phase of ['accept','publish','intermediate','final','recovery'])for(const replaced of [false,true])for(const badUrl of [false,true])for(const cancelled of [false,true])await check(`${phase} replacement=${replaced} url=${badUrl} cancel=${cancelled}`,async()=>{
 const x=setup(),{s,url,img}=x;const receipt=await capture(s,url);let published=0;
 const drift=()=>{if(replaced)x.replace();if(badUrl)x.patch({url:'https://other.test/'});if(cancelled)x.cancel()};
 let action;
 if(phase==='accept'){drift();action=()=>s.accept([img],url,receipt)}
 if(phase==='publish'){await s.accept([img],url,receipt);drift();action=()=>s.assertPublish()}
 if(phase==='intermediate'||phase==='final'){
  const api=U.wrap({collect:async(_t,_e,c)=>{drift();if(phase==='intermediate')await c.onIntermediate([img]);return [img]}},s);
  action=()=>api.collect(7,{id:'demo'},{documentId:'d1',onIntermediate:()=>{published++}});
 }
 if(phase==='recovery')action=()=>R.read({tabId:7,engine:{id:'demo'},session:s,isCurrent:async()=>!cancelled||x.doc()==='d1'&&!replaced,readTab:x.readTab,route:(_e,u)=>u===url,blocked:async()=>false,validImage:i=>!!i.url,collect:async()=>{drift();return [img]},maxAttempts:1,budgetMs:200});
 // Recovery has its own task-current predicate; the session also checks its owner.
 if(replaced||badUrl||cancelled){await A.rejects(action,/RESULT_CONTEXT_CHANGED|RESULT_ROUTE_UNCONFIRMED|TASK_CHANGED|AUTO_RECOVERY_EMPTY/);A.equal(published,0);if(phase!=='publish')A.equal(s.snapshot().validUniqueImages,0)}else{await action();if(phase==='intermediate')A.equal(published,1);A.equal(s.snapshot().validUniqueImages,1)}
});
await check('missing receipt fails closed',async()=>{const x=setup();await A.rejects(()=>x.s.accept([x.img],x.url),/RESULT_DOCUMENT_UNBOUND/)});
await check('wrong receipt URL fails closed',async()=>{const x=setup();await A.rejects(()=>x.s.accept([x.img],x.url,{url:'https://other.test',documentId:'d1'}),/RESULT_CONTEXT_CHANGED/)});
await check('accepted same URL cannot adopt replacement document',async()=>{const x=setup();await x.s.accept([x.img],x.url,await capture(x.s,x.url));x.replace();await A.rejects(()=>capture(x.s,x.url),/RESULT_CONTEXT_CHANGED/)});
await check('explicit next URL and fresh document accepted',async()=>{const x=setup();await x.s.accept([x.img],x.url,await capture(x.s,x.url));x.replace();const next=x.url+'?page=2';x.patch({url:next});await x.s.accept([x.img],next,await capture(x.s,next,'d2'));await x.s.assertPublish();A.equal(x.s.snapshot().validUniqueImages,1)});
for(const family of ['yandex','pinterest'])for(const drift of ['none','during','after'])await check(`production ${family} ${drift}`,async()=>{
 const engine={id:family==='yandex'?'yandex':'pinterest-lens',category:'reverse'},url=family==='yandex'?'https://yandex.ru/images/search?rpt=imageview':'https://www.pinterest.com/lens/';
 const x=setup(url,engine.id);let clock=0,reads=0;
 const ctx={Date:{now:()=>clock},URL,chrome:{tabs:{get:x.readTab},scripting:{executeScript:async()=>[{result:{busy:false,blocked:false}}]}},executePageScript:async(_t,c)=>{await x.readDocument(7,c.expectedUrl,c.documentId);return [{result:{busy:false,blocked:false}}]},requireCollectorTab:x.readTab,JingSouResultReadiness:{resultRoute:(_id,u)=>u===url},JingSouResultConfirmation:{validImage:i=>!!i.url,check:({images})=>{if(drift==='after')x.replace();return {confirmed:images.length>0,count:images.length}}},pinterestSiteErrorVisible:async()=>false,collectImagesFromTab:async(_t,_e,opts)=>{reads++;const first=x.doc();if(drift==='during'&&reads===1)x.replace();if(opts.documentId)A.equal(opts.documentId,first);return [{url:'https://img.test/'+first+'.jpg',engineId:engine.id}]},setTimeout:(fn,ms)=>{clock+=ms;fn()}};
 const start=src.indexOf('async function '+(family==='yandex'?'waitForYandexFirstResults':'waitForPinterestLensResults')+'('),end=family==='yandex'?src.indexOf('// R3.10:',start):src.indexOf('\n}',start)+2;
 const helperStart=src.indexOf('function inspectPinterestPageState('),helperEnd=src.indexOf('\n}',helperStart)+2;A.ok(helperStart>=0&&helperEnd>helperStart,'Pinterest state helper is part of the production probe contract');vm.createContext(ctx);vm.runInContext(src.slice(helperStart,helperEnd)+'\n'+src.slice(start,end),ctx);const run=()=>family==='yandex'?ctx.waitForYandexFirstResults(7,engine,3000,{session:x.s}):ctx.waitForPinterestLensResults(7,3000,engine,x.s);
 if(drift==='none'){A.equal((await run()).parsed,1);await x.s.assertPublish()}
 else if(family==='pinterest'&&drift==='during'){A.equal((await run()).parsed,1);A.ok(reads>=2);A.equal(x.s.snapshot().validUniqueImages,1);await x.s.assertPublish()}
 else await A.rejects(run(),/RESULT_CONTEXT_CHANGED|PINTEREST_LENS_RESULT_TIMEOUT/);
});
console.log('TOTAL',pass,'/',pass+fail);if(fail)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
