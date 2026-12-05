import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {performance} from "node:perf_hooks";
const require=createRequire(import.meta.url);
const paging=require("../search-continuation.js");
const source=readFileSync(new URL("../background.js",import.meta.url),"utf8");
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

const img=(id,engine="bing-visual")=>({
 url:"https://thumb.fixture/"+id+".jpg",originalUrl:"https://original.fixture/"+id+".jpg",
 sourcePage:"https://publisher.fixture/"+id,engineId:engine
});
const a=img("a"),b=img("b"),c=img("c");
let stopped=false;
const publications=[];
let returnedAt=0;
const start=performance.now();
const adapter={
 currentUrl:async()=>"https://www.bing.com/images/search?q=test",
 collect:async(_tab,_engine,context)=>{
   assert.equal(typeof context.onIntermediate,"function");
   await context.onIntermediate([a]);
   await sleep(48);
   await context.onIntermediate([a,b]);
   await sleep(90);
   returnedAt=performance.now()-start;
   return [a,{...b,sourcePage:"https://publisher.fixture/second-b"},c];
 },
 pagination:async()=>[],
 advanceDynamic:async()=>({advanced:false,reason:"NO_MORE_RESULTS"})
};
const result=await paging.collect(1,{id:"bing-visual"},adapter,{
 maxPages:5,isStopped:()=>stopped,
 onPage:async event=>publications.push({...event,emittedAt:performance.now()-start})
});
assert.equal(result.images.length,3);
assert.equal(result.pages[0].added,3);
assert.equal(result.pages[0].parsed,3);
assert.deepEqual(publications.map(p=>p.added),[1,1,1]);
assert.ok(publications[0].emittedAt+30<returnedAt,
  "first batch must be available before the slow scroll finishes");
assert.equal(publications[0].mode,"early-visible");
assert.equal(publications[0].intermediate,true);
assert.deepEqual(result.images.find(x=>x.originalUrl===b.originalUrl).sourcePages.sort(),[
 "https://publisher.fixture/b","https://publisher.fixture/second-b"
].sort());
assert.equal(result.stoppedReason,"NO_MORE_RESULTS");
assert.equal(publications.reduce((sum,p)=>sum+p.newImages.length,0),3);
console.log("PASS v1.20 progressive search: first visible result emitted before full scan, no repeated images");

const failures=[];
const failing={
 currentUrl:adapter.currentUrl,
 collect:async(_id,_engine,context)=>{
   await context.onIntermediate([a]);
   throw Error("SECOND_SCROLL_TIMED_OUT");
 },
 pagination:adapter.pagination,advanceDynamic:adapter.advanceDynamic
};
const partial=await paging.collect(2,{id:"bing-visual"},failing,{
 maxPages:5,onPage:async e=>failures.push(e)
});
assert.equal(partial.stoppedReason,"PAGE_COLLECTION_FAILED");
assert.equal(partial.visitedPages,1);
assert.equal(partial.pages[0].partial,true);
assert.equal(partial.images.length,1);
assert.equal(failures.length,1);
console.log("PASS v1.20 progressive search: late scan error keeps previously published original results");

let cancel=false;
const cancelEvents=[];
const cancelling={
 currentUrl:adapter.currentUrl,
 collect:async(_id,_engine,context)=>{
   await context.onIntermediate([a]);
   cancel=true;
   await context.onIntermediate([b]);
   return [a,b,c];
 },pagination:adapter.pagination,advanceDynamic:adapter.advanceDynamic
};
const canceled=await paging.collect(3,{id:"bing-visual"},cancelling,{
 maxPages:5,isStopped:()=>cancel,onPage:async e=>cancelEvents.push(e)
});
assert.equal(canceled.stoppedReason,"USER_STOPPED");
assert.equal(cancelEvents.length,1);
assert.equal(cancelEvents[0].newImages.length,1);
assert.equal(canceled.images.length,1);
console.log("PASS v1.20 progressive search: cancellation blocks new emissions without discarding already posted batch");

const sweepStart=source.indexOf("async function collectGoogleLensSweep(");
const sweepEnd=source.indexOf("async function collectImagesWithStability(",sweepStart);
assert.ok(sweepStart>0&&sweepEnd>sweepStart);
const sweepCalls=[],seen=[];
const sweep=vm.runInNewContext(source.slice(sweepStart,sweepEnd)+
 "\ncollectGoogleLensSweep",{
 JingSouSearchContinuation:paging,collectImagesFromTab:async()=>{
   sweepCalls.push("collect");
   return [img("sweep")];
 },
 chrome:{scripting:{executeScript:async()=>[{result:{moved:false,atEnd:true}}]}},
 setTimeout:fn=>{fn();return 1;},Promise,Map,Error
});
const sw=await sweep(8,{id:"bing-visual",name:"Bing"},{primeScroll:true,
 onIntermediate:async batch=>seen.push(batch)});
assert.equal(sw.length,1);
assert.equal(seen.length,1);
assert.equal(seen[0][0].url,img("sweep").url);
assert.ok(sweepCalls.length>=2);
assert.ok(source.includes("onIntermediate:context?.onIntermediate"));
console.log("PASS v1.20 progressive search: production sweep forwards initial viewport once, continues later scroll");

const other=await paging.collect(4,{id:"bing-visual"},{
 currentUrl:adapter.currentUrl,collect:async()=>[a,b],
 pagination:adapter.pagination,advanceDynamic:adapter.advanceDynamic
},{maxPages:5,onPage:async()=>{}});
assert.equal(other.images.length,2);
assert.equal(other.pages[0].added,2);
console.log("PASS v1.20 progressive search: original non-streaming adapter remains compatible");
