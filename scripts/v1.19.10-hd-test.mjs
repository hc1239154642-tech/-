import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const source = fs.readFileSync("background.js", "utf8");
const gallery = fs.readFileSync("gallery.js", "utf8");
const html = fs.readFileSync("gallery.html", "utf8");
const manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"));

assert.match(manifest.version, /^1\.19\.(?:10|1[1-9]|[2-9][0-9]+)$/);
const from = source.indexOf("function normalizedImageUrl(");
const to = source.indexOf("async function downloadImages(", from);
assert.ok(from >= 0 && to > from);
const ctx = vm.createContext({URL, decodeURIComponent, Number, Math, Set, Map});
vm.runInContext(source.slice(from, to), ctx);

const map = new Map();
const small = {
  url:"https://images.example.com/park-320x200.jpg",
  originalUrl:"https://images.example.com/park-320x200.jpg",
  width:320,height:200,sourceEngine:"A",
  sourcePage:"https://site.example/a"
};
const large = {
  url:"https://images.example.com/park-1920x1200.jpg",
  originalUrl:"https://images.example.com/park-1920x1200.jpg",
  width:1920,height:1200,sourceEngine:"B",
  sourcePage:"https://site.example/a"
};
assert.equal(ctx.mergeImageIntoMap(map,small),true);
assert.equal(ctx.mergeImageIntoMap(map,large),false);
assert.equal(map.size,1);
const merged = [...map.values()][0];
assert.equal(merged.originalUrl,large.originalUrl);
assert.equal(merged.variants.length,2);
assert.ok(merged.variants.some(x=>x.url===small.url));
assert.ok(merged.variants.some(x=>x.url===large.url));
console.log("PASS thumbnail + HD variants preserved after dedup");

const second = {...large,url:"https://other.example.com/park-1920x1200.jpg",
  originalUrl:"https://other.example.com/park-1920x1200.jpg"};
assert.equal(ctx.mergeImageIntoMap(map,second),true);
assert.equal(map.size,2);
console.log("PASS same filename on different hosts is not merged");

const sameWithBytes={...large,bytes:3145728,sourceEngine:"C"};
ctx.mergeImageIntoMap(map,sameWithBytes);
const retained=[...map.values()].find(x=>x.originalUrl===large.originalUrl);
assert.ok(retained.variants.some(x=>x.bytes===3145728));
console.log("PASS known file byte size retained, not fabricated");

assert.match(gallery,/resultSort/);
assert.match(html,/id="resolutionPreset"/);
for (const n of ["1","4","8","12"]) assert.match(html,new RegExp('option value="'+n+'"'));
assert.match(gallery,/文件大小：未知/);
assert.match(gallery,/if \(!av && bv\) return 1/);
assert.match(gallery,/if \(\(minBytes > 0 \|\| maxBytes < Infinity\)/);
assert.doesNotMatch(gallery,/fetch\(image\.originalUrl/);
console.log("PASS optional MP and MB sorting/filters; unknown sizes default visible");

assert.match(gallery,/button\.addEventListener\("dblclick",/);
assert.match(gallery,/button\.addEventListener\("contextmenu",/);
assert.doesNotMatch(gallery,/count >= 3|clicks >= 3/);
console.log("PASS v1.19.8 approved search-engine interactions preserved");
console.log("JINGSOU_HD_ORIGINALS_OK");
