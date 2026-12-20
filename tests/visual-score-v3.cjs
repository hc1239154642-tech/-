'use strict';
const A=require('node:assert/strict'),HD=require('../gallery-hd-rules.js'),fs=require('node:fs');
const visual=require('../visual-score.js'),fusion=require('../gallery-fusion-v3.js');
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
const records=new Map([['a',{...exact,url:'a',taskId:'t',createdAt:123}]]);
const urlOnly=visual.rank([{url:'a',sourcePage:'https://sample.test/garden'}],'garden',records,65,
 ()=>({matched:true,hits:1,total:1,score:1,evidence:'URL_ONLY_OR_NONE'}));
A.equal(urlOnly[0].textMatchScore,null);A.equal(urlOnly[0].combinedRelevance,null);
const verified=visual.rank([{url:'a',title:'garden scene'}],'garden',records,65,
 ()=>({matched:true,hits:1,total:1,score:5,evidence:'TITLE'}));
A.ok(verified[0].combinedRelevance!==null);
A.ok(verified[0].visualSimilarityEvidence.jointColor!==null);
const staleUrl=visual.rank([{resultId:'a',url:'different-url'}],'garden',records,65,()=>({matched:true,hits:1,total:1,score:5,evidence:'TITLE'}));
A.equal(staleUrl[0].visualSimilarity,null,'visual score must not cross a reused result identity with a different URL');
const duplicateIdentity=visual.rank([{resultId:'a',url:'a'},{resultId:'a',url:'a'}],'garden',records,65,()=>({matched:true,hits:1,total:1,score:5,evidence:'TITLE'}));
A.ok(duplicateIdentity.every(x=>x.visualSimilarity===null),'duplicate result identities must not inherit a unique visual score');
const staleTask=visual.rank([{resultId:'a',url:'a'}],'garden',records,65,()=>({matched:true,hits:1,total:1,score:5,evidence:'TITLE'}),{raw:[{resultId:'a',url:'a'}],taskId:'new-task'});
A.equal(staleTask[0].visualSimilarity,null,'visual score must not cross task generations');
const staleGeneration=visual.rank([{resultId:'a',url:'a'}],'garden',records,65,()=>({matched:true,hits:1,total:1,score:5,evidence:'TITLE'}),{raw:[{resultId:'a',url:'a'}],taskId:'t',createdAt:124});
A.equal(staleGeneration[0].visualSimilarity,null,'visual score must not cross task generations when task ID is reused');
A.equal(visual.recordMatches({url:'a',taskId:'same-task',createdAt:101},{resultId:'a',url:'a'},{taskId:'same-task',createdAt:101}),true,'current generation visual evidence may be displayed');
A.equal(visual.recordMatches({url:'a',taskId:'same-task',createdAt:100},{resultId:'a',url:'a'},{taskId:'same-task',createdAt:101}),false,'evidence cards must reject stale generation visual records');
A.equal(visual.recordMatches({url:'old-url',taskId:'same-task',createdAt:101},{resultId:'a',url:'a'},{taskId:'same-task',createdAt:101}),false,'evidence cards must reject stale URL visual records');
A.equal(visual.recordMatches({url:'a',taskId:'same-task',createdAt:0},{resultId:'a',url:'a'},{taskId:'same-task',createdAt:0}),false,'zero task generation cannot authorize visual evidence');
A.equal(visual.recordMatches({url:'a',taskId:'same-task',createdAt:101},{resultId:'a',url:'a'},{taskId:'same-task'}),false,'missing task generation cannot authorize scoped visual evidence');
const zeroGeneration=visual.rank([{resultId:'a',url:'a'}],'garden',new Map([['a',{...exact,url:'a',taskId:'t',createdAt:0}]]),65,()=>({matched:true,hits:1,total:1,score:5,evidence:'TITLE'}),{raw:[{resultId:'a',url:'a'}],taskId:'t',createdAt:0});
A.equal(zeroGeneration[0].visualSimilarity,null,'rank rejects a zero generation even when record and scope agree');

const fusionImage={resultId:'fusion-a',url:'https://fusion.test/image.jpg'};
const fusionRecords=new Map([['fusion-a',{url:fusionImage.url,taskId:'same-task',createdAt:101,visual:93}]]);
A.equal(fusion.measure(fusionImage,{records:fusionRecords,taskId:'same-task',createdAt:101}).visual,93,'fusion view accepts exact task generation');
A.equal(fusion.measure(fusionImage,{records:fusionRecords,taskId:'same-task',createdAt:102}).visual,null,'fusion view rejects reused task ID with stale generation');
A.equal(fusion.measure(fusionImage,{records:fusionRecords,taskId:'same-task'}).visual,null,'fusion view fails closed when generation is absent');
A.equal(fusion.measure(fusionImage,{records:fusionRecords,taskId:'other-task',createdAt:101}).visual,null,'fusion view rejects stale task identity');
A.equal(fusion.view([fusionImage],{raw:[fusionImage],records:fusionRecords,taskId:'same-task',createdAt:101}).images[0]._fusionEvidence.visual,93);
A.equal(fusion.view([fusionImage],{raw:[fusionImage],records:fusionRecords,taskId:'same-task',createdAt:102}).images[0]._fusionEvidence.visual,null);
A.equal(fusion.view([fusionImage],{raw:[fusionImage],records:fusionRecords,taskId:'same-task'}).images[0]._fusionEvidence.visual,null);
const gallerySource=fs.readFileSync(require.resolve('../gallery.js'),'utf8');
const fusionCall=gallerySource.slice(gallerySource.indexOf('JingSouFusionV3.view'),gallerySource.indexOf('):null',gallerySource.indexOf('JingSouFusionV3.view')));
const visualCalc=gallerySource.slice(gallerySource.indexOf('async function calculateVisualSimilarity'),gallerySource.indexOf('function inferEngineCategory'));
A.ok(visualCalc.includes('!Number.isSafeInteger(createdAt)||createdAt<1'),'visual scoring must refuse legacy tasks without a valid generation');
A.match(fusionCall,/createdAt:state\.taskCreatedAt/,'production fusion caller must pass current task generation');


A.throws(()=>visual.features(new Uint8Array(4),1,1),/9×8/);
const malformed=(patch)=>({...ref,...patch});
A.throws(()=>visual.similarity(malformed({hash:[...ref.hash.slice(0,63),2]}),ref),/视觉特征缺失/,'hash bits outside binary range must be rejected');
A.throws(()=>visual.similarity(malformed({version:4}),ref),/视觉特征缺失/,'unknown descriptor versions must not downgrade to V2');
A.throws(()=>visual.similarity(malformed({histogram:[...ref.histogram.slice(0,23),NaN]}),ref),/视觉特征缺失/,'non-finite RGB bins must be rejected');
A.throws(()=>visual.similarity(malformed({jointHistogram:[...ref.jointHistogram.slice(0,63),-0.1]}),ref),/视觉特征缺失/,'negative joint bins must be rejected');
A.throws(()=>visual.similarity(malformed({coverage:[...ref.coverage.slice(0,15),1.1]}),ref),/视觉特征缺失/,'coverage outside unit range must be rejected');
A.throws(()=>visual.similarity(malformed({edge:undefined}),ref),/视觉特征缺失/,'partial V3 descriptors must not silently downgrade to V2');
A.throws(()=>visual.similarity(legacyA,ref),/视觉特征版本不一致/,'V2 and V3 descriptors must not be mixed');
A.throws(()=>visual.similarity({...ref,jointHistogram:new Array(64).fill(0),edge:new Array(16).fill(0),coverage:new Array(16).fill(0)},ref),/视觉特征缺失/,'unnormalized V3 joint histogram must be rejected');


const hdRef={width:100,height:100,features:{}},candidate={width:200,height:200,features:{}};
const v3={visual:100,shape:100,color:100,spatial:100,jointColor:100,edge:100,coverage:100};
A.equal(HD.comparePreview(hdRef,candidate,()=>v3).status,'SIMILAR_CANDIDATE');
A.equal(HD.comparePreview(hdRef,candidate,()=>({...v3,visual:95,jointColor:50})).status,'REVIEW_REQUIRED','low joint RGB score cannot be promoted as similar');
A.equal(HD.comparePreview(hdRef,candidate,()=>({...v3,visual:95,edge:10})).status,'REVIEW_REQUIRED','weak edge evidence cannot be promoted as similar');
A.equal(HD.comparePreview(hdRef,candidate,()=>({...v3,visual:95,coverage:20})).status,'REVIEW_REQUIRED','weak alpha coverage cannot be promoted as similar');
A.equal(HD.comparePreview(hdRef,candidate,()=>({visual:100,shape:100,color:100,spatial:100})).status,'SIMILAR_CANDIDATE','V2 comparison behavior remains compatible');
const modelSource=fs.readFileSync(require.resolve('../visual-score.js'),'utf8');
const jointFunction=modelSource.slice(modelSource.indexOf('function softJointColorSimilarity('),modelSource.indexOf('function similarity('));
A.ok(modelSource.includes('const JOINT_MATCH_ORDER=[]'),'joint color matching order must be precomputed once');
A.ok(!jointFunction.includes('.sort('),'per-image comparison must not sort 4096 color-bin pairs');
const edgeFunction=modelSource.slice(modelSource.indexOf('// Spatial edge magnitude'),modelSource.indexOf('const spatialValues'));
A.ok(edgeFunction.includes('const row=y*width,top=row-width,bottom=row+width'),'edge extraction must reuse row offsets');
A.ok(!edgeFunction.includes('const at='),'edge extraction must not allocate a pixel-reader closure per pixel');

A.ok(jointFunction.includes('distance>=6'),'zero-contribution distant color bins must be skipped');
A.ok(jointFunction.includes('remaining<=1e-12'),'joint matching must stop after all reference color mass is matched');
console.log(JSON.stringify({
 exact:exact.visual,reversed:moved.visual,diagonal:other.visual,exposure:lighting.visual,
 jointColor:visual.similarity(jointA,jointB).jointColor,
 transparentCoverage:visual.similarity(opaque,transparent).coverage
}));
console.log('PASS visual-score V3: joint RGB, spatial edges, alpha coverage, V2 compatibility, evidence fusion and URL-only rejection');
