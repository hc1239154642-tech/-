import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const js=fs.readFileSync("gallery.js","utf8");
const css=fs.readFileSync("gallery.css","utf8");
const manifest=JSON.parse(fs.readFileSync("manifest.json","utf8"));
assert.match(manifest.version,/^1\.19\.(?:15|1[6-9]|[2-9][0-9]+)$/);

const makeCard=js.slice(js.indexOf("function makeCard("),js.indexOf("function createCornerActions("));
for(const name of ["corner-tl","corner-tr","corner-bl","corner-br"]) {
  assert.match(makeCard,new RegExp("createCornerActions\\(\""+name+"\"\\)"));
  assert.match(css,new RegExp("\\.item-actions\\."+name+"\\{"));
}
for(const name of ["复制链接","找大图","下载"]) assert.ok(makeCard.includes('createImageAction("'+name+'"'));
assert.ok(makeCard.includes('makeLink(image.originalUrl || image.url, "原图")'));
assert.ok(makeCard.includes('makeLink(sourcePage, "来源")'));
assert.ok(makeCard.includes("surface.append(img, topLeft, topRight, bottomLeft, bottomRight)"));
assert.match(css,/\.image-surface:hover \.item-actions/);
assert.match(css,/\.image-surface:focus-within \.item-actions/);
assert.match(css,/@media\(hover:none\)/);
assert.match(css,/\.item-actions\.corner-tl\{top:40px;left:8px/);
console.log("PASS five image actions arranged across four corners, hover/focus/touch rules");

const candidatesStart=js.indexOf("function isImageHttpUrl(");
const candidatesEnd=js.indexOf("async function searchImageMaxUrl()",candidatesStart);
const actionsStart=js.indexOf("function createCornerActions(");
const actionsEnd=js.indexOf("function makeLink(",actionsStart);
assert.ok(candidatesStart>=0&&actionsStart>=0);
const requests=[],notices=[],opened=[];
let clip="";
let shouldFail=false;
const ctx=vm.createContext({
  URL,Number,Map,state:{taskId:"test-task"},
  navigator:{clipboard:{async writeText(v){clip=v;}}},
  chrome:{runtime:{async sendMessage(request){requests.push(request);return shouldFail?{ok:false,error:"download rejected"}:{ok:true,count:1,queued:1,failed:0};}},
    tabs:{async create(tab){opened.push(tab);}}},
  $:()=>({checked:true,set textContent(v){notices.push(v);}}),
  document:{createElement(tag){return {tag,className:"",type:"",textContent:"",title:"",attrs:{},setAttribute(n,v){this.attrs[n]=v;},
    addEventListener(name,handler){this.handler=handler;},append(){}};}}
});
vm.runInContext(js.slice(candidatesStart,candidatesEnd)+js.slice(actionsStart,actionsEnd),ctx);
const image={url:"data:image/png;base64,AA",originalUrl:"data:image/png;base64,AA",
  variants:[{url:"https://cdn.example.com/original.jpg",width:3000,height:2000}]};
assert.equal(await ctx.copyImageLink(image),true);
assert.equal(clip,"https://cdn.example.com/original.jpg");
assert.equal(await ctx.downloadSingleImage(image),true);
assert.equal(requests.length,1);
assert.equal(requests[0].type,"downloadImages");
assert.equal(requests[0].images[0].downloadUrl,image.originalUrl);
assert.equal(await ctx.copyImageLink({url:"data:image/png;base64,AA"}),false);
console.log("PASS copy uses remote variant; downloading local data uses existing download engine");

const button=ctx.createImageAction("下载","下载当前图片",()=>ctx.downloadSingleImage(image));
let stopped=0,prevented=0;
await button.handler({stopPropagation(){stopped++},preventDefault(){prevented++}});
assert.equal(stopped,1);
assert.equal(prevented,1);
assert.equal(requests.length,2);
shouldFail=true;
assert.equal(await ctx.downloadSingleImage(image),false);
assert.ok(notices.some(v=>String(v).includes("download rejected")));
console.log("PASS per-image button does not toggle card selection and surfaces failure");

assert.match(js,/return searchImageMaxUrlFor\(image\);/);
assert.match(js,/async function searchImageMaxUrlFor\(image\)/);
assert.match(js,/button\.addEventListener\("dblclick",/);
assert.match(js,/button\.addEventListener\("contextmenu",/);
assert.doesNotMatch(js,/clicks >= 3|count >= 3/);
console.log("PASS MaxURL is image-local and v1.19.8 engine click contract unchanged");
console.log("JINGSOU_1_19_15_ACTIONS_OK");
