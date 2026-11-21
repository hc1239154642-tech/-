import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const src=fs.readFileSync("background.js","utf8");
const a=src.indexOf("  const searchEngine = async (engine) => {");
const b=src.indexOf("  const directEngines =",a);
assert.ok(a>0&&b>a,"real first-search worker should be present");
const worker=src.slice(a,b)+"\nglobalThis.searchEngine=searchEngine;";
const engine={id:"yandex-ru",name:"Yandex RU",category:"reverse",mode:"assist"};
const sample={url:"https://avatars.mds.yandex.net/result.jpg",originalUrl:"https://publisher.example.com/original.jpg"};
async function run(firstResult,continuationFails){
 const collected=new Map(),engineStatuses={[engine.id]:{name:engine.name,status:"pending",count:0}};
 const publications=[];
 let uploads=0,recovery=0,complete=0;
 const ctx=vm.createContext({
  Promise,Map,Set,Date,Error,String,console,
  taskId:"task-test",groupTitle:"test",value:"data:image/png;base64,AAA",
  trustedUploadFile:{id:"f",path:"C:/upload.png"},
  collected,engineStatuses, completed:0, resultData:{engineTabs:{}},
  publish:async()=>publications.push({count:collected.size,
   stage:engineStatuses[engine.id].stage,status:engineStatuses[engine.id].status}),
  JingSouEngineCapabilities:{preflight:()=>({ok:true})},
  buildEngineUrl:()=> "https://ya.ru/images/",
  createCollectorTab:async()=>({tab:{id:7},isolated:false}),
  waitForTabReady:async()=>{},
  chrome:{tabs:{get:async()=>({url:"https://ya.ru/images/"})}},
  isTrustedUploadEngine:()=>true,
  engineValue:()=> "data:image/png;base64,AAA",
  queueSearchUpload:fn=>fn(),
  handoffTrustedUpload:async()=>{uploads++},
  waitForYandexFirstResults:async()=>firstResult
    ?{images:[sample],parsed:1,ready:true}:Promise.reject(Error("YANDEX_FIRST_RESULTS_TIMEOUT")),
  appendUnmergedResult:(map,img,id,index)=>{
   if([...map.values()].some(x=>x.originalUrl===img.originalUrl))return false;
   map.set(id+index,{...img,engineId:id,resultId:id+index});return true;
  },
  JingSouSearchContinuation:{collect:async()=>{
    if(continuationFails)throw Error("Scroll navigation failed");
    return {images:[],stoppedReason:"NO_SCROLL_SURFACE",visitedPages:1,pages:[]};
  }},
  collectYandexAfterInitialFailure:async()=>{
   recovery++;return [sample];
  },
  createSearchPageAPI:()=>({}),
  recordEngineDiagnostic:async()=>{},
  identifyCollectionFailure:()=>"RESULT_PARSE_EMPTY",
  releaseCollectorTab:async()=>{}
 });
 vm.runInContext(worker,ctx);
 await ctx.searchEngine(engine);
 return {publications,stored:[...collected.values()],status:engineStatuses[engine.id],
  recovery,uploads};
}
const normal=await run(true,false);
assert.equal(normal.stored.length,1,"initial results must be preserved despite empty later sweep");
assert.equal(normal.status.count,1,"engine tile count must reflect seeded results");
assert.ok(normal.publications.some(p=>p.stage==="YANDEX_FIRST_RESULTS_SAVED"&&p.count===1),
 "first parsed CBIR images must publish to gallery before sweep");
const failure=await run(true,true);
assert.equal(failure.stored.length,1,"scroll failure must not lose already saved results");
assert.equal(failure.recovery,1,"scroll failure should try read-only automatic recovery");
assert.equal(failure.status.status,"done");
const missing=await run(false,true);
assert.equal(missing.stored.length,1,"failed first readiness must automatically recover real tab results");
assert.equal(missing.recovery,1);
assert.equal(missing.uploads,1,"recovery must not reupload the picture");
assert.doesNotMatch(worker,/await waitForYandexFirstResults\(tab\.id,engine,45000\)/,
 "never reference uninitialized tab in first worker");
console.log("PASS Yandex end-to-end first-search publish before scroll, preserve images, auto-recover failed readiness and never reupload");
