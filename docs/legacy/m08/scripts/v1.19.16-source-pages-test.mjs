import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const background=fs.readFileSync("background.js","utf8");
const gallery=fs.readFileSync("gallery.js","utf8");
const manifest=JSON.parse(fs.readFileSync("manifest.json","utf8"));
assert.match(manifest.version,/^1\.19\.(?:16|1[7-9]|[2-9][0-9]+)$/);

const begin=background.indexOf("function normalizedImageUrl(");
const end=background.indexOf("async function downloadImages(",begin);
assert.ok(begin>=0&&end>begin);
const ctx=vm.createContext({URL,Number,Math,Set,Map,decodeURIComponent});
vm.runInContext(background.slice(begin,end),ctx);
const one={
  url:"https://img.example.com/photo-480x300.jpg",
  originalUrl:"https://img.example.com/photo-480x300.jpg",
  sourcePage:"https://original-publisher.example.com/article/1",
  width:480,height:300,sourceEngine:"Bing"
};
const two={
  url:"https://img.example.com/photo-2400x1500.jpg",
  originalUrl:"https://img.example.com/photo-2400x1500.jpg",
  sourcePage:"",
  width:2400,height:1500,sourceEngine:"Yandex"
};
const map=new Map();
assert.equal(ctx.mergeImageIntoMap(map,one),true);
assert.equal(ctx.mergeImageIntoMap(map,two),false);
let merged=[...map.values()][0];
assert.equal(merged.originalUrl,two.originalUrl,"HD original URL must be retained");
assert.equal(merged.sourcePage,one.sourcePage,"known source page must survive larger image overwrite");
assert.equal(JSON.stringify(merged.sourcePages),JSON.stringify([one.sourcePage]));

ctx.mergeImageIntoMap(map,{...two,sourcePage:"https://another-publisher.example.org/p/2"});
merged=[...map.values()][0];
assert.equal(merged.sourcePages.length,2,"all verified HTTP source pages are retained");
assert.ok(merged.sourcePages.includes(one.sourcePage));
assert.ok(merged.sourcePages.includes("https://another-publisher.example.org/p/2"));
console.log("PASS dedup does not drop source website addresses across search engines");

const gstart=gallery.indexOf("function getImageSourcePage(");
const gend=gallery.indexOf("function createCornerActions(",gstart);
assert.ok(gstart>=0 && gend>gstart);
const client=vm.createContext({
  URL,
  isImageHttpUrl(value) {try {const u=new URL(value);return u.protocol==="http:"||u.protocol==="https:";}catch{return false;}}
});
vm.runInContext(gallery.slice(gstart,gend),client);
assert.equal(client.getImageSourcePage({sourcePage:"",sourcePages:[one.sourcePage]}),one.sourcePage);
assert.equal(client.getImageSourcePage({sourcePage:"data:image/png;base64,A",sourcePages:["javascript:alert(1)"]}),"");
assert.match(gallery,/createUnavailableSourceBadge/);
assert.match(gallery,/makeLink\(sourcePage, "来源"\)/);
console.log("PASS gallery recovers sourcePages and labels unavailable source instead of fabricating a link");
console.log("JINGSOU_1_19_16_SOURCE_PAGES_OK");
