import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const quality=require("../gallery-quality.js");
const source=readFileSync(new URL("../background.js",import.meta.url),"utf8");
const start=source.indexOf('const bestSrcsetUrl = (img) => responsiveImageUrls(img)[0]');
const end=source.indexOf('const bestImageCandidate = (img, ...preferred)',start);
assert.ok(start>0&&end>start);
const imageUrl=value=>{
 try{const u=new URL(value,"https://fixture.test/");return /^https?:$/.test(u.protocol)?u.href:"";}
 catch{return "";}
};
const parse=vm.runInNewContext(source.slice(start,end)+
 "\n({parseSrcsetEntries,responsiveImageUrls,bestSrcsetUrl})",{imageUrl,URL,Set,Number,String});
const pictureSources=[{
 getAttribute:key=>key==="srcset"?"https://picture.test/photo-large.webp 5000w":null
}];
const img={
 getAttribute:key=>({
  srcset:"https://cdn.test/photo.jpg?crop=left,right&quality=90 1440w, https://cdn.test/photo-small.jpg 640w",
  "data-srcset":"https://cdn.test/img?size=200,400&format=webp 3000w, https://cdn.test/full.jpg 4400w"
 })[key]||null,
 closest:key=>key==="picture"?{querySelectorAll:()=>pictureSources}:null,
 currentSrc:"https://cdn.test/photo-small.jpg"
};
const ordered=[...parse.responsiveImageUrls(img)];
assert.deepEqual(ordered,[
 "https://picture.test/photo-large.webp",
 "https://cdn.test/full.jpg",
 "https://cdn.test/img?size=200,400&format=webp",
 "https://cdn.test/photo.jpg?crop=left,right&quality=90",
 "https://cdn.test/photo-small.jpg"
]);
assert.equal(parse.bestSrcsetUrl(img),ordered[0]);
console.log("PASS RC4.1: CDN image URLs containing commas survive srcset parsing and size sorting");

const noDescriptor=parse.parseSrcsetEntries(
 "https://cdn.test/a.jpg, https://cdn.test/b.jpg 2x, data:image/png;base64,AAA 4x, https://cdn.test/c.jpg 1x"
);
assert.deepEqual([...noDescriptor].map(x=>x.value),[
 "https://cdn.test/a.jpg","https://cdn.test/b.jpg","https://cdn.test/c.jpg"
]);
assert.equal(noDescriptor[1].weight,2000);
const bogus=parse.parseSrcsetEntries("https://cdn.test/bad.jpg 0w, https://cdn.test/good.jpg 1200w");
assert.deepEqual([...bogus].map(x=>x.value),["https://cdn.test/good.jpg"]);
const huge="https://cdn.test/p.jpg 12w, ".repeat(400);
assert.ok(parse.parseSrcsetEntries(huge).length<=80);
assert.ok(parse.parseSrcsetEntries("Q".repeat(100000)).length<=80);
console.log("PASS RC4.1: 1x/2x, missing widths, invalid zero descriptor, data URI excluded and bounded input");

const discovered={url:"https://cdn.test/thumb.jpg",originalCandidateUrl:ordered[0],
 originalCandidateUrls:ordered,width:800,height:600};
assert.equal(quality.classify(discovered).status,"unverified-candidate");
assert.equal(quality.verifiedOriginalMatches(discovered),false);
assert.notEqual(quality.classify(discovered).status,"verified-large");
const verified={...discovered,originalVerified:true,verifiedOriginalUrl:ordered[0],
 originalWidth:4000,originalHeight:3000};
assert.equal(quality.classify(verified).status,"verified-large");
console.log("PASS RC4.1: advertised srcset width never becomes a verified 4MP original without loaded pixel evidence");
