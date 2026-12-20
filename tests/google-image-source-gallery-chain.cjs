'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const crypto=require('node:crypto');
const Continuation=require('../search-continuation');
const GalleryQuality=require('../gallery-quality');
const background=fs.readFileSync(require('node:path').join(__dirname,'../background.js'),'utf8');
const gallery=fs.readFileSync(require('node:path').join(__dirname,'../gallery.js'),'utf8');

function productionAppendEngineImageBatch(){
  const start=background.indexOf('function imageVariants(');
  const end=background.indexOf('// Metadata-only continuation updates',start);
  if(start<0||end<0)throw Error('background provenance helper boundary missing');
  return new Function('JingSouSearchContinuation','crypto','URL',
    background.slice(start,end)+';return {appendEngineImageBatch,appendUnmergedResult,imageSourcePages};')(Continuation,crypto,URL);
}
function productionGoogleSourceResolver(){
  const start=background.indexOf("const googleLink = (raw, imageLinks) =>");
  const end=background.indexOf("      for (const img of [...document.querySelectorAll(\"img\")]",start);
  if(start<0||end<0)throw Error("Google source helper boundary missing");
  const block=background.slice(start,end);
  return new Function("URL","location","publisherPageUrl",block+";return {googleLinksForImage,googleSourcePage}")(URL,{href:"https://www.google.com/search?tbm=isch&q=sample"},
    value=>{try{const u=new URL(value);return /^https?:$/.test(u.protocol)&&u.hostname!=="google.com"&&!u.hostname.endsWith(".google.com")?u.href:""}catch{return ""}});
}
function productionSourceLinkResolver(){
  const urlStart=gallery.indexOf('function isImageHttpUrl(');
  const urlEnd=gallery.indexOf('function getMaxUrlCandidates(',urlStart);
  const sourceStart=gallery.indexOf('function getImageSourcePage(');
  const sourceEnd=gallery.indexOf('// Floating preview',sourceStart);
  if(urlStart<0||urlEnd<0||sourceStart<0||sourceEnd<0)throw Error('gallery source resolver boundary missing');
  return new Function('URL',gallery.slice(urlStart,urlEnd)+gallery.slice(sourceStart,sourceEnd)+
    ';return getImageSourcePage')(URL);
}
async function storageRoundTrip(image){
  const data=new Map();
  const clone=value=>value===undefined?undefined:structuredClone(value);
  const local={
    get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(key=>[key,clone(data.get(key))])),
    set:async values=>{for(const [key,value] of Object.entries(values))data.set(key,clone(value));}
  };
  const storageStart=background.indexOf('function galleryStorageKey(');
  const storageEnd=background.indexOf('function rollbackPendingGallery',storageStart);
  const generationStart=background.indexOf('function isGalleryRetryGeneration(');
  const generationEnd=background.indexOf('\nasync function retryGalleryEngineOnce(',generationStart);
  const provenanceStart=background.indexOf('function sanitizeGallerySourceProvenance(');
  const provenanceEnd=background.indexOf('\nfunction galleryStorageKey(',provenanceStart);
  if(storageStart<0||storageEnd<0||generationStart<0||generationEnd<0||
     provenanceStart<0||provenanceEnd<0)throw Error('gallery storage dependency boundaries missing');
  // Use the production provenance normalizer and its production URL sanitizer,
  // rather than a fixture stub. The returned helper closes over its exact
  // production dependencies (including isActualPublisherPage and URL).
  const {imageSourcePages}=productionAppendEngineBatch();
  const context=vm.createContext({
    JingSouGalleryQuality:{
      withGalleryStorage:async(_locks,work)=>work(),
      preserveGalleryEvidence:GalleryQuality.preserveGalleryEvidence
    },
    imageSourcePages,
    navigator:{locks:{}},
    chrome:{storage:{local}}
  });
  const helpers=[
    background.slice(generationStart,generationEnd),
    background.slice(provenanceStart,provenanceEnd),
    background.slice(storageStart,storageEnd)
  ].join('\n');
  vm.runInContext(helpers,context);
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
  A.equal(staleFound.sourcePageStatus,'missing','found without a source URL must normalize to missing');

  const {appendEngineImageBatch,appendUnmergedResult,imageSourcePages}=productionAppendEngineImageBatch();
  const invalidGooglePage={...base,sourcePage:'https://www.google.com/search?tbm=isch&q=landscape',
    sourcePages:['https://www.google.com/search?tbm=isch&q=landscape'],sourcePageStatus:'found'};
  const filtered=Continuation.joinProvenance(missing,invalidGooglePage);
  A.equal(filtered.sourcePage,'');
  A.equal(filtered.sourcePageStatus,'missing','search-result URLs are not publisher sources');
  const resolveSource=productionSourceLinkResolver();
  A.equal(resolveSource({...invalidGooglePage,sourcePages:[publisher]}),publisher,'gallery link chooses a valid publisher from sourcePages');
  A.equal(resolveSource(invalidGooglePage),'', 'gallery never links to Google search results');

  const sourceStatusStart=gallery.indexOf('function createCardSourceStatus(');
  const sourceStatusEnd=gallery.indexOf('function createCornerActions(',sourceStatusStart);
  if(sourceStatusStart<0||sourceStatusEnd<0)throw Error('gallery card source status helper boundary missing');
  const statusFactory=new Function('getImageSourcePage','createUnavailableSourceBadge','createSourceLink','bindCardNavigation',
    gallery.slice(sourceStatusStart,sourceStatusEnd)+';return createCardSourceStatus')(
      resolveSource,
      image=>({kind:'missing',engineId:image.engineId}),
      (image,url)=>({kind:'link',url}),
      (link,image,taskId,createdAt,kind,url)=>{link.navigation={taskId,createdAt,kind,url};}
    );
  const missingStatus=statusFactory(missing,'task',1);
  A.equal(missingStatus.kind,'missing','missing source remains explicitly visible');
  const foundStatus=statusFactory(found,'task',1);
  A.equal(foundStatus.kind,'link');
  A.equal(foundStatus.url,publisher);
  A.deepEqual(foundStatus.navigation,{taskId:'task',createdAt:1,kind:'source',url:publisher});
  A.equal(statusFactory(invalidGooglePage,'task',1).kind,'missing','provider result URL is never rendered as publisher source');

  const {googleLinksForImage,googleSourcePage}=productionGoogleSourceResolver();
  const publisherA="https://publisher.example/a",publisherB="https://publisher.example/b";
  const imageA="https://images.example/a.jpg",imageB="https://images.example/b.jpg";
  const wrapperA={href:"https://www.google.com/imgres?imgurl="+encodeURIComponent(imageA)+"&imgrefurl="+encodeURIComponent(publisherA)};
  const wrapperB={href:"https://www.google.com/imgres?imgurl="+encodeURIComponent(imageB)+"&imgrefurl="+encodeURIComponent(publisherB)};
  const imgA={getAttribute:()=>null,parentElement:null},imgB={getAttribute:()=>null,parentElement:null};
  const multiCard={querySelectorAll:selector=>selector==="img"?[imgA,imgB]:[wrapperA,wrapperB]};
  const scopedA=googleLinksForImage(imgA,multiCard,wrapperA,[imageA]);
  A.ok(scopedA.includes(wrapperA),"image own anchor remains associated");
  A.equal(googleSourcePage(imgA,multiCard,scopedA,[imageA],new URL(wrapperA.href)),publisherA);
  const scopedB=googleLinksForImage(imgB,multiCard,wrapperB,[imageB]);
  A.ok(scopedB.includes(wrapperB),"second image own anchor remains associated");
  A.equal(googleSourcePage(imgB,multiCard,scopedB,[imageB],new URL(wrapperB.href)),publisherB);
  const wrong={href:"https://www.google.com/imgres?imgurl="+encodeURIComponent("https://images.example/unrelated.jpg")+"&imgrefurl="+encodeURIComponent("https://publisher.example/wrong")};
  const wrongCard={querySelectorAll:selector=>selector==="img"?[imgA,imgB]:[wrong]};
  A.deepEqual(googleLinksForImage(imgA,wrongCard,wrong,[imageA]),[],
    "even the own anchor is rejected when its external imgurl conflicts with the observed image");
  A.deepEqual(googleLinksForImage(imgA,wrongCard,null,[imageA]),[],"mismatched sibling wrapper is rejected");
  const singleCard={querySelectorAll:selector=>selector==="img"?[imgA]:[{href:publisherA}]};
  A.equal(googleSourcePage(imgA,singleCard,googleLinksForImage(imgA,singleCard,null,[imageA]),[imageA],null),publisherA);
  console.log("PASS multi-image Google source wrappers match the corresponding image");
  console.log("PASS mismatched sibling source wrapper rejected");
  console.log("PASS single-image direct publisher link retained");

  const navStart=gallery.indexOf("function cardNavigationUrl(");
  const navEnd=gallery.indexOf("async function openCardHd(",navStart);
  if(navStart<0||navEnd<0)throw Error("production card navigation boundary missing");
  const opened=[];
  const navigation=new Function("isImageHttpUrl","getImageSourcePage","captureCardAction","chrome","$",
    gallery.slice(navStart,navEnd)+";return {cardNavigationUrl,bindCardNavigation}")(
      value=>String(value||"").startsWith("https://")||String(value||"").startsWith("http://"),
      resolveSource,
      ()=>({current:()=>true,taskCurrent:()=>true,reread:async()=>found}),
      {tabs:{create:async options=>{opened.push(options);}},windows:{create:async options=>{opened.push(options);}}},
      ()=>({textContent:""})
    );
  const listeners={};
  const fakeLink={addEventListener:(name,fn)=>{listeners[name]=fn;}};
  navigation.bindCardNavigation(fakeLink,found,"task",1,"source",publisher);
  await listeners.click({type:"click",button:0,stopPropagation(){},preventDefault(){},
    shiftKey:false,ctrlKey:false,metaKey:false});
  A.equal(opened.length,1);
  A.equal(opened[0].url,publisher,"source click opens the validated publisher URL after durable reread");
  console.log("PASS source click re-reads the same card identity and opens the publisher URL");

  const unmerged=new Map();
  appendUnmergedResult(unmerged,invalidGooglePage,'google-images',0);
  A.equal(unmerged.get('google-images:0').sourcePage,'');
  A.equal(unmerged.get('google-images:0').sourcePageStatus,'missing');

  const map=new Map(),seen=new Map();
  appendEngineImageBatch(map,[missing],'google-images',seen);
  appendEngineImageBatch(map,[found],'google-images',seen);
  A.equal(map.size,1,'same-engine duplicate remains one card');
  const deduped=[...map.values()][0];
  A.equal(deduped.sourcePage,publisher);
  A.equal(deduped.sourcePageStatus,'found');

  const applyStart=background.indexOf('function applyContinuationProvenance(');
  const applyEnd=background.indexOf('// Persistent, privacy-minimized download state',applyStart);
  const apply=new Function('JingSouSearchContinuation','imageSourcePages',
    background.slice(applyStart,applyEnd)+';return applyContinuationProvenance;')(Continuation,imageSourcePages);
  const updated=new Map([['google-images:0',missing]]);
  apply(updated,[invalidGooglePage],'google-images');
  A.equal(updated.get('google-images:0').sourcePage,'');
  A.equal(updated.get('google-images:0').sourcePageStatus,'missing');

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
  console.log('PASS search-engine result URL rejected as publisher source');
  console.log('PASS gallery source link resolves only a validated publisher URL');
  console.log('PASS card metadata always renders validated source link or explicit missing status');
  console.log('PASS unmerged result normalizes source status');
  console.log('PASS production same-engine dedup preserves source provenance');
  console.log('PASS continuation update revalidates publisher source');
  console.log('PASS gallery named snapshot and active alias survive save/reopen');
  console.log('TOTAL 11/11 PASS');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
