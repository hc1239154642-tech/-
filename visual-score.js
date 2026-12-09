/* Local low-level image comparison.
 * This is pixel similarity (luminance dHash + RGB color distribution), NOT
 * CLIP/semantic image embedding. Text scoring is independent evidence.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouVisualScore=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const clamp=n=>Math.max(0,Math.min(1,n));
function fitRect(width,height,boxWidth,boxHeight){
 if(![width,height,boxWidth,boxHeight].every(n=>Number.isFinite(n)&&n>0))
   throw Error("图像与画布尺寸必须为正数");
 const scale=Math.min(boxWidth/width,boxHeight/height);
 const w=width*scale,h=height*scale;
 return {x:(boxWidth-w)/2,y:(boxHeight-h)/2,width:w,height:h};
}
function features(pixels,width,height){
 if(!pixels||pixels.length!==width*height*4||width<9||height<8)throw Error("需要至少 9×8 的 RGBA 像素");
 const histogram=new Array(24).fill(0),gray=[];
 const spatial=new Array(4*4*3).fill(0),spatialCount=new Array(4*4).fill(0);
 let active=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const i=(y*width+x)*4,a=pixels[i+3]/255;
   const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
   const luminance=0.2126*r+0.7152*g+0.0722*b;
   gray.push(luminance*a+255*(1-a));
   if(a<0.5)continue;
   const sx=Math.min(3,Math.floor(x*4/width));
   const sy=Math.min(3,Math.floor(y*4/height));
   const cell=sy*4+sx;
   spatial[cell*3]+=r;spatial[cell*3+1]+=g;spatial[cell*3+2]+=b;
   spatialCount[cell]++;
   histogram[Math.min(7,r>>5)]+=1;
   histogram[8+Math.min(7,g>>5)]+=1;
   histogram[16+Math.min(7,b>>5)]+=1;active++;
 }
 if(active===0)throw Error("图片像素全部透明");
 const bits=[];
 // Sample 9x8 cells over any rectangular image before horizontal dHash.
 for(let y=0;y<8;y++){
   const a=[];
   for(let x=0;x<9;x++){
     const sx=Math.min(width-1,Math.floor((x+.5)*width/9));
     const sy=Math.min(height-1,Math.floor((y+.5)*height/8));
     a.push(gray[sy*width+sx]);
   }
   for(let x=0;x<8;x++)bits.push(a[x]>a[x+1]?1:0);
 }
 return {hash:bits,histogram:histogram.map(n=>n/(active*3)),
   spatial:spatial.map((n,i)=>spatialCount[Math.floor(i/3)]?n/(255*spatialCount[Math.floor(i/3)]):null),
   width,height};
}
function similarity(a,b){
 if(!a||!b||a.hash?.length!==64||b.hash?.length!==64||a.histogram?.length!==24||b.histogram?.length!==24||a.spatial?.length!==48||b.spatial?.length!==48)
   throw Error("视觉特征缺失");
 let different=0;
 for(let i=0;i<64;i++)if(a.hash[i]!==b.hash[i])different++;
 const shape=1-different/64;
 let overlap=0;
 for(let i=0;i<24;i++)overlap+=Math.min(a.histogram[i],b.histogram[i]);
 const color=clamp(overlap);
 let difference=0,count=0;
 for(let i=0;i<48;i++){
   const av=a.spatial[i],bv=b.spatial[i];
   if(!Number.isFinite(av)||!Number.isFinite(bv))continue;
   difference+=Math.abs(av-bv);count++;
 }
 const spatial=count?clamp(1-difference/count):0;
 // Add spatial layout evidence so images with identical overall colors but
 // reversed object placement are not spuriously ranked as identical.
 // Still not scene-level semantics; do not interpret as CLIP similarity.
 return {visual:Math.round(clamp(shape*0.4+color*0.2+spatial*0.4)*100),
   shape:Math.round(shape*100),color:Math.round(color*100),spatial:Math.round(spatial*100),
   method:"dhash-rgb-spatial-v2"};
}
function combine({visual=null,text=null,weight=65}={}){
 const w=Math.max(0,Math.min(100,Number(weight)||0));
 const v=Number.isFinite(visual)?clamp(visual/100)*100:null;
 const t=Number.isFinite(text)?clamp(text/100)*100:null;
 if(v===null&&t===null)return {score:null,status:"UNVERIFIED",visual:null,text:null};
 if(v===null)return {score:null,status:"VISUAL_UNVERIFIED",visual:null,text:t};
 if(t===null)return {score:null,status:"TEXT_UNVERIFIED",visual:v,text:null};
 return {score:Math.round(v*w/100+t*(100-w)/100),status:"COMBINED",visual:v,text:t};
}
function rank(items,query,records,weight=65,scoreText,scope){
 const rows=Array.isArray(items)?items:[],counts=new Map(),urls=new Map(),visibleCounts=new Map();
 const keyOf=x=>String(x.resultId||x.url||""),urlOf=x=>String(x.url||x.originalUrl||"");
 if(scope){for(const x of Array.isArray(scope.raw)?scope.raw:[]){const k=keyOf(x);counts.set(k,(counts.get(k)||0)+1);urls.set(k,urlOf(x));}for(const x of rows){const k=keyOf(x);visibleCounts.set(k,(visibleCounts.get(k)||0)+1);}}
 const out=rows.map((image,index)=>{
   const imageKey=keyOf(image),record=records.get(imageKey);
   const visual=!scope?record:imageKey&&counts.get(imageKey)===1&&visibleCounts.get(imageKey)===1&&urls.get(imageKey)===urlOf(image)&&record?.url===urlOf(image)&&record.taskId===scope.taskId?record:undefined;
   const text=String(query||"").trim()?scoreText(image,query):null;
   // 70% of text score rewards token coverage, 30% rewards stronger
   // title/description evidence (the text index weights title > body > URL).
   const textEvidence=Boolean(text?.matched&&text.evidence!=="URL_ONLY_OR_NONE");
   const textScore=textEvidence?Math.round(100*(0.7*text.hits/Math.max(1,text.total)+
     0.3*Math.min(1,(Number.isFinite(text.score)?text.score:text.hits*5)/(5*Math.max(1,text.total))))):null;
   const fused=combine({visual:visual?.visual??null,text:textScore,weight});
   return {image,index,visual,fused};
 });
 out.sort((a,b)=>{
   const statusOrder={"COMBINED":0,"TEXT_UNVERIFIED":1,"VISUAL_UNVERIFIED":2,"UNVERIFIED":3};
   return (statusOrder[a.fused.status]??9)-(statusOrder[b.fused.status]??9)||
     (b.fused.score??b.visual?.visual??-1)-(a.fused.score??a.visual?.visual??-1)||a.index-b.index;
 });
 return out.map(x=>{
   // Preserve the actual gallery item: copying it causes unloaded image dimensions
   // to be thrown away on every render and may repeat the load/render cycle.
   x.image.visualSimilarity=x.visual?.visual??null;
   x.image.visualSimilarityMethod=x.visual?.method||null;
   x.image.textMatchScore=x.fused.text;
   x.image.textEvidenceStatus=x.fused.text===null?"TEXT_UNVERIFIED":"TEXT_VERIFIED";
   x.image.combinedRelevance=x.fused.score;
   x.image.combinedEvidenceStatus=x.fused.status;
   return x.image;
 });
}
return {features,fitRect,similarity,combine,rank};
});
