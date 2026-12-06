'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const U=require('../selected-image-preparer.js');
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
const createImageBitmap=async()=>({width:1,height:1,close(){}});
const toDataUrl=async blob=>'data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');
(async()=>{
 for(const type of ['image/png','image/x-png','application/octet-stream','']){
  const result=await U.prepareInline('data:'+type+';base64,'+png,{toDataUrl,createImageBitmap});A.equal(result.sourceMime,'image/png');A.equal(result.dataUrl,'data:image/png;base64,'+png);
 }
 await A.rejects(U.prepareInline('data:application/octet-stream;base64,SGVsbG8=',{toDataUrl}),/签名无效/);
 const p=fs.readFileSync('popup.js','utf8'),html=fs.readFileSync('popup.html','utf8'),g=fs.readFileSync('gallery.js','utf8'),b=fs.readFileSync('background.js','utf8'),batch=fs.readFileSync('batch.js','utf8');
 A.ok(html.indexOf('src="selected-image-preparer.js"')<html.indexOf('src="popup.js"'));
 A.match(p,/return JingSouSelectedImageUpload.prepareInline/);
 A.match(p,/state.imageInputRevision!==0\|\|state.loadingImage\|\|state.dataUrl/);
 A.match(p,/一次最多30张图片/);
 A.match(p,/const files=\[\.\.\.event.target.files\];event.target.value=""/);
 A.match(g,/galleryStorageEpoch\+\+/);
 A.match(g,/syncEpoch===galleryStorageEpoch&&fresh\[key\]/);
 A.match(g,/chosen.confirmed\?chosen.url:image.url\|\|chosen.url/);
 A.match(g,/sourceImage:upload,keepTabs:/);
 A.match(g,/type:"batchSearch",engines:builtins,items/);
 A.match(b,/GALLERY_REFERENCE_WRITE_NOT_CONFIRMED/);
 A.match(b,/saved.sourceImage!==snapshot.sourceImage/);
 A.match(b,/items.length>30/);
 A.match(b,/sourceImage:row.sourceImage,rotationInfo:/);
 A.match(batch,/type:"openBatchItemGallery"/);
 // Run the actual snapshot gate with a fake committed row; no host/network.
 const start=b.indexOf('async function openBatchItemGallery('),end=b.indexOf('\nasync function batchSearch(',start);A.ok(start>=0&&end>start);
 const row={index:0,fileName:'a.png',sourceImage:'data:image/png;base64,'+png,images:[],engineStatuses:{a:{status:'searching'}}};
 const task={taskId:'batch-task-00000000000001',createdAt:1,kind:'image',title:'batch',results:[row]};
 let opened=null;
 const ctx=vm.createContext({URL,structuredClone,crypto:{randomUUID:()=> 'new-gallery-00000000000001'},chrome:{runtime:{id:'id',getURL:s=>'chrome-extension://id/'+s}},JingsouTaskDB:{get:async()=>task},publishLegacyGallery:async x=>{opened=x;}});
 vm.runInContext(b.slice(start,end),ctx);
 const msg={taskId:task.taskId,createdAt:1,index:0},sender={id:'id',url:'chrome-extension://id/batch.html?task='+task.taskId};
 await ctx.openBatchItemGallery(msg,sender);A.equal(opened.sourceImage,row.sourceImage);A.notEqual(opened.taskId,task.taskId);A.equal(opened.engineStatuses.a.status,'interrupted');A.equal(row.engineStatuses.a.status,'searching');
 await A.rejects(ctx.openBatchItemGallery({...msg,createdAt:2},sender),/身份无效/);
 await A.rejects(ctx.openBatchItemGallery(msg,{...sender,url:'chrome-extension://id/gallery.html?task='+task.taskId}),/调用来源无效/);
 // Exercise actual batch launch: exact persisted reference order and tab
 // confirmation must precede dispatch, even when a storage write is lost.
 const bstart=b.indexOf('async function batchSearch('),bend=b.indexOf('async function batchKeywordSearch(',bstart);
 let disk,mode='ok',tabs=0,runs=0,paused=0;
 const bctx=vm.createContext({recoveryStartup:Promise.resolve(),filterNewSearchEngines:async e=>e,isCustomReverseEngine:()=>false,crypto:{randomUUID:()=> 'batch-new-00000000000001'},safeRotationMetrics:()=>null,saveBatchTask:async t=>{disk=structuredClone(t);if(mode==='lost')disk.results[1].sourceImage='wrong';},JingsouTaskDB:{get:async()=>disk},saveSearchHistory:async()=>true,chrome:{runtime:{getURL:p=>'chrome-extension://id/'+p},tabs:{create:async()=>{tabs++;return mode==='tabfail'?{}:{id:17};}}},mutateBatchTask:async(id,f)=>{f(disk);paused++;},processBatchTask:async()=>{runs++;},console});
 vm.runInContext(b.slice(bstart,bend),bctx);
 const items=[{fileName:'first.png',dataUrl:row.sourceImage},{fileName:'second.png',dataUrl:row.sourceImage}];
 mode='lost';await A.rejects(bctx.batchSearch([{id:'google-lens'}],items),/BATCH_REFERENCE_WRITE_NOT_CONFIRMED/);A.equal(tabs,0);A.equal(runs,0);
 mode='tabfail';await A.rejects(bctx.batchSearch([{id:'google-lens'}],items),/BATCH_GALLERY_OPEN_NOT_CONFIRMED/);A.equal(disk.status,'paused');A.equal(paused,1);A.equal(runs,0);
 mode='ok';const launched=await bctx.batchSearch([{id:'google-lens'}],items);A.equal(launched.opened,true);A.equal(runs,1);A.equal(disk.results[1].fileName,'second.png');
 console.log('PASS local file MIME normalization, upload entry, gallery readback, selected re-search, batch snapshot identity and durable launch fault injection');
})().catch(e=>{console.error(e);process.exitCode=1;});
