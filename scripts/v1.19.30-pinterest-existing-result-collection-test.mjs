import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const bg=fs.readFileSync("background.js","utf8");
const rules=fs.readFileSync("adapters/result-rules.js","utf8");
const ruleContext=vm.createContext({globalThis:{}});
vm.runInContext(rules,ruleContext);
const rule=ruleContext.globalThis.JingSouResultRules["pinterest-lens"];
assert.equal(rule.parser,"pinterest");
assert.match(rule.itemSelector,/pin/);
const routeStart=bg.indexOf("function isExistingEngineResultRoute(");
const routeEnd=bg.indexOf("\nasync function collectExistingEngineResults(",routeStart);
assert.ok(routeStart>0&&routeEnd>routeStart);
const ctx=vm.createContext({URL,Error,Number});
vm.runInContext(bg.slice(routeStart,routeEnd),ctx);
const engine={id:"pinterest-lens",name:"Pinterest Lens",category:"reverse",home:"https://in.pinterest.com/lens-search/"};
assert.equal(ctx.isExistingEngineResultRoute(engine,"https://in.pinterest.com/lens-search/"),true);
assert.equal(ctx.isExistingEngineResultRoute(engine,"https://www.pinterest.com/lens-search/"),true);
assert.equal(ctx.isExistingEngineResultRoute(engine,"https://in.pinterest.com/"),false);
assert.equal(ctx.isExistingEngineResultRoute(engine,"https://in.pinterest.com/pin/1234/"),false);
assert.equal(ctx.isExistingEngineResultRoute(engine,"https://evil.example/lens-search/"),false);
assert.match(bg,/if\(rule\.parser==="pinterest"/);
assert.match(bg,/a\[href\*='\/pin\/'\]/);
assert.match(bg,/if\(!link\)continue/);
assert.match(bg,/if\(!img\)continue/);
assert.match(bg,/if\(engineId === "pinterest-lens"/);
const readinessStart=bg.indexOf("async function waitForPinterestLensResults(");
const readinessEnd=bg.indexOf("\nasync function liveCollectSearches(",readinessStart);
assert.ok(readinessStart>0&&readinessEnd>readinessStart);
const readiness=bg.slice(readinessStart,readinessEnd);
async function runReadiness({status="input-set",imagesAt=3,url="https://in.pinterest.com/lens-search/"}={}){
 let checks=0,clock=0;
 const sandbox=vm.createContext({
 URL,Error,String,Number,Promise,
 Date:{now:()=>{clock+=600;return clock;}},
 chrome:{storage:{local:{get:async key=>({
  [key]:key==="pinterestLensAttemptAt"?100:pinterestStatus()
 })}},tabs:{get:async()=>({url})}},
 collectImagesFromTab:async()=>{checks++;return checks>=imagesAt?[{url:"https://i.pinimg.com/originals/x.jpg"}]:[];},
 setTimeout:fn=>fn()
 });
 function pinterestStatus(){return {stage:status,createdAt:100};}
 vm.runInContext(readiness,sandbox);
 let error=null,result;
 try{result=await sandbox.waitForPinterestLensResults(7,url,15000);}
 catch(e){error=e;}
 return {checks,result,error};
}
const good=await runReadiness();
assert.equal(good.error,null);
assert.equal(good.result.parsed,1);
assert.equal(good.checks,3,"must wait for actual results, not changed URL");
const noUpload=await runReadiness({status:"waiting-lens"});
assert.match(noUpload.error?.message||"",/PINTEREST_LENS_RESULT_TIMEOUT/);
assert.equal(noUpload.checks,0);
const rejected=await runReadiness({status:"input-rejected"});
assert.match(rejected.error?.message||"",/PINTEREST_INPUT_REJECTED/);
console.log("PASS Pinterest Lens manual result route, same-page Pin readiness, no upload homepage false positive");
