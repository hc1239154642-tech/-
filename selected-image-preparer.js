/* JingSou RC6.1 hotfix: bounded selected-image fetch, real format checks,
 * upload-only resizing. Original URLs/pixels remain untouched for download.
 * All network access requires a user-granted image-host permission first.
 */
(function(root,factory){
 const api=factory();
 if(root)root.JingSouSelectedImageUpload=api;
 if(typeof module==="object"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const MiB=1024*1024;
const SEARCH_INLINE_BYTES=5*MiB,MAX_SOURCE_BYTES=40*MiB;
const MAX_DECODED_PIXELS=70000000,MAX_EDGE=2048;
const MIME=new Set(["image/png","image/jpeg","image/webp","image/gif","image/bmp","image/avif"]);
function imageKind(bytes){
 const b=bytes;
 if(b.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v))return "image/png";
 if(b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255)return "image/jpeg";
 if(b.length>=6&&String.fromCharCode(...b.slice(0,6)).match(/^GIF8[79]a$/))return "image/gif";
 if(b.length>=12&&String.fromCharCode(...b.slice(0,4))==="RIFF"&&
    String.fromCharCode(...b.slice(8,12))==="WEBP")return "image/webp";
 if(b.length>=2&&b[0]===66&&b[1]===77)return "image/bmp";
 if(b.length>=12&&String.fromCharCode(...b.slice(4,8))==="ftyp"&&
    /avif|avis/.test(String.fromCharCode(...b.slice(8,16))))return "image/avif";
 return "";
}
async function boundedBlob(response,signal){
 const reported=Number(response.headers.get("content-length")||0);
 if(reported>MAX_SOURCE_BYTES)throw Error("SELECTED_IMAGE_SOURCE_TOO_LARGE: 原文件大于 40MiB，请选择预览图重新识图");
 const mime=(response.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
 if(!MIME.has(mime))throw Error("SELECTED_IMAGE_NOT_SUPPORTED: 来源未返回支持的图片格式");
 let blob;
 if(response.body?.getReader){
   const reader=response.body.getReader(),chunks=[];let total=0;
   try{
     for(;;){
       const {done,value}=await reader.read();
       if(done)break;
       if(signal?.aborted)throw Error("SELECTED_IMAGE_FETCH_TIMEOUT");
       total+=value?.byteLength||0;
       if(total>MAX_SOURCE_BYTES)throw Error("SELECTED_IMAGE_SOURCE_TOO_LARGE: 图片下载超过 40MiB 安全上限");
       if(value?.byteLength)chunks.push(value);
     }
   }finally{await reader.cancel().catch(()=>{});}
   blob=new Blob(chunks,{type:mime});
 }else{
   blob=await response.blob();
 }
 if(!blob?.size)throw Error("SELECTED_IMAGE_EMPTY: 图片源未返回文件内容");
 if(blob.size>MAX_SOURCE_BYTES)throw Error("SELECTED_IMAGE_SOURCE_TOO_LARGE: 图片下载超过 40MiB 安全上限");
 const kind=imageKind(new Uint8Array(await blob.slice(0,20).arrayBuffer()));
 if(!kind)throw Error("SELECTED_IMAGE_INVALID_FORMAT: 图片响应内容并非有效的 PNG/JPG/WebP/GIF/BMP/AVIF 文件");
 // A mislabeled or transformed CDN response is never silently trusted.
 if(kind!==mime)throw Error("SELECTED_IMAGE_MIME_MISMATCH: 响应文件格式与 Content-Type 不一致");
 return {blob,mime:kind};
}
function u16le(bytes,at){return bytes[at]|(bytes[at+1]<<8);}
function u32le(bytes,at){return (bytes[at]|(bytes[at+1]<<8)|(bytes[at+2]<<16)|(bytes[at+3]<<24))>>>0;}
function u32be(bytes,at){return ((bytes[at]<<24)|(bytes[at+1]<<16)|(bytes[at+2]<<8)|bytes[at+3])>>>0;}
function jpegDimensions(bytes){
 const sof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
 let at=2;
 while(at+4<=bytes.length){
  if(bytes[at]!==0xff){at++;continue;}
  while(at<bytes.length&&bytes[at]===0xff)at++;
  const marker=bytes[at++];
  if(marker===0xd8||marker===0xd9||marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
  if(marker===0xda)break;
  if(at+2>bytes.length)break;
  const length=(bytes[at]<<8)|bytes[at+1];
  if(length<2||at+length>bytes.length)break;
  if(sof.has(marker)&&length>=7)
   return {width:(bytes[at+5]<<8)|bytes[at+6],height:(bytes[at+3]<<8)|bytes[at+4]};
  at+=length;
 }
 return null;
}
function parsedImageDimensions(bytes,kind){
 if(kind==="image/png"&&bytes.length>=24)return {width:u32be(bytes,16),height:u32be(bytes,20)};
 if(kind==="image/gif"&&bytes.length>=10)return {width:u16le(bytes,6),height:u16le(bytes,8)};
 if(kind==="image/bmp"&&bytes.length>=26){
  const dib=u32le(bytes,14);
  if(dib>=40)return {width:Math.abs((bytes[18]|(bytes[19]<<8)|(bytes[20]<<16)|(bytes[21]<<24))),height:Math.abs((bytes[22]|(bytes[23]<<8)|(bytes[24]<<16)|(bytes[25]<<24)))};
  if(dib===12)return {width:u16le(bytes,18),height:u16le(bytes,20)};
 }
 if(kind==="image/jpeg")return jpegDimensions(bytes);
 if(kind==="image/webp"&&bytes.length>=25){
  const chunk=String.fromCharCode(...bytes.slice(12,16));
  if(chunk==="VP8X"&&bytes.length>=30)
   return {width:1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16),height:1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16)};
  if(chunk==="VP8 "&&bytes.length>=30&&bytes[23]===0x9d&&bytes[24]===0x01&&bytes[25]===0x2a)
   return {width:((bytes[26]|(bytes[27]<<8))&0x3fff),height:((bytes[28]|(bytes[29]<<8))&0x3fff)};
  if(chunk==="VP8L"&&bytes.length>=25&&bytes[20]===0x2f)
   return {width:1+((bytes[22]&0x3f)<<8|bytes[21]),height:1+((bytes[22]&0xc0)>>6|(bytes[23]<<2)|((bytes[24]&0x0f)<<10))};
 }
 return null;
}
async function preflightDimensions(source,kind="") {
 const head=new Uint8Array(await source.slice(0,Math.min(source.size,1024*1024)).arrayBuffer());
 const detected=kind||imageKind(head);
 const parsed=parsedImageDimensions(head,detected);
 if(parsed){
  const {width,height}=parsed;
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1)
   throw Error("SELECTED_IMAGE_DIMENSIONS_UNAVAILABLE: 图片头部未包含有效像素尺寸");
  if(width*height>MAX_DECODED_PIXELS)
   throw Error("SELECTED_IMAGE_DECODE_TOO_LARGE: 原图像素总量超出安全范围，请选择预览图");
 }
}
async function inspectDimensions(source,opts={},kind="") {
 await preflightDimensions(source,kind);
 const decode=opts.createImageBitmap||globalThis.createImageBitmap;
 if(typeof decode!=="function")
  throw Error("SELECTED_IMAGE_DIMENSIONS_UNAVAILABLE: 当前浏览器无法核验图片像素尺寸");
 let bitmap;
 try{
  bitmap=await decode(source);
  const width=Number(bitmap?.width),height=Number(bitmap?.height);
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1)
   throw Error("SELECTED_IMAGE_DIMENSIONS_UNAVAILABLE: 浏览器未返回有效图片像素尺寸");
  if(width*height>MAX_DECODED_PIXELS)
   throw Error("SELECTED_IMAGE_DECODE_TOO_LARGE: 原图解码尺寸超出安全范围，请选择预览图");
  return {width,height};
 }catch(error){
  if(/^SELECTED_IMAGE_/.test(String(error?.message||"")))throw error;
  throw Error("SELECTED_IMAGE_DECODE_FAILED: 浏览器无法读取图片像素尺寸，请换用预览图");
 }finally{try{bitmap?.close?.();}catch{}}
}
async function uploadCopy(source,opts){
 await preflightDimensions(source);
 const decode=opts.createImageBitmap||globalThis.createImageBitmap;
 const Canvas=opts.OffscreenCanvas||globalThis.OffscreenCanvas;
 if(typeof decode!=="function"||typeof Canvas!=="function")
   throw Error("SELECTED_IMAGE_RESIZE_UNAVAILABLE: 当前浏览器无法生成识图压缩副本，请尝试较小预览图");
 let bitmap;
 try{
   bitmap=await decode(source);
   const width=Number(bitmap?.width),height=Number(bitmap?.height);
   if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>MAX_DECODED_PIXELS)
     throw Error("SELECTED_IMAGE_DECODE_TOO_LARGE: 原图解码尺寸超出安全范围，请选择预览图");
   const scale=Math.min(1,MAX_EDGE/Math.max(width,height));
   for(const factor of [1,0.78,0.60,0.44]){
     const w=Math.max(1,Math.round(width*scale*factor));
     const h=Math.max(1,Math.round(height*scale*factor));
     const canvas=new Canvas(w,h),ctx=canvas.getContext("2d");
     if(!ctx)throw Error("SELECTED_IMAGE_RESIZE_UNAVAILABLE: 浏览器图像绘制不可用");
     ctx.fillStyle="#ffffff";ctx.fillRect(0,0,w,h);
     ctx.drawImage(bitmap,0,0,w,h);
     const blob=await canvas.convertToBlob({type:"image/jpeg",quality:factor===1?0.84:0.72});
     if(blob?.size>0&&blob.size<=SEARCH_INLINE_BYTES)
       return {blob,width:w,height:h,sourceWidth:width,sourceHeight:height};
   }
   throw Error("SELECTED_IMAGE_RESIZE_FAILED: 无法将原图制成安全的识图副本");
 }catch(error){
   if(/^SELECTED_IMAGE_/.test(String(error?.message)))throw error;
   throw Error("SELECTED_IMAGE_DECODE_FAILED: 浏览器无法解码该图片，请换用预览图");
 }finally{try{bitmap?.close?.();}catch{}}
}
async function prepare(rawUrl,opts={}){
 let url;
 try{url=new URL(rawUrl)}catch{throw Error("SELECTED_IMAGE_URL_INVALID: 所选图片没有有效网络地址")}
 if(!["http:","https:"].includes(url.protocol)||url.username||url.password)
   throw Error("SELECTED_IMAGE_URL_INVALID: 只能读取 HTTP(S) 图片地址");
 const permit=opts.permissionContains||((origins)=>chrome.permissions.contains({origins}));
 if(!await permit([url.origin+"/*"]))
   throw Error("SELECTED_IMAGE_PERMISSION_REQUIRED: 尚未授权读取该图片来源网站");
 const controller=new AbortController();
 const timeout=(opts.setTimeout||globalThis.setTimeout)(()=>controller.abort(),30000);
 let response;
 try{
   const fetcher=opts.fetch||globalThis.fetch;
   response=await fetcher(url.href,{credentials:"omit",redirect:"follow",
     cache:"no-store",signal:controller.signal});
   if(!response.ok)throw Error("SELECTED_IMAGE_HTTP_"+Number(response.status)+": 图片源网站拒绝读取");
   const {blob,mime}=await boundedBlob(response,controller.signal);
   const normalize=blob.size>SEARCH_INLINE_BYTES||mime==="image/avif"||mime==="image/bmp";
   const converted=normalize?await uploadCopy(blob,opts):await (async()=>{const d=await inspectDimensions(blob,opts,mime);return {blob,width:d.width,height:d.height,sourceWidth:d.width,sourceHeight:d.height};})();
   const toDataUrl=opts.toDataUrl||globalThis.blobToDataUrl;
   const dataUrl=await toDataUrl(converted.blob);
   if(!/^data:image\/(?:jpeg|png|webp|gif|bmp);base64,/i.test(dataUrl))
     throw Error("SELECTED_IMAGE_ENCODING_FAILED: 识图副本编码失败");
   return {dataUrl,size:converted.blob.size,uploadBytes:converted.blob.size,
     mime:converted.blob.type||mime,sourceMime:mime,normalized:normalize,dimensionsVerified:true,
     sourceBytes:blob.size,sourceWidth:converted.sourceWidth,sourceHeight:converted.sourceHeight,
     uploadWidth:converted.width,uploadHeight:converted.height};
 }catch(error){
   if(controller.signal.aborted)throw Error("SELECTED_IMAGE_FETCH_TIMEOUT: 下载所选图片超时");
   if(/^SELECTED_IMAGE_/.test(String(error?.message||"")))throw error;
   throw Error("SELECTED_IMAGE_FETCH_FAILED: 图片源无法读取，可能被防盗链或网络拦截");
 }finally{
   (opts.clearTimeout||globalThis.clearTimeout)(timeout);
   if(!response?.bodyUsed)try{await response?.body?.cancel?.();}catch{}
 }
}
// Local upload, clipboard, and previously saved gallery data URLs use the same
// bounded upload-copy path. Never change source/original download information.
async function prepareInline(dataUrl,opts={}){
 const value=String(dataUrl||"");
 if(!/^data:(?:image\/(?:png|x-png|jpeg|jpg|pjpeg|webp|gif|bmp|x-ms-bmp|avif)|application\/octet-stream)?;base64,/i.test(value))
   throw Error("SELECTED_IMAGE_INVALID_FORMAT: 本地图片格式不支持");
 const comma=value.indexOf(",");
 const payloadLength=value.length-comma-1;
 if(payloadLength<=0)throw Error("SELECTED_IMAGE_EMPTY: 图片内容为空");
 // Base64 upper bound before allocating decoded bytes. 40MiB is an input
 // safety boundary, not a claimed site upload limit.
 if(payloadLength>Math.ceil(MAX_SOURCE_BYTES/3)*4+8)
   throw Error("SELECTED_IMAGE_SOURCE_TOO_LARGE: 原始图片超过 40MiB");
 let source;
 try{source=await (opts.fetch||globalThis.fetch)(value).then(r=>r.blob());}
 catch{throw Error("SELECTED_IMAGE_DECODE_FAILED: 本地图片数据无法读取");}
 if(!source.size)throw Error("SELECTED_IMAGE_EMPTY: 图片内容为空");
 if(source.size>MAX_SOURCE_BYTES)throw Error("SELECTED_IMAGE_SOURCE_TOO_LARGE: 原始图片超过 40MiB");
 const kind=imageKind(new Uint8Array(await source.slice(0,20).arrayBuffer()));
 if(!kind)throw Error("SELECTED_IMAGE_INVALID_FORMAT: 图片文件签名无效");
 // FileReader may report octet-stream or a noncanonical MIME for a valid
 // local image. The actual signature, not the filename/declared MIME, is authoritative.
 source=source.slice(0,source.size,kind);
 const normalize=source.size>SEARCH_INLINE_BYTES||kind==="image/bmp"||kind==="image/avif";
 const converted=normalize?await uploadCopy(source,opts):await (async()=>{const d=await inspectDimensions(source,opts,kind);return {blob:source,width:d.width,height:d.height,sourceWidth:d.width,sourceHeight:d.height};})();
 const encode=opts.toDataUrl||globalThis.blobToDataUrl;
 if(typeof encode!=="function")throw Error("SELECTED_IMAGE_ENCODING_FAILED: 无法编码上传副本");
 const result=await encode(converted.blob);
 if(!/^data:image\/(?:png|jpeg|webp|gif|bmp);base64,/i.test(result))
  throw Error("SELECTED_IMAGE_ENCODING_FAILED: 无法生成上传副本");
 return {dataUrl:result,size:converted.blob.size,uploadBytes:converted.blob.size,
  mime:converted.blob.type||kind,sourceMime:kind,normalized:normalize,dimensionsVerified:true,
  sourceBytes:source.size,sourceWidth:converted.sourceWidth,sourceHeight:converted.sourceHeight,
  uploadWidth:converted.width,uploadHeight:converted.height};
}
return {prepare,prepareInline,imageKind,boundedBlob,uploadCopy,
 SEARCH_INLINE_BYTES,MAX_SOURCE_BYTES,MAX_DECODED_PIXELS};
});
