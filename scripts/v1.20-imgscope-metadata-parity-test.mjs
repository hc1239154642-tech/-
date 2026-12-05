import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const source=readFileSync(new URL("../background.js",import.meta.url),"utf8");
const block=(begin,end)=>{
 const start=source.indexOf(begin),stop=source.indexOf(end,start+begin.length);
 assert.ok(start>0&&stop>start,"production parser block boundary changed: "+begin);
 return source.slice(start,stop);
};
const bing=block('    if(rule.parser==="bing")for(', '    if (rule.parser === "yandex") document.querySelectorAll');
const yandex=block('    if (rule.parser === "yandex" && /^\\/(?:images|gorsel)\\/search', '    // Bing SBIIRP result pages');
const nested=block('    if (bingCbir || yandexCbir) {','    const googleResults = ');

function card({m,dataM,image}={}){
 return {getAttribute:key=>({m,"data-m":dataM})[key]||null,
 querySelector:key=>key==="img"?image||null:null};
}
function runParser(code,records,parser="bing",url="https://www.bing.com/images/search?q=fixture",selector="a.iusc"){
 const results=[];
 const location=new URL(url);
 const document={querySelectorAll:key=>(key==="[data-state]"||key===selector||
   key.includes("a.iusc")||key.includes(".serp-item"))?records:[]};
 const context={document,location,rule:{parser,itemSelector:selector},
  bingCbir:parser==="bing",yandexCbir:parser==="yandex",
  add:(...args)=>{results.push(args)},
  JSON,URL,Object,Array,Number,String,Set};
 vm.runInNewContext(code,context);
 return results;
}
const thumb={src:"https://thumb.bing.test/low.jpg",naturalWidth:330,naturalHeight:210,
 getAttribute:()=>null,currentSrc:"https://thumb.bing.test/low.jpg"};
const one=runParser(bing,[card({m:JSON.stringify({
 thumbnailUrl:"https://thumb.bing.test/low.jpg",
 contentUrl:"https://photos.test/original-5000.jpg",
 hostPageUrl:"https://publisher.test/landscape",
 name:"真实景观图片",width:5000,height:3333
}),image:thumb})]);
assert.equal(one.length,1);
assert.equal(one[0][0],"https://thumb.bing.test/low.jpg");
assert.equal(one[0][1],"https://photos.test/original-5000.jpg");
assert.equal(one[0][2],"https://publisher.test/landscape");
assert.equal(one[0][4],330);
assert.equal(one[0][5],210);
console.log("PASS ImgScope code comparison: Bing contentUrl / thumbnailUrl / hostPageUrl compatibility");

const grouped=runParser(nested,[card({dataM:JSON.stringify({
 visuallySimilarImages:{value:[{
 contentUrl:"https://photohost.test/master-A.jpg",
 thumbnailUrl:"https://preview.test/A.jpg",
 hostPageUrl:"https://publisher.test/a",
 name:"A"},
 {contentUrl:"https://photohost.test/master-B.jpg",
 thumbnailUrl:"https://preview.test/B.jpg",name:"B"}]},
 relatedSearches:{value:[{thumbnail:{url:"https://preview.test/suggestion.jpg"},
   webSearchUrl:"https://www.bing.com/images/search?q=other"}]},
 imageBasedRelatedSearches:{value:[{thumbnail:{url:"https://preview.test/suggestion2.jpg"}}]}
})})], "bing","https://www.bing.com/images/search?q=landscape");
assert.equal(grouped.length,2,
 "only visuallySimilarImages should enter photo results; related searches are suggestions");
assert.deepEqual(grouped.map(v=>v[1]),[
 "https://photohost.test/master-A.jpg","https://photohost.test/master-B.jpg"]);
console.log("PASS ImgScope code comparison: Bing suggestion thumbnails excluded from true image pool");

const item=(i)=>({
 origUrl:"https://actual.yandex.test/master-"+i+".jpg",
 image:{url:"https://preview.yandex.test/thumb-"+i+".jpg"},
 viewerData:{url:"https://publisher.test/"+i},
 width:4800,height:3200,title:"样例"+i
});
const attr=payload=>({getAttribute:key=>key==="data-state"?JSON.stringify(payload):null});
const yandexUrl="https://yandex.com/images/search?text=landscape";
const arrays=runParser(yandex,[attr({initialState:{serpList:{items:
 Array.from({length:210},(_,i)=>item(i))}}})], "yandex",yandexUrl);
assert.equal(arrays.length,210,"Yandex array format was missed in earlier result state code");
assert.equal(arrays[0][1],"https://actual.yandex.test/master-0.jpg");
assert.equal(arrays[0][4],0,"advertised metadata width is not verified preview pixels");
assert.equal(arrays[0][5],0);
console.log("PASS ImgScope code comparison: 210 Yandex array records recover without fabricating original size");

const keys=Array.from({length:220},(_,i)=>"image-"+i);
const entities=Object.fromEntries(keys.map((key,i)=>[key,item(i)]));
const keyed=runParser(yandex,[attr({state:{serpList:{items:{keys,entities}}}})],
 "yandex",yandexUrl);
assert.equal(keyed.length,220,"previous key limit 150 must no longer silently drop valid records");
const plain=runParser(yandex,[attr({state:{serpList:{items:{entities}}}})],
 "yandex",yandexUrl);
assert.equal(plain.length,220);
console.log("PASS ImgScope code comparison: Yandex keys/entities and entities-only retain up to 250");

const bad=runParser(yandex,[{getAttribute:key=>key==="data-state"?"X".repeat(850001):null}],
 "yandex",yandexUrl);
assert.equal(bad.length,0,"malformed oversized embedded state must not be parsed");
console.log("PASS ImgScope code comparison: oversized / broken result metadata guarded");
