import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const bg=fs.readFileSync("background.js","utf8");
const gallery=fs.readFileSync("gallery.js","utf8");
const css=fs.readFileSync("gallery.css","utf8");
const manifest=JSON.parse(fs.readFileSync("manifest.json","utf8"));
assert.match(manifest.version,/^1\.19\.(?:21|2[2-9]|[3-9][0-9]+)$/);

const start=bg.indexOf("function normalizedImageUrl(");
const end=bg.indexOf("async function downloadImages(",start);
assert.ok(start>=0&&end>start);
const ctx=vm.createContext({URL,decodeURIComponent,Number,Math,Set,Map,crypto:{randomUUID:()=>"unique-id"}});
vm.runInContext(bg.slice(start,end),ctx);

const map=new Map();
const original="https://cdn.example.com/architecture-4000.jpg";
const preview="https://cdn.example.com/architecture-thumb.jpg";
const first={url:preview,originalUrl:original,width:200,height:130,sourceEngine:"Bing",engineId:"bing-visual",sourcePage:"https://studio.example.com/project"};
const second={...first,sourceEngine:"Yandex",engineId:"yandex-az"};
assert.equal(ctx.appendUnmergedResult(map,first,"bing-visual",0),true);
assert.equal(ctx.appendUnmergedResult(map,second,"yandex-az",1),true);
assert.equal(map.size,2,"same image must remain two independent search results");
const values=[...map.values()];
assert.notEqual(values[0].resultId,values[1].resultId);
assert.equal(values[0].url,preview);
assert.equal(values[1].url,preview);
assert.equal(values[0].originalUrl,original);
assert.equal(values[1].originalUrl,original);
assert.equal(values[0].sourcePage,"https://studio.example.com/project");
assert.equal(values[1].sourcePage,"https://studio.example.com/project");
assert.equal(values[0].width,200,"display preview width must not be forged as HD");
assert.equal(values[0].originalWidth,undefined);
console.log("PASS each search engine keeps separate cards and original links");

assert.match(bg,/appendUnmergedResult\(collected,image,engine\.id,collected\.size\)/);
assert.match(bg,/appendUnmergedResult\(merged,image,engine\.id,merged\.size\)/);
assert.match(bg,/if \(image\.engineId === engine\.id\) continue/);
assert.match(gallery,/function resultSelectionId\(image\)/);
const selectStart=gallery.indexOf("function resultSelectionId(");
const selectEnd=gallery.indexOf("\nfunction makeCard(",selectStart);
const gc=vm.createContext({});
vm.runInContext(gallery.slice(selectStart,selectEnd),gc);
const selection=new Set([gc.resultSelectionId(values[0])]);
assert.equal(selection.has(gc.resultSelectionId(values[0])),true);
assert.equal(selection.has(gc.resultSelectionId(values[1])),false);
console.log("PASS duplicate URLs select independently by per-result ID");

assert.match(gallery,/chooseQualityDownload\(image,preferOriginal\)/);
assert.match(gallery,/downloadUrl:url/);
assert.match(gallery,/decisions\.map\(\(\{image,url,quality\}\)/);
assert.match(gallery,/function chooseQualityDownload\(image, preferOriginal\)/);
assert.match(gallery,/img\.src = image\.url \|\| image\.originalUrl/);
assert.match(css,/object-fit:contain;cursor:pointer/);
assert.match(gallery,/图库仅按比例显示预览/);
console.log("PASS preview remains preview and downloads choose original address");

assert.match(gallery,/button\.addEventListener\("dblclick"/);
assert.match(gallery,/button\.addEventListener\("contextmenu"/);
console.log("PASS v1.19.8 engine-click contract unchanged");
console.log("JINGSOU_1_19_21_NO_DEDUP_OK");
