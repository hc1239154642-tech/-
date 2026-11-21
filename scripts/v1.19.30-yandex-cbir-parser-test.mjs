import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const bg=fs.readFileSync("background.js","utf8");
const start=bg.indexOf('    if(yandexCbir){\n      const imageKeys=');
const end=bg.indexOf('    if (rule.parser === "lens")',start);
assert.ok(start>0&&end>start,"CBIR state parser must exist");
const fixed=bg.slice(start,end);
const urls=[
 "https://publisher.example.com/photo-a.jpg",
 "https://publisher.example.com/photo-b.png"
];
const payload={state:{results:[{
 originalImage:{url:urls[0]},
 thumb:{url:"https://avatars.mds.yandex.net/thumb-a.jpg"},
 detail_url:"https://publisher.example.com/a"
},{
 origUrl:urls[1],
 thumbnail:{url:"https://avatars.mds.yandex.net/thumb-b.png"},
 sourcePage:"https://publisher.example.com/b"
}]}};
const card={
 getAttribute:k=>k==="data-state"?JSON.stringify(payload):""
};
const found=[];
const ctx=vm.createContext({
 yandexCbir:true,
 document:{querySelectorAll:()=>[card]},
 add:(preview,original,source,title)=>found.push({preview,original,source,title}),
 Object,Array,JSON
});
vm.runInContext(fixed,ctx);
assert.equal(found.length,2,"two Yandex CBIR result records must reach gallery parser");
assert.deepEqual(found.map(x=>x.original),urls);
assert.equal(found[0].source,"https://publisher.example.com/a");
assert.equal(found[1].source,"https://publisher.example.com/b");
const path="https://ya.ru/images/search?rpt=imageview&url=https%3A%2F%2Favatars.mds.yandex.net%2Fget-images-cbir%2F1600521%2FeD0wUcpjdvZExAi0FHyRVA4447%2Forig&cbir_id=1600521%2FeD0wUcpjdvZExAi0FHyRVA4447&tabInt=1";
const route=vm.createContext({module:{exports:{}},URL});
vm.runInContext(fs.readFileSync("search-result-readiness.js","utf8"),route);
assert.equal(route.module.exports.resultRoute("yandex-ru",path),true);
assert.match(bg,/const img=item\.matches\("img"\)\?item:item\.querySelector\("img"\)/);
const readStart=bg.indexOf("function inspectVisualSearchResults(");
const readEnd=bg.indexOf("\nasync function waitForVisualSearchResults(",readStart);
assert.ok(readStart>0&&readEnd>readStart);
const resultPage=new URL(path);
const readyContext=vm.createContext({
 location:resultPage,URLSearchParams,Math,Array,Boolean,Set,Map,Object,
 document:{
  images:[],body:{innerText:"Yandex images visual matches"},
  querySelector:()=>null,
  querySelectorAll:selector=>selector==="[data-state]"?[card]:[]
 }
});
vm.runInContext(bg.slice(readStart,readEnd),readyContext);
const recognized=readyContext.inspectVisualSearchResults("yandex-ru","https://ya.ru/images/");
assert.equal(recognized.imageSearchRoute,true);
assert.equal(recognized.ready,true,"nested result cards must unlock initial gallery collection even when DOM images are absent");
assert.ok(recognized.imageCount>=2);
console.log("PASS Yandex CBIR nested-state image URLs, publisher provenance, supplied real URL recognition");
