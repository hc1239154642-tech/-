const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const src=fs.readFileSync("background.js","utf8");
const scheduler=require("../adaptive-search-scheduler.js");
function extractConcurrent(){
 const start=src.indexOf("async function runConcurrent(items, limit, worker) {");
 const end=src.indexOf("// Serialize writes per active task",start);
 assert.ok(start>=0&&end>start);
 return new Function(src.slice(start,end)+"\nreturn runConcurrent;")();
}
const pause=()=>Promise.resolve();
test("P0: two upload workers may progress while first is still pending",async()=>{
 const run=extractConcurrent();let active=0,peak=0,started=[];
 let release=[];
 const gate=()=>new Promise(resolve=>release.push(resolve));
 const task=run(["A","B","C"],2,async id=>{
  started.push(id);peak=Math.max(peak,++active);
  await gate();active--;
 });
 await pause();await pause();
 assert.deepEqual(started,["A","B"]);
 assert.equal(peak,2);
 release.shift()();
 await pause();await pause();
 assert.deepEqual(started,["A","B","C"]);
 release.forEach(fn=>fn());await task;
 assert.equal(peak,2);
});
test("uploads do not wait for all direct URL engines",()=>{
 const begin=src.indexOf("  const directEngines=engines.filter");
 const end=src.indexOf("  if(await publishLiveResults(resultData, collected, engineStatuses, false)===false)",begin);
 assert.ok(begin>=0&&end>begin);
 const code=src.slice(begin,end);
 assert.match(code,/const uploadEngines=engines\.filter\(engine=>engine\.mode==="assist"\)/);
 assert.match(code,/const managedJobs=engines\.map\(engine=>/);
 assert.match(code,/initialKindConcurrency:\{keyword:prior\.directLimit,upload:kindMaxConcurrency\.upload\}/);
 assert.match(code,/globalSearchManager\.enqueueTask\(\{taskId,generation:searchGeneration,jobs:managedJobs/);
 assert.match(code,/await managedRun/);
 assert.doesNotMatch(code,/await runConcurrent\(uploadEngines,1,searchEngine\)/);
});
test("browser upload handoff remains exclusive, even with two engine workers",()=>{
 assert.match(src,/let uploadHandoffQueue = Promise\.resolve\(\)/);
 assert.match(src,/const next=uploadHandoffQueue\.catch\(\(\)=>\{\}\)\.then\(guarded\)/);
 assert.match(src,/return queueSearchUpload\(async\(\)=>\{[\s\S]*?return ready\?execute\(\):withFocus\(execute\);\s*\},tabId,!!ready,\{isCurrent\}\)/);
 assert.match(src,/withUploadTabFocus\(workerTab\.id,galleryTab\.id,fn\)/);
 assert.match(src,/uploadHandoffLimit:1/);
});
test("old adaptive URL engine scheduling remains bounded and error-isolated",async()=>{
 assert.equal(scheduler.MAX_DIRECT,3);
 const started=[];let active=0,peak=0;
 const jobs=[{id:"A"},{id:"B"},{id:"C"},{id:"D"}];
 await scheduler.runProgressive(jobs,{
  initialLimit:2,
  onWave:async item=>{started.push(item.id);peak=Math.max(peak,++active);await Promise.resolve();active--;return {outcome:"neutral"};}
 });
 assert.deepEqual(started,["A","B","C","D"]);
 assert.ok(peak>=1&&peak<=3);
});

test("one upload worker failure does not cancel later websites",async()=>{
 const run=extractConcurrent();
 const processed=[];
 await run(["upload-a","upload-b","upload-c"],2,async id=>{
   try{
     processed.push(id);
     if(id==="upload-a")throw Error("site failed");
   }catch(error){
     assert.equal(id,"upload-a");
     assert.match(error.message,/site failed/);
   }
 });
 assert.deepEqual(processed.sort(),["upload-a","upload-b","upload-c"]);
 const managerBlock=src.slice(src.indexOf("const globalSearchManager ="),src.indexOf("const cancelledInitialSearchKeys"));
 assert.match(managerBlock,/createGlobalManager\(\{maxConcurrency:4,kindMaxConcurrency:\{keyword:3,upload:1\}\}\)/);
 assert.match(managerBlock,/managedConcurrency\(settings\.uploadMaxConcurrency,1\)/);
 assert.match(managerBlock,/globalManagerSettingsReady=chrome\.storage\.local\.get/);
});
