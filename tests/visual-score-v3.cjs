'use strict';
const A=require('node:assert/strict'),HD=require('../gallery-hd-rules.js');
const visual=require('../visual-score.js');
const W=36,H=32;
function scene(kind,light=1,alphaMode='opaque'){
 const data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const i=4*(y*W+x),left=x<W/2;
   let rgb;
   if(kind==='left-red')rgb=left?[200,50,50]:[45,135,65];
   else if(kind==='right-red')rgb=left?[45,135,65]:[200,50,50];
   else if(kind==='diagonal')rgb=(x+y)%12<6?[200,50,50]:[45,135,65];
   else if(kind==='joint-a')rgb=(x+y)%2?[255,0,0]:[0,255,255];
   else if(kind==='joint-b')rgb=(x+y)%2?[255,255,0]:[0,0,255];
   else rgb=[200,50,50];
   data[i]=Math.min(255,rgb[0]*light);
   data[i+1]=Math.min(255,rgb[1]*light);
   data[i+2]=Math.min(255,rgb[2]*light);
   data[i+3]=alphaMode==='left-transparent'&&x<W/2?0:255;
 }
 return data;
}
const f=(kind,light=1,alpha='opaque')=>visual.features(scene(kind,light,alpha),W,H);
const rect=visual.fitRect(900,1600,36,32),wide=visual.fitRect(1600,900,36,32);
A.ok(rect.width<36&&rect.height===32);A.ok(wide.width===36&&wide.height<32);
A.throws(()=>visual.fitRect(0,300,36,32),/正数/);
const ref=f('left-red'),exact=visual.similarity(ref,f('left-red'));
const moved=visual.similarity(ref,f('right-red'));
const lighting=visual.similarity(ref,f('left-red',.8));
const other=visual.similarity(ref,f('diagonal'));
A.equal(exact.visual,100);A.equal(exact.method,'dhash-rgb-joint-spatial-edge-v3');
A.ok(moved.visual<exact.visual-15,'reversed spatial arrangement must be penalized');
A.ok(other.visual<exact.visual-10,'unrelated geometry must be penalized');
A.ok(lighting.visual>=60,'moderate exposure shift must retain partial similarity');
A.ok(moved.visual<lighting.visual,'layout mismatch must rank below matching image with exposure shift');
const jointA=f('joint-a'),jointB=f('joint-b');
A.deepEqual(jointA.histogram,jointB.histogram,'independent RGB marginals are intentionally equal');
A.ok(visual.similarity(jointA,jointB).jointColor<100,'joint RGB distribution must distinguish different color pairings');
const opaque=f('left-red'),transparent=f('left-red',1,'left-transparent');
A.ok(visual.similarity(opaque,transparent).coverage<100,'transparent missing regions must be explicit evidence');
A.ok(visual.similarity(opaque,transparent).visual<100);
const legacyA={hash:ref.hash,histogram:ref.histogram,spatial:ref.spatial};
const legacyB={hash:ref.hash,histogram:ref.histogram,spatial:ref.spatial};
A.equal(visual.similarity(legacyA,legacyB).method,'dhash-rgb-spatial-v2','V2 descriptors remain readable');
A.equal(visual.combine({visual:null,text:100}).score,null);
A.equal(visual.combine({visual:100,text:null}).score,null);
A.equal(visual.combine({visual:0,text:100,weight:65}).score,35);
for(const invalid of [NaN,Infinity,-Infinity])A.equal(visual.combine({visual:invalid,text:null}).status,'UNVERIFIED');
const records=new Map([['a',{...exact,url:'a',taskId:'t'}]]);
const urlOnly=visual.rank([{url:'a',sourcePage:'https://sample.test/garden'}],'garden',records,65,
 ()=>({matched:true,hits:1,total:1,score:1,evidence:'URL_ONLY_OR_NONE'}));
A.equal(urlOnly[0].textMatchScore,null);A.equal(urlOnly[0].combinedRelevance,null);
const verified=visual.rank([{url:'a',title:'garden scene'}],'garden',records,65,
 ()=>({matched:true,hits:1,total:1,score:5,evidence:'TITLE'}));
A.ok(verified[0].combinedRelevance!==null);
A.ok(verified[0].visualSimilarityEvidence.jointColor!==null);
A.throws(()=>visual.features(new Uint8Array(4),1,1),/9×8/);

const hdRef={width:100,height:100,features:{}},candidate={width:200,height:200,features:{}};
const v3={visual:100,shape:100,color:100,spatial:100,jointColor:100,edge:100,coverage:100};
A.equal(HD.comparePreview(hdRef,candidate,()=>v3).status,'SIMILAR_CANDIDATE');
A.equal(HD.comparePreview(hdRef,candidate,()=>({...v3,visual:95,jointColor:50})).status,'REVIEW_REQUIRED','low joint RGB score cannot be promoted as similar');
A.equal(HD.comparePreview(hdRef,candidate,()=>({...v3,visual:95,edge:10})).status,'REVIEW_REQUIRED','weak edge evidence cannot be promoted as similar');
A.equal(HD.comparePreview(hdRef,candidate,()=>({...v3,visual:95,coverage:20})).status,'REVIEW_REQUIRED','weak alpha coverage cannot be promoted as similar');
A.equal(HD.comparePreview(hdRef,candidate,()=>({visual:100,shape:100,color:100,spatial:100})).status,'SIMILAR_CANDIDATE','V2 comparison behavior remains compatible');
console.log(JSON.stringify({
 exact:exact.visual,reversed:moved.visual,diagonal:other.visual,exposure:lighting.visual,
 jointColor:visual.similarity(jointA,jointB).jointColor,
 transparentCoverage:visual.similarity(opaque,transparent).coverage
}));
console.log('PASS visual-score V3: joint RGB, spatial edges, alpha coverage, V2 compatibility, evidence fusion and URL-only rejection');
