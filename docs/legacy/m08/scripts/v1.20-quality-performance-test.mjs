import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const require=createRequire(import.meta.url);
const quality=require("../gallery-quality.js");
const scheduler=require("../adaptive-search-scheduler.js");
const continuation=require("../search-continuation.js");
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

// T01: the 4MP boundary is exact; dimensions are real pixel counts.
assert.equal(quality.verifiedDecision(1999,2000).status,"verified-below-threshold");
assert.equal(quality.verifiedDecision(2000,2000).status,"verified-large");
assert.equal(quality.verifiedDecision(0,2000).status,"unverified");

// T02: a distinct original URL is only a candidate until its pixels are loaded.
assert.equal(quality.classify({
 url:"https://img.test/thumb.jpg",width:500,height:375,
 originalCandidateUrl:"https://img.test/full.jpg"
}).status,"unverified-candidate");

// T03: verified original dimensions replace preview dimensions only while the URL evidence matches.
const verified={
 url:"https://img.test/thumb.jpg",width:500,height:375,
 originalCandidateUrl:"https://img.test/full.jpg",
 originalWidth:4000,originalHeight:3000,originalVerified:true,
 verifiedOriginalUrl:"https://img.test/full.jpg"
};
assert.deepEqual(quality.effectiveDimensions(verified),
 {width:4000,height:3000,source:"verified-original"});
assert.equal(quality.classify(verified).status,"verified-large");

// T04: changing the candidate URL invalidates the previous verification evidence.
const stale={...verified,originalCandidateUrl:"https://img.test/new-full.jpg"};
assert.equal(quality.verifiedOriginalMatches(stale),false);
assert.deepEqual(quality.effectiveDimensions(stale),
 {width:500,height:375,source:"preview"});
 
// T04a: a retired verification URL in a historical variant list must not
// validate a newly preferred (unverified) original.
const changedPreferred={...verified,originalCandidateUrl:"https://img.test/replaced.jpg",
 originalCandidateUrls:["https://img.test/full.jpg"]};
assert.equal(quality.verifiedOriginalMatches(changedPreferred),false);
assert.equal(quality.classify(changedPreferred).status,"unverified-candidate");
assert.deepEqual(quality.effectiveDimensions(changedPreferred),
 {width:500,height:375,source:"preview"});

// T04b: old stored dimensions without a verified URL are not original proof.
const legacy={...verified,verifiedOriginalUrl:""};
assert.equal(quality.verifiedOriginalMatches(legacy),false);
assert.equal(quality.classify(legacy).status,"unverified-candidate");

// T04c: switching back to the actually verified preferred URL restores the proof.
const restored={...changedPreferred,originalCandidateUrl:"https://img.test/full.jpg"};
assert.equal(quality.verifiedOriginalMatches(restored),true);


// T05: collect distinct original candidates from every supported metadata slot, without unsafe URLs.
assert.deepEqual(quality.candidates({
 url:"https://img.test/thumb.jpg",
 originalUrl:"https://img.test/thumb.jpg",
 originalCandidateUrl:"https://img.test/full-a.jpg",
 originalCandidateUrls:["https://img.test/full-b.jpg","https://img.test/full-b.jpg","http://img.test/insecure.jpg"],
 variants:[{url:"https://img.test/full-c.jpg"}]
}),[
 "https://img.test/full-a.jpg","https://img.test/full-b.jpg","https://img.test/full-c.jpg"
]);

// T06: original URL selection never upgrades an HTTP-only or preview-only URL by assumption.
assert.equal(quality.chooseOriginalCandidate({
 url:"https://img.test/thumb.jpg",originalUrl:"http://img.test/full.jpg"
}).status,"unsupported-url");
assert.equal(quality.chooseOriginalCandidate({
 url:"https://img.test/thumb.jpg",originalUrl:"https://img.test/thumb.jpg"
}).status,"no-distinct-original");

// T07: gallery sort scores verified originals by true pixel area, not thumbnail area.
const sortImages=[
 {url:"https://img.test/preview-a.jpg",width:500,height:375,originalCandidateUrl:"https://img.test/original-a.jpg",originalWidth:4000,originalHeight:3000,originalVerified:true,verifiedOriginalUrl:"https://img.test/original-a.jpg"},
 {url:"https://img.test/b.jpg",width:2048,height:1365},
 {url:"https://img.test/c.jpg",width:1600,height:1066},
 {url:"https://img.test/unknown.jpg"}
];
const pixels=image=>{const d=quality.effectiveDimensions(image);return d.width*d.height;};
assert.deepEqual(sortImages.map((image,index)=>({image,index})).sort((a,b)=>{
 const x=pixels(a.image),y=pixels(b.image);
 if(!x&&y)return 1;if(x&&!y)return -1;
 return y-x||a.index-b.index;
}).map(x=>x.image.url),[
 "https://img.test/preview-a.jpg","https://img.test/b.jpg",
 "https://img.test/c.jpg","https://img.test/unknown.jpg"
]);

// T08: bounded image verification preserves source order and never exceeds three workers.
let active=0,maxActive=0;
const values=await quality.mapLimit(Array.from({length:12},(_,i)=>i),3,async value=>{
 active++;maxActive=Math.max(maxActive,active);
 await new Promise(resolve=>setTimeout(resolve,2));
 active--;return value*2;
});
assert.equal(maxActive,3);
assert.deepEqual(values,Array.from({length:12},(_,i)=>i*2));

// T09: bounded pool handles empty input and reports worker failure.
assert.deepEqual(await quality.mapLimit([],3,async value=>value),[]);
await assert.rejects(()=>quality.mapLimit([1,2],2,async value=>{
 if(value===2)throw Error("SIMULATED_VERIFY_FAILURE");return value;
}),/SIMULATED_VERIFY_FAILURE/);

// T10: the same original image from different preview variants merges within one engine and keeps provenance.
const merged=[];
continuation.mergePageResults(merged,[
 {url:"https://img.test/thumb-a.jpg",originalUrl:"https://img.test/original.jpg",sourcePage:"https://publisher.test/a"},
 {url:"https://img.test/thumb-b.jpg",originalUrl:"https://img.test/original.jpg",sourcePage:"https://publisher.test/b"}
],1,"bing-visual");
assert.equal(merged.length,1);
assert.deepEqual(merged[0].sourcePages.sort(),[
 "https://publisher.test/a","https://publisher.test/b"
].sort());

// T11: identical image URLs from independent engines remain separately attributable.
continuation.mergePageResults(merged,[{url:"https://img.test/original.jpg"}],1,"yandex");
assert.equal(merged.length,2);
assert.deepEqual(merged.map(x=>x.engineId),["bing-visual","yandex"]);

// T12: progressive result collection publishes each page before navigating to the next.
const pageUrls=[1,2,3].map(page=>"https://engine.test/images/search?q=sample&page="+page);
const pageImages=[7,11,9].map((count,page)=>Array.from({length:count},(_,i)=>({
 url:"https://img.test/p"+(page+1)+"-"+i+".jpg",
 originalUrl:"https://img.test/p"+(page+1)+"-"+i+".jpg"
})));
let pointer=0;const events=[],published=[],batchTimings=[];
const adapter={
 currentUrl:async()=>pageUrls[pointer],
 collect:async()=>{events.push("collect:"+pointer);return pageImages[pointer];},
 pagination:async()=>pointer<2?[{href:pageUrls[pointer+1],next:true}]:[],
 navigate:async(_tab,url)=>{events.push("navigate:"+url);pointer++;},
 ready:async()=>{events.push("ready:"+pointer);},
 delay:async()=>{}
};
const progressive=await continuation.collect(1,{id:"bing-visual"},adapter,{
 maxPages:5,onPage:async info=>{
  events.push("publish:"+info.page);
  published.push({page:info.page,added:info.added,total:info.total});
  batchTimings.push({page:info.page,pageDurationMs:info.pageDurationMs,elapsedMs:info.elapsedMs});
 }
});
assert.deepEqual(published,[
 {page:1,added:7,total:7},{page:2,added:11,total:18},{page:3,added:9,total:27}
]);
assert.equal(progressive.images.length,27);
assert.equal(progressive.stoppedReason,"NO_NEXT_PAGE");
assert.equal(batchTimings.length,3);
assert.ok(batchTimings.every(item=>Number.isFinite(item.pageDurationMs)&&item.pageDurationMs>=0&&Number.isFinite(item.elapsedMs)));
assert.ok(batchTimings[0].elapsedMs<=batchTimings[1].elapsedMs&&batchTimings[1].elapsedMs<=batchTimings[2].elapsedMs,
 "per-batch elapsed time must be monotonic");
assert.ok(progressive.pages.every(item=>Number.isFinite(item.pageDurationMs)&&Number.isFinite(item.elapsedMs)));

assert.ok(events.indexOf("publish:1")<events.indexOf("navigate:"+pageUrls[1]));
assert.ok(events.indexOf("publish:2")<events.indexOf("navigate:"+pageUrls[2]));

// T13: a later malformed page does not erase an already published first page.
let page=0;
const partial=await continuation.collect(2,{id:"fixture"},{
 currentUrl:async()=>pageUrls[page],
 collect:async()=>++page===1?[{url:"https://img.test/retained.jpg"}]:undefined,
 pagination:async()=>[{href:pageUrls[1],next:true}],
 navigate:async()=>{},ready:async()=>{}
},{maxPages:3});
assert.equal(partial.images.length,1);
assert.equal(partial.visitedPages,1);
assert.equal(partial.stoppedReason,"PAGE_COLLECTION_FAILED");

// T14: scheduler defaults to two direct searches when evidence is insufficient.
const now=1_700_000_000_000;
assert.equal(scheduler.evidence([],["a","b","c"],now).directLimit,2);

// T15: three engines with four positive recent samples can cautiously raise direct concurrency to three.
const healthyLogs=["a","b","c"].flatMap(engineId=>Array.from({length:4},(_,i)=>({
 engineId,createdAt:now-i*1000,status:"success",count:5
})));
assert.equal(scheduler.evidence(healthyLogs,["a","b","c"],now).directLimit,3);

// T16: repeated congestion on one engine lowers direct concurrency to one; upload stays serial.
const badLogs=[
 {engineId:"fragile",createdAt:now,status:"failed",error:"PAGE_LOAD_TIMEOUT"},
 {engineId:"fragile",createdAt:now-1000,status:"failed",error:"NETWORK_TIMEOUT"}
];
const reduced=scheduler.evidence(badLogs,["fragile","healthy"],now);
assert.equal(reduced.directLimit,1);
assert.equal(reduced.uploadLimit,1);

// T17: human verification is not mislabeled as ordinary network congestion.
const blocked=scheduler.evidence([
 {engineId:"captcha",createdAt:now,status:"failed",error:"CAPTCHA verification required"}
],["captcha"],now);
assert.equal(blocked.reports[0].blocked,1);
assert.equal(blocked.directLimit,2);

// T18: adaptive waves increase to three after healthy waves and isolate a failed engine.
const engines=["a","b","c","d","e"].map(id=>({id}));
let concurrent=0,maxConcurrent=0;const progress=[];
const waves=await scheduler.runWaves(engines,{
 initialLimit:2,
 onWave:async engine=>{
  concurrent++;maxConcurrent=Math.max(maxConcurrent,concurrent);
  await new Promise(resolve=>setTimeout(resolve,2));
  concurrent--;
  if(engine.id==="c")throw Error("SIMULATED_ENGINE_FAILURE");
  return {outcome:"positive"};
 },
 onProgress:async info=>progress.push(info)
});
assert.equal(waves.completed.length,5);
assert.ok(waves.completed.some(item=>item.engineId==="c"&&item.error.includes("SIMULATED_ENGINE_FAILURE")));
assert.equal(maxConcurrent,3);
assert.ok(progress.length>=2);
assert.equal(waves.finalLimit,3);

// T19: production wiring keeps progressive direct slots before serial upload and publishes partial results.
const background=read("background.js");
assert.ok(background.includes("JingSouAdaptiveSearch.runProgressive(ordered"));
assert.ok(background.includes("await runConcurrent(uploadEngines,1,searchEngine)"));
assert.ok(background.indexOf("JingSouAdaptiveSearch.runProgressive(ordered")<
 background.indexOf("await runConcurrent(uploadEngines,1,searchEngine)"));
assert.ok(background.includes("await publish(true);"));
assert.ok(background.includes("queueSearchUpload(() => handoffTrustedUpload("));
assert.ok(background.includes("firstResultMs,firstBatchParsed,firstBatchAdded"));
assert.ok(background.includes("lastBatchDurationMs,totalSearchMs"));
assert.ok(background.includes('"firstResultMs","firstBatchParsed","firstBatchAdded","firstBatchCollectionMs","lastBatchDurationMs","totalSearchMs","totalPages"'));


// T20: high-resolution verification uses bounded concurrency and re-reads latest storage before commit.
const gallery=read("gallery.js");
const continuationSource=read("search-continuation.js");
const diagnostics=read("diagnostics.js");
const diagnosticsHtml=read("diagnostics.html");
assert.ok(gallery.includes("JingSouGalleryQuality.mapLimit(snapshots,3"));
assert.ok(gallery.includes("const latest=(await chrome.storage.local.get(key))[key]"));
assert.ok(gallery.includes("if(cancelled||state.taskId!==taskId)"));
assert.ok(gallery.includes("const firstResult=status.firstResultMs>0?"));
assert.ok(gallery.includes("首批"));
assert.ok(continuationSource.includes("pageDurationMs,elapsedMs"));
assert.ok(background.includes("old.totalFirstResultMs+=firstResult"));
assert.ok(background.includes("old.firstResultSamples++"));
assert.ok(diagnostics.includes("首批平均"));
assert.ok(diagnostics.includes("firstBatchCollectionMs"));
assert.ok(diagnostics.includes("lastBatchDurationMs"));
assert.ok(diagnosticsHtml.includes('id="performanceGrid"'));
assert.ok(diagnostics.includes("firstMedian")&&diagnostics.includes("firstP90"));
assert.ok(diagnostics.includes("样本不足"));




// T21: extract and execute the exact responsive-image helper embedded in the tab collector.
const helperStart=background.indexOf("const bestSrcsetUrl = (img) => responsiveImageUrls(img)[0] ||");
const helperEnd=background.indexOf("const publisherUrl = (value) => {",helperStart);
assert.ok(helperStart>=0&&helperEnd>helperStart,"collector must expose bounded srcset candidate extraction");
const imageUrl=value=>{
 if(typeof value!=="string"||!value.trim())return "";
 try{const url=new URL(value,"https://search.test/");return /^https?:$/.test(url.protocol)?url.href:"";}
 catch{return "";}
};
const helpers=vm.runInNewContext(background.slice(helperStart,helperEnd)+String.fromCharCode(10)+"({bestSrcsetUrl,bestImageCandidate})",{URL,imageUrl});
const makeImage=(attrs,sourceSets=[])=>{
 const sources=sourceSets.map(srcset=>({getAttribute:name=>name==="srcset"?srcset:null}));
 const picture={querySelectorAll:()=>sources};
 return {currentSrc:attrs.currentSrc||"",getAttribute:name=>attrs[name]??null,
   closest:selector=>selector==="picture"?picture:null};
};

// T22: prefer the largest responsive width candidate, including <picture><source>.
const responsive=makeImage({
 currentSrc:"https://img.test/thumb.jpg",
 src:"https://img.test/thumb.jpg",
 "data-srcset":"https://img.test/800.jpg 800w, https://img.test/2400.jpg 2400w",
 srcset:"https://img.test/400.jpg 400w"
},["https://img.test/3200.jpg 3200w"]);
assert.equal(helpers.bestSrcsetUrl(responsive),"https://img.test/3200.jpg");
assert.equal(helpers.bestImageCandidate(responsive,"https://img.test/thumb.jpg"),"https://img.test/3200.jpg");

// T23: lazy-only data-src/data-srcset still yields a distinct candidate for later pixel verification.
const lazy=makeImage({
 "data-src":"https://img.test/lazy-thumb.jpg",
 "data-srcset":"https://img.test/lazy-1x.jpg 1x, https://img.test/lazy-2x.jpg 2x"
});
assert.equal(helpers.bestSrcsetUrl(lazy),"https://img.test/lazy-2x.jpg");
assert.equal(helpers.bestImageCandidate(lazy),"https://img.test/lazy-2x.jpg");

// T24: a small/unknown preview is retained only when a distinct original candidate exists.
assert.ok(background.includes("const hasDistinctOriginal=Boolean(original&&preview&&absolute(original)!==absolute(preview))"));
assert.ok(background.includes("if ((width<100||height<80||width*height<16000)&&!hasDistinctOriginal) return"));
assert.ok(background.includes('img.getAttribute?.("data-srcset")'));
assert.ok(background.includes('img.getAttribute?.("srcset")'));
assert.ok(background.includes('img.getAttribute("data-lazy-src")'));

console.log("PASS v1.20 quality/performance suite: 36 offline regression cases.");
