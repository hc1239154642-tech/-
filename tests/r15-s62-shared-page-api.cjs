'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),D=require('../search-continuation'),U=require('../adapters/upload-result-session');
const src=fs.readFileSync('background.js','utf8'),url='https://example.test/search?page=1',next='https://example.test/search?page=2';
let doc='d1',actual=url,writes=0,n=0;const pass=s=>console.log('PASS',++n,s);
const ctx={requireCollectorTab:async()=>({url:actual}),ResourceCollector:{executeBound:async(_c,_t,u,_f,_a,{documentId})=>{if(u!==actual||documentId&&documentId!==doc)throw Error('RESULT_CONTEXT_CHANGED');return {documentId:doc};},navigateBound:async(_c,_t,from,to,id)=>{if(from!==actual||id!==doc)throw Error("RESULT_CONTEXT_CHANGED");writes++;actual=to;doc="d2";}},chrome:{tabs:{update:async(_t,o)=>{writes++;actual=o.url;doc='d2';}}},inspectResultPagination:()=>[],advanceSearchResultContent:()=>({advanced:false}),collectImagesWithStability:async()=>[],waitForTabReady:async()=>true};
vm.createContext(ctx);vm.runInContext(src.slice(src.indexOf('async function bindSearchPage('),src.indexOf('// Yandex CBIR result cards')),ctx);
(async()=>{
const api=ctx.createSearchPageAPI();A.equal(await api.bindPage(1,url,null),'d1');pass('common production API binds exact document');
doc='changed';await A.rejects(api.bindPage(1,url,'d1'),/RESULT_CONTEXT_CHANGED/);pass('same-URL reload cannot retain old document');
await A.rejects(api.navigate(1,next,url,{documentId:'d1'}),/RESULT_CONTEXT_CHANGED/);A.equal(writes,0);pass('stale navigation rejected by shared document navigation');
doc='d1';await api.navigate(1,next,url,{documentId:'d1'});A.equal(writes,1);A.equal(await api.bindPage(1,next,null),'d2');pass('valid explicit next link binds new document');
actual=url;doc='d1';const calls=[];const wrapped=U.wrap({...api,navigate:async(...a)=>{calls.push(a);}}, {bind:()=>{},route:async()=>actual,current:async()=>actual,accept:async x=>x});
A.equal(await wrapped.bindPage(1,url,'d1'),'d1');await wrapped.navigate(1,next,url,{documentId:'d1'});A.equal(calls[0][3].documentId,'d1');pass('upload wrapper preserves binding and navigation receipt');
actual=next;await A.rejects(wrapped.bindPage(1,url,'d1'),/RESULT_CONTEXT_CHANGED/);pass('upload route mismatch fails closed');
let received;actual=url;doc='d1';const result=await D.collect(1,{id:'bing-visual'},{currentUrl:async()=>actual,bindPage:api.bindPage,collect:async()=>[{url:'https://img.test/'+doc}],pagination:async()=>actual===url?[{href:next,next:true}]:[],navigate:async(...args)=>{received=args[3];await api.navigate(...args);},ready:async()=>({documentId:doc})},{maxPages:2});A.equal(received.documentId,'d1');A.equal(result.visitedPages,2);pass('continuation forwards exact document to shared navigate');
let permitted=false;actual=url;doc='d1';const guarded=ctx.createSearchPageAPI(async()=>permitted);const oldWrites=writes;await A.rejects(guarded.navigate(1,next,url,{documentId:'d1'}),/TASK_CHANGED/);A.equal(writes,oldWrites);await A.rejects(guarded.advanceDynamic(1,{},{}),/TASK_CHANGED/);pass('shared guard rejects stale navigation and dynamic click before side effect');permitted=true;A.equal(await guarded.bindPage(1,url,'d1'),'d1');let callsGuard=0;const changed=ctx.createSearchPageAPI(async()=>++callsGuard===1);await A.rejects(changed.bindPage(1,url,'d1'),/TASK_CHANGED/);pass('shared guard rejects stale operation receipt');
console.log('TOTAL',n,'PASS; mock browser');
})().catch(e=>{console.error(e);process.exitCode=1;});
