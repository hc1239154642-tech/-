const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const A=require("../search-continuation.js"),R=require("../search-result-readiness.js");
const bg=fs.readFileSync("background.js","utf8");
const a=bg.indexOf("async function collectLensViewportBatches("),b=bg.indexOf("// Google Lens may virtualize previous screens.",a),start=bg.indexOf("    const googleRealImage ="),end=bg.indexOf("    if (googleResults) {",start);
assert.ok(a>=0&&b>a&&start>=0&&end>start);
function makeSweep(source,A,R,scenario,engineId="google-lens"){
 let pos=scenario.initial||0,moves=0,waits=0,current="https://www.google.com/search?udm=26&vsrid=abc",atEndSamples=0,reads=0;
 const published=[],engine={id:engineId,name:engineId};
 const images=ids=>ids.map(i=>({url:"https://img.test/"+i+".jpg"}));
 const chrome={scripting:{executeScript:async({args})=>{
   moves++;const before=pos;pos=args[0]?0:Math.min(scenario.end,pos+1);
   return [{result:{moved:pos!==before,atEnd:pos===scenario.end}}];
 }}};
 const collect=async()=>{
  reads++;if(scenario.changeAt===reads)current="https://www.google.com/search?udm=26&vsrid=other";
  if(pos===scenario.end)atEndSamples++;
  if(scenario.empty)return [];
  return images(pos===scenario.end&&atEndSamples>=3?[pos*2,pos*2+1,99,100]:[pos*2,pos*2+1]);
 };
 const executePageScript=async(_tabId,context,spec)=>{if(context.expectedUrl&&context.expectedUrl!==current)throw Error("RESULT_CONTEXT_CHANGED");return chrome.scripting.executeScript(spec);};
 const run=new Function("requireCollectorTab","JingSouResultReadiness","collectImagesFromTab","JingSouSearchContinuation","chrome","setTimeout","executePageScript",source+"\nreturn collectLensViewportBatches;")(async()=>({url:current}),R,collect,A,chrome,fn=>{waits++;fn();},executePageScript);
 return {run:()=>run(1,engine,{primeScroll:scenario.prime!==false,resumeSweep:!!scenario.resume,onIntermediate:async rows=>published.push(...rows)}),stats:()=>({moves,waits,reads,published})};
}
async function testCases(source,previewSrc,A,R){
 let count=0;
 for(const engineId of ["google-lens","google-lens-hk"])for(const end of [0,1,2,8,16])for(const initial of [...new Set([0,Math.floor(end/2),end])])for(const prime of [true,false]){
  const f=makeSweep(source,A,R,{end,initial,prime,resume:!prime},engineId);const got=await f.run();const expected=[];
  for(let pos=prime?0:initial;pos<=end;pos++)expected.push(pos*2,pos*2+1);expected.push(99,100);
  const ids=got.map(x=>Number(x.url.match(/\/(\d+)\.jpg$/)[1]));
  assert(ids.length===new Set(ids).size,"duplicate");
  assert(expected.every(i=>ids.includes(i)),"missed virtual or late images "+JSON.stringify({end,initial,prime,ids,expected}));
  assert(f.stats().published.length===got.length,"progress publication");count++;
 }
 for(const changeAt of [1,2,4]){const f=makeSweep(source,A,R,{end:8,changeAt});let failed=false;try{await f.run()}catch(e){failed=/RESULT_CONTEXT_CHANGED/.test(e.message)}assert(failed,"context guard");count++;}
 const f=makeSweep(source,A,R,{end:3,empty:true});let failed=false;try{await f.run()}catch(e){failed=/未采集到图片/.test(e.message)}assert(failed,"empty must fail");count++;
 const choose=new Function("imageUrl","bestSrcsetUrl",previewSrc+"\nreturn googlePreview;")(x=>typeof x==="string"?x:"",()=> "");
 const img=(src,w,h,attrs={})=>({currentSrc:src,naturalWidth:w,naturalHeight:h,getAttribute:k=>attrs[k]||""});
 for(const [i,expected] of [[img("data:image/gif;base64,AAA",1,1),""] ,[img("https://example.test/placeholder.png",0,0,{"data-src":"https://img.test/real.jpg"}),"https://img.test/real.jpg"],[img("https://img.test/real.jpg",0,0),"https://img.test/real.jpg"],[img("https://img.test/real.jpg",300,200),"https://img.test/real.jpg"],[img("https://example.test/blank.png",0,0),""]]){assert(choose(i)===expected,"preview "+expected);count++;}
 for(const id of ["google-lens","google-lens-hk","bing-visual"]){let batch=0;const a=await A.collect(1,{id}, {currentUrl:async()=>"https://example.test/search",pagination:async()=>[],collect:async()=>batch===0?[{url:"https://img.test/first.jpg"}]:batch===3?[{url:"https://img.test/late.jpg"}]:[],advanceDynamic:async()=>{batch++;return {advanced:true}}},{maxPages:5});const expected=id.startsWith("google-lens")?2:1;assert(a.images.length===expected,"bounded empty tolerance "+id+" expected "+expected+" got "+a.images.length);count++;}
 let firstEmptyAdvances=0;const firstEmpty=await A.collect(1,{id:"google-lens"},{currentUrl:async()=>"https://example.test/search",pagination:async()=>[],collect:async()=>[],advanceDynamic:async()=>{firstEmptyAdvances++;return {advanced:true}}},{maxPages:5});assert.equal(firstEmpty.stoppedReason,"RESULT_PARSE_EMPTY");assert.equal(firstEmptyAdvances,0);count++;
 let alwaysEmptyBatch=0;const exhausted=await A.collect(1,{id:"google-lens"},{currentUrl:async()=>"https://example.test/search",pagination:async()=>[],collect:async()=>alwaysEmptyBatch===0?[{url:"https://img.test/first.jpg"}]:[],advanceDynamic:async()=>{alwaysEmptyBatch++;return {advanced:true}}},{maxPages:5});assert.equal(exhausted.images.length,1);assert.equal(exhausted.stoppedReason,"RESULT_PARSE_EMPTY");assert.equal(alwaysEmptyBatch,3);count++;
 let replayBatch=0;const replayApi={currentUrl:async()=>"https://example.test/search",bindPage:async()=>"doc-1",pagination:async()=>[],collect:async()=>replayBatch===0?[{url:"https://img.test/first.jpg"}]:replayBatch===3?[{url:"https://img.test/late.jpg"}]:[],advanceDynamic:async()=>{replayBatch++;return {advanced:true}}};const replayProofs=[];const replayFirst=await A.collect(1,{id:"google-lens",category:"reverse"},replayApi,{maxPages:5,captureReplayProof:true,onPage:info=>{if(info.replayProof)replayProofs.push(info.replayProof);}});const proofs=replayProofs;assert.equal(proofs.length,4);assert.deepEqual(proofs.map(x=>x.page),[1,2,3,4]);replayBatch=0;const replayed=await A.collect(1,{id:"google-lens",category:"reverse"},replayApi,{maxPages:5,allowReverseReplay:true,replay:{url:"https://example.test/search",proofs}});assert.deepEqual(replayed.images.map(x=>x.url),replayFirst.images.map(x=>x.url));count++;
 return count;
}
test("Lens viewport collection: virtual slices, delayed images, placeholder exclusion, route change and bounded retry",async()=>assert.equal(await testCases(bg.slice(a,b),bg.slice(start,end),A,R),63));
