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
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),n=b.length;
 const ascii=(i,t)=>i>=0&&i+t.length<=n&&[...t].every((v,j)=>b[i+j]===v.charCodeAt(0));
 const be16=i=>i>=0&&i+2<=n?b[i]*256+b[i+1]:0;
 const le16=i=>i>=0&&i+2<=n?b[i]+b[i+1]*256:0;
 const be32=i=>i>=0&&i+4<=n?b[i]*16777216+b[i+1]*65536+b[i+2]*256+b[i+3]:0;
 const le32=i=>i>=0&&i+4<=n?b[i]+b[i+1]*256+b[i+2]*65536+b[i+3]*16777216:0;
 const le32s=i=>{const v=le32(i);return v>0x7fffffff?v-0x100000000:v;};
 const dims=(w,h)=>Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&w>0&&h>0&&w<=0x7fffffff&&h<=0x7fffffff?[w,h]:null;
 const le24=i=>b[i]+b[i+1]*256+b[i+2]*65536;
 if(n>=24&&b[0]===137&&ascii(1,'PNG')&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10&&be32(8)===13&&ascii(12,'IHDR'))return dims(be32(16),be32(20));
 if(n>=10&&(ascii(0,'GIF87a')||ascii(0,'GIF89a')))return dims(le16(6),le16(8));
 if(n>=30&&ascii(0,'RIFF')&&ascii(8,'WEBP')){
  if(ascii(12,'VP8X')&&le24(16)>=10)return dims(1+le24(24),1+le24(27));
  if(ascii(12,'VP8L')&&b[20]===47)return dims(1+b[21]+((b[22]&63)<<8),1+(b[22]>>6)+(b[23]<<2)+((b[24]&15)<<10));
  if(ascii(12,'VP8 ')&&b[23]===157&&b[24]===1&&b[25]===42)return dims(le16(26)&16383,le16(28)&16383);
 }
 // BMP: parse DIB dimensions and prove the uncompressed pixel span fits before decode.
 if(n>=26&&b[0]===66&&b[1]===77){
  const fileSize=le32(2),pixelOffset=le32(10),dibSize=le32(14);
  if(fileSize&&(fileSize>n||fileSize<pixelOffset))return null;
  if(dibSize===12){
   const w=le16(18),h=le16(20),planes=le16(22),bits=le16(24);
   if(planes!==1||![1,4,8,24].includes(bits)||pixelOffset<26||pixelOffset>n)return null;
   const required=Math.ceil(w*bits/16)*2*h;
   return Number.isSafeInteger(required)&&required>0&&pixelOffset+required<=n&&(!fileSize||pixelOffset+required<=fileSize)?dims(w,h):null;
  }
  if(dibSize<40||dibSize>124||14+dibSize>n)return null;
  const w=le32s(18),rawHeight=le32s(22),planes=le16(26),bits=le16(28),compression=le32(30);
  if(w<=0||!rawHeight||rawHeight===-2147483648||planes!==1||![0,1,2,3,4,5,6].includes(compression))return null;
  if(compression===1&&bits!==8||compression===2&&bits!==4||[3,6].includes(compression)&&![16,32].includes(bits)||[4,5].includes(compression)&&bits!==0)return null;
  if(![4,5].includes(compression)&&![1,4,8,16,24,32].includes(bits))return null;
  const h=Math.abs(rawHeight),maskBytes=dibSize===40?(compression===3?12:compression===6?16:0):0;
  if(pixelOffset<14+dibSize+maskBytes||pixelOffset>n)return null;
  if([1,2,4,5].includes(compression))return pixelOffset<n&&(!fileSize||pixelOffset<fileSize)?dims(w,h):null;
  const rowBytes=Math.ceil(w*bits/32)*4,required=rowBytes*h;
  if(!Number.isSafeInteger(required)||required<1||pixelOffset+required>n||fileSize&&pixelOffset+required>fileSize)return null;
  return dims(w,h);
 }
 // AVIF/AVIS: read the primary item's ispe property, not an arbitrary thumbnail.
 if(n>=16&&ascii(4,'ftyp')){
  const readBox=(offset,limit)=>{
   if(offset<0||offset+8>limit)return null;
   let size=be32(offset),header=8;
   if(size===1){if(offset+16>limit)return null;const hi=be32(offset+8),lo=be32(offset+12);size=hi*4294967296+lo;header=16;}
   else if(size===0)size=limit-offset;
   if(!Number.isSafeInteger(size)||size<header||offset+size>limit)return null;
   return {type:String.fromCharCode(b[offset+4],b[offset+5],b[offset+6],b[offset+7]),payload:offset+header,end:offset+size,size};
  };
  const boxes=(from,to)=>{const out=[];let pos=from;while(pos<to){const box=readBox(pos,to);if(!box)return null;out.push(box);pos=box.end;}return pos===to?out:null;};
  const ftyp=readBox(0,n);
  if(ftyp?.type==='ftyp'&&ftyp.size>=16){
   const brand=String.fromCharCode(b[ftyp.payload],b[ftyp.payload+1],b[ftyp.payload+2],b[ftyp.payload+3]);
   let compatible=brand==='avif'||brand==='avis';
   for(let i=ftyp.payload+8;i+4<=ftyp.end;i+=4){const v=String.fromCharCode(b[i],b[i+1],b[i+2],b[i+3]);if(v==='avif'||v==='avis')compatible=true;}
   if(compatible){
    const top=boxes(ftyp.end,n);if(!top)return null;
    const meta=top.find(x=>x.type==='meta');
    if(meta&&meta.payload+4<=meta.end){
     const mc=boxes(meta.payload+4,meta.end);if(!mc)return null;
     const pitm=mc.find(x=>x.type==='pitm'),iprp=mc.find(x=>x.type==='iprp');
     if(pitm&&iprp){
      const version=b[pitm.payload],idBytes=version===0?2:version===1?4:0;
      if(!idBytes||pitm.payload+4+idBytes>pitm.end)return null;
      const primary=idBytes===2?be16(pitm.payload+4):be32(pitm.payload+4);
      const pc=boxes(iprp.payload,iprp.end);if(!pc)return null;
      const ipco=pc.find(x=>x.type==='ipco'),ipmas=pc.filter(x=>x.type==='ipma');
      if(primary&&ipco&&ipmas.length){
       const props=boxes(ipco.payload,ipco.end);if(!props)return null;
       const primaryIndexes=new Set();
       for(const ipma of ipmas){
        if(ipma.payload+8>ipma.end)continue;
        const ver=b[ipma.payload],flags=b[ipma.payload+1]*65536+b[ipma.payload+2]*256+b[ipma.payload+3],wide=!!(flags&1),count=be32(ipma.payload+4);
        if(ver>1||count>4096)continue;
        let pos=ipma.payload+8;
        for(let entry=0;entry<count;entry++){
         const idWidth=ver===0?2:4;if(pos+idWidth+1>ipma.end)break;
         const itemId=idWidth===2?be16(pos):be32(pos);pos+=idWidth;
         const associations=b[pos++],step=wide?2:1;
         for(let j=0;j<associations;j++){
          if(pos+step>ipma.end){pos=ipma.end+1;break;}
          const raw=wide?be16(pos):b[pos];pos+=step;
          if(itemId===primary)primaryIndexes.add(raw&(wide?0x7fff:0x7f));
         }
         if(pos>ipma.end)break;
        }
       }
       const matches=[];
       for(let i=0;i<props.length;i++)if(props[i].type==='ispe'&&primaryIndexes.has(i+1)){
        const p=props[i];if(p.payload+12>p.end)continue;
        const size=dims(be32(p.payload+4),be32(p.payload+8));if(size)matches.push(size);
       }
       if(matches.length===1)return matches[0];
      }
     }
    }
   }
  }
 }
 // Classic TIFF: first IFD, one SHORT/LONG width and height. BigTIFF fails closed.
 if(n>=8&&(ascii(0,'II')||ascii(0,'MM'))){
  const little=ascii(0,'II'),r16=i=>little?le16(i):be16(i),r32=i=>little?le32(i):be32(i);
  if(r16(2)!==42)return null;
  const ifd=r32(4);if(ifd<8||ifd+2>n)return null;
  const count=r16(ifd);if(count>1024||ifd+2+count*12+4>n)return null;
  let width=0,height=0;
  for(let i=0;i<count;i++){
   const pos=ifd+2+i*12,tag=r16(pos),type=r16(pos+2),items=r32(pos+4);
   if((tag===256||tag===257)&&items===1&&(type===3||type===4)){
    const value=type===3?r16(pos+8):r32(pos+8);
    if(tag===256){if(width&&width!==value)return null;width=value;}
    else{if(height&&height!==value)return null;height=value;}
   }
  }
  if(width&&height)return dims(width,height);
 }
 if(n>=4&&b[0]===255&&b[1]===216){
  let i=2;const sof=new Set([192,193,194,195,197,198,199,201,202,203,205,206,207]);
  while(i<n){if(b[i++]!==255)return null;while(i<n&&b[i]===255)i++;const m=b[i++];if(m===217||m===218||i+2>n)return null;const length=be16(i);if(length<2||i+length>n)return null;if(sof.has(m))return length>=8?dims(be16(i+5),be16(i+3)):null;i+=length;}
 }
 return null;
}
function rasterMime(bytes){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),n=b.length;
 const ascii=(i,t)=>i>=0&&i+t.length<=n&&[...t].every((v,j)=>b[i+j]===v.charCodeAt(0));
 if(n>=8&&b[0]===137&&ascii(1,'PNG')&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10)return 'image/png';
 if(n>=2&&b[0]===255&&b[1]===216)return 'image/jpeg';
 if(n>=6&&(ascii(0,'GIF87a')||ascii(0,'GIF89a')))return 'image/gif';
 if(n>=12&&ascii(0,'RIFF')&&ascii(8,'WEBP'))return 'image/webp';
 if(n>=2&&b[0]===66&&b[1]===77)return 'image/bmp';
 if(n>=8&&(ascii(0,'II')&&b[2]===42&&b[3]===0||ascii(0,'MM')&&b[2]===0&&b[3]===42))return 'image/tiff';
 if(n>=16&&ascii(4,'ftyp')){
  const brands=[String.fromCharCode(b[8],b[9],b[10],b[11])];
  for(let i=16;i+4<=n;i+=4)brands.push(String.fromCharCode(b[i],b[i+1],b[i+2],b[i+3]));
  if(brands.some(x=>x==='avif'||x==='avis'))return 'image/avif';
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
return {MAX_PIXELS,MAX_SIDE,MAX_BATCH,MAX_RECORDS,validDimensions,rasterSize,rasterMime,fingerprint,plan,view};
});
