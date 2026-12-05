'use strict';
const A=require('node:assert/strict');
const P=require('../selected-image-preparer');
const png=(size=1024)=>{const bytes=new Uint8Array(size);bytes.set([137,80,78,71,13,10,26,10]);return new Blob([bytes],{type:'image/png'});};
const dataUrl=async blob=>blob.type==='image/jpeg'?'data:image/jpeg;base64,AA==':'data:image/png;base64,AA==';
const canvas=class{constructor(width,height){this.width=width;this.height=height;}getContext(){return {fillRect(){},drawImage(){}};}async convertToBlob({type}){return new Blob([new Uint8Array(128)],{type});}};
async function inlineSmall(){
 let closed=0;const source=png(2048);
 const result=await P.prepareInline('data:image/png;base64,AA==',{
  fetch:async()=>({blob:async()=>source}),createImageBitmap:async()=>({width:1920,height:1080,close(){closed++;}}),toDataUrl:dataUrl
 });
 A.equal(result.normalized,false);A.equal(result.dimensionsVerified,true);
 A.equal(result.sourceWidth,1920);A.equal(result.sourceHeight,1080);
 A.equal(result.uploadWidth,1920);A.equal(result.uploadHeight,1080);
 A.equal(result.sourceBytes,2048);A.equal(result.uploadBytes,2048);A.equal(result.size,2048);
 A.equal(closed,1);
}
async function inlineResized(){
 let closed=0;const source=png(P.SEARCH_INLINE_BYTES+1);
 const result=await P.prepareInline('data:image/png;base64,AA==',{
  fetch:async()=>({blob:async()=>source}),createImageBitmap:async()=>({width:4000,height:3000,close(){closed++;}}),
  OffscreenCanvas:canvas,toDataUrl:dataUrl
 });
 A.equal(result.normalized,true);A.equal(result.dimensionsVerified,true);
 A.equal(result.sourceWidth,4000);A.equal(result.sourceHeight,3000);
 A.equal(result.uploadWidth,2048);A.equal(result.uploadHeight,1536);
 A.equal(result.sourceBytes,P.SEARCH_INLINE_BYTES+1);A.equal(result.uploadBytes,128);
 A.equal(result.mime,'image/jpeg');A.equal(closed,1);
}
async function remoteSmall(){
 let closed=0;const source=png(4096);
 const response={ok:true,headers:{get:key=>key==='content-length'?String(source.size):key==='content-type'?'image/png':null},body:null,blob:async()=>source};
 const result=await P.prepare('https://images.example/preview.png',{
  permissionContains:async origins=>origins[0]==='https://images.example/*',fetch:async()=>response,
  createImageBitmap:async()=>({width:1600,height:900,close(){closed++;}}),toDataUrl:dataUrl,
  setTimeout:()=>1,clearTimeout:()=>{}
 });
 A.equal(result.dimensionsVerified,true);A.equal(result.sourceMime,'image/png');
 A.equal(result.sourceWidth,1600);A.equal(result.sourceHeight,900);
 A.equal(result.uploadWidth,1600);A.equal(result.uploadHeight,900);
 A.equal(result.sourceBytes,4096);A.equal(result.uploadBytes,4096);A.equal(closed,1);
}
async function rejectOversizeDecode(){
 const source=png(1024);
 await A.rejects(P.prepareInline('data:image/png;base64,AA==',{
  fetch:async()=>({blob:async()=>source}),createImageBitmap:async()=>({width:10000,height:10000,close(){}}),toDataUrl:dataUrl
 }),/SELECTED_IMAGE_DECODE_TOO_LARGE/);
}
async function rejectMissingDecoder(){
 const source=png(1024);
 await A.rejects(P.prepareInline('data:image/png;base64,AA==',{
  fetch:async()=>({blob:async()=>source}),toDataUrl:dataUrl
 }),/SELECTED_IMAGE_DIMENSIONS_UNAVAILABLE/);
}
(async()=>{
 await inlineSmall();console.log('PASS inline small image records source and upload dimensions');
 await inlineResized();console.log('PASS normalized image records original and upload-copy dimensions');
 await remoteSmall();console.log('PASS remote preview records source and upload dimensions');
 await rejectOversizeDecode();console.log('PASS decompression-size guard applies before unnormalized upload');
 await rejectMissingDecoder();console.log('PASS missing pixel decoder fails closed without fabricated dimensions');
 console.log('TOTAL 5 PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
