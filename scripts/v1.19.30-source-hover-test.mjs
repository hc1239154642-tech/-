import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const source=fs.readFileSync("gallery.js","utf8");
const css=fs.readFileSync("gallery.css","utf8");
const start=source.indexOf("// Floating preview lives under body");
const end=source.indexOf("function createUnavailableSourceBadge()",start);
assert.ok(start>0&&end>start,"source hover helper exists");
assert.match(source,/if \(sourcePage\) topRight\.append\(createSourceLink\(image,sourcePage\)\)/);
assert.match(css,/\.source-hover-tooltip\{[^}]*pointer-events:none/);
assert.match(css,/\.source-hover-tooltip\[hidden\]\{display:none\}/);
class FakeNode {
 constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.attrs={};
  this.classList={items:[],add:s=>this.classList.items.push(s)};
  this.style={};this.hidden=false;this.isConnected=true;this.textContent="";
  this.offsetWidth=320;this.offsetHeight=100;}
 append(...items){this.children.push(...items);}
 replaceChildren(...items){this.children=items;}
 setAttribute(k,v){this.attrs[k]=v;}
 getBoundingClientRect(){return {left:120,top:250,bottom:280,width:52,height:30};}
 querySelector(selector){const cls=selector.slice(1);
  return this.children.find(node=>node.className===cls || node.tag===selector);}
 addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
 fire(type,event={clientX:140,stopPropagation(){}}){
  for(const fn of this.listeners[type]||[])fn(event);
 }
}
let opened=0, appended=0;
const body=new FakeNode("body");
body.append=(...nodes)=>{appended+=nodes.length;body.children.push(...nodes);};
const ctx=vm.createContext({
 getImageSourcePage: image => image.sourcePage, isImageHttpUrl: url => /^https?:\/\//.test(url),
 setTimeout,clearTimeout,URL,Number,String,window:{innerWidth:1024,innerHeight:768,addEventListener(){}},document:{
  addEventListener(){},
  body,createElement:tag=>new FakeNode(tag)
 },makeLink:(url,label)=>{
   const a=new FakeNode("a");a.href=url;a.textContent=label;
   a.addEventListener("click",()=>{opened++;});return a;
 }
});
vm.runInContext(source.slice(start,end),ctx);
const image={title:"真实项目来源页标题",alt:"图片说明"};
const url="https://publisher.example.org/project/design-detail?id=123&source=images";
const link=ctx.createSourceLink(image,url);
assert.equal(link.href,url);
assert.equal(link.textContent,"来源");
assert.match(link.title,/标题：真实项目来源页标题/);
assert.ok(link.title.includes(url),"native tooltip includes complete URL");
link.fire("mouseenter");
const tooltip=body.children[0];
assert.equal(tooltip.hidden,false);
assert.equal(tooltip.querySelector(".source-hover-title").textContent,"标题：真实项目来源页标题");
assert.equal(tooltip.querySelector(".source-hover-url").textContent,"网址："+url);
assert.equal(opened,0,"hover must never open the publisher website");
link.fire("mouseleave");assert.equal(tooltip.hidden,true);
link.fire("focus");assert.equal(tooltip.hidden,false,"keyboard focus also displays source information");
link.fire("click");assert.equal(tooltip.hidden,true);assert.equal(opened,1,"only click activates navigation");
assert.equal(appended,1,"tooltip node reused, no duplicate overlays");
const other=ctx.createSourceLink({alt:"第二来源"}, "https://publisher.example.org/another");
other.fire("mouseenter");assert.equal(body.children.length,1);
assert.equal(tooltip.querySelector(".source-hover-title").textContent,"标题：第二来源");
other.fire("blur");assert.equal(tooltip.hidden,true);
console.log("PASS source hover shows title + full URL, no hover navigation, click-only open, reused tooltip and focus support");

const previewUrl = "https://images.example.org/photo-small.jpg";
const originalUrl = "https://images.example.org/photo-full.jpg";
const associated = ctx.createAssociatedInfo({
  title: image.title,
  sourcePage: url,
  sourcePages: [url, "https://publisher.example.org/related", originalUrl],
  sourcePageTitles: {"https://publisher.example.org/related":"关联网页标题"},
  variants: [{ url: previewUrl }, { url: originalUrl }, { url: previewUrl }]
});
assert.equal(associated.textContent, "已关联 2");
associated.fire("mouseenter");
const panel = body.children[1];
assert.equal(panel.hidden, false);
assert.equal(panel.children[0].children[0].textContent, image.title);
assert.equal(panel.children[0].children[1].textContent, url);
assert.equal(panel.children[1].children[0].textContent, "关联网页标题");
assert.deepEqual(panel.children.map(link => link.href), [url, "https://publisher.example.org/related"]);
assert.equal(opened, 1, "opening the associated list does not navigate");
panel.children[0].fire("click");
assert.equal(opened, 2, "the associated publisher URL opens on click");
ctx.closeAssociatedLinks();
assert.equal(panel.hidden, true);
assert.equal(associated.attrs["aria-expanded"], "false");
assert.equal(ctx.createAssociatedInfo({sourcePage:url}).textContent,"已关联 1");
assert.equal(ctx.createAssociatedInfo({ variants: [{ url: previewUrl }] }), null);
console.log("PASS associated image panel lists clickable, deduplicated public URLs");
