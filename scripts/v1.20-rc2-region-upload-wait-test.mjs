import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const JingSouResultConfirmation=require("../adapters/result-confirmation.js");
const bg=readFileSync(new URL("../background.js",import.meta.url),"utf8");
const begin=bg.indexOf("async function waitForYandexFirstResults(");
const end=bg.indexOf("// Read-only retry on a late-rendered CBIR page",begin);
assert.ok(begin>0&&end>begin);
const body=bg.slice(begin,end);
const engine={id:"yandex-kz",category:"reverse",name:"Yandex Kazakhstan"};
const run=async ({handoffStatus,route,images,timeoutMs=25000})=>{
 let clock=0,probes=0;
 const FakeDate={now:()=>clock};
 const ctx={
   Date:FakeDate,Error,String,
   chrome:{tabs:{get:async()=>({id:3,url:route?
     "https://yandex.kz/images/search?rpt=imageview&cbir_id=abc":
     "https://yandex.kz/images/"})}},
   JingSouResultReadiness:{resultRoute:()=>Boolean(route)},
   JingSouResultConfirmation,
   collectImagesFromTab:async()=>{probes++;return images||[];},
   setTimeout:fn=>{clock+=650;Promise.resolve().then(fn);return 1},
   Promise
 };
 const wait=vm.runInNewContext(body+"\nwaitForYandexFirstResults",ctx);
 try{const result=await wait(3,engine,timeoutMs,{handoffStatus});return {result,clock,probes}}
 catch(error){return {error:String(error.message),clock,probes}}
};
const fast=await run({handoffStatus:"input-empty-unverified",route:false});
assert.match(fast.error,/YANDEX_UPLOAD_NOT_CONFIRMED/);
assert.ok(fast.clock>=12000&&fast.clock<18000,
 "empty trusted upload must fail ~12s rather than spend 95s waiting for result");
const accepted=await run({handoffStatus:"input-set",route:false});
assert.match(accepted.error,/YANDEX_FIRST_RESULTS_TIMEOUT/);
assert.ok(accepted.clock>=25000,"confirmed handoff must retain normal result rendering window");
const replaced=await run({handoffStatus:"input-replaced",route:false});
assert.match(replaced.error,/YANDEX_FIRST_RESULTS_TIMEOUT/);
const navigated=await run({handoffStatus:"input-empty-unverified",route:true,
 images:[{url:"https://image.fixture/verified.jpg"}]});
assert.equal(navigated.result.images.length,1);
assert.ok(navigated.clock<12000);
assert.equal(navigated.probes,1);
assert.ok(bg.includes('files:["adapters/visual-entry.js"]'));
assert.ok(bg.includes('files: ["adapters/upload-rules.js", "adapters/visual-entry.js", "adapters/upload-confirmation.js", "adapters/upload-runtime.js"]'));
assert.ok(bg.includes('"adapters/upload-confirmation.js"'));
assert.ok(bg.includes('return {status:handoff}'));
assert.ok(bg.includes('handoffStatus:uploadHandoff?.status||""'));
assert.ok(bg.includes('const deadline=Date.now()+6500'));
console.log("PASS Yandex regional upload: unconfirmed empty handoff fails in ~12s, confirmed/replaced and real CBIR results remain safe");

const handoffStart=bg.indexOf("async function handoffTrustedUpload(tabId, engineId, path) {");
const handoffEnd=bg.indexOf("\nasync function uploadSearchImage(",handoffStart);
assert.ok(handoffStart>0&&handoffEnd>handoffStart);
let trustedReads=0,fileSetCount=0;
const trustedContext={
 Date,Promise,Error,String,
 JingSouVisualEntry:{scan:()=>({status:"input-ready"})},
 openVisualUploadPicker:async()=>({opened:true,reason:"VISUAL_ENTRY_CLICKED"}),
 chrome:{scripting:{executeScript:async({func,args})=>{
   trustedReads++;
   return [{result:func(...(args||[]))}];
 }}},
 executeReadAfterNavigation:async(_id,action)=>action(),
 setTrustedFileInput:async()=>{fileSetCount++;return {status:"input-set"};}
};
const trustedHandoff=vm.runInNewContext(
 bg.slice(handoffStart,handoffEnd)+"\nhandoffTrustedUpload",trustedContext);
const trustedResult=await trustedHandoff(4,"yandex-kz","/safe/temporary/image.png");
assert.equal(trustedResult.status,"input-set");
assert.equal(trustedReads,1);
assert.equal(fileSetCount,1);
assert.ok(bg.includes('YANDEX_UPLOAD_NOT_CONFIRMED|YANDEX_FIRST_RESULTS_TIMEOUT'));
console.log("PASS Yandex trusted upload: shadow-capable visual entry read, single file handoff and specific diagnostic code");
