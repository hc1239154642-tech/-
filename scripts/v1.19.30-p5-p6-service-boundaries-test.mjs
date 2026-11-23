import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const background=fs.readFileSync("background.js","utf8");
const capabilities=requireCompat(fs.readFileSync("search-engine-capabilities.js","utf8"));
function requireCompat(src){
 const context=vm.createContext({module:{exports:{}},URL});
 vm.runInContext(src,context);return context.module.exports;
}
const image="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAE";
const lianty=capabilities.preflight({id:"lianty",category:"reverse"},image);
assert.equal(lianty.ok,false);
assert.equal(lianty.code,"LIANTY_DESKTOP_APP_REQUIRED");
assert.equal(capabilities.preflight({id:"lianty",category:"reverse"},"https://example.com/photo.jpg").ok,false);
assert.equal(capabilities.preflight({id:"bing-visual",category:"reverse"},image).ok,true);
assert.equal(capabilities.preflight({id:"lianty",category:"keyword"},"forest").ok,true);
assert.equal((background.match(/JingSouEngineCapabilities\.preflight\(engine,(?:value|input)\)/g)||[]).length,3,
  "all live/retry/batch upload paths must enforce unsupported-service error");
const manifest=JSON.parse(fs.readFileSync("manifest.json","utf8"));
assert.ok(manifest.content_scripts.some(x=>x.matches.includes("https://pic.sogou.com/*")));
const a=background.indexOf("function inspectVisualSearchResults(");
const b=background.indexOf("\nasync function waitForVisualSearchResults(",a);
assert.ok(a>0&&b>a);
function inspect(url,pageText){
 const location=new URL(url);
 const context=vm.createContext({
  location,URLSearchParams,Math,Array,Boolean,
  document:{body:{innerText:pageText},images:Array.from({length:4},()=>({naturalWidth:300,naturalHeight:200})),
   querySelector:()=>null,querySelectorAll:()=>[]}
 });
 vm.runInContext(background.slice(a,b),context);
 return context.inspectVisualSearchResults("sogou-visual","https://pic.sogou.com/");
}
const URL_EXAMPLE="https://pic.sogou.com/ris?query=architecture";
const failed=inspect(URL_EXAMPLE,"上传失败，请检查网络后重试");
assert.equal(failed.sogouSiteError,true);
assert.equal(failed.ready,false);
const normal=inspect(URL_EXAMPLE,"图像相似搜索结果");
assert.equal(normal.sogouSiteError,false);
assert.equal(normal.ready,true);
const c=background.indexOf("async function waitForVisualSearchResults(");
const d=background.indexOf("\nasync function runConcurrent(",c);
assert.ok(c>0&&d>c);
const context=vm.createContext({
 Date,Error,Promise,console,
 inspectVisualSearchResults:()=>failed,
 executeReadAfterNavigation:async (_tab,operation)=>operation(),
 chrome:{scripting:{async executeScript(){return [{result:failed}];}}},
 setTimeout(fn){fn();}
});
vm.runInContext(background.slice(c,d),context);
await assert.rejects(context.waitForVisualSearchResults(42,{id:"sogou-visual",name:"搜狗识图"},3000,"https://pic.sogou.com/"),
 /SOGOU_SITE_REJECTED_UPLOAD/);
assert.match(background,/if\(result\?\.sogouSiteError\)throw/);
console.log("PASS P5/P6 service boundary: Lianty desktop-app upload blocked; Sogou explicit rejection is surfaced immediately");
