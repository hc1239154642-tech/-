import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const gallery=fs.readFileSync("gallery.js","utf8");
const start=gallery.indexOf("async function searchImageMaxUrlFor(image) {");
const end=gallery.indexOf("\nasync function sendToKeywordSearch(",start);
assert.ok(start>0&&end>start);
const code=gallery.slice(start,end);
const original="https://images.example.org/architecture/a.jpg?size=small&lang=zh";
let opened=[],copied=[],status="";
const state={
 $:()=>({set textContent(v){status=v}}),
 getMaxUrlCandidates:()=>[{url:original,kind:"original"}],
 getImageSourcePage:()=>"",
 chrome:{tabs:{create:async options=>{opened.push(options);}}},
 navigator:{clipboard:{writeText:async v=>{copied.push(v);throw Error("clipboard not permitted")}}},
 console:{warn:()=>{}},
 encodeURIComponent
};
const sandbox=vm.createContext(state);
vm.runInContext(code,sandbox);
await sandbox.searchImageMaxUrlFor({});
assert.equal(opened.length,1);
assert.equal(opened[0].url,"https://qsniyg.github.io/maxurl/index.html#url="+encodeURIComponent(original));
assert.equal(copied.length,1);
assert.match(status,/自动查询/);
assert.match(gallery,/index\.html#url=/);
assert.doesNotMatch(code,/剪贴板写入失败[\s\S]*?return/);
console.log("PASS MaxURL native #url auto-query including clipboard unavailable path");
