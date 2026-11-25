const {test}=require("node:test"),assert=require("node:assert/strict");
const A=require("../search-continuation.js");
const image={url:"https://image.test/a.jpg"};
const api=overrides=>({currentUrl:async()=>"https://engine.test/images",collect:async()=>[image],pagination:async()=>[],...overrides});
test("M04 stop after intermediate publication preserves partial page evidence",async()=>{
 let stopped=false;
 const result=await A.collect(1,{id:"a"},api({collect:async(_t,_e,{onIntermediate})=>{await onIntermediate([image]);stopped=true;return [image];}}),{onPage:async()=>{},isStopped:()=>stopped});
 assert.equal(result.images.length,1);assert.equal(result.visitedPages,1);assert.equal(result.pages[0].partial,true);assert.equal(result.stoppedReason,"USER_STOPPED");
});
test("M04 late callback cannot mutate completed result or publish after return",async()=>{
 let late,publications=0;
 const result=await A.collect(1,{id:"a"},api({collect:async(_t,_e,{onIntermediate})=>{late=onIntermediate;return [image];}}),{maxPages:1,onPage:async()=>{publications++;}});
 await late([{url:"https://image.test/b.jpg"}]);assert.equal(result.images.length,1);assert.equal(publications,1);
});
test("M04 cancellation outranks adapter failure and context loss stops further interactions",async()=>{
 for(const phase of ["currentUrl","collect","pagination","advanceDynamic","delay"]){
  for(const cancel of [true,false]){
   let stopped=false,advanced=0;
   const fail=async()=>{stopped=cancel;throw Error("RESULT_CONTEXT_CHANGED");};
   const adapter=api({advanceDynamic:async()=>{advanced++;return {advanced:true};},[phase]:fail});
   const result=await A.collect(1,{id:"a"},adapter,{isStopped:()=>stopped,maxPages:2});
   assert.equal(result.stoppedReason,cancel?"USER_STOPPED":"RESULT_CONTEXT_CHANGED");
   if(phase!=="delay")assert.equal(advanced,0);
  }
 }
});
test("M04 generic later collection failure retains published first page",async()=>{
 let first=true;
 const result=await A.collect(1,{id:"a"},api({collect:async()=>{if(first){first=false;return [image];}throw Error("fixture");},advanceDynamic:async()=>({advanced:true})}),{maxPages:2});
 assert.equal(result.images.length,1);assert.equal(result.visitedPages,1);assert.equal(result.stoppedReason,"PAGE_COLLECTION_FAILED");
});

test("M04 card signature separates provenance arrays, string variants and failure evidence",()=>{
 const G=require("../gallery-grid-reconcile.js");
 const a={resultId:"a",url:"https://example.org/a.jpg",sourceEngine:"Bing",sourcePages:["p"],sourceEngines:["e"]};
 assert.notEqual(G.signature(a,0),G.signature({...a,sourcePages:["p","e"],sourceEngines:[]},0));
 assert.notEqual(G.signature({...a,variants:["one"]},0),G.signature({...a,variants:["two"]},0));
 assert.notEqual(G.signature({...a,originalVerificationFailure:"TIMEOUT"},0),G.signature({...a,originalVerificationFailure:"ACCESS_DENIED"},0));
 assert.equal(G.signature(a,0),G.signature({...a},0));
 assert.equal(G.signature({...a,url:"data:image/png;base64,AA"},0),null);
});
test("M04 actual background ignores closed gallery and removes only its own alias",async()=>{
 const src=require("node:fs").readFileSync("background.js","utf8");
 const start=src.indexOf("let livePublishQueue=Promise.resolve();"),end=src.indexOf("// Explicit recovery:",start);
 assert.ok(start>=0&&end>start);
 let data={"galleryTask:a":{taskId:"a",images:[]},extractedImages:{taskId:"a",images:[]}},listener,sets=0;
 const storage={get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,data[k]])),set:async values=>{sets++;Object.assign(data,values);},remove:async keys=>{for(const k of Array.isArray(keys)?keys:[keys])delete data[k];}};
 const chrome={storage:{local:storage},tabs:{onRemoved:{addListener:fn=>listener=fn}}};
 const run=new Function("chrome","structuredClone","JingSouGalleryQuality",src.slice(start,end)+";return {galleryTabs,publishLiveResults,settled:()=>livePublishQueue};")(chrome,x=>JSON.parse(JSON.stringify(x)),require("../gallery-quality.js"));
 run.galleryTabs.set(1,"a");assert.equal(await run.publishLiveResults({taskId:"a"},new Map(),{},true),true);
 listener(1);await run.settled();
 assert.equal(data.extractedImages,undefined);assert.equal(data["galleryTask:a"],undefined);
 assert.equal(await run.publishLiveResults({taskId:"a"},new Map(),{},false),false);assert.equal(sets,1);
 data={"galleryTask:a":{taskId:"a",images:[]},extractedImages:{taskId:"b",images:[]}};
 run.galleryTabs.set(2,"a");listener(2);await run.settled();
 assert.equal(data.extractedImages.taskId,"b");
});

test("M04 live refresh retains valid fallback verification but rejects changed card or candidate context",()=>{
 const Q=require("../gallery-quality.js");
 const a={resultId:"a",engineId:"bing",url:"https://example.org/t.jpg",originalCandidateUrl:"https://example.org/a.jpg",originalCandidateUrls:["https://example.org/b.jpg"],width:100,height:100};
 const old={...a,...Q.verificationPatch(a,{status:"verified-large",url:a.originalCandidateUrls[0],width:4000,height:3000,reason:"fixture"})};
 assert.equal(Q.verifiedOriginalMatches(old),true);
 const kept=Q.retainAudit({...a,title:"new title"},old);
 assert.equal(kept.originalVerified,true);assert.equal(kept.verifiedOriginalUrl,a.originalCandidateUrls[0]);assert.equal(kept.title,"new title");
 for(const changed of [{resultId:"b"},{engineId:"other"},{url:"https://example.org/changed.jpg"},{originalCandidateUrls:["https://example.org/c.jpg"]},{originalCandidateUrl:"https://example.org/new.jpg"}]){
  const fresh={...a,...changed};assert.equal(Q.retainAudit(fresh,old),fresh);
 }
 const failed={...a,...Q.verificationPatch(a,{status:"unverified",reason:"blocked"})};
 assert.equal(Q.retainAudit(a,failed).originalVerificationStatus,"unverified");
});
test("M04 source index retains original task identity and live publisher retains audits",()=>{
 const fs=require("node:fs"),bg=fs.readFileSync("background.js","utf8"),g=fs.readFileSync("gallery.js","utf8");
 assert.ok(bg.includes("JingSouGalleryQuality.retainAudit(merged.get(image.resultId),image)"));
 assert.ok(g.includes('if(state.taskId!==taskId){status.textContent+="；任务已切换，未写入";return;}'));
});
