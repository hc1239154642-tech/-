'use strict';
const A=require('node:assert/strict'),D=require('../search-continuation');
const engine={id:'bing-visual'},first='https://example.test/search?q=fixture&page=1',next='https://example.test/search?q=fixture&page=2';
let count=0;
async function scenario(name,change,expected,expectedReceipts){
 let url=first,doc='d1',calls=0,receipts=[],moves=0;
 const api={currentUrl:async()=>url,bindPage:async(_tab,u,prior)=>{A.equal(u,url);if(prior&&prior!==doc)throw Error('RESULT_CONTEXT_CHANGED');return doc;},
 collect:async(_tab,_engine,ctx)=>{calls++;if(change==='before-intermediate'){doc='d2';await ctx.onIntermediate([{url:'https://img.test/a'}]);}if(change==='during-final')doc='d2';return [{url:'https://img.test/'+calls}];},
 pagination:async()=>{if(change==='during-probe')doc='d2';return change==='next-link'&&url===first?[{href:next,next:true}]:[];},
 navigate:async(_tab,target)=>{moves++;url=target;doc='d2';},ready:async()=>({documentId:doc}),
 advanceDynamic:async()=>{moves++;if(change==='dynamic-reload')doc='d2';return {advanced:true,mode:'load-more'};}};
 if(change==='invalid-binding')api.bindPage=async()=>'';
 if(change==='changed-return')api.bindPage=async(_t,_u,prior)=>prior?'other':'d1';
 const r=await D.collect(7,engine,api,{maxPages:2,onPage:async x=>receipts.push(x)});
 A.equal(r.stoppedReason,expected);A.deepEqual(receipts.filter(x=>x.intermediate===false).map(x=>x.documentId),expectedReceipts);
 if(expected==='RESULT_CONTEXT_CHANGED')A.equal(D.isPartialStop(r.stoppedReason),true);
 if(['during-probe','during-final','before-intermediate','invalid-binding','changed-return'].includes(change))A.equal(moves,0);
 console.log('PASS',++count,name);
}
(async()=>{
 await scenario('same URL reload before intermediate publication','before-intermediate','RESULT_CONTEXT_CHANGED',[]);
 await scenario('same URL reload during final parse','during-final','RESULT_CONTEXT_CHANGED',[]);
 await scenario('same URL reload during pagination probe','during-probe','RESULT_CONTEXT_CHANGED',['d1']);
 await scenario('dynamic continuation cannot rebind after reload','dynamic-reload','RESULT_CONTEXT_CHANGED',['d1']);
 await scenario('explicit verified next link may bind new document','next-link','PAGE_LIMIT',['d1','d2']);
 await scenario('dynamic continuation retains document','stable','PAGE_LIMIT',['d1','d1']);
 await scenario('empty binding rejected','invalid-binding','RESULT_CONTEXT_CHANGED',[]);
 await scenario('unexpected binding returned rejected','changed-return','RESULT_CONTEXT_CHANGED',[]);
 // Legacy API remains supported without treating URL-only observations as document receipts.
 const r=[];await D.collect(7,engine,{currentUrl:async()=>first,collect:async()=>[{url:'https://img.test/a'}]}, {maxPages:1,onPage:async x=>r.push(x)});
 A.equal(r.length,1);A.equal(Object.hasOwn(r[0],'documentId'),false);console.log('PASS',++count,'legacy URL-only caller has no document receipt');
 console.log('TOTAL',count,'PASS (mock document identity; no live site)');
})().catch(e=>{console.error(e);process.exitCode=1});
