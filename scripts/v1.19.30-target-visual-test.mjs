import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const visual=require("../visual-score.js");
function solid(r,g,b){
 const px=new Uint8ClampedArray(36*32*4);
 for(let i=0;i<px.length;i+=4){px[i]=r;px[i+1]=g;px[i+2]=b;px[i+3]=255;}
 return visual.features(px,36,32);
}
const red=solid(255,0,0),redAgain=solid(255,0,0),blue=solid(0,0,255);
assert.equal(visual.similarity(red,redAgain).visual,100);
assert.ok(visual.similarity(red,blue).visual<100,"different colors must not be identical");
assert.equal(visual.similarity(red,red).method,"dhash-rgb-spatial-v2");
assert.throws(()=>visual.features(new Uint8ClampedArray(16),36,32),/RGBA/);
assert.deepEqual(visual.combine({visual:null,text:80}).status,"VISUAL_UNVERIFIED");
assert.deepEqual(visual.combine({visual:85,text:null}).status,"TEXT_UNVERIFIED");
assert.equal(visual.combine({visual:80,text:40,weight:75}).score,70);
assert.equal(visual.combine({visual:null,text:null}).score,null);
assert.equal(visual.combine({visual:80,text:40,weight:0}).score,40);
const results=visual.rank([{url:"a"},{url:"b"}],"garden",new Map([["a",{visual:96,method:"dhash-rgb-spatial-v2"}]]),65,
  (image)=>image.url==="a"?{matched:true,hits:1,total:1}:{matched:true,hits:1,total:1});
assert.equal(results[0].url,"a");
assert.equal(results[0].combinedRelevance,97);
assert.equal(results[1].combinedRelevance,null,"no visual score must not become a combined score");
const catalog=[
 {id:"google-images",category:"keyword",name:"Google Images",template:"https://www.google.com/search?tbm=isch&q={query}"},
 {id:"bing-images",category:"keyword",name:"Bing",template:"https://www.bing.com/images/search?q={query}"},
 {id:"custom-1",category:"keyword",groupPath:"设计 / 庭院",template:"https://example.com/search?q={query}"},
 {id:"custom-2",category:"keyword",groupPath:"设计 / 庭院",template:"https://example.org/search?q={query}"}
];
globalThis.JingSouSearchGuide=require("../search-guide.js");
const policy=require("../search-target-policy.js");
assert.equal(policy.groups(catalog).find(g=>g.name==="设计 / 庭院").count,2);
assert.equal(policy.resolve(catalog,["google-images"]).googleOnly,true);
assert.equal(policy.resolve(catalog,["google-images","bing-images"]).googleOnly,false);
assert.deepEqual(policy.resolve(catalog,[], "设计 / 庭院").ids,["custom-1","custom-2"]);
assert.equal(policy.resolve(catalog,[],"不存在").count,0);
const popup=readFileSync(new URL("../popup.js",import.meta.url),"utf8");
const html=readFileSync(new URL("../popup.html",import.meta.url),"utf8");
const gallery=readFileSync(new URL("../gallery.js",import.meta.url),"utf8");
const galleryHtml=readFileSync(new URL("../gallery.html",import.meta.url),"utf8");
for(const id of ["guideTargetGroup","guideUseAi","guidePageIndex","guideTargetCapabilities"])assert.ok(html.includes('id="'+id+'"'));
for(const id of ["visualRanking","visualWeight","calculateVisual","visualScoreStatus"])assert.ok(galleryHtml.includes('id="'+id+'"'));
assert.match(html,/search-target-policy\.js/);
assert.match(galleryHtml,/visual-score\.js/);
assert.match(popup,/JingSouTargetPolicy\.resolve/);
assert.match(gallery,/JingSouVisualScore\.rank/);
assert.match(gallery,/pixelDescriptor/);
assert.match(gallery,/chrome\.permissions\.request/);
assert.match(gallery,/credentials:"omit"/);
assert.match(gallery,/getImageData/);
console.log("PASS target-based search guide and pixel evidence fusion; real browser permissions and relevance still require acceptance.");
