import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const c=require("../search-continuation.js");
const bg=fs.readFileSync("background.js","utf8");
const p1=Array.from({length:30},(_,i)=>({
 url:"https://previews.example.net/p"+i+".webp",
 originalUrl:"https://publisher.example.net/hi"+i+".jpg",
 originalCandidateUrl:"https://publisher.example.net/hi"+i+".jpg",
 originalLinkStatus:"candidate",
 sourcePage:"https://publisher.example.net/post/"+i,
 sourceEngine:"Bing",engineId:"bing-visual"
}));
const p2=[
 ...p1.slice(10,20).map(x=>({...x,url:x.url.replace(".webp","-new.webp")})),
 ...Array.from({length:20},(_,i)=>({
  url:"https://previews.example.net/next"+i+".webp",
  originalUrl:"https://publisher.example.net/second"+i+".png",
  originalCandidateUrl:"https://publisher.example.net/second"+i+".png",
  originalLinkStatus:"candidate",
  sourcePage:"https://publisher.example.net/next/"+i,
  sourceEngine:"Bing",engineId:"bing-visual"
 }))
];
const events=[];let batch=0;
const api={
 currentUrl:async()=>"https://www.bing.com/images/search?q=architecture",
 collect:async()=>batch===0?p1:p2,
 pagination:async()=>[],
 advanceDynamic:async()=>{batch++;return batch===1?{advanced:true,mode:"infinite-scroll"}:{advanced:false,reason:"DYNAMIC_NO_CHANGE"};},
 delay:async()=>{}
};
const result=await c.collect(2,{id:"bing-visual"},api,{onPage:async info=>events.push(info)});
assert.equal(result.images.length,50,"30 initial + 20 new, no discarded results");
assert.equal(events[0].added,30);
assert.equal(events[1].added,20);
assert.deepEqual(result.images.slice(0,30).map(x=>x.searchPageNumber),Array(30).fill(1));
assert.deepEqual(result.images.slice(30).map(x=>x.searchPageNumber),Array(20).fill(2));
for(const image of result.images){
 assert.equal(image.originalLinkStatus,"candidate");
 assert.ok(image.originalCandidateUrl.startsWith("https://publisher.example.net/"));
 assert.ok(image.sourcePage.startsWith("https://publisher.example.net/"));
}
let page=0;
const partially=await c.collect(3,{id:"yandex"},{
 currentUrl:async()=>"https://yandex.com/images/search?cbir_id=one",
 collect:async()=>{if(page===1)throw Error("network interruption");return p1;},
 pagination:async()=>[],
 advanceDynamic:async()=>{page++;return {advanced:true,mode:"load-more"};}
});
assert.equal(partially.images.length,30,"existing first-page images must survive failed second page");
assert.equal(partially.stoppedReason,"PAGE_COLLECTION_FAILED");
const cross=[];
c.mergePageResults(cross,p1,1,"bing-visual");
c.mergePageResults(cross,p1,1,"yandex");
assert.equal(cross.length,60,"different engine cards must stay distinct");
const pubStart=bg.indexOf("let livePublishQueue=Promise.resolve();");
const pubEnd=bg.indexOf("\nasync function retryLiveEngine(",pubStart);
assert.ok(pubStart>=0&&pubEnd>pubStart);
const current={extractedImages:{taskId:"new-task",images:[{url:"keep"}]}};
const chrome={storage:{local:{
 async get(){return {extractedImages:current.extractedImages};},
 async set(next){current.extractedImages=next.extractedImages;}
}}};
const sandbox=vm.createContext({chrome,Promise,Date,structuredClone});
vm.runInContext(bg.slice(pubStart,pubEnd),sandbox);
assert.equal(await sandbox.publishLiveResults({taskId:"old-task"},new Map(),{},false),false);
assert.equal(current.extractedImages.images[0].url,"keep");
const checks=[
 'if(live.extractedImages?.taskId!==taskId)throw Error("SEARCH_TASK_CHANGED")',
 'if(latest.extractedImages?.taskId!==taskId)throw Error("SEARCH_TASK_CHANGED")',
 "partialResultsPreserved:true"
];
for(const marker of checks)assert.ok(bg.includes(marker),"missing retry safety guard "+marker);
assert.ok(!bg.includes("if (image.engineId === engine.id) continue; // Refresh this engine, preserve others."));
console.log("PASS 30+20 retained, original/source provenance, interrupted next page, engine isolation and stale-task publish refusal");
