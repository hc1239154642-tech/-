'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const crypto=require('node:crypto');
const Continuation=require('../search-continuation');
const GalleryQuality=require('../gallery-quality');
const background=fs.readFileSync(require('node:path').join(__dirname,'../background.js'),'utf8');
const continuationSource=fs.readFileSync(require('node:path').join(__dirname,'../search-continuation.js'),'utf8');

function productionAppendEngineImageBatch(){
  const start=background.indexOf('function imageVariants(');
  const end=background.indexOf('// Metadata-only continuation updates',start);
  if(start<0||end<0)throw Error('background provenance helper boundary missing');
  return new Function('JingSouSearchContinuation','crypto',
    background.slice(start,end)+';return appendEngineImageBatch;')(Continuation,crypto);
}
async function storageRoundTrip(image){
  const data=new Map();
  const clone=value=>value===undefined?undefined:structuredClone(value);
  const local={
    get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(key=>[key,clone(data.get(key))])),
    set:async values=>{for(const [key,value] of Object.entries(values))data.set(key,clone(value));}
  };
  const start=background.indexOf('function galleryStorageKey(');
  const end=background.indexOf('function rollbackPendingGallery',start);
  if(start<0||end<0)throw Error('gallery storage helper boundary missing');
  const context=vm.createContext({
    JingSouGalleryQuality:{
      withGalleryStorage:async(_locks,work)=>work(),
      preserveGalleryEvidence:GalleryQuality.preserveGalleryEvidence
    },
    navigator:{locks:{}},
    chrome:{storage:{local}}
  });
  vm.runInContext(background.slice(start,end),context);
  const snapshot={taskId:'google-provenance-task',createdAt:1700000000000,images:[image]};
  await context.writeGalleryTask(snapshot,true);
  const named=await context.readGalleryTask(snapshot.taskId);
  const alias=(await local.get('extractedImages')).extractedImages;
  return {named,alias};
}
async function main(){
  const publisher='https://publisher.example/article/landscape';
  const preview='https://images.example/cdn/landscape.jpg';
  const base={resultId:'google-images:0',engineId:'google-images',url:preview,originalUrl:preview,originalLinkStatus:'preview-only'};
  const missing={...base,sourcePage:'',sourcePages:[],sourcePageStatus:'missing'};
  const found={...base,sourcePage:publisher,sourcePages:[publisher],sourcePageStatus:'found'};

  const mergedForward=Continuation.joinProvenance(missing,found);
  A.equal(mergedForward.sourcePage,publisher);
  A.deepEqual(mergedForward.sourcePages,[publisher]);
  A.equal(mergedForward.sourcePageStatus,'found');

  const mergedReverse=Continuation.joinProvenance(found,missing);
  A.equal(mergedReverse.sourcePage,publisher);
  A.deepEqual(mergedReverse.sourcePages,[publisher]);
  A.equal(mergedReverse.sourcePageStatus,'found');

  const stillMissing=Continuation.joinProvenance(missing,{...missing,resultId:'duplicate'});
  A.equal(stillMissing.sourcePage,'');
  A.deepEqual(stillMissing.sourcePages,[]);
  A.equal(stillMissing.sourcePageStatus,'missing');

  const staleFound=Continuation.joinProvenance({...missing,sourcePageStatus:'found'}, {...missing,sourcePageStatus:undefined});
  A.equal(Object.hasOwn(staleFound,'sourcePageStatus'),false,'found without a source URL must be removed');

  const append=productionAppendEngineImageBatch();
  const map=new Map(),seen=new Map();
  append(map,[missing],'google-images',seen);
  append(map,[found],'google-images',seen);
  A.equal(map.size,1,'same-engine duplicate remains one card');
  const deduped=[...map.values()][0];
  A.equal(deduped.sourcePage,publisher);
  A.equal(deduped.sourcePageStatus,'found');

  const {named,alias}=await storageRoundTrip(deduped);
  for(const snapshot of [named,alias]){
    A.ok(snapshot,'saved gallery snapshot exists');
    A.equal(snapshot.images[0].sourcePage,publisher);
    A.deepEqual(snapshot.images[0].sourcePages,[publisher]);
    A.equal(snapshot.images[0].sourcePageStatus,'found');
  }
  console.log('PASS missing→found merge');
  console.log('PASS found→missing merge');
  console.log('PASS missing→missing merge');
  console.log('PASS reject found status without URL');
  console.log('PASS production same-engine dedup preserves source provenance');
  console.log('PASS gallery named snapshot and active alias survive save/reopen');
  console.log('TOTAL 6/6 PASS');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
