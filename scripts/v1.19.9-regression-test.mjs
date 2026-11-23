import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const gallery = fs.readFileSync("gallery.js","utf8");
const html = fs.readFileSync("gallery.html","utf8");
const bg = fs.readFileSync("background.js","utf8");
const manifest = JSON.parse(fs.readFileSync("manifest.json","utf8"));
assert.match(manifest.version,/^1\.19\.(?:9|1[0-9]|[2-9][0-9]+)$/);

// The v1.19.8 click/double-click/right-click behavior is an immutable
// user-approved interaction baseline in this iteration.
assert.match(gallery,/button\.addEventListener\("dblclick",/);
assert.match(gallery,/button\.addEventListener\("contextmenu",/);
assert.match(gallery,/engineClickTimer = setTimeout\(\(\) => filterEngine\(engine\), 240\)/);
assert.doesNotMatch(gallery,/clicks >= 3|count >= 3/);
console.log("PASS v1.19.8 engine click contract untouched");

assert.match(html,/>所选搜索<\/button>/);
assert.match(html,/id="searchMaxUrl"/);
const selected = gallery.slice(gallery.indexOf("async function searchSelected()"),gallery.indexOf("async function searchImageMaxUrl()"));
assert.match(selected,/selected\.length !== 1/);
assert.match(selected,/type: "liveCollectSearches"/);
assert.doesNotMatch(selected,/type: "openSearches"/);
console.log("PASS selected image search populates gallery, does not open search pages");

assert.match(gallery,/navigator\.clipboard\.writeText\(links\[0\]\.url\)/);
assert.match(gallery,/https:\/\/qsniyg\.github\.io\/maxurl\/index\.html/);
console.log("PASS Image Max URL handoff");

const a=bg.indexOf("function inspectVisualSearchResults("),b=bg.indexOf("async function waitForVisualSearchResults(",a);
assert.ok(a>=0&&b>a);
function inspect(url,engineId,domImages=3,embedded=null){
  const fakeDocument={
    images:Array.from({length:domImages},()=>({naturalWidth:400,naturalHeight:260})),
    body:{innerText:"Visual matches"},
    querySelector:()=>null,
    querySelectorAll(selector){
      if(selector==="[data-state]"&&embedded)return [{getAttribute:()=>JSON.stringify({initialState:embedded,padding:"x".repeat(150)})}];
      return [];
    }
  };
  const u=new URL(url);
  const ctx=vm.createContext({location:{hostname:u.hostname,pathname:u.pathname,search:u.search,href:url},document:fakeDocument,URLSearchParams});
  vm.runInContext(bg.slice(a,b),ctx);
  return ctx.inspectVisualSearchResults(engineId,"https://www.bing.com/images");
}
assert.equal(inspect("https://www.bing.com/search?q=sample&bcid=abc&FORM=SBIIRP","bing-visual").ready,true);
assert.equal(inspect("https://www.bing.com/search?q=sample","bing-visual").ready,false);
assert.equal(inspect("https://yandex.az/images/search?rpt=imageview&cbir_id=abc","yandex-az",0,{cbirSites:{sites:[{title:"x"},{title:"y"}]}}).ready,true);
assert.equal(inspect("https://yandex.az/images/","yandex-az").ready,false);
console.log("PASS Bing SBIIRP and Yandex initialState result-page gate");
console.log("JINGSOU_1_19_9_REGRESSION_OK");
