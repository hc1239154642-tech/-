import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const manifest=JSON.parse(fs.readFileSync("manifest.json","utf8"));
const bg=fs.readFileSync("background.js","utf8");
const gallery=fs.readFileSync("gallery.js","utf8");
const runtime=fs.readFileSync("adapters/upload-runtime.js","utf8");
const rules=fs.readFileSync("adapters/upload-rules.js","utf8");
const catalog=fs.readFileSync("engines.js","utf8");
assert.match(manifest.version,/^1\.19\.(?:12|1[3-9]|[2-9][0-9]+)$/);
assert.ok(manifest.host_permissions.includes("https://pic.sogou.com/*"));
assert.ok(manifest.content_scripts.some(x=>x.matches.includes("https://pic.sogou.com/*") && x.js.includes("adapters/upload-runtime.js")));
assert.ok(manifest.content_scripts.some(x=>x.matches.includes("https://image.sogou.com/*")));
assert.match(rules,/"pic.sogou.com": "sogou-visual"/);
assert.match(runtime,/\^\(google-lens\|yandex\|bing-visual\|sogou-visual\)/);
assert.match(bg,/function isTrustedUploadEngine\(engine\) \{ return \/\^\(google-lens\|yandex\|bing-visual\|sogou-visual\)/);
const ectx=vm.createContext({globalThis:{}});
vm.runInContext(catalog,ectx);
const sogou=Array.from(ectx.globalThis.ENGINE_CATALOG).find(x=>x.id==="sogou-visual");
assert.equal(sogou.mode,"assist");
assert.equal(sogou.home,"https://pic.sogou.com/");
console.log("PASS Sogou site and trusted file upload route");

const insStart=bg.indexOf("function inspectVisualSearchResults(");
const insEnd=bg.indexOf("async function waitForVisualSearchResults(",insStart);
assert.ok(insStart>=0 && insEnd>insStart);
function inspect(url,engineId,domImages=3) {
  const u=new URL(url);
  const ctx=vm.createContext({
    location:{hostname:u.hostname,pathname:u.pathname,search:u.search,href:u.href},
    URLSearchParams,document:{
      images:Array.from({length:domImages},()=>({naturalWidth:420,naturalHeight:300})),
      querySelectorAll:()=>[],querySelector:()=>null,body:{innerText:"相似图片"}
    }
  });
  vm.runInContext(bg.slice(insStart,insEnd),ctx);
  return ctx.inspectVisualSearchResults(engineId,"https://pic.sogou.com/");
}
assert.equal(inspect("https://pic.sogou.com/","sogou-visual").ready,false);
assert.equal(inspect("https://pic.sogou.com/pics?query=park","sogou-visual").ready,false);
assert.equal(inspect("https://pic.sogou.com/ris?query=photo","sogou-visual").ready,true);
assert.equal(inspect("https://pic.sogou.com/ris?query=photo","sogou-visual",0).ready,false);
assert.match(bg,/const requiresStructuredResults = \/\^\(google-lens\|yandex\|bing-visual\|sogou-visual\)/);
console.log("PASS Sogou homepage and keyword results rejected; CBIR path + image required");

const a=gallery.indexOf("function isImageHttpUrl("),b=gallery.indexOf("async function searchImageMaxUrl(",a);
assert.ok(a>=0&&b>a);
const context=vm.createContext({URL,Number,Map});
vm.runInContext(gallery.slice(a,b),context);
const photo={
  url:"data:image/png;base64,AAAA",
  originalUrl:"data:image/png;base64,AAAA",
  variants:[{url:"https://cdn.example.com/original.jpg",width:3000,height:1800},
    {url:"data:image/png;base64,AAAA",width:320,height:200}]
};
assert.deepEqual(Array.from(context.getMaxUrlCandidates(photo)).map(x=>x.url),["https://cdn.example.com/original.jpg"]);
assert.equal(context.getMaxUrlCandidates({url:"data:image/png;base64,AAAA"}).length,0);
assert.equal(context.isImageHttpUrl("javascript:alert(1)"),false);
assert.match(gallery,/image\.sourcePage/);
console.log("PASS MaxURL falls back to retained HTTP image variants, never copies data URL");

assert.match(gallery,/button\.addEventListener\("dblclick",/);
assert.match(gallery,/button\.addEventListener\("contextmenu",/);
console.log("PASS v1.19.8 click interaction unchanged");
console.log("JINGSOU_1_19_12_REGRESSION_OK");
