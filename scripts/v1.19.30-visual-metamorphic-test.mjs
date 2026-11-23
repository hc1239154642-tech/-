import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const visual=require("../visual-score.js");
const portrait=visual.fitRect(900,1600,36,32);
const landscape=visual.fitRect(1600,900,36,32);
assert.ok(portrait.width<36&&portrait.height===32,"Portrait must have side margins without stretch/crop");
assert.ok(landscape.width===36&&landscape.height<32,"Landscape must have top/bottom margins");
assert.ok(Math.abs(portrait.width/portrait.height-900/1600)<1e-12);
assert.ok(Math.abs(landscape.width/landscape.height-1600/900)<1e-12);
assert.throws(()=>visual.fitRect(0,300,36,32),/正数/);
const W=36,H=32;
function scene(kind,light=1,shift=0){
 const data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const i=4*(y*W+x);
   // Two layouts have exactly the same RGB histogram; only spatial content
   // differs. Spatial positioning cannot be inferred from a global histogram.
   const left=(x+shift)%W<W/2;
   const values=kind==="left-red" ? (left?[200,50,50]:[45,135,65]) :
     kind==="right-red" ? (left?[45,135,65]:[200,50,50]) :
     kind==="diagonal" ? ((x+y)%12<6?[200,50,50]:[45,135,65]) :
     [200,50,50];
   data[i]=Math.min(255,values[0]*light);
   data[i+1]=Math.min(255,values[1]*light);
   data[i+2]=Math.min(255,values[2]*light);
   data[i+3]=255;
 }
 return data;
}
function feature(kind,light=1,shift=0){return visual.features(scene(kind,light,shift),W,H);}
const ref=feature("left-red");
const exact=visual.similarity(ref,feature("left-red"));
const moved=visual.similarity(ref,feature("right-red"));
const changedLight=visual.similarity(ref,feature("left-red",0.8));
const other=visual.similarity(ref,feature("diagonal"));
assert.equal(exact.visual,100);
assert.ok(moved.visual<exact.visual-15,"A reversed spatial arrangement should be measurably different");
assert.ok(other.visual<exact.visual-10,"Alternating unrelated geometry should lose similarity");
assert.ok(changedLight.visual>=60,"Moderate exposure change should retain partial similarity");
assert.ok(moved.visual<changedLight.visual,"Different layout should rank below matching layout with lighting change");
assert.equal(visual.combine({visual:null,text:100}).score,null,"Never convert only-text evidence to combined score");
assert.equal(visual.combine({visual:100,text:null}).score,null,"Never convert only-image evidence to combined score");
assert.equal(visual.combine({visual:0,text:100,weight:65}).score,35,"Both verified signals, including zero, are valid");
for(const invalid of [NaN,Infinity,-Infinity])assert.equal(visual.combine({visual:invalid,text:null}).status,"UNVERIFIED");
const pureVisual=new Map([["a",{visual:92,method:"dhash-rgb-spatial-v2"}]]);
const urlOnly=visual.rank([{url:"a",sourcePage:"https://sample.test/garden"}],"garden",pureVisual,65,
  ()=>({matched:true,hits:1,total:1,score:1,evidence:"URL_ONLY_OR_NONE"}));
assert.equal(urlOnly[0].textMatchScore,null,"URL-only hits must not become verified title/body evidence");
assert.equal(urlOnly[0].combinedRelevance,null,"Visual + URL coincidence must not produce a combined score");
const verified=visual.rank([{url:"a",title:"garden scene"}],"garden",pureVisual,65,
  ()=>({matched:true,hits:1,total:1,score:5,evidence:"TITLE"}));
assert.ok(verified[0].combinedRelevance!==null,"Title evidence and visual pixels produce combined score");
// No read permissions, missing reference, or invisible pixels are never given a fabricated zero.
assert.equal(visual.combine({visual:null,text:100}).status,"VISUAL_UNVERIFIED");
assert.equal(visual.combine({visual:100,text:null}).status,"TEXT_UNVERIFIED");
console.log(JSON.stringify({exact:exact.visual,moved:moved.visual,other:other.visual,changedLight:changedLight.visual}));
console.log("PASS visual metamorphic fixtures: same-content lighting, reversed-layout, unrelated pattern, missing evidence");
