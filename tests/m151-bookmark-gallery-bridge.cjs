'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const B=require('../resource/bookmark-gallery-bridge.js');
const targets=[{id:'bookmark-a',title:'站点 A',searchMode:'native'},{id:'bookmark-b',title:'站点 B',searchMode:'google-site'}];
const batches=[{siteId:'bookmark-a',site:'站点 A',items:[
 {title:'图片一',url:'https://a.example/item/1',cover:'https://cdn.example/1.jpg',type:'image',identifier:'a1'},
 {title:'无封面资源',url:'https://a.example/item/2',cover:null,type:'document'}
]}];
function fixture(){const data={};const storage={async get(k){return {[k]:data[k]};},async set(v){Object.assign(data,v);}};const locks={async request(_k,fn){return fn();}};return {data,storage,locks};}
test('only selected bookmark targets enter gallery and only validated cover URLs become previews',async()=>{
 const out=await B.build({taskId:'11111111-1111-4111-8111-111111111111',query:'red house',createdAt:100,targets,batches,errors:[],cryptoProvider:webcrypto});
 assert.equal(out.galleryImages,1);assert.equal(out.resourceCount,2);assert.equal(out.missing.length,1);
 assert.equal(out.uncollectedFallback[0],'bookmark-b');assert.equal(out.task.images[0].engineId,'bookmark-a');
 assert.equal(out.task.images[0].url,'https://cdn.example/1.jpg');assert.equal(out.task.images[0].sourcePage,'https://a.example/item/1');
 assert.equal(out.task.images[0].originalVerified,false);assert.equal(out.task.images[0].originalBytesVerified,false);assert.equal(out.task.images[0].assetId,'');
 assert.equal(out.complete,false);
});
test('same task and same result payload generate stable result identities',async()=>{
 const args={taskId:'11111111-1111-4111-8111-111111111111',query:'red house',createdAt:100,targets,batches,cryptoProvider:webcrypto};
 const a=await B.build(args),b=await B.build(args);assert.equal(a.task.images[0].resultId,b.task.images[0].resultId);
});
test('unsafe, cross-scheme or invalid result links are omitted rather than promoted',async()=>{
 const out=await B.build({taskId:'11111111-1111-4111-8111-111111111111',query:'q',createdAt:100,targets:[targets[0]],batches:[{siteId:'bookmark-a',site:'A',items:[
  {title:'bad source',url:'javascript:alert(1)',cover:'https://cdn.example/a.jpg'},
  {title:'bad cover',url:'https://a.example/1',cover:'data:image/png;base64,AA=='},
  {title:'valid',url:'https://a.example/2',cover:'https://cdn.example/b.jpg'}
 ]}],cryptoProvider:webcrypto});
 assert.equal(out.galleryImages,1);assert.equal(out.task.images[0].title,'valid');
});
test('gallery storage is append-only, idempotent and refuses same-task payload conflicts',async()=>{
 const f=fixture(),built=await B.build({taskId:'11111111-1111-4111-8111-111111111111',query:'q',createdAt:100,targets:[targets[0]],batches,cryptoProvider:webcrypto});
 const first=await B.persist(f.storage,f.locks,built.task);assert.equal(first.created,true);
 const second=await B.persist(f.storage,f.locks,built.task);assert.equal(second.created,false);
 const changed={...built.task,images:built.task.images.map(x=>({...x,title:'changed'}))};
 await assert.rejects(()=>B.persist(f.storage,f.locks,changed),/BOOKMARK_GALLERY_IDENTITY_CONFLICT|BOOKMARK_GALLERY_RESULT_CONFLICT/);
});
test('gallery retry appends new result cards without erasing prior verification evidence',async()=>{
 const f=fixture(),taskId='11111111-1111-4111-8111-111111111111';
 const first=await B.build({taskId,query:'q',createdAt:100,targets:[targets[0]],batches:[{siteId:'bookmark-a',site:'A',items:[batches[0].items[0]]}],cryptoProvider:webcrypto});
 await B.persist(f.storage,f.locks,first.task);
 const key='galleryTask:'+taskId;f.data[key].images[0]={...f.data[key].images[0],originalVerified:true,originalBytesVerified:true,originalSha256:'a'.repeat(64),assetId:'asset:sha256:'+'a'.repeat(64)};
 const second=await B.build({taskId,query:'q',createdAt:100,targets:[targets[0]],batches:[{siteId:'bookmark-a',site:'A',items:[batches[0].items[0],{title:'第二张',url:'https://a.example/item/3',cover:'https://cdn.example/3.jpg',type:'image',identifier:'a3'}]}],cryptoProvider:webcrypto});
 const saved=await B.persist(f.storage,f.locks,second.task);
 assert.equal(saved.task.images.length,2);assert.equal(saved.task.images[0].originalVerified,true);assert.equal(saved.task.images[0].originalBytesVerified,true);
 assert.equal(saved.task.images[1].originalBytesVerified,false);
});
test('storage readback failure cannot claim a gallery was saved',async()=>{
 const f=fixture();f.storage.set=async()=>{};
 const built=await B.build({taskId:'11111111-1111-4111-8111-111111111111',query:'q',createdAt:100,targets:[targets[0]],batches,cryptoProvider:webcrypto});
 await assert.rejects(()=>B.persist(f.storage,f.locks,built.task),/BOOKMARK_GALLERY_READBACK_FAILED/);
});
console.log('M151 bookmark gallery bridge tests registered');
