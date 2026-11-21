import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const bg=fs.readFileSync("background.js","utf8"),gallery=fs.readFileSync("gallery.js","utf8");
const a=bg.indexOf("function isExistingEngineResultRoute("),b=bg.indexOf("\n// Recover already-rendered Bing Visual Search",a);
assert.ok(a>0&&b>a,"generic existing-result entry should be present");
const ctx=vm.createContext({URL,Error,Map,Set,Promise,Number,ENGINE_CATALOG:[]});
vm.runInContext(bg.slice(a,b),ctx);
function engine(id,category,template,home){return {id,category,template,home};}
const cases=[
 [engine("google-lens","reverse","https://lens.google.com/uploadbyurl?url={imageUrl}"),"https://lens.google.com/v3/search?vsrid=123"],
 [engine("yandex-ru","reverse","https://ya.ru/images/search?rpt=imageview&img_url={imageUrl}"),"https://ya.ru/images/search?rpt=imageview&cbir_id=123"],
 [engine("lenso","reverse",null,"https://lenso.ai/zh"),"https://lenso.ai/zh/results/testToken?scroll=true"],
 [engine("bing-images","keyword","https://www.bing.com/images/search?q={query}"),"https://www.bing.com/images/search?q=landscape"]
];
ctx.JingSouResultReadiness={resultRoute:(id,url)=>{
 const u=new URL(url);
 return id==="yandex-ru"?u.hostname==="ya.ru"&&u.searchParams.has("cbir_id"):id==="lenso"?u.pathname.startsWith("/zh/results/"):false;
}};
for(const [entry,url] of cases)assert.equal(ctx.isExistingEngineResultRoute(entry,url),true,entry.id);
assert.equal(ctx.isExistingEngineResultRoute(cases[1][0],"https://ya.ru/images/"),false);
assert.equal(ctx.isExistingEngineResultRoute(cases[3][0],"https://www.bing.com/images/"),false);
assert.equal(ctx.isExistingEngineResultRoute(cases[2][0],"https://evil.example/zh/results/test"),false);
assert.match(gallery,/单击筛选 · 双击打开 · 右击重新搜索 · Shift\+右击采集已打开的结果页/);
assert.match(gallery,/if\(event.shiftKey&&engine.category!=="design"&&!isCustomReverseEngine\(engine\)\)collectExistingEngineFromGallery\(engine\); else retryEngine\(engine\)/);
assert.match(gallery,/if \(status\) button.title = button.title.split\(" \| 状态："\)\[0\]/);
assert.match(bg,/if \(message.type === "collectExistingEngineResults"\)/);
console.log("PASS per-engine existing result page URL gating, familiar right-click retry, Shift-right-click collection, persistent tooltip");
