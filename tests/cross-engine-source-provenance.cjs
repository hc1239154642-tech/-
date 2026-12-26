"use strict";
const A = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");
const Continuation = require("../search-continuation");
const background = fs.readFileSync("background.js", "utf8");
const gallery = fs.readFileSync("gallery.js", "utf8");
const qualitySource = fs.readFileSync("gallery-quality.js", "utf8");
const identitySource = fs.readFileSync("resource/identity.js", "utf8");
const publisher = "https://publisher.example/article/landscape";
const previewBase = "https://cdn.example/thumb/";
const providers = [
  ["google-images","https://www.google.com/search?tbm=isch&q=x"],
  ["bing-images","https://www.bing.com/images/search?q=x"],
  ["yandex-images","https://yandex.com/images/search?text=x"],
  ["baidu-images","https://image.baidu.com/search/index?tn=baiduimage"],
  ["sogou-images","https://pic.sogou.com/pics?query=x"],
  ["so-images","https://image.so.com/i?q=x"],
  ["tineye","https://tineye.com/search?url=https%3A%2F%2Fcdn.example%2Fx.jpg"],
  ["saucenao","https://saucenao.com/search.php"],
  ["ascii2d","https://ascii2d.net/search/url/abc"],
  ["iqdb","https://iqdb.org/"],
  ["lenso","https://lenso.ai/en/results/abc"],
  ["duckduckgo-images","https://duckduckgo.com/?iax=images&ia=images&q=x"],
  ["yahoo-images","https://search.yahoo.com/search/images?p=x"],
  ["startpage-images","https://www.startpage.com/sp/search?query=x"],
  ["qwant-images","https://www.qwant.com/?t=images&q=x"]
];
const sourceStart = background.indexOf("const sourcePageFromCard = (img, card, imageLinks = []) => {");
const sourceEnd = background.indexOf("\n    // Bing SBIIRP result pages", sourceStart);
A.ok(sourceStart >= 0 && sourceEnd > sourceStart, "cross-provider source helper boundary");
const sourceHelper = background.slice(sourceStart, sourceEnd);
const location = { href: "https://www.bing.com/images/search?q=x" };
const absolute = raw => { try { return new URL(raw,location.href).href; } catch { return ""; } };
const canonical = raw => { try { const u = new URL(raw); u.hash = ""; return u.href; } catch { return ""; } };
const publisherStart=background.indexOf("const publisherUrl = (value) => {");
const publisherEnd=background.indexOf("const unwrapImageLink",publisherStart);
A.ok(publisherStart>=0&&publisherEnd>publisherStart,"production publisher URL helper boundary");
const publisherHelpers=background.slice(publisherStart,publisherEnd);
const sourcePageFromCard = new Function("URL","location","absolute","canonical",
  publisherHelpers+sourceHelper+"\nreturn sourcePageFromCard;")(URL,location,absolute,canonical);
function mockNode(attrs = {}, parent = null, anchors = [], images = []) {
  return {
    parentElement: parent,
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(attrs,name) ? attrs[name] : null; },
    querySelectorAll(selector) { return selector === "img" ? images : selector === "a[href]" ? anchors : []; },
    closest(selector) { return selector === "a[href]" ? (attrs.closestAnchor || null) : null; }
  };
}
const anchor = href => ({href});
const bing = mockNode({m:JSON.stringify({purl:publisher,murl:previewBase+"bing.jpg"})},null,[],[{}]);
A.equal(sourcePageFromCard(bing,bing,[previewBase+"bing.jpg"]),publisher,"Bing m.purl is retained");
const yandex = mockNode({"data-bem":JSON.stringify({"serp-item":{detail_url:publisher,img_href:previewBase+"yandex.jpg"}})},null,[],[{}]);
A.equal(sourcePageFromCard(yandex,yandex,[previewBase+"yandex.jpg"]),publisher,"Yandex data-bem detail_url is retained");
const oneImageCard = mockNode({},null,[anchor(publisher)],[{}]);
A.equal(sourcePageFromCard(oneImageCard,oneImageCard,[previewBase+"one.jpg"]),publisher,"single-image card anchor is retained");
const ambiguousCard = mockNode({},null,[anchor(publisher)],[{},{}]);
A.equal(sourcePageFromCard(ambiguousCard,ambiguousCard,[previewBase+"multi.jpg"]),"","multi-image card anchor is not guessed");
const imageOnly = mockNode({"data-source-url":previewBase+"full.jpg"},null,[],[{}]);
A.equal(sourcePageFromCard(imageOnly,imageOnly,[previewBase+"thumb.jpg"]),"","image-file URL is not accepted as a publisher page");
const privateSource="https://publisher.example/article/landscape?token=secret&view=full";
const awsSource="https://publisher.example/article/landscape?X-Amz-Signature=secret&X-Amz-Credential=credential&X-Amz-Date=20261220T000000Z&view=full#section";
const awsClean="https://publisher.example/article/landscape?view=full";
const privateCard=mockNode({m:JSON.stringify({purl:privateSource,murl:previewBase+"private.jpg"})},null,[],[{}]);
A.equal(sourcePageFromCard(privateCard,privateCard,[previewBase+"private.jpg"]),"https://publisher.example/article/landscape?view=full","card provenance strips credentials while retaining non-sensitive query");
const dottedProviderCard=mockNode({m:JSON.stringify({purl:"https://www.google.com./search?q=x",murl:previewBase+"provider.jpg"})},null,[],[{}]);
A.equal(sourcePageFromCard(dottedProviderCard,dottedProviderCard,[previewBase+"provider.jpg"]),"","production source-card parser rejects trailing-dot search provider hostnames");
const awsCard=mockNode({m:JSON.stringify({purl:awsSource,murl:previewBase+"aws.jpg"})},null,[],[{}]);
A.equal(sourcePageFromCard(awsCard,awsCard,[previewBase+"aws.jpg"]),awsClean,"AWS presigned publisher query is stripped while view is retained");
const continued=Continuation.mergePageResults([],[{url:previewBase+"continued.jpg",engineId:"privacy-test",sourcePage:privateSource,sourcePages:[privateSource]}],1,"privacy-test");
A.equal(continued.items[0].sourcePage,"https://publisher.example/article/landscape?view=full","continuation provenance is sanitized before persistence");
A.deepEqual(continued.items[0].sourcePages,["https://publisher.example/article/landscape?view=full"]);
const continuedAws=Continuation.mergePageResults([],[{url:previewBase+"continued-aws.jpg",engineId:"aws-privacy-test",sourcePage:awsSource,sourcePages:[awsSource]}],1,"aws-privacy-test");
A.equal(continuedAws.items[0].sourcePage,awsClean,"continuation strips AWS presigned query fields");
A.deepEqual(continuedAws.items[0].sourcePages,[awsClean]);
A.match(background,/const source=publisherPageUrl\(sourcePage\);/,"all engine source pages pass publisher-page validation");

const appendStart = background.indexOf("function imageVariants(");
const appendEnd = background.indexOf("// Persistent, privacy-minimized download state",appendStart);
A.ok(appendStart >= 0 && appendEnd > appendStart,"production append helper boundary");
const append = new Function("JingSouSearchContinuation","crypto","URL",
  background.slice(appendStart,appendEnd) + "\nreturn {appendEngineImageBatch,appendUnmergedResult,imageSourcePages,digestEngineResultManifest,normalizeEngineRunContext,galleryRetryManifestEvidenceRefs};")(Continuation,crypto,URL);
const galleryUrlStart = gallery.indexOf("function isImageHttpUrl(");
const galleryUrlEnd = gallery.indexOf("function getMaxUrlCandidates(",galleryUrlStart);
const gallerySourceStart = gallery.indexOf("function getImageSourcePage(");
const gallerySourceEnd = gallery.indexOf("// Floating preview",gallerySourceStart);
A.ok(galleryUrlStart >= 0 && galleryUrlEnd > galleryUrlStart && gallerySourceStart >= 0 && gallerySourceEnd > gallerySourceStart,"gallery resolver source boundary");
const resolveSource = new Function("URL",
  gallery.slice(galleryUrlStart,galleryUrlEnd)+gallery.slice(gallerySourceStart,gallerySourceEnd)+"\nreturn getImageSourcePage;")(URL);
A.equal(resolveSource({sourcePage:privateSource}),"https://publisher.example/article/landscape?view=full","gallery source link never exposes sensitive query parameters");
A.equal(resolveSource({sourcePage:"https://user:pass@publisher.example/article"}),"","gallery source resolver rejects credential-bearing publisher URLs");
A.equal(resolveSource({sourcePage:"https://www.google.com./search?q=x"}),"","gallery source resolver rejects trailing-dot provider hostnames");
A.equal(resolveSource({sourcePage:awsSource}),awsClean,"gallery source resolver strips AWS signed query fields");
const rawPage="https://publisher.example/article/landscape?token=secret&view=full#section";
const rawMap=new Map(),rawSeen=new Map();
append.appendEngineImageBatch(rawMap,[{engineId:"raw-source",url:previewBase+"raw.jpg",sourcePage:rawPage,sourcePages:[rawPage]}],"raw-source",rawSeen);
const rawSaved=[...rawMap.values()][0];
A.equal(rawSaved.sourcePage,"https://publisher.example/article/landscape?view=full","gallery append sanitizes raw sourcePage before persistence");
const committedHash="a".repeat(64),stagedHash="b".repeat(64),attemptHash="c".repeat(64);
const retryRefs=append.galleryRetryManifestEvidenceRefs({
  committedImages:{count:4,sha256:committedHash},stagedImages:{count:1,sha256:stagedHash},
  resultManifest:{kind:"staged-image-set",count:1,sha256:attemptHash}
},"done",false);
A.deepEqual(retryRefs,[{kind:"committed-image-set",sha256:committedHash,count:4},
  {kind:"staged-image-set",sha256:stagedHash,count:1},{kind:"staged-image-set",sha256:attemptHash,count:1}],
  "Gallery Retry keeps the current attempt manifest staged until durable gallery readback is verified");
const partialRetryRefs=append.galleryRetryManifestEvidenceRefs({
  resultManifest:{kind:"staged-image-set",count:1,sha256:attemptHash}
},"done",true);
A.equal(partialRetryRefs[0].kind,"staged-image-set","partial retry never mislabels staged results as committed");
A.ok(background.includes("galleryRetryManifestEvidenceRefs(evidence,state,retryValue?.partial===true)"),
  "Gallery Retry Engine Run consumes its current checkpoint manifest");
A.ok(background.includes('const committedManifest=state==="done"&&!retryValue?.partial'),
  "successful Gallery Retry creates a distinct committed manifest after gallery write");
A.ok(background.includes('digestEngineResultManifest(engine.id,(current.images||[]).filter(image=>image.engineId===engine.id)'),
  "committed manifest is computed from the persisted gallery readback for this engine");
A.ok(background.includes('images:[...(current.images||[]).filter(image=>image.engineId!==engine.id),...staged.values()]'),
  "successful retry replaces only this engine's old results before committed readback hashing");
A.ok(background.includes('evidenceRefs:[...sourceInputEvidence,...evidenceRefs,...(committedManifest?[committedManifest]:[])]'),
  "Engine Run evidence stores staged checkpoint and committed gallery manifests separately");
A.deepEqual(rawSaved.sourcePages,["https://publisher.example/article/landscape?view=full"],"gallery append sanitizes sourcePages array before persistence");
const runContext1={taskId:"batch-task-1",taskCreatedAt:1700000000100,itemIndex:2,engineId:"raw-source",region:"en-GB",
  attemptId:"attempt-1",managerTaskId:"manager-1",managerGeneration:1700000000101,engineRunId:"run-1"};
const runContext2={...runContext1,attemptId:"attempt-2",managerTaskId:"manager-2",managerGeneration:1700000000102,engineRunId:"run-2"};
const liveContext={...runContext1,itemIndex:null,attemptId:"live-attempt",managerTaskId:"live-manager",managerGeneration:1700000000103,engineRunId:"live-run"};
A.deepEqual(append.normalizeEngineRunContext(liveContext,"raw-source"),liveContext,
  "live/custom gallery Engine Runs may use a null item index while preserving all identity fields");
A.throws(()=>append.normalizeEngineRunContext({...liveContext,itemIndex:-1},"raw-source"),
  /ENGINE_IMAGE_RUN_CONTEXT_INVALID/,"negative result item indexes remain invalid");
const liveMap=new Map();
append.appendUnmergedResult(liveMap,{url:previewBase+"live-attempt.jpg",sourcePage:publisher},"raw-source",0,liveContext);
const liveResult=[...liveMap.values()][0];
A.deepEqual(liveResult.engineRunContexts,[liveContext],
  "unmerged live/custom result cards retain their exact Engine Run attempt context");
const runBoundMap=new Map(),runBoundSeen=new Map();
append.appendEngineImageBatch(runBoundMap,[{engineId:"raw-source",url:previewBase+"run-bound.jpg",sourcePage:publisher}], "raw-source",runBoundSeen,runContext1);
const runBoundImage=[...runBoundMap.values()][0];
A.deepEqual(runBoundImage.engineRunContexts,[runContext1],"every batch result carries the exact originating task/item/engine/region/attempt identity");
A.throws(()=>append.appendEngineImageBatch(new Map(),[{engineId:"raw-source",url:previewBase+"bad-context.jpg"}],"raw-source",new Map(),{...runContext1,engineId:"bing-images"}),
  /ENGINE_IMAGE_RUN_CONTEXT_INVALID/,"result context cannot be rebound to another engine");
const mergeStart=background.indexOf("function mergeResumedBatchImages(");
const mergeEnd=background.indexOf("function batchEngineDefinition(",mergeStart);
A.ok(mergeStart>=0&&mergeEnd>mergeStart,"batch resume result merge helper boundary");
const mergeResumedBatchImages=new Function("JingSouSearchContinuation","crypto","imageSourcePages",
  background.slice(mergeStart,mergeEnd)+";return mergeResumedBatchImages")(Continuation,crypto,append.imageSourcePages);
const resumedRunImages=mergeResumedBatchImages([runBoundImage],[{...runBoundImage,resultId:"raw-source:resume",engineRunContexts:[runContext2]}]);
A.deepEqual(resumedRunImages[0].engineRunContexts,[runContext1,runContext2],
  "deduplicated results retain all originating attempt identities across explicit retry");
const rawUnmerged=new Map();
append.appendUnmergedResult(rawUnmerged,{url:previewBase+"unmerged.jpg",sourcePage:rawPage,sourcePages:[rawPage]},"raw-source",1);
A.equal([...rawUnmerged.values()][0].sourcePage,"https://publisher.example/article/landscape?view=full","unmerged gallery path sanitizes source provenance");
A.equal(append.imageSourcePages({sourcePage:"https://user:pass@publisher.example/article"}).length,0,"credential-bearing publisher URL rejected");
A.equal(append.imageSourcePages({sourcePage:"https://www.google.com./search?q=x"}).length,0,"trailing-dot provider hostname rejected");
A.equal(append.imageSourcePages({sourcePage:publisher,sourcePages:"invalid"}).length,1,"non-array sourcePages cannot be expanded as characters");
A.deepEqual(append.imageSourcePages({sourcePage:awsSource}),[awsClean],"append persistence strips AWS signed query fields");
const allImages = [];
for (const [engineId,providerUrl] of providers) {
  const rejected = Continuation.joinProvenance(
    {sourcePage:providerUrl,sourcePages:[providerUrl],sourcePageStatus:"found"},
    {sourcePage:"",sourcePages:[],sourcePageStatus:"missing"}
  );
  A.equal(rejected.sourcePage,"",engineId+" search result URL is not publisher provenance");
  A.equal(rejected.sourcePageStatus,"missing",engineId+" source status follows validated sources");
  A.equal(resolveSource({sourcePage:providerUrl,sourcePages:[providerUrl]}),"",engineId+" gallery must hide provider search URLs");
  const map = new Map(), seen = new Map();
  const preview = previewBase + engineId + ".jpg";
  append.appendEngineImageBatch(map,[{engineId,url:preview,originalUrl:preview,sourcePage:"",sourcePages:[],sourcePageStatus:"missing"}],engineId,seen);
  append.appendEngineImageBatch(map,[{engineId,url:preview,originalUrl:preview,sourcePage:publisher,sourcePages:[publisher],sourcePageStatus:"found"}],engineId,seen);
  const image = [...map.values()][0];
  A.equal(map.size,1,engineId+" same-engine duplicate remains one card");
  A.equal(image.sourcePage,publisher,engineId+" publisher source survives dedupe");
  A.equal(image.sourcePageStatus,"found");
  allImages.push(image);
}
const qualitySandbox = {URL,Map,Set,Date,Promise,Object,Array,Number,String,Math,JSON};
qualitySandbox.globalThis = qualitySandbox;
vm.runInNewContext(identitySource,qualitySandbox,{filename:"resource/identity.js"});
vm.runInNewContext(qualitySource,qualitySandbox,{filename:"gallery-quality.js"});
const quality = qualitySandbox.JingSouGalleryQuality;
A.ok(quality && typeof quality.preserveGalleryEvidence === "function","gallery evidence preservation helper");
async function storageRoundTrip(images) {
  const data = new Map();
  const clone = value => value === undefined ? undefined : structuredClone(value);
  const local = {
    get: async keys => Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(key=>[key,clone(data.get(key))])),
    set: async values => { for (const [key,value] of Object.entries(values)) data.set(key,clone(value)); }
  };
  const start = background.indexOf("function sanitizeGallerySourceProvenance(");
  const end = background.indexOf("function rollbackPendingGallery",start);
  A.ok(start >= 0 && end > start,"gallery storage helper boundary");
  const context = vm.createContext({
    JingSouGalleryQuality:{withGalleryStorage:async(_locks,work)=>work(),preserveGalleryEvidence:quality.preserveGalleryEvidence},
    imageSourcePages:append.imageSourcePages,
    URL,
    navigator:{locks:{}},
    chrome:{storage:{local}}
  });
  const generationStart=background.indexOf("function isGalleryRetryGeneration(");
  const generationEnd=background.indexOf("\nasync function retryGalleryEngineOnce(",generationStart);
  A.ok(generationStart>=0&&generationEnd>generationStart,"production gallery generation validator boundary");
  vm.runInContext(background.slice(generationStart,generationEnd),context);
  vm.runInContext(background.slice(start,end),context);
  const snapshot={taskId:"cross-engine-provenance-task",createdAt:1700000000000,images};
  await context.writeGalleryTask(snapshot,true);
  const named=await context.readGalleryTask(snapshot.taskId);
  const alias=(await local.get("extractedImages")).extractedImages;
  return {named,alias};
}
(async()=>{
  const liveManifest=await append.digestEngineResultManifest("raw-source",[liveResult],liveContext,"staged-image-set");
  A.equal(liveManifest.count,1,"live/custom result manifest includes the result card bound to its null-item Engine Run");
  A.match(background,/appendUnmergedResult\(collected,image,engine\.id,collected\.size,customRunContext\)/,
    "custom-engine result publisher attaches the manager-bound run context");
  A.match(background,/appendEngineImageBatch\(collected,images,engine\.id,publishedImageKeys,runContext\)/,
    "built-in live result publisher attaches the manager-bound run context");
  A.match(background,/digestEngineResultManifest\(engine\.id,snapshotImages,context,kind\)/,
    "live/custom progress persists a context-bound result manifest");
  A.match(background,/const retryRunContext=engineRunContextFromManager\(data\.engineStatuses\?\.\[engine\.id\]\?\.managerJob,taskId,generation,engine\.id,null\)/,
    "explicit gallery retry derives its attempt context from the persisted manager runtime");
  A.match(background,/appendUnmergedResult\(staged,image,engine\.id,staged\.size,retryRunContext\)/,
    "gallery retry binds first-page and paginated staged results to the current attempt");
  A.match(background,/digestEngineResultManifest\(engine\.id,stagedRows,retryRunContext,"staged-image-set"\)/,
    "retry checkpoints retain an attempt-bound staged result manifest");
  A.match(background,/taskCreatedAt:galleryGeneration,itemIndex:null,engineId:engine\.id,region/,
    "committed retry manifest explicitly binds the current engine identity instead of an unscoped variable");
  A.match(background,/galleryRetryManifestEvidenceRefs\(evidence,state,retryValue\?\.partial===true\)/,
    "retry manager preserves checkpoint manifests and adds committed readback evidence only after successful gallery write");
  A.match(background,/digestEngineResultManifest\(engine\.id,\(current\.images\|\|\[\]\)\.filter\(image=>image\.engineId===engine\.id\)/,
    "successful gallery retry commits a result manifest over the persisted result cards");
  A.match(background,/persistManagerJobState\("done",null,retryValue\?\.partial\?"partial":null\)/,
    "partial recovery results must not be marked as a succeeded Engine Run");
  const manifest1=await append.digestEngineResultManifest("raw-source",resumedRunImages,runContext1,"staged-image-set");
  const manifest2=await append.digestEngineResultManifest("raw-source",resumedRunImages,runContext2,"committed-image-set");
  const oldAttemptOnly=new Map(),newAttemptOnly=new Map();
  append.appendEngineImageBatch(oldAttemptOnly,[{engineId:"raw-source",url:previewBase+"old-attempt-only.jpg",sourcePage:publisher}],"raw-source",new Map(),runContext1);
  append.appendEngineImageBatch(newAttemptOnly,[{engineId:"raw-source",url:previewBase+"new-attempt-only.jpg",sourcePage:publisher}],"raw-source",new Map(),runContext2);
  const mixedAttemptManifest=await append.digestEngineResultManifest("raw-source",
    [...resumedRunImages,...oldAttemptOnly.values(),...newAttemptOnly.values()],runContext2,"staged-image-set");
  A.equal(mixedAttemptManifest.count,2,
    "manifest for retry attempt includes shared cards carrying this attempt and new cards, but excludes cards bound only to the prior attempt");
  A.equal(manifest1.count,1,"result manifest counts only this engine's persisted result");
  A.equal(manifest2.count,1);
  A.notEqual(manifest1.sha256,manifest2.sha256,"result manifest digest is bound to the exact engine attempt context");
  A.ok(background.includes("appendEngineImageBatch(collected,images,engine.id,publishedImageKeys,runContext)"),
    "batch publisher attaches the validated run context to every result");
  A.ok(background.includes("digestEngineResultManifest(engine.id,images,context,kind)"),
    "durable batch progress stores a context-bound result manifest in Engine Run evidence");
  const {named,alias}=await storageRoundTrip(allImages);
  for(const snapshot of [named,alias]){
    A.ok(snapshot && snapshot.images.length===providers.length,"all provider cards persist");
    for(const image of snapshot.images){
      A.equal(image.sourcePage,publisher,image.engineId+" source survives gallery save/reopen");
      A.equal(image.sourcePageStatus,"found");
    }
  }
  console.log("PASS Bing/Yandex card-scoped DOM source recovery and ambiguous-link rejection");
  console.log("PASS search-provider result URLs rejected by merge and gallery source resolver for "+providers.length+" engine families");
  console.log("PASS same-engine dedupe preserves publisher provenance for "+providers.length+" engine families");
  console.log("PASS named gallery snapshot and active alias preserve provenance after save/reopen");
  const rawStored=await storageRoundTrip([
    {resultId:"raw-source",engineId:"raw",url:previewBase+"persist-raw.jpg",sourcePage:privateSource,sourcePages:[privateSource],sourcePageStatus:"found"},
    {resultId:"credential-source",engineId:"raw",url:previewBase+"persist-credential.jpg",sourcePage:"https://user:pass@publisher.example/article?token=secret",sourcePages:["https://user:pass@publisher.example/article?token=secret"],sourcePageStatus:"found"}
  ]);
  for(const snapshot of [rawStored.named,rawStored.alias]){
    A.equal(snapshot.images[0].sourcePage,"https://publisher.example/article/landscape?view=full","writeGalleryTask strips source credentials before persistence");
    A.deepEqual(snapshot.images[0].sourcePages,["https://publisher.example/article/landscape?view=full"]);
    A.equal(snapshot.images[1].sourcePage,"","writeGalleryTask rejects credential-bearing publisher source");
    A.deepEqual(snapshot.images[1].sourcePages,[]);
    A.equal(snapshot.images[1].sourcePageStatus,"missing");
  }
  A.ok(background.includes("claimedPayload=sanitizeGallerySourceProvenance"),"pagination resume claim persists a sanitized same-task snapshot");
  A.ok(background.includes("sanitizeGallerySourceProvenance({ pageTitle:"),"all-pagination legacy writer uses the same provenance boundary");
  A.ok(background.includes("sanitizeGallerySourceProvenance(previousAlias)"),"rollback alias restore uses the same provenance boundary");
  A.ok(background.includes("sanitizeGallerySourceProvenance({...snapshot,galleryWriteRevision:stoppedRevision+1})"),"gallery-close alias restore uses the same provenance boundary");
  console.log("TOTAL 4 groups PASS (CJS requires native Node execution; fixtures are synthetic, no live provider page implied)");
})().catch(error=>{console.error(error);process.exitCode=1;});
