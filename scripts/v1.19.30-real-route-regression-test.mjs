import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const bg=fs.readFileSync("background.js","utf8");
const a=bg.indexOf('if (rule.parser === "lenso" &&');
const b=bg.indexOf('\n    if (rule.parser === "sogou")',a);
assert.ok(a>0&&b>a);
const source=bg.slice(a,b);
function makeImg(src){
 return {src,currentSrc:src,alt:"architecture",naturalWidth:350,naturalHeight:270,
 matches:x=>x==="img",getAttribute:key=>key==="src"?src:null,
 closest:x=>x==="a[href]"?{href:"https://publisher.example.net/article"}:null};
}
const image=makeImg("https://lenso.ai/assets/actual-result.jpg");
const wrapper={matches:()=>false,querySelector:x=>x==="img"?image:null,
 closest:()=>null};
const hits=[];
const ctx=vm.createContext({
 URL, publisherUrl: raw => new URL(raw).hostname.endsWith("lenso.ai") ? "" : raw,
 location: new URL("https://lenso.ai/zh/results/fixture?scroll=true"),
 rule:{parser:"lenso",itemSelector:"[class*='result'],[class*='image'],article"},
 document:{querySelectorAll:()=>[image,wrapper]},
 add:(preview,orig,source)=>{hits.push({preview,orig,source});}
});
vm.runInContext(source,ctx);
assert.equal(hits.length,2,"self-matching img and wrapper should both be parsable");
assert.equal(hits[0].preview,image.src);
assert.equal(hits[1].source,"https://publisher.example.net/article");
assert.match(bg,/if\(\/\^\(google-lens\|bing-visual\|yandex\|lenso\|pinterest-lens\)\/\.test\(engine\.id\)\)/);
assert.match(bg,/const sweepLimit=isLens\?32:14/);
assert.match(bg,/const results\s*=\s*await collectImagesFromTab\(tabId,engine,\{primeScroll:false\}\)/);
const route="https://lenso.ai/zh/results/SFtTZuvjNx8In8idH71SJmvgAkCwQRbXGRWh5RjzJWONvgFXZJbCHHiOv3RDjHhC?scroll=true";
const yandex="https://ya.ru/images/search?rpt=imageview&url=https%3A%2F%2Favatars.mds.yandex.net%2Fget-images-cbir%2F1600521%2FeD0wUcpjdvZExAi0FHyRVA4447%2Forig&cbir_id=1600521%2FeD0wUcpjdvZExAi0FHyRVA4447&tabInt=1";
const readiness=requireCompat(fs.readFileSync("search-result-readiness.js","utf8"));
function requireCompat(src){const context=vm.createContext({module:{exports:{}},URL});vm.runInContext(src,context);return context.module.exports;}
assert.equal(readiness.resultRoute("lenso",route),true);
assert.equal(readiness.resultRoute("yandex-ru",yandex),true);
console.log("PASS P0: Lenso self-image cards parsed, waits for real parsed media, route fixtures, non-Lens viewport sweep");

const siteRoute="https://www.3d66.com/sotu/search_result/index/1-2?file_img=https%3A%2F%2Fexample.com%2Ffile.png&tusou_source=1";
assert.equal(readiness.resultRoute("3d66-image",siteRoute),true);
assert.equal(readiness.resultRoute("3d66-image","https://www.3d66.com/"),false);
assert.equal(readiness.resultRoute("3d66-image","https://www.3d66.com/sotu/search_result/index/1-2"),false);
const redirected = makeImg("https://lenso.ai/assets/proxy.jpg");
redirected.closest = () => ({href: "https://lenso.ai/redirect?sourceUrl=" + encodeURIComponent("https://publisher.example.net/source")});
ctx.document.querySelectorAll = () => [redirected];
hits.length = 0;
vm.runInContext(source,ctx);
assert.equal(hits[0].source,"https://publisher.example.net/source");
redirected.closest = () => ({href: "https://lenso.ai/assets/proxy.jpg"});
hits.length = 0;
vm.runInContext(source,ctx);
assert.equal(hits[0].source,"");
