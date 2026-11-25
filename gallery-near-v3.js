/* Conservative near-preview candidate hints; never groups/deletes or infers original identity. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.JingSouNearV3=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const SIDE=8,MIN_SIDE=32,MAX=240, key=x=>String(x?.resultId||x?.url||''),url=x=>String(x?.url||x?.originalUrl||'');
function describe(w,h,rgba){
 if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<MIN_SIDE||h<MIN_SIDE||w>4096||h>4096||w*h>4000000||rgba?.length!==w*h*4)return null;
 const rgb=new Float64Array(192),count=new Uint32Array(64);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=(y*w+x)*4,i=Math.floor(y*8/h)*8+Math.floor(x*8/w);if(rgba[p+3]!==255)return null;count[i]++;for(let c=0;c<3;c++)rgb[i*3+c]+=rgba[p+c];}
 const cells=Array.from(rgb,(v,i)=>Math.round(v/count[Math.floor(i/3)]));
 const lum=Array.from({length:64},(_,i)=>Math.round(.299*cells[3*i]+.587*cells[3*i+1]+.114*cells[3*i+2]));
 const mean=lum.reduce((a,b)=>a+b,0)/64,sd=Math.sqrt(lum.reduce((s,v)=>s+(v-mean)**2,0)/64);
 if(sd<18)return null; // flat/low-information previews must not be suggested
 return {ratio:w/h,cells,lum};
}
function valid(d){return !!d&&Number.isFinite(d.ratio)&&d.ratio>0&&Array.isArray(d.cells)&&d.cells.length===192&&Array.isArray(d.lum)&&d.lum.length===64&&[...d.cells,...d.lum].every(v=>Number.isInteger(v)&&v>=0&&v<=255);}
function compareValid(a,b){
 if(Math.abs(Math.log(a.ratio/b.ratio))>.035)return null;
 let rgb=0,edges=0,mismatch=0,n=0;
 for(let i=0;i<192;i++)rgb+=Math.abs(a.cells[i]-b.cells[i]);
 for(let i=0;i<64;i++)for(const j of [i%8<7?i+1:-1,i<56?i+8:-1])if(j>=0){const x=a.lum[j]-a.lum[i],y=b.lum[j]-b.lum[i];edges+=Math.abs(x-y);if(Math.abs(x)>=12&&Math.abs(y)>=12&&Math.sign(x)!==Math.sign(y))mismatch++;n++;}
 const color=rgb/192,edge=edges/n;
 return color<=12&&edge<=12&&mismatch<=2?{distance:Math.round((color+edge)*100)/100}:null;
}
function compare(a,b){return valid(a)&&valid(b)?compareValid(a,b):null;}
function annotate(images,records,taskId,raw=images){
 const counts=new Map(),rows=[],hints=new Map();for(const x of raw)counts.set(key(x),(counts.get(key(x))||0)+1);
 for(const x of images){const id=key(x),r=records.get(id);if(rows.length<MAX&&id&&counts.get(id)===1&&r?.taskId===taskId&&r.url===url(x)&&/^\d+x\d+:[a-f0-9]{64}$/.test(r.fingerprint||'')&&valid(r.near))rows.push({id,x,r});}
 let pairs=0;
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){const a=rows[i],b=rows[j];if(a.r.fingerprint===b.r.fingerprint)continue;const match=compareValid(a.r.near,b.r.near);if(!match)continue;pairs++;for(const [v,o] of [[a,b],[b,a]]){const old=hints.get(v.id)||{count:0,best:null};old.count++;if(!old.best||match.distance<old.best.distance)old.best={id:o.id,distance:match.distance};hints.set(v.id,old);}}
 return {pairs,checked:rows.length,images:images.map(x=>hints.has(key(x))?{...x,_nearPreview:hints.get(key(x))}:x)};
}
return {describe,compare,annotate};
});
