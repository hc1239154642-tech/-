/* M01.5: explicit provider readiness adapters shared by live/retry/batch.
 * The adapters select and call existing browser probes; they cannot upload.
 * Exact catalog family identity comes from search-engine-capabilities.js.
 */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.JingSouProviderReadiness=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const routeIds=new Set(["baidu","lenso","3d66-image","znzmo-visual","jjkjnet-visual","tineye","ascii2d"]);
const delays=Object.freeze({live:1800,retry:1400,batch:1300});
const visual=(ctx)=>ctx.local&&ctx.trusted?{kind:"visual",timeoutMs:45000,stage:ctx.handoffStatus==="input-set"?"FILE_INPUT_SET":"UPLOAD_HANDOFF_UNVERIFIED"}:
 ctx.capability.trustedUpload?{kind:"visual",timeoutMs:60000,stage:"WAIT_RESULT_ROUTE"}:null;
const adapters=Object.freeze({
 google:visual,
 bing:visual,
 sogou:visual,
 yandex:ctx=>({kind:"yandex",timeoutMs:(ctx.trusted||ctx.local&&ctx.handoffStatus==="input-set")&&ctx.mode!=="batch"&&ctx.engine.id==="yandex-tr"?45000:95000,
  stage:ctx.trusted?(ctx.handoffStatus==="input-set"?"FILE_INPUT_SET":"UPLOAD_HANDOFF_UNVERIFIED"):"WAIT_YANDEX_CBIR"}),
 pinterest:()=>({kind:"pinterest",timeoutMs:60000,stage:"WAIT_PINTEREST_LENS"})
});
function plan({engine,capability,local=false,trusted=false,handoffStatus="",mode="live"}){
 if(!Object.hasOwn(delays,mode))throw Error("ADAPTER_MODE_INVALID");
 if(!engine?.id||!capability)throw Error("ADAPTER_IDENTITY_MISSING");
 const ctx={engine,capability,local:local===true,trusted:trusted===true&&local===true&&capability.trustedUpload===true,handoffStatus,mode};
 if(engine.id==="yandex-kz")return {kind:"yandex",timeoutMs:95000,stage:"WAIT_YANDEX_FIRST_RESULTS"};
 if(engine.category==="reverse"){
  const adapter=Object.hasOwn(adapters,capability.family)?adapters[capability.family]:null;
  const result=adapter?.(ctx);
  if(result)return result;
  if(routeIds.has(engine.id))return {kind:"route",stage:"WAIT_RESULT_ROUTE"};
 }
 return {kind:"adaptive",timeoutMs:engine.category==="reverse"?20000:12000,stage:"WAIT_SEARCH_PAGE"};
}
// One bounded controller; provider-specific evidence remains in the adapters.
function makeBudget({softMs,hardMs=softMs,clock=()=>Date.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms)),isCurrent=()=>true,onProgress=()=>{}}){
 if(!Number.isFinite(softMs)||!Number.isFinite(hardMs)||softMs<=0||hardMs<softMs)throw Error("READINESS_BUDGET_INVALID");
 const start=clock(),hard=start+hardMs;let deadline=start+softMs,extended=false;
 const check=async()=>{if(!await isCurrent())throw Error("TASK_CHANGED");};
 const open=()=>clock()<deadline;
 const observe=({route=false,loading=false}={})=>{if(!extended&&deadline<hard&&clock()<deadline&&(route||loading&&clock()>=deadline-1500)){extended=true;deadline=hard;onProgress({softMs,hardMs});}};
 const pause=async ms=>{await check();const remaining=deadline-clock();if(remaining>0)await sleep(Math.min(ms,remaining));await check();};
 return {open,observe,pause,check,remaining:()=>Math.max(0,deadline-clock()),hardMs};
}
function budgetPlan(ctx,p,routeMs){
 const hardMs=p.kind==="route"?routeMs:p.kind==="yandex"&&ctx.engine.id==="yandex-tr"?Math.max(95000,p.timeoutMs):p.timeoutMs;
 let softMs=p.kind==="route"?Math.min(hardMs,30000):p.timeoutMs;
 if(ctx.local&&ctx.handoffStatus==="input-set"&&p.kind==="visual")softMs=Math.min(softMs,30000);
 if(ctx.local&&ctx.handoffStatus==="input-set"&&p.kind==="yandex"&&!["yandex-tr","yandex-kz"].includes(ctx.engine.id)&&ctx.mode!=="batch")softMs=Math.min(softMs,60000);
 return {softMs,hardMs};
}
async function run(ctx,io){
 const p=plan(ctx);
 if(p.stage)io.onStage?.(p.stage);
 const budget=makeBudget({...budgetPlan(ctx,p,io.routeMs||30000),isCurrent:io.isCurrent,onProgress:io.onProgress});
 let first=null,ready=false;
 switch(p.kind){
  case "yandex":first=await io.yandex(p.timeoutMs,{handoffStatus:ctx.handoffStatus||"",budget});ready=!!first?.ready||!!first?.images?.length;break;
  case "visual":{const value=await io.visual(p.timeoutMs,budget);if(value?.images?.length)first=value;ready=!!value?.ready||!!first;break;}
  case "pinterest":{const value=await io.pinterest(p.timeoutMs,budget);if(value?.images?.length)first=value;ready=!!value?.media||!!first;break;}
  case "route":{const value=await io.route(budget);if(value?.images?.length)first=value;ready=!!value?.media||!!first;break;}
  case "adaptive":{const value=await io.adaptive(budget);ready=value?.ready===true;break;}
  default:throw Error("ADAPTER_KIND_INVALID");
 }
 await budget.check();
 if(ready)io.onStage?.("RESULT_READY");else if(p.kind==="adaptive")io.onStage?.("RESULT_READINESS_UNCONFIRMED");
 return {plan:p,first};
}
return {plan,run,makeBudget,budgetPlan};
});
