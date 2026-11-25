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
