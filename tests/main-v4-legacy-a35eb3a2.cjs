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
 const start=src.indexOf("let livePublishQueue=Promise.resolve();"),end=src.indexOf("// Explicit recovery:",start),sanitizerStart=src.indexOf("function sanitizeGallerySourceProvenance("),sanitizerEnd=src.indexOf("\nfunction galleryStorageKey(",sanitizerStart),publisherStart=src.indexOf("function isActualPublisherPage("),publisherEnd=src.indexOf("\nfunction appendUnmergedResult(",publisherStart),provenance=src.slice(sanitizerStart,sanitizerEnd)+"\n"+src.slice(publisherStart,publisherEnd);
 assert.ok(start>=0&&end>start);
 let data={"galleryTask:a":{taskId:"a",createdAt:1,images:[]},extractedImages:{taskId:"a",createdAt:1,images:[]}},listener,sets=0;
 const storage={get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,data[k]])),set:async values=>{sets++;Object.assign(data,values);},remove:async keys=>{for(const k of Array.isArray(keys)?keys:[keys])delete data[k];}};
 const chrome={storage:{local:storage},tabs:{onRemoved:{addListener:fn=>listener=fn}}};
 const a=src.indexOf("function interruptedGallery("),b=src.indexOf("async function reconcileInterruptedLiveSearch",a);const interruptedGallery=new Function("function isGalleryRetryGeneration(value){\n return (typeof value===\"number\"&&Number.isSafeInteger(value))||\n  (typeof value===\"string\"&&value.trim()!==\"\"&&Number.isSafeInteger(Number(value)));\n}\nfunction galleryRetryGeneration(snapshot,requested){\n if(!snapshot?.taskId)throw Error(\"GALLERY_TASK_NOT_FOUND\");\n if(!isGalleryRetryGeneration(snapshot.createdAt))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n const generation=Number(snapshot.createdAt);\n if(requested!==null&&requested!==undefined){\n  if(!isGalleryRetryGeneration(requested))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n  if(Number(requested)!==generation)throw Error(\"SEARCH_TASK_CHANGED\");\n }\n return generation;\n}\nfunction galleryGenerationMatches(row,taskId,generation){\n return row?.taskId===taskId&&isGalleryRetryGeneration(row.createdAt)&&\n  isGalleryRetryGeneration(generation)&&Number(row.createdAt)===Number(generation);\n}"+"\n"+src.slice(a,b)+";return interruptedGallery;")();
 const run=new Function("chrome","structuredClone","JingSouGalleryQuality","navigator","interruptedGallery","function isGalleryRetryGeneration(value){\n return (typeof value===\"number\"&&Number.isSafeInteger(value))||\n  (typeof value===\"string\"&&value.trim()!==\"\"&&Number.isSafeInteger(Number(value)));\n}\nfunction galleryRetryGeneration(snapshot,requested){\n if(!snapshot?.taskId)throw Error(\"GALLERY_TASK_NOT_FOUND\");\n if(!isGalleryRetryGeneration(snapshot.createdAt))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n const generation=Number(snapshot.createdAt);\n if(requested!==null&&requested!==undefined){\n  if(!isGalleryRetryGeneration(requested))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n  if(Number(requested)!==generation)throw Error(\"SEARCH_TASK_CHANGED\");\n }\n return generation;\n}\nfunction galleryGenerationMatches(row,taskId,generation){\n return row?.taskId===taskId&&isGalleryRetryGeneration(row.createdAt)&&\n  isGalleryRetryGeneration(generation)&&Number(row.createdAt)===Number(generation);\n}"+"\n"+provenance+"\n"+src.slice(start,end)+";return {galleryTabs,publishLiveResults,settled:()=>livePublishQueue};")(chrome,x=>JSON.parse(JSON.stringify(x)),require("../gallery-quality.js"),{locks:{request:async(_key,fn)=>fn()}},interruptedGallery);
 run.galleryTabs.set(1,"a");assert.equal(await run.publishLiveResults({taskId:"a",createdAt:1},new Map(),{},true),true);
 listener(1);await run.settled();
 assert.equal(data.extractedImages,undefined);assert.equal(data["galleryTask:a"].taskId,"a");assert.equal(data["galleryTask:a"].running,false);
 assert.equal(await run.publishLiveResults({taskId:"a"},new Map(),{},false),false);assert.equal(sets,2);
 data={"galleryTask:a":{taskId:"a",createdAt:1,images:[]},extractedImages:{taskId:"b",images:[]}};
 run.galleryTabs.set(2,"a");listener(2);await run.settled();
 assert.equal(data.extractedImages.taskId,"b");
});

test("M04 live refresh retains valid fallback verification but rejects changed card or candidate context",()=>{
 const Q=require("../gallery-quality.js");
 const a={resultId:"a",engineId:"bing",url:"https://example.org/t.jpg",originalCandidateUrl:"https://example.org/a.jpg",originalCandidateUrls:["https://example.org/b.jpg"],width:100,height:100};
 const old={...a,...Q.verificationPatch(a,{status:"verified-large",url:a.originalCandidateUrls[0],width:4000,height:3000,reason:"fixture",byteEvidence:{byteLength:12345,mimeType:"image/jpeg",method:"fetched-bytes-sha256-v1",sha256:"a".repeat(64),finalUrl:a.originalCandidateUrls[0]}})};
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
 assert.ok(bg.includes("JingSouGalleryQuality.retainAudit(merged.get(image.resultId),image,{taskId:base.taskId,createdAt:base.createdAt})"));
 assert.ok(g.includes('commitGalleryEvidence(chrome.storage.local,navigator.locks,{taskId,createdAt,current:()=>state.taskId===taskId&&(Number(state.taskCreatedAt)||0)===createdAt'));
});

test("M04 progressive multi-page matrix",{timeout:10000},async()=>{
 for(const pageCount of [1,2,3,5,8])for(const batchSize of [1,3,10,30])for(const stopAt of [0,1,2,5,99])for(const streaming of [false,true]){
  let page=1,stopped=false,oldCallback,emissions=0;const seen=new Set();
  const adapter=api({
   collect:async(_t,_e,{onIntermediate})=>{
    if(oldCallback)await oldCallback([{url:"https://image.test/late.jpg"}]);
    oldCallback=onIntermediate;
    const rows=Array.from({length:batchSize},(_,i)=>({url:"https://image.test/"+page+"-"+i+".jpg"}));
    if(streaming)await onIntermediate(rows.slice(0,1));
    return rows;
   },
   advanceDynamic:async()=>{if(page>=pageCount)return {advanced:false,reason:"SCROLL_AT_END"};page++;return {advanced:true,mode:"infinite-scroll"};}
  });
  stopped=stopAt===0;
  const result=await A.collect(1,{id:"a"},adapter,{unlimited:true,isStopped:()=>stopped,onPage:async info=>{
    for(const image of info.newImages){assert.ok(!seen.has(image.url));seen.add(image.url);}
    emissions++;
    if(info.page===stopAt&&!info.intermediate)stopped=true;
  }});
  const expected=Math.min(pageCount,stopAt)*batchSize;
  assert.equal(result.images.length,expected);assert.equal(seen.size,expected);
  assert.equal(result.visitedPages,Math.min(pageCount,stopAt));
  assert.equal(result.stoppedReason,stopAt<=pageCount?"USER_STOPPED":"SCROLL_AT_END");
  const before=emissions;
  if(oldCallback)await oldCallback([{url:"https://image.test/late.jpg"}]);
  assert.equal(emissions,before);assert.equal(result.images.length,expected);
 }
});
test("M04 fake DOM progressive append, reorder, selection and filter preserve card identity",{timeout:10000},()=>{
 const G=require("../gallery-grid-reconcile.js");
 class Grid{
  children=[];
  get lastElementChild(){return this.children.at(-1);}
  insertBefore(card,reference){
   const old=this.children.indexOf(card);if(old>=0)this.children.splice(old,1);
   const next=reference===null?this.children.length:this.children.indexOf(reference);
   this.children.splice(next<0?this.children.length:next,0,card);card.parent=this;
  }
 }
 const create=(image)=>({dataset:{},check:{checked:false},classList:{toggle(){}},querySelector(){return this.check;},remove(){const i=this.parent.children.indexOf(this);if(i>=0)this.parent.children.splice(i,1);},imageId:image.resultId});
 const id=x=>x.resultId;
 for(const n of [1,5,20,60])for(const extra of [1,5,20])for(const reverse of [false,true])for(const filter of [false,true]){
  const grid=new Grid(),initial=Array.from({length:n},(_,i)=>({resultId:String(i),url:"https://image.test/"+i+".jpg",sourceEngine:"Bing"})),selected=new Set(["0"]);
  G.render(grid,initial,create,id,selected);
  const original=new Map(grid.children.map(x=>[x.imageId,x]));
  const all=[...initial,...Array.from({length:extra},(_,i)=>({resultId:"new"+i,url:"https://image.test/new"+i+".jpg",sourceEngine:"Bing"}))];
  const append=G.render(grid,all,create,id,selected);
  assert.equal(append.created,extra);assert.equal(append.reused,n);
  let next=reverse?all.slice().reverse():all;
  if(filter)next=next.filter((_,i)=>i%2===0);
  const update=G.render(grid,next,create,id,selected);
  assert.equal(update.created,0);assert.equal(grid.children.length,next.length);
  for(let i=0;i<next.length;i++){const key=next[i].resultId;assert.equal(grid.children[i].imageId,key);if(original.has(key))assert.equal(grid.children[i],original.get(key));assert.equal(grid.children[i].check.checked,selected.has(key));}
  G.render(grid,[],create,id,selected);assert.equal(grid.children.length,0);
 }
});
