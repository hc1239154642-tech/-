/* Session-only exact decoded preview-frame evidence. Never claims original identity. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.JingSouPixelsV3=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const MAX_PIXELS=4000000, MAX_SIDE=4096, MAX_BATCH=12, MAX_RECORDS=240;
const key=x=>String(x?.resultId||x?.url||'');
const url=x=>String(x?.url||x?.originalUrl||'');
function validDimensions(w,h){return Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&w>0&&h>0&&w<=MAX_SIDE&&h<=MAX_SIDE&&w*h<=MAX_PIXELS;}
// Preflight supported raster headers before allocating a full decoded bitmap.
// This is a resource guard, not a complete file validator; the browser still decodes.
function rasterSize(bytes){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);const n=b.length;
 const ascii=(i,t)=>i+t.length<=n&&[...t].every((v,j)=>b[i+j]===v.charCodeAt(0));
 const be16=i=>b[i]*256+b[i+1],le16=i=>b[i]+b[i+1]*256;
 const be32=i=>b[i]*16777216+b[i+1]*65536+b[i+2]*256+b[i+3];
 const le24=i=>b[i]+b[i+1]*256+b[i+2]*65536;
 if(n>=24&&b[0]===137&&ascii(1,'PNG')&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10&&be32(8)===13&&ascii(12,'IHDR'))return [be32(16),be32(20)];
 if(n>=10&&(ascii(0,'GIF87a')||ascii(0,'GIF89a')))return [le16(6),le16(8)];
 if(n>=30&&ascii(0,'RIFF')&&ascii(8,'WEBP')){
  if(ascii(12,'VP8X')&&le24(16)>=10)return [1+le24(24),1+le24(27)];
  if(ascii(12,'VP8L')&&b[20]===47)return [1+b[21]+((b[22]&63)<<8),1+(b[22]>>6)+(b[23]<<2)+((b[24]&15)<<10)];
  if(ascii(12,'VP8 ')&&b[23]===157&&b[24]===1&&b[25]===42)return [le16(26)&16383,le16(28)&16383];
 }
 if(n>=4&&b[0]===255&&b[1]===216){
  let i=2;const sof=new Set([192,193,194,195,197,198,199,201,202,203,205,206,207]);
  while(i<n){if(b[i++]!==255)return null;while(i<n&&b[i]===255)i++;const m=b[i++];if(m===217||m===218||i+2>n)return null;const length=be16(i);if(length<2||i+length>n)return null;if(sof.has(m))return length>=8?[be16(i+5),be16(i+3)]:null;i+=length;}
 }
 return null;
}
async function fingerprint(w,h,rgba,subtle){
 if(!validDimensions(w,h)||!(rgba instanceof Uint8Array||rgba instanceof Uint8ClampedArray)||rgba.length!==w*h*4)throw Error('INVALID_PIXEL_BUFFER');
 const digest=await subtle.digest('SHA-256',rgba);
 return `${w}x${h}:`+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
}
function plan(images,selected,records){
 const all=Array.isArray(images)?images:[],counts=new Map();
 for(const x of all)counts.set(key(x),(counts.get(key(x))||0)+1);
 return all.filter(x=>(!selected?.size||selected.has(key(x)))&&key(x)&&url(x)&&counts.get(key(x))===1&&!records.has(key(x))).slice(0,Math.min(MAX_BATCH,Math.max(0,MAX_RECORDS-records.size))).map(x=>({key:key(x),url:url(x)}));
}
function proven(x,records,taskId){const r=records.get(key(x));return r?.taskId===taskId&&r.url===url(x)&&typeof r.fingerprint==='string'&&/^\d+x\d+:[a-f0-9]{64}$/.test(r.fingerprint)?r.fingerprint:'';}
function view(images,records,taskId,raw=images){
 const all=Array.isArray(images)?images:[],groups=[],index=new Map(),counts=new Map(),rawCounts=new Map(),rawUrls=new Map();let checked=0;
 for(const x of Array.isArray(raw)?raw:[]){const id=key(x);rawCounts.set(id,(rawCounts.get(id)||0)+1);rawUrls.set(id,url(x));}
 for(const x of all)counts.set(key(x),(counts.get(key(x))||0)+1);
 for(const x of all){const id=key(x);const hash=id&&counts.get(id)===1&&rawCounts.get(id)===1&&rawUrls.get(id)===url(x)?proven(x,records,taskId):'';if(hash)checked++;
  if(hash&&index.has(hash))index.get(hash).push(x);else{const g=[x];groups.push(g);if(hash)index.set(hash,g);}}
 return {raw:all.length,unique:groups.length,collapsed:all.length-groups.length,checked,images:groups.map(g=>g.length===1?g[0]:({...g[0],_pixelFold:true,_sameSourceCount:g.length,_sameSourceEngines:new Set(g.map(x=>x.engineId).filter(Boolean)).size,_sameSourceResultIds:g.map(key)}))};
}
return {MAX_PIXELS,MAX_SIDE,MAX_BATCH,MAX_RECORDS,validDimensions,rasterSize,fingerprint,plan,view};
});
