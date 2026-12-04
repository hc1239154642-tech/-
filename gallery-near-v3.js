/* Conservative near-preview candidate hints; never groups/deletes or infers original identity. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.JingSouNearV3=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const MIN_SIDE=32,MAX=240, key=x=>String(x?.resultId||x?.url||''),url=x=>String(x?.url||x?.originalUrl||'');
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
function valid(d){return !!d&&Number.isFinite(d.ratio)&&d.ratio>=MIN_SIDE/4096&&d.ratio<=4096/MIN_SIDE&&Array.isArray(d.cells)&&d.cells.length===192&&Array.isArray(d.lum)&&d.lum.length===64&&[...d.cells,...d.lum].every(v=>Number.isInteger(v)&&v>=0&&v<=255);}
// Precompute fixed neighbor edges once instead of allocating two-element arrays
// for every cell in every pair. Preserve Beta3 distance and thresholds.
function prepare(d){const edges=[];for(let i=0;i<64;i++){if(i%8<7)edges.push(d.lum[i+1]-d.lum[i]);if(i<56)edges.push(d.lum[i+8]-d.lum[i]);}return {ratio:d.ratio,cells:d.cells,edges};}
function comparePrepared(a,b){
 if(Math.abs(Math.log(a.ratio/b.ratio))>.035)return null;
 let rgb=0,edges=0,mismatch=0;
 for(let i=0;i<192;i++)rgb+=Math.abs(a.cells[i]-b.cells[i]);
 if(rgb/192>12)return null;
 for(let i=0;i<a.edges.length;i++){const x=a.edges[i],y=b.edges[i];edges+=Math.abs(x-y);if(Math.abs(x)>=12&&Math.abs(y)>=12&&Math.sign(x)!==Math.sign(y)&&++mismatch>2)return null;}
 const color=rgb/192,edge=edges/a.edges.length;
 return edge<=12?{distance:Math.round((color+edge)*100)/100}:null;
}
function compare(a,b){return valid(a)&&valid(b)?comparePrepared(prepare(a),prepare(b)):null;}
function annotate(images,records,taskId,raw=images){
 const counts=new Map(),rawUrls=new Map(),visibleCounts=new Map(),rows=[],hints=new Map();for(const x of raw){const id=key(x);counts.set(id,(counts.get(id)||0)+1);rawUrls.set(id,url(x));}for(const x of images){const id=key(x);visibleCounts.set(id,(visibleCounts.get(id)||0)+1);}
 for(const x of images){const id=key(x),r=records.get(id);if(rows.length<MAX&&id&&counts.get(id)===1&&visibleCounts.get(id)===1&&rawUrls.get(id)===url(x)&&r?.taskId===taskId&&r.url===url(x)&&/^\d+x\d+:[a-f0-9]{64}$/.test(r.fingerprint||'')&&valid(r.near))rows.push({id,r,prepared:prepare(r.near)});}
 let pairs=0;
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){const a=rows[i],b=rows[j];if(a.r.fingerprint===b.r.fingerprint)continue;const match=comparePrepared(a.prepared,b.prepared);if(!match)continue;pairs++;for(const [v,o] of [[a,b],[b,a]]){const old=hints.get(v.id)||{count:0,best:null};old.count++;if(!old.best||match.distance<old.best.distance)old.best={id:o.id,distance:match.distance};hints.set(v.id,old);}}
 return {pairs,checked:rows.length,images:images.map(x=>{if(hints.has(key(x)))return {...x,_nearPreview:hints.get(key(x))};if(Object.prototype.hasOwnProperty.call(x,"_nearPreview")){const {_nearPreview,...rest}=x;return rest;}return x;})};
}
return {describe,compare,annotate};
});
