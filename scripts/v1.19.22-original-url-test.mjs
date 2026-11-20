import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const background=fs.readFileSync("background.js","utf8");
const gallery=fs.readFileSync("gallery.js","utf8");
const start=background.indexOf("async function collectImagesFromTab(");
const end=background.indexOf("\nasync function inspectCollectorSnapshot(",start);
assert.ok(start>=0 && end>start,"collector missing");
assert.match(JSON.parse(fs.readFileSync("manifest.json","utf8")).version,/^1\.19\.(?:22|2[3-9]|[3-9][0-9]+)$/);

async function collect(id,url,metadata,attr="m") {
  const parsed=new URL(url);
  const element={
    getAttribute(key){return key===attr ? JSON.stringify(metadata) : null;},
    matches(){return false;},
    querySelector(){return null;},
    closest(){return null;},
    bg:"none"
  };
  const doc={
    documentElement:{scrollHeight:400},
    body:{innerText:"visual matches"},
    querySelectorAll(sel) {
      if (sel==="img" || sel==="[data-state]")return [];
      if (sel.includes("a.iusc") || sel.includes("[data-bem]") || sel.includes("[m]"))return [element];
      return [];
    }
  };
  const rule={parser:id.startsWith("yandex")?"yandex":"bing",itemSelector:".legacy-empty"};
  const ctx=vm.createContext({
    URL,URLSearchParams,Map,Number,Object,Promise,Date,
    location:{hostname:parsed.hostname,pathname:parsed.pathname,search:parsed.search,href:parsed.href},
    document:doc,setTimeout(fn){fn();},window:{scrollTo(){}},
    getComputedStyle(){return {backgroundImage:"none"}},
    globalThis:{JingSouResultRules:{[id]:rule}},
    chrome:{scripting:{async executeScript({func,args}) {return [{result:await func(...args)}];}}}
  });
  vm.runInContext(background.slice(start,end),ctx);
  return ctx.collectImagesFromTab(10,{id,name:id});
}

// Bing: a real original URL is embedded inside an image proxy query parameter,
// and MUST not be replaced by the lower-resolution preview.
const original="https://images.publisher.example/garden-full.jpg?X-Amz-Signature=ABC&width=3840";
const embedded="https://www.bing.com/images/search?imgurl="+encodeURIComponent(original);
const bing=await collect("bing-visual","https://www.bing.com/search?q=scene&bcid=abc&FORM=SBIIRP",{
  turl:"https://thumb.example/garden-300.jpg",
  murl:embedded,purl:"https://publisher.example/projects/garden",t:"Garden"
});
assert.ok(bing.some(item=>item.url==="https://thumb.example/garden-300.jpg" &&
  item.originalUrl===original && item.originalLinkStatus==="candidate" &&
  item.originalCandidateUrl===original &&
  item.sourcePage==="https://publisher.example/projects/garden"),
  "Bing proxy must yield the original image URL");
console.log("PASS Bing proxy image address unwrapped without discarding signed parameters");

// Preview-only result MUST be honest: no evidence of a larger image.
const previewOnly=await collect("bing-visual","https://www.bing.com/search?bcid=abc&FORM=SBIIRP",{
  turl:"https://thumb.example/only-preview.jpg",purl:"https://publisher.example/post"
});
assert.ok(previewOnly.some(item=>item.originalLinkStatus==="preview-only" &&
  item.originalUrl===item.url && !item.originalCandidateUrl),
  "preview-only candidates must not be labelled as known originals");
console.log("PASS preview-only results are distinct from original candidates");

// Yandex original address and publisher page must be preserved independently.
const yandex=await collect("yandex-az","https://yandex.az/images/search?rpt=imageview&cbir_id=abc",{
  "serp-item":{img_href:"https://full.publisher.example/panorama.jpg",
    image:"https://thumb.example/panorama-small.jpg",
    detail_url:"https://publisher.example/post"}
},"data-bem");
assert.ok(yandex.some(item=>item.originalUrl==="https://full.publisher.example/panorama.jpg" &&
  item.originalLinkStatus==="candidate" &&
  item.sourcePage==="https://publisher.example/post"),"Yandex original result missing");
console.log("PASS Yandex distinct original candidate and publisher URL");

// A search engine result URL is NOT a publisher page.
const notPublisher=await collect("bing-visual","https://www.bing.com/search?bcid=abc&FORM=SBIIRP",{
  turl:"https://thumb.example/x.jpg",murl:"https://cdn.example/x.jpg",
  purl:"https://www.bing.com/search?q=x"
});
assert.ok(notPublisher.every(item=>item.sourcePage!=="https://www.bing.com/search?q=x"));
console.log("PASS search result URL not falsely saved as publisher");

// The gallery must sort candidates ahead of preview-only URL when opening MaxURL.
const ga=gallery.indexOf("function isImageHttpUrl("),gb=gallery.indexOf("async function searchImageMaxUrl()",ga);
assert.ok(ga>=0&&gb>ga);
const gc=vm.createContext({URL,Map,Number});
vm.runInContext(gallery.slice(ga,gb),gc);
const links=gc.getMaxUrlCandidates({url:"https://thumb.example/img.jpg",
  originalUrl:"https://thumb.example/img.jpg",originalLinkStatus:"preview-only",
  variants:[{url:"https://full.example/img.jpg",width:4000,height:2500}]});
assert.equal(links[0].url,"https://full.example/img.jpg");
assert.match(gallery,/当前仅取得预览 URL/);
console.log("PASS linked original variant precedes preview-only URL");
console.log("JINGSOU_1_19_22_ORIGINAL_URL_EXTRACTION_OK");
