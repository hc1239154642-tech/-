import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const background=fs.readFileSync("background.js","utf8");
const gallery=fs.readFileSync("gallery.js","utf8");
const manifest=JSON.parse(fs.readFileSync("manifest.json","utf8"));
assert.match(manifest.version,/^1\.19\.(?:20|2[1-9]|[3-9][0-9]+)$/);

const start=background.indexOf("function normalizedImageUrl(");
const end=background.indexOf("async function downloadImages(",start);
assert.ok(start>=0&&end>start);
const ctx=vm.createContext({URL,decodeURIComponent,Number,Math,Set,Map,Array});
vm.runInContext(background.slice(start,end),ctx);

const signedOne="https://cdn.example.com/photo-320x200.jpg?w=320&X-Amz-Signature=secret1";
const signedTwo="https://cdn.example.com/photo-320x200.jpg?w=320&X-Amz-Signature=secret2";
assert.notEqual(ctx.normalizedImageUrl(signedOne),ctx.normalizedImageUrl(signedTwo));
assert.equal(ctx.imageFeatureKey({url:signedOne,width:320,height:200}),"");
const signedMap=new Map();
assert.equal(ctx.mergeImageIntoMap(signedMap,{url:signedOne,originalUrl:signedOne,width:320,height:200}),true);
assert.equal(ctx.mergeImageIntoMap(signedMap,{url:signedTwo,originalUrl:signedTwo,width:320,height:200}),true);
assert.equal(signedMap.size,2);
console.log("PASS signed original URLs remain distinct and retain authorization fields");

assert.equal(ctx.isActualPublisherPage("https://www.bing.com/search?FORM=SBIIRP"),false);
assert.equal(ctx.isActualPublisherPage("https://yandex.az/images/search?rpt=imageview"),false);
assert.equal(ctx.isActualPublisherPage("https://lens.google.com/upload"),false);
assert.equal(ctx.isActualPublisherPage("https://www.google.co.jp/search?q=cat"),false);
assert.equal(ctx.isActualPublisherPage("https://lenso.ai/zh"),false);
assert.equal(ctx.isActualPublisherPage("https://architecture.example.org/projects/garden"),true);
const sourceImage={url:"https://cdn.test/scene.jpg",originalUrl:"https://cdn.test/scene.jpg",
 sourcePage:"https://www.bing.com/search?bcid=abcdef",sourcePages:["https://publisher.example.com/scene"]};
const sourceMap=new Map();
ctx.mergeImageIntoMap(sourceMap,sourceImage);
assert.equal([...sourceMap.values()][0].sourcePage,"https://publisher.example.com/scene");
assert.equal([...sourceMap.values()][0].sourcePages.length,1);
console.log("PASS publisher source kept; search-engine result pages excluded");

const preview={url:"https://image.test/project-300x200.jpg",originalUrl:"https://image.test/project-300x200.jpg",
 width:300,height:200,sourcePage:"https://publisher.example.com/p"};
const full={url:"https://image.test/project-2400x1600.jpg",originalUrl:"https://image.test/project-2400x1600.jpg",
 width:2400,height:1600,sourcePage:"https://publisher.example.com/p"};
const map=new Map();
ctx.mergeImageIntoMap(map,preview);ctx.mergeImageIntoMap(map,full);
let merged=[...map.values()][0];
assert.equal(merged.originalUrl,full.originalUrl);
assert.equal(merged.originalWidth,0,"unverified original width must remain unknown");
assert.equal(merged.originalHeight,0,"unverified original height must remain unknown");
assert.equal(merged.originalVerified,false);
ctx.mergeImageIntoMap(map,{...full,originalWidth:2400,originalHeight:1600,originalVerified:true});
merged=[...map.values()][0];
assert.equal(merged.originalWidth,2400);
assert.equal(merged.originalHeight,1600);
assert.equal(merged.originalVerified,true);
console.log("PASS thumbnail pixel metadata never fabricates verified original dimensions");

const ga=gallery.indexOf("function measureOriginalImage(");
const gb=gallery.indexOf("function getImageSourcePage(",ga);
assert.ok(ga>=0&&gb>ga);
let loaded;
class MockImage {set src(value){this.naturalWidth=3840;this.naturalHeight=2160;loaded=value;this.onload();}}
const gc=vm.createContext({Promise,Image:MockImage});
vm.runInContext(gallery.slice(ga,gb),gc);
const size=await gc.measureOriginalImage(full.originalUrl);
assert.equal(size.width,3840);assert.equal(size.height,2160);
assert.equal(loaded,full.originalUrl);
assert.match(gallery,/原图像素未核验（当前为预览尺寸）/);
assert.match(gallery,/核验原图像素/);
assert.match(gallery,/originalVerified=true/);
console.log("PASS original pixel verification is an explicit on-demand image-load operation");
console.log("JINGSOU_1_19_20_SOURCE_ORIGINAL_OK");
