import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import vm from "node:vm";
const require=createRequire(import.meta.url);
const quality=require("../gallery-quality.js");
const source=readFileSync(new URL("../background.js",import.meta.url),"utf8");
const start=source.indexOf("const bestSrcsetUrl = (img) => responsiveImageUrls(img)[0]");
const end=source.indexOf("const publisherUrl = (value) => {",start);
assert.ok(start>0&&end>start,"responsive helper must be present in production collector");
const imageUrl=value=>{
 if(typeof value!=="string"||!value.trim())return "";
 try{
  const url=new URL(value,"https://fixture.test/");
  return /^https?:$/.test(url.protocol)?url.href:"";
 }catch{return "";}
};
const helpers=vm.runInNewContext(source.slice(start,end)+
 "\n({bestSrcsetUrl,responsiveImageUrls,bestImageCandidate})",{imageUrl,URL});
function makeImage(attrs,sourceSets=[]){
 return {
  currentSrc:attrs.currentSrc||"",
  getAttribute:name=>attrs[name]??null,
  closest:selector=>selector==="picture"?{
   querySelectorAll:()=>sourceSets.map(srcset=>({getAttribute:name=>name==="srcset"?srcset:null}))
  }:null
 };
}
const img=makeImage({
 currentSrc:"https://cdn.test/thumb.jpg",
 src:"https://cdn.test/thumb.jpg",
 srcset:"https://cdn.test/600.jpg 600w, https://cdn.test/1200.jpg 1200w",
 "data-srcset":"https://cdn.test/2400.jpg 2400w, https://cdn.test/3200.jpg 3200w"
},["https://cdn.test/4096.jpg 4096w, https://cdn.test/8192.jpg 8192w"]);
const urls=[...helpers.responsiveImageUrls(img)];
assert.deepEqual(urls,[
 "https://cdn.test/8192.jpg","https://cdn.test/4096.jpg",
 "https://cdn.test/3200.jpg","https://cdn.test/2400.jpg",
 "https://cdn.test/1200.jpg","https://cdn.test/600.jpg"
]);
assert.equal(helpers.bestSrcsetUrl(img),"https://cdn.test/8192.jpg");
const begin=source.indexOf("const add = (preview, original, sourcePage");
const stop=source.indexOf("// Pinterest Lens:",begin);
assert.ok(begin>0&&stop>begin,"collector add function must be extractable");
const found=new Map();
const add=vm.runInNewContext(source.slice(begin,stop)+"\nadd",{
 imageUrl,unwrapImageLink:imageUrl,publisherUrl:value=>value||"",
 canonical:value=>value,found,responsiveImageUrls:helpers.responsiveImageUrls,
 engineName:"Fixture",engineId:"fixture",Number,Set,Map,String
});
add("https://cdn.test/thumb.jpg","https://cdn.test/original.jpg",
 "https://publisher.test/a","landscape",640,480,"",img);
assert.equal(found.size,1);
const original=[...found.values()][0];
assert.equal(original.originalCandidateUrl,"https://cdn.test/original.jpg");
assert.deepEqual([...original.originalCandidateUrls],[
 "https://cdn.test/original.jpg",...urls
]);
assert.equal(original.originalWidth,undefined,"srcset advertised width is NOT verified image width");
assert.equal(quality.classify(original).status,"unverified-candidate");
const second=makeImage({
 currentSrc:"https://cdn.test/thumb2.jpg",
 "data-srcset":"https://cdn.test/12000.jpg 12000w, https://cdn.test/3200.jpg 3200w"
});
add("https://cdn.test/thumb2.jpg","https://cdn.test/original.jpg",
 "https://publisher.test/b","landscape",800,600,"",second);
assert.equal(found.size,1,"same original should merge alternative thumbnails");
const merged=[...found.values()][0];
assert.equal(merged.originalCandidateUrls.length,8);
assert.ok(merged.originalCandidateUrls.includes("https://cdn.test/8192.jpg"));
assert.ok(merged.originalCandidateUrls.includes("https://cdn.test/12000.jpg"));
assert.deepEqual([...merged.sourcePages].sort(),[
 "https://publisher.test/a","https://publisher.test/b"
].sort());
assert.equal(quality.classify(merged).status,"unverified-candidate");
console.log("PASS v1.20 responsive candidate persistence: size variants retained and merged without fake pixel verification");
