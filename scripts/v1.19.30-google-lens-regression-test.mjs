import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const source=fs.readFileSync("background.js","utf8");
const a=source.indexOf("async function collectGoogleLensSweep(");
const b=source.indexOf("\nasync function collectImagesWithStability(",a);
assert.ok(a>0&&b>a);
const body=source.slice(a,b);
assert.match(body,/await take\(\);\s*if\(primeScroll\)/,"must capture first viewport before any scroll");
assert.match(body,/const sweepLimit=isLens\?32:14/);
assert.match(body,/step<sweepLimit/);
assert.match(body,/Math\.round\(viewport\*0\.72\)/);
const screen=[
  [{url:"https://example.test/first.jpg",originalUrl:"https://publisher.test/first.jpg"}],
  [{url:"https://example.test/middle.jpg",originalUrl:"https://publisher.test/middle.jpg"}],
  [{url:"https://example.test/last.jpg",originalUrl:"https://publisher.test/last.jpg"}]
];
let index=0,moves=0;
const ctx=vm.createContext({
  Map,Promise,Error,
  JingSouSearchContinuation:{identity:x=>x.originalUrl||x.url},
  async collectImagesFromTab(_tab,_engine,opts){
    assert.equal(opts.primeScroll,false,"Lens sweep must never jump to bottom before sampling");
    return screen[index];
  },
  chrome:{scripting:{async executeScript(){
    if(moves>=2)return [{result:{moved:false,atEnd:true}}];
    moves++;index=moves;
    return [{result:{moved:true,atEnd:moves===2}}];
  }}},
  setTimeout:fn=>{fn();}
});
vm.runInContext(body,ctx);
const result=await ctx.collectGoogleLensSweep(9,{id:"google-lens"},{primeScroll:true});
assert.equal(result.length,3,"must retain first, middle, last screens when old nodes disappear");
assert.deepEqual(Array.from(result,x=>x.originalUrl),[
 "https://publisher.test/first.jpg",
 "https://publisher.test/middle.jpg",
 "https://publisher.test/last.jpg"
]);
let read=0;
const noScroll=vm.createContext({
  Map,Promise,Error,
  JingSouSearchContinuation:{identity:x=>x.originalUrl||x.url},
  collectImagesFromTab:async()=>{read++;return screen[0]},
  chrome:{scripting:{executeScript(){throw Error("dynamic batch must not resweep to bottom")}}},
  setTimeout:fn=>{fn();}
});
vm.runInContext(body,noScroll);
const incremental=await noScroll.collectGoogleLensSweep(9,{id:"google-lens"},{primeScroll:false});
assert.equal(incremental.length,1);
assert.equal(read,1);
console.log("PASS Lens: first, middle and last viewport cumulative capture and no premature scroll");

const googleCollector = fs.readFileSync("background.js", "utf8");
const collectStart = googleCollector.indexOf("async function collectImagesFromTab(");
const collectEnd = googleCollector.indexOf("async function inspectCollectorSnapshot(", collectStart);
const publisher = "https://publisher.example/projects/garden?year=2026";
const original = "https://cdn.example/original.jpg";
const imageRedirect = "https://www.google.com/imgres?imgurl=" + encodeURIComponent(original) +
  "&imgrefurl=" + encodeURIComponent(publisher);
const makeImage = (name, href, sibling = "", attributes = {}) => {
  const link = url => ({href: url});
  const item = {
    src: "https://encrypted-tbn0.gstatic.com/" + name,
    alt: name,
    naturalWidth: 200,
    naturalHeight: 160,
    getAttribute: key => attributes[key] || "",
    closest: key => key === "a[href]" ? href && link(href) : sibling ? {
      querySelectorAll: selector => selector === "img" ? [item] : [link(sibling)],
      getAttribute: () => ""
    } : null
  };
  return item;
};
const images = [
  makeImage("wrapped", imageRedirect),
  makeImage("redirect", "https://www.google.com/url?q=" + encodeURIComponent(publisher)),
  makeImage("sibling", "", publisher),
  makeImage("direct", publisher),
  makeImage("data", "", "", {"data-lpage": publisher}),
  makeImage("image only", original)
];
const scope = vm.createContext({
  URL,
  location: new URL("https://www.google.com/search?udm=2&q=garden"),
  document: {querySelectorAll: selector => selector === "img" ? images : []},
  executeReadAfterNavigation: (_tabId, callback) => callback(),
  chrome: {scripting: {executeScript: async ({func, args}) => [{result: await func(...args)}]}}
});
vm.runInContext(googleCollector.slice(collectStart, collectEnd), scope);
for (const engine of [{id: "google-images", name: "Google 图片"}, {id: "google-lens", name: "Google Lens"}]) {
  const result = await scope.collectImagesFromTab(12, engine, {primeScroll: false});
  assert.equal(result.length, images.length);
  for (const image of result.filter(entry => entry.alt !== "image only")) assert.equal(image.sourcePage, publisher);
  assert.equal(result.find(entry => entry.alt === "wrapped").originalUrl, original);
  assert.equal(result.find(entry => entry.alt === "image only").sourcePage, "");
}
console.log("PASS Google image cards preserve publisher links across redirect, direct link and card metadata");
