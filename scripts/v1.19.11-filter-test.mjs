import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const html = fs.readFileSync("gallery.html","utf8");
const js = fs.readFileSync("gallery.js","utf8");
const m = JSON.parse(fs.readFileSync("manifest.json","utf8"));
assert.match(m.version,/^1\.19\.(?:11|1[2-9]|[2-9][0-9]+)$/);
assert.match(html,/id="minWidth"[^>]*value="100"/);
assert.match(html,/id="minHeight"[^>]*value="100"/);
const reset = js.slice(js.indexOf("function resetFilters()"),js.indexOf("function render()"));
assert.match(reset,/#minWidth"\)\.value = "100"/);
assert.match(reset,/#minHeight"\)\.value = "100"/);
assert.match(js,/if \(!image.width \|\| !image.height\) return minPixels === 0/);
assert.match(js,/dimensionsRenderTimer = setTimeout\(render, 120\)/);
console.log("PASS default and reset width/height 100px; unknown dimensions rechecked on load");

const from=js.indexOf("function isResultDecoration(");
const end=js.indexOf("\nfunction render()",from);
assert.ok(from>=0&&end>from);
const ctx=vm.createContext({URL,decodeURIComponent,Number,String});
vm.runInContext(js.slice(from,end),ctx);
const samples=[
  ["favicon", {url:"https://example.com/favicon.ico",width:0,height:0},true],
  ["svg icon", {url:"https://example.com/icon.svg",width:400,height:300},true],
  ["small logo", {url:"https://example.com/images/logo.png",width:180,height:100},true],
  ["tiny decor", {url:"https://example.com/img/asset.jpg",width:99,height:200},true],
  ["tiny height", {url:"https://example.com/img/asset.jpg",width:200,height:99},true],
  ["avatar file", {url:"https://example.com/images/user-avatar.png",width:600,height:400},true],
  ["photo", {url:"https://example.com/landscape/garden.jpg",width:1200,height:850},false],
  ["large logo design", {url:"https://example.com/design/logo-concept.jpg",width:1600,height:900,alt:"Logo design"},false],
  ["unknown-size photo", {url:"https://example.com/landscape/courtyard.jpg"},false]
];
for(const [label,image,expected] of samples) {
  assert.equal(ctx.isResultDecoration(image),expected,label);
  console.log("PASS",label);
}
assert.match(js,/if \(isResultDecoration\(image\)\) return false/);
assert.match(js,/button\.addEventListener\("dblclick"/);
assert.match(js,/button\.addEventListener\("contextmenu"/);
console.log("JINGSOU_1_19_11_DEFAULT_FILTER_OK");
