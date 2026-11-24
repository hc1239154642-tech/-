const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const matcher=require("../adapters/visual-entry.js");
const engine=fs.readFileSync("engines.js","utf8");
const background=fs.readFileSync("background.js","utf8");
function fakeDocument(text){
 const button={
  textContent:text,disabled:false,parentElement:null,
  getAttribute:()=>null,hasAttribute:()=>false,
  getBoundingClientRect:()=>({width:100,height:28}),
  matches:()=>false,closest:()=>null,querySelector:()=>null,
  click(){this.clicked=true;}
 };
 const root={
  querySelectorAll(selector){
   return selector==="button,[role='button'],a[role='button'],label[for],span[role='button']"
     ?[button]:[];
  }
 };
 return {root,button};
}
test("Turkish Görsel yükle control is detected as Yandex visual search",()=>{
 const {root,button}=fakeDocument("Görsel yükle");
 const result=matcher.scan("yandex-tr",root);
 assert.equal(result.status,"button-ready");
 assert.equal(result.button,button);
});
test("Turkish camera prompt variant is recognized, ordinary search is not",()=>{
 assert.equal(matcher.scan("yandex-tr",fakeDocument("Fotoğrafla aramayı kullanarak").root).status,"button-ready");
 assert.equal(matcher.scan("yandex-tr",fakeDocument("Görsel bul").root).status,"not-found");
});
test("Yandex Turkish engine kept with original public-url route and safe home",()=>{
 assert.match(engine,/id: "yandex-tr", name: "Yandex 土耳其"/);
 assert.match(engine,/home: "https:\/\/yandex\.com\.tr\/gorsel\/"/);
 assert.match(engine,/template: "https:\/\/yandex\.com\.tr\/gorsel\/search\?rpt=imageview&img_url=\{imageUrl\}"/);
});
test("failed Yandex upload control is diagnosed separately from zero results",()=>{
 assert.match(background,/YANDEX_TR_VISUAL_ENTRY_NOT_READY/);
 assert.match(background,/未上传图片，不代表搜索无结果/);
 assert.match(background,/waitForYandexFirstResults/);
});
