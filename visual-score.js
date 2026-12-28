/* Local low-level image comparison.
 * V3 adds joint RGB, spatial edge and alpha-coverage evidence.
 * This remains pixel similarity, NOT CLIP/semantic image embedding.
 * V2 descriptors remain readable through the legacy comparison path.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.JingSouVisualScore=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const clamp=n=>Math.max(0,Math.min(1,n));
const VERSION="dhash-rgb-joint-spatial-edge-v3";
function fitRect(width,height,boxWidth,boxHeight){
 if(![width,height,boxWidth,boxHeight].every(n=>Number.isFinite(n)&&n>0))
   throw Error("图像与画布尺寸必须为正数");
 const scale=Math.min(boxWidth/width,boxHeight/height);
 const w=width*scale,h=height*scale;
 return {x:(boxWidth-w)/2,y:(boxHeight-h)/2,width:w,height:h};
}
function features(pixels,width,height){
 if(!pixels||!Number.isInteger(width)||!Number.isInteger(height)||
    pixels.length!==width*height*4||width<9||height<8)
   throw Error("需要至少 9×8 的 RGBA 像素");
 const histogram=new Array(24).fill(0),jointHistogram=new Array(64).fill(0);
 const gray=new Float32Array(width*height);
 const spatial=new Array(48).fill(0),spatialWeight=new Array(16).fill(0);
 const cellPixels=new Array(16).fill(0),edgeSum=new Array(16).fill(0),edgeCount=new Array(16).fill(0);
 let active=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const i=(y*width+x)*4,a=pixels[i+3]/255;
   const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
   const luminance=0.2126*r+0.7152*g+0.0722*b;
   gray[y*width+x]=luminance*a+255*(1-a);
   const cell=Math.min(3,Math.floor(y*4/height))*4+Math.min(3,Math.floor(x*4/width));
   cellPixels[cell]++;
   if(a<=0)continue;
   const weight=a;
   spatial[cell*3]+=r*weight;spatial[cell*3+1]+=g*weight;spatial[cell*3+2]+=b*weight;
   spatialWeight[cell]+=weight;
   histogram[Math.min(7,r>>5)]+=weight;
   histogram[8+Math.min(7,g>>5)]+=weight;
   histogram[16+Math.min(7,b>>5)]+=weight;
   const joint=(r>>6)*16+(g>>6)*4+(b>>6);
   jointHistogram[joint]+=weight;
   active+=weight;
 }
 if(active<=0)throw Error("图片像素全部透明");
 const bits=[];
 // Horizontal dHash on aspect-preserving input; caller letterboxes before sampling.
 for(let y=0;y<8;y++){
   const row=[];
   for(let x=0;x<9;x++){
     const sx=Math.min(width-1,Math.floor((x+.5)*width/9));
     const sy=Math.min(height-1,Math.floor((y+.5)*height/8));
     row.push(gray[sy*width+sx]);
   }
   for(let x=0;x<8;x++)bits.push(row[x]>row[x+1]?1:0);
 }
 // Spatial edge magnitude captures local structure missed by global color counts.
 for(let y=1;y<height-1;y++){
  const row=y*width,top=row-width,bottom=row+width;
  for(let x=1;x<width-1;x++){
   const left=x-1,right=x+1,mid=row+x;
   // Direct linear offsets avoid allocating a coordinate-reader closure
   // for every interior pixel in large gallery images.
   const gx=-gray[top+left]+gray[top+right]-2*gray[mid-1]+2*gray[mid+1]-gray[bottom+left]+gray[bottom+right];
   const gy=-gray[top+left]-2*gray[top+x]-gray[top+right]+gray[bottom+left]+2*gray[bottom+x]+gray[bottom+right];
   const cell=Math.min(3,Math.floor(y*4/height))*4+Math.min(3,Math.floor(x*4/width));
   edgeSum[cell]+=clamp(Math.hypot(gx,gy)/1020);
   edgeCount[cell]++;
  }
 }
 const spatialValues=spatial.map((n,i)=>spatialWeight[Math.floor(i/3)]?
   n/(255*spatialWeight[Math.floor(i/3)]):null);
 const coverage=spatialWeight.map((n,i)=>cellPixels[i]?clamp(n/cellPixels[i]):0);
 const edge=edgeSum.map((n,i)=>edgeCount[i]?n/edgeCount[i]:0);
 return {
   version:3,hash:bits,
   histogram:histogram.map(n=>n/(active*3)),
   jointHistogram:jointHistogram.map(n=>n/active),
   spatial:spatialValues,coverage,edge,width,height
 };
}
function validArray(value,length,predicate){
 return Array.isArray(value)&&value.length===length&&value.every(predicate);
}
function validUnit(value){return Number.isFinite(value)&&value>=0&&value<=1;}
function validSpatial(value){return value===null||validUnit(value);}
function descriptorVersion3(value){
 return value?.version===3||['jointHistogram','edge','coverage'].some(key=>Object.prototype.hasOwnProperty.call(value||{},key));
}
function validateDescriptor(value){
 if(value?.version!==undefined&&value.version!==2&&value.version!==3)
   throw Error("不支持的视觉特征版本");
 if(!value||!validArray(value.hash,64,n=>n===0||n===1)||
    !validArray(value.histogram,24,validUnit)||
    !validArray(value.spatial,48,validSpatial))
   throw Error("视觉特征结构无效");
 const histogramTotal=value.histogram.reduce((sum,n)=>sum+n,0);
 if(Math.abs(histogramTotal-1)>0.002)throw Error("RGB 直方图归一化无效");
 if(descriptorVersion3(value)){
   if(value.version!==3||
      !validArray(value.jointHistogram,64,validUnit)||
      !validArray(value.edge,16,validUnit)||
      !validArray(value.coverage,16,validUnit))
     throw Error("V3 视觉特征不完整或超出范围");
   const jointTotal=value.jointHistogram.reduce((sum,n)=>sum+n,0);
   if(Math.abs(jointTotal-1)>0.002)throw Error("联合 RGB 直方图归一化无效");
 }
 return true;
}
function validatePair(a,b){
 try{validateDescriptor(a);validateDescriptor(b);return true;}catch{return false;}
}
function baseComponents(a,b){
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
 return {shape,color,spatial};
}
// Precompute deterministic nearest-bin matching once, not once per gallery image.
// Encoding distance/i/j into one integer preserves the former stable tie-break order.
const JOINT_MATCH_ORDER=[];
for(let i=0;i<64;i++)for(let j=0;j<64;j++){
 const distance=Math.abs((i>>4)-(j>>4))+
   Math.abs(((i>>2)&3)-((j>>2)&3))+Math.abs((i&3)-(j&3));
 JOINT_MATCH_ORDER.push(distance*4096+i*64+j);
}
JOINT_MATCH_ORDER.sort((a,b)=>a-b);
function softJointColorSimilarity(a,b){
 const leftA=a.slice(),leftB=b.slice();
 let score=0,remaining=a.reduce((sum,n)=>sum+n,0);
 for(const encoded of JOINT_MATCH_ORDER){
   const distance=Math.floor(encoded/4096);
   // Distances >= 6 contribute zero under the existing soft kernel.
   if(distance>=6||remaining<=1e-12)break;
   const pair=encoded%4096,i=pair>>6,j=pair&63;
   const amount=Math.min(leftA[i],leftB[j]);
   if(amount<=0)continue;
   score+=amount*(1-distance/6);
   leftA[i]-=amount;leftB[j]-=amount;remaining-=amount;
 }
 return clamp(score);
}
function similarity(a,b){
 if(!validatePair(a,b))throw Error("视觉特征缺失");
 const base=baseComponents(a,b);
 // Historical V2 records remain comparable without fabricating V3 evidence.
 const v3=descriptorVersion3(a)&&descriptorVersion3(b);
 if(descriptorVersion3(a)!==descriptorVersion3(b))throw Error("视觉特征版本不一致");
 if(!v3){
   return {visual:Math.round(clamp(base.shape*.4+base.color*.2+base.spatial*.4)*100),
     shape:Math.round(base.shape*100),color:Math.round(base.color*100),
     spatial:Math.round(base.spatial*100),method:"dhash-rgb-spatial-v2"};
 }
 const jointColor=softJointColorSimilarity(a.jointHistogram,b.jointHistogram);
 const meanSimilarity=(x,y)=>clamp(1-x.reduce((sum,n,i)=>sum+Math.abs(n-y[i]),0)/x.length);
 const edge=meanSimilarity(a.edge,b.edge);
 const coverage=meanSimilarity(a.coverage,b.coverage);
 const visual=clamp(base.shape*.36+base.color*.10+jointColor*.10+
   base.spatial*.34+edge*.05+coverage*.05);
 return {
   visual:Math.round(visual*100),
   shape:Math.round(base.shape*100),
   color:Math.round(base.color*100),
   jointColor:Math.round(jointColor*100),
   spatial:Math.round(base.spatial*100),
   edge:Math.round(edge*100),
   coverage:Math.round(coverage*100),
   method:VERSION
 };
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
function recordMatches(record,image,scope){
 const key=String(image?.resultId||image?.url||""),url=String(image?.url||image?.originalUrl||"");
 return !!key&&!!record&&record.url===url&&(!scope||
   (record.taskId===scope.taskId&&Number.isSafeInteger(scope.createdAt)&&scope.createdAt>0&&record.createdAt===scope.createdAt));
}
function rank(items,query,records,weight=65,scoreText,scope){
 const rows=Array.isArray(items)?items:[],counts=new Map(),urls=new Map(),visibleCounts=new Map();
 const keyOf=x=>String(x.resultId||x.url||""),urlOf=x=>String(x.url||x.originalUrl||"");
 const identityRows=scope&&Array.isArray(scope.raw)?scope.raw:rows;
 for(const x of identityRows){const k=keyOf(x);counts.set(k,(counts.get(k)||0)+1);urls.set(k,urlOf(x));}
 for(const x of rows){const k=keyOf(x);visibleCounts.set(k,(visibleCounts.get(k)||0)+1);}
 const out=rows.map((image,index)=>{
   const imageKey=keyOf(image),record=records.get(imageKey);
   const identityMatches=!!imageKey&&counts.get(imageKey)===1&&visibleCounts.get(imageKey)===1&&
     urls.get(imageKey)===urlOf(image)&&record?.url===urlOf(image);
   const visual=identityMatches&&recordMatches(record,image,scope)?record:undefined;
   const text=String(query||"").trim()?scoreText(image,query):null;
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
   x.image.visualSimilarity=x.visual?.visual??null;
   x.image.visualSimilarityMethod=x.visual?.method||null;
   x.image.visualSimilarityEvidence=x.visual?{
     shape:x.visual.shape??null,color:x.visual.color??null,jointColor:x.visual.jointColor??null,
     spatial:x.visual.spatial??null,edge:x.visual.edge??null,coverage:x.visual.coverage??null
   }:null;
   x.image.textMatchScore=x.fused.text;
   x.image.textEvidenceStatus=x.fused.text===null?"TEXT_UNVERIFIED":"TEXT_VERIFIED";
   x.image.combinedRelevance=x.fused.score;
   x.image.combinedEvidenceStatus=x.fused.status;
   return x.image;
 });
}
return {features,fitRect,similarity,combine,rank,recordMatches};
});
