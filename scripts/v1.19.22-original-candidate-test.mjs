import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const bg=fs.readFileSync("background.js","utf8");
const gallery=fs.readFileSync("gallery.js","utf8");
assert.equal(JSON.parse(fs.readFileSync("manifest.json","utf8")).version,"1.19.22");
const start=bg.indexOf("async function collectImagesFromTab(");
const end=bg.indexOf("\nasync function inspectCollectorSnapshot(",start);
assert.ok(start>=0 && end>start);

async function capture(id,href,card) {
  const loc=new URL(href);
  const rule={parser:id.startsWith("yandex")?"yandex":"bing",itemSelector:".unused-legacy"};
  const document={
    documentElement:{scrollHeight:800},
    querySelectorAll(selector) {
      if(selector==="img"||selector==="[data-state]"||selector===".unused-legacy")return [];
      if(selector.includes("[m]")||selector.includes("[class*='Cbir']"))return [card];
      return [];
    }
  };
  const ctx=vm.createContext({URL,URLSearchParams,Map,Number,Object,Promise,Array,document,
    location:{href:loc.href,hostname:loc.hostname,pathname:loc.pathname,search:loc.search},
    globalThis:{JingSouResultRules:{[id]:rule}},
    getComputedStyle(){return {backgroundImage:"none"};},
    window:{scrollTo(){}},setTimeout(fn){fn();},
    chrome:{scripting:{async executeScript({func,args}){return [{result:await func(...args)}];}}}
  });
  vm.runInContext(bg.slice(start,end),ctx);
  return ctx.collectImagesFromTab(1,{id,name:id});
}
const card=(attrs)=>({
  getAttribute(name){return attrs[name]||null;},
  querySelector(){return null;},matches(){return false;},closest(){return null;}
});
const bingMeta={m:JSON.stringify({turl:"https://img.example.com/thumb.jpg",
  murl:"https://cdn.example.com/image-5000.jpg?token=signed",
  purl:"https://publisher.example.com/article",t:"garden"})};
const bing=await capture("bing-visual","https://www.bing.com/search?q=x&bcid=123&FORM=SBIIRP",card(bingMeta));
const one=bing.find(x=>x.originalUrl?.includes("image-5000.jpg"));
assert.ok(one,"Bing must capture original candidate metadata");
assert.equal(one.url,"https://img.example.com/thumb.jpg");
assert.equal(one.originalCandidateStatus,"metadata-original-candidate");
assert.equal(one.originalVerified,false);
assert.equal(one.originalWidth,0);
assert.equal(one.sourcePage,"https://publisher.example.com/article");
assert.ok(one.variants.some(v=>v.url===one.originalUrl));
console.log("PASS Bing preview and original candidate tracked separately");

// Missing original must be a preview-only record, never /undefined etc.
const only=await capture("bing-visual","https://www.bing.com/search?bcid=11&FORM=SBIIRP",
  card({m:JSON.stringify({turl:"https://img.example.com/only-preview.jpg"})}));
const preview=only.find(x=>x.url==="https://img.example.com/only-preview.jpg");
assert.ok(preview);
assert.equal(preview.originalUrl,preview.url);
assert.equal(preview.originalCandidateStatus,"preview-only");
assert.ok(!preview.originalUrl.includes("undefined"));
console.log("PASS preview-only cards never invent an original URL");

const yandexCard=card({"data-bem":JSON.stringify({"serp-item":{
  img_href:"https://images.example.com/yandex-full.jpg",
  thumb:"https://images.example.com/yandex-preview.jpg",
  detail_url:"https://publisher.example.com/yandex"}})});
const yandex=await capture("yandex-az","https://yandex.az/images/search?rpt=imageview&cbir_id=xyz",yandexCard);
assert.ok(yandex.some(x=>x.originalUrl==="https://images.example.com/yandex-full.jpg"));
console.log("PASS Yandex retains original candidate in available metadata");

assert.match(gallery,/已提取原图候选链接（尚未核验像素\/可访问性）/);
assert.match(gallery,/仅发现预览地址，尚未提取独立的原图链接/);
assert.match(gallery,/img\.src = image\.url \|\| image\.originalUrl/);
assert.match(gallery,/button\.addEventListener\("dblclick"/);
assert.match(gallery,/button\.addEventListener\("contextmenu"/);
console.log("PASS honest result labels and unchanged engine interactions");
console.log("JINGSOU_1_19_22_ORIGINAL_CANDIDATE_OK");
