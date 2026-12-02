/* Gallery quality classification; visual evidence is not inferred from a URL.
 * A missing preview size or an unverified original is a CANDIDATE, not failure.
 */
(function(root,factory){const identity=typeof module==="object"&&module.exports?require('./resource/identity.js'):root.JingSouIdentity;const api=factory(identity);if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.JingSouGalleryQuality=api;})(typeof globalThis!=="undefined"?globalThis:this,function(I){
"use strict";
const MIN_LARGE_PIXELS=4000000;
function positive(v){if(typeof v!=="number"&&!(typeof v==="string"&&/^\d+$/.test(v.trim())))return 0;const n=Number(v);return Number.isSafeInteger(n)&&n>0?n:0;}

function sniffRasterFormat(raw){
 const b=raw instanceof Uint8Array?raw:new Uint8Array(raw),ascii=(i,n)=>Array.from(b.slice(i,i+n),x=>String.fromCharCode(x)).join('');
 if(b.length>=8&&b[0]===137&&ascii(1,3)==='PNG'&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10)return 'PNG';
 if(b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255)return 'JPEG';
 if(b.length>=6&&['GIF87a','GIF89a'].includes(ascii(0,6)))return 'GIF';
 if(b.length>=12&&ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP')return 'WebP';
 if(b.length>=12&&ascii(4,4)==='ftyp'&&/^(avif|avis)$/.test(ascii(8,4)))return 'AVIF';
 if(b.length>=2&&b[0]===66&&b[1]===77)return 'BMP';
 return '';
}
async function readOriginalImageBytes(url,{fetcher=globalThis.fetch,cryptoProvider=globalThis.crypto,bitmapFactory=globalThis.createImageBitmap,timeoutMs=8000,maxBytes=30*1024*1024}={}){
 const candidate=publicHttpsUrl(url);
 if(!candidate||candidate.href!==url||candidate.port)throw Error('INVALID_ORIGINAL_URL');
 if(typeof fetcher!=='function'||typeof bitmapFactory!=='function'||!cryptoProvider?.subtle?.digest)throw Error('BYTE_VERIFICATION_UNAVAILABLE');
 if(!Number.isInteger(timeoutMs)||timeoutMs<500||timeoutMs>30000||!Number.isSafeInteger(maxBytes)||maxBytes<1024||maxBytes>30*1024*1024)throw Error('BYTE_VERIFICATION_LIMIT_INVALID');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetcher(candidate.href,{method:'GET',credentials:'omit',redirect:'follow',referrerPolicy:'no-referrer',cache:'no-store',signal:controller.signal});
  if(!response?.ok)throw Error('HTTP_'+String(response?.status||'UNKNOWN'));
  if(response.type==='opaque')throw Error('OPAQUE_RESPONSE_NO_BYTE_EVIDENCE');
  const finalUrl=String(response.url||candidate.href),final=publicHttpsUrl(finalUrl);
  if(!final||final.href!==finalUrl||final.port)throw Error('UNSAFE_REDIRECT_URL');
  const declared=Number(response.headers?.get?.('content-length')||0);
  if(Number.isFinite(declared)&&declared>maxBytes)throw Error('ORIGINAL_BYTES_TOO_LARGE');
  const blob=await response.blob();
  if(!blob?.size||blob.size>maxBytes)throw Error('ORIGINAL_BYTES_TOO_LARGE_OR_EMPTY');
  const bytes=await blob.arrayBuffer(),format=sniffRasterFormat(new Uint8Array(bytes,0,Math.min(bytes.byteLength,32)));
  if(!format)throw Error('UNSUPPORTED_IMAGE_BYTES');
  const digest=await cryptoProvider.subtle.digest('SHA-256',bytes);
  const sha256=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  const bitmap=await bitmapFactory(blob);
  try{
   const width=bitmap?.width,height=bitmap?.height;
   if(!Number.isSafeInteger(width)||width<1||!Number.isSafeInteger(height)||height<1||width*height>50000000)throw Error('IMAGE_DIMENSIONS_OUT_OF_RANGE');
   return {width,height,byteLength:bytes.byteLength,format,sha256,finalUrl};
  }finally{bitmap?.close?.();}
 }catch(error){if(controller.signal.aborted)throw Error('TIMEOUT_OR_UNAVAILABLE');throw error;}
 finally{clearTimeout(timer);}
}
function measuredPixels(w,h){return Number.isSafeInteger(w)&&w>0&&Number.isSafeInteger(h)&&h>0&&Number.isSafeInteger(w*h)?w*h:0;}
function probeFailureCategory(error){
 // Browser image loading hides HTTP response codes. Never fabricate a 403/404:
 // if the loader cannot prove a status, classify only as blocked/unavailable.
 const code=String(error?.code||error?.message||error||"").toUpperCase().slice(0,180);
 if(/INVALID_ORIGINAL_URL|UNSAFE_URL/.test(code))return "INVALID_URL";
 if(/NO_VALID_PIXELS|INVALID_DIMENSIONS/.test(code))return "INVALID_PIXELS";
 if(/TIMEOUT/.test(code))return "TIMEOUT";
 if(/\b(?:HTTP_?404|HTTP_?410|EXPIRED_CDN)\b/.test(code))return "EXPIRED_CDN";
 if(/\b(?:HTTP_?401|HTTP_?403)\b/.test(code))return "ACCESS_DENIED";
 if(/IMAGE_LOAD_FAILED|BLOCKED|NETWORK|UNAVAILABLE|FAILED/.test(code))return "IMAGE_UNAVAILABLE";
 return "UNCLASSIFIED_FAILURE";
}
// Conservative URL admission for optional gallery probes. URL parsing normalizes
// numeric IPv4 forms. Literal IPv6, local names and non-public IPv4 are refused.
// This is not DNS resolution, redirect enforcement, or a complete SSRF defense.
function publicHttpsUrl(raw){
 try{
  const u=new URL(raw),host=u.hostname.toLowerCase().replace(/\.+$/,'');
  if(u.protocol!=="https:"||u.username||u.password||!host||host.includes(":"))return null;
  if(!host.includes(".")||/(?:^|\.)(?:localhost|local|internal|home\.arpa|lan)$/.test(host))return null;
  if(/^\d+(?:\.\d+){3}$/.test(host)){
   const [a,b,c]=host.split('.').map(Number);
   if(a===0||a===10||a===127||a>=224||a===100&&b>=64&&b<=127||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===168||b===0&&(c===0||c===2)||b===88&&c===99)||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113)return null;
  }
  return u;
 }catch{return null;}
}
// Portable learner observation: never imports claimed verification or runtime permissions.
// Reject query strings/fragments rather than exporting signed URLs or private search terms.
function learningEvidenceUrl(raw){
 if(typeof raw!=="string"||raw.length>2048||/[\x00-\x20\x7f]/.test(raw))return null;
 const u=publicHttpsUrl(raw);return u&&u.href===raw&&!u.port&&!u.search&&!u.hash&&!raw.includes('?')&&!raw.includes('#')?u:null;
}
function learnerImageEvidence(source,observation,now=Date.now()){
 const page=learningEvidenceUrl(source),image=learningEvidenceUrl(observation?.url);
 if(!page||page.pathname==='/'||!image||observation?.status!=='image-observed'||!measuredPixels(observation.width,observation.height)||!Number.isSafeInteger(now)||now<1)throw Error('需要明确的无查询参数 HTTPS 详情页及已加载图片');
 return {format:'jingsou-learner-image-evidence',version:1,sourcePage:page.href,url:image.href,width:observation.width,height:observation.height,observedAt:now,originalVerified:false};
}
function parseLearnerImageEvidence(text,now=Date.now()){
 if(typeof text!=='string'||text.length>8192)throw Error('图片观察证据超限');
 const raw=JSON.parse(text);if(!raw||Object.keys(raw).sort().join(',')!=='format,height,observedAt,originalVerified,sourcePage,url,version,width'||raw.format!=='jingsou-learner-image-evidence'||raw.version!==1||raw.originalVerified!==false||raw.observedAt>now)throw Error('图片观察证据格式无效');
 return learnerImageEvidence(raw.sourcePage,{status:'image-observed',url:raw.url,width:raw.width,height:raw.height},raw.observedAt);
}
function learnerImageCandidate(pack,image){
 const validated=parseLearnerImageEvidence(JSON.stringify(pack));
 const preview=learningEvidenceUrl(image?.url),pages=[image?.sourcePage,...(Array.isArray(image?.sourcePages)?image.sourcePages:[])];
 if(!preview||!pages.includes(validated.sourcePage)||preview.href===validated.url)throw Error('所选图片须属于同一精确详情页且候选链接不同');
 return {url:validated.url,rule:'学习器人工观察（来源一致，内容待核验）',status:'candidate'};
}
// Local comparison receipt, not an original-image or licensing certificate.
// Bound to one card, one exact source page and one preview. No descriptor blobs.
const LEARNER_COMPARISON_LIMIT=4;
function learnerComparisonReceipt(pack,image,reference,result,now=Date.now(),legacy=false){
 const candidate=learnerImageCandidate(pack,image),validated=parseLearnerImageEvidence(JSON.stringify(pack),now);
 if(typeof image.resultId!=='string'||!image.resultId||image.resultId.length>512||typeof image.engineId!=='string'||!image.engineId||image.engineId.length>128||!Number.isSafeInteger(now)||now<validated.observedAt)throw Error('比较回执身份无效');
 const rw=reference?.width,rh=reference?.height,w=result?.candidate?.width,h=result?.candidate?.height,v=result?.visual,status=result?.status;
 if(!measuredPixels(rw,rh)||!measuredPixels(w,h)||typeof v!=='number'||!Number.isFinite(v)||v<0||v>100)throw Error('需要完整内容比较');
 const larger=w>=rw&&h>=rh&&w*h>rw*rh,aspect=Math.abs(Math.log((w/h)/(rw/rh)));
 const metrics=[result?.shape,result?.color,result?.spatial];
 if(!legacy&&!metrics.every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100))throw Error('需要独立形状、颜色及空间证据');
 if(!['SIMILAR_CANDIDATE','DIFFERENT_OR_CROPPED','NOT_LARGER','REVIEW_REQUIRED'].includes(status)||(!larger)!==(status==='NOT_LARGER')||larger&&(aspect>0.05||v<80)!==(status==='DIFFERENT_OR_CROPPED')||status==='SIMILAR_CANDIDATE'&&v<95)throw Error('比较回执状态不一致');
 if(!legacy&&larger&&aspect<=0.05&&v>=80){const expected=v>=95&&metrics[0]>=90&&metrics[1]>=90&&metrics[2]>=95?'SIMILAR_CANDIDATE':'REVIEW_REQUIRED';if(status!==expected)throw Error('独立特征与判定不一致');}
 return {version:legacy?1:2,...(legacy?{}:{shape:metrics[0],color:metrics[1],spatial:metrics[2]}),resultId:image.resultId,engineId:image.engineId,preview:image.url,sourcePage:validated.sourcePage,url:candidate.url,observedAt:validated.observedAt,comparedAt:now,observedWidth:validated.width,observedHeight:validated.height,referenceWidth:rw,referenceHeight:rh,width:w,height:h,visual:v,status,originalVerified:false};
}
function learnerComparisonRecords(image){
 if(!Array.isArray(image?.learnerComparisons)||image.learnerComparisons.length>LEARNER_COMPARISON_LIMIT)return [];
 return image.learnerComparisons.filter(r=>{try{
  const pack=learnerImageEvidence(r.sourcePage,{status:'image-observed',url:r.url,width:r.observedWidth,height:r.observedHeight},r.observedAt);
  const expected=learnerComparisonReceipt(pack,image,{width:r.referenceWidth,height:r.referenceHeight},{candidate:{width:r.width,height:r.height},visual:r.visual,shape:r.shape,color:r.color,spatial:r.spatial,status:r.status},r.comparedAt,r.version===1);
  return r.comparedAt<=Date.now()&&sameData(r,expected);
 }catch{return false;}});
}
function appendLearnerComparison(image,receipt){
 const [checked]=learnerComparisonRecords({...image,learnerComparisons:[receipt]});if(!checked||checked.version!==2)throw Error('比较回执已失效');
 const rows=learnerComparisonRecords(image).filter(r=>r.sourcePage!==checked.sourcePage||r.url!==checked.url);
 return {...image,learnerComparisons:[...rows,checked].slice(-LEARNER_COMPARISON_LIMIT)};
}
function candidates(image){
 const preview=String(image?.url||"").trim();
 const sources=[image?.originalCandidateUrl,image?.originalUrl,
   ...(Array.isArray(image?.originalCandidateUrls)?image.originalCandidateUrls:[]),
   ...(Array.isArray(image?.variants)?image.variants.map(x=>typeof x==="string"?x:x?.url):[])];
 const seen=new Set(),urls=[];
 for(const entry of sources){
   const raw=String(entry||"").trim();
   if(!raw||raw===preview||seen.has(raw))continue;
   if(!publicHttpsUrl(raw))continue;
   seen.add(raw);urls.push(raw);
 }
 return urls;
}
function verifiedOriginalMatches(image){
 const url=String(image?.verifiedOriginalUrl||"").trim();
 const byteProof=image?.originalBytesVerified===true&&image?.assetId==='asset:sha256:'+String(image.originalSha256||'')&&Number.isSafeInteger(image.originalByteLength)&&image.originalByteLength>0&&
   image.originalByteLength<=30*1024*1024&&/^[a-f0-9]{64}$/.test(String(image.originalSha256||''))&&
   ['PNG','JPEG','GIF','WebP','AVIF','BMP'].includes(image.originalFormat)&&image.originalBytesVerifiedUrl===url;
 if(image?.originalVerified!==true||!byteProof||!url||!measuredPixels(image.originalWidth,image.originalHeight))return false;
 // Verification belongs to the CURRENT preferred URL, not an old variant.
 // Pixel-only legacy records remain visible as historical observations but are
 // not accepted as fully verified original-byte evidence.
 const current=chooseOriginalCandidate(image);
 return current.status==="candidate"&&current.url===url;
}
function effectiveDimensions(image){
 const originalVerified=image?.originalVerified===true;
 const originalWidth=positive(image?.originalWidth),originalHeight=positive(image?.originalHeight);
 if(originalVerified&&verifiedOriginalMatches(image)&&originalWidth&&originalHeight)
   return {width:originalWidth,height:originalHeight,source:"verified-original"};
 const width=positive(image?.width),height=positive(image?.height);
 if(width&&height&&!measuredPixels(width,height))return {width:0,height:0,source:"preview"};
 return {width,height,source:"preview"};
}
function classify(image,minPixels=MIN_LARGE_PIXELS){
 const previewPixels=measuredPixels(positive(image?.width),positive(image?.height));
 const originalPixels=measuredPixels(positive(image?.originalWidth),positive(image?.originalHeight));
 const verified=verifiedOriginalMatches(image)&&originalPixels>0;
 const distinct=candidates(image).length>0;
 if(verified&&originalPixels>=minPixels)return {status:"verified-large",pixels:originalPixels};
 if(previewPixels>=minPixels)return {status:"preview-large",pixels:previewPixels};
 // A legacy claimed-large original without URL is unverified evidence, not
 // proof of 4MP and not proof that the image is below threshold.
 if(!verified&&(distinct||!previewPixels||originalPixels>=minPixels))
   return {status:"unverified-candidate",pixels:previewPixels};
 return {status:"below-threshold",pixels:Math.max(previewPixels,originalPixels)};
}
function keepLarge(image,minPixels=MIN_LARGE_PIXELS){
 return classify(image,minPixels).status!=="below-threshold";
}
function explain(items,minPixels=MIN_LARGE_PIXELS){
 const counts={"verified-large":0,"preview-large":0,"unverified-candidate":0,"below-threshold":0};
 for(const item of items||[])counts[classify(item,minPixels).status]++;
 return {...counts,total:(items||[]).length};
}
function chooseOriginalCandidate(image){
 const urls=candidates(image);
 if(!urls.length){
   const preview=String(image?.url||"").trim();
   const sources=[image?.originalCandidateUrl,image?.originalUrl,
     ...(Array.isArray(image?.originalCandidateUrls)?image.originalCandidateUrls:[]),
     ...(Array.isArray(image?.variants)?image.variants.map(x=>typeof x==="string"?x:x?.url):[])];
   const hasDistinct=sources.some(raw=>String(raw||"").trim()&&String(raw).trim()!==preview);
   return {url:"",urls:[],status:hasDistinct?"unsupported-url":"no-distinct-original",
     reason:hasDistinct?"原图链接不受支持或不安全，无法核验":
       "没有独立、可安全核验的 HTTPS 原图候选，不能凭缩略图推断高清"};
 }
 return {url:urls[0],urls,status:"candidate",
   reason:"存在 "+urls.length+" 个原图候选，需读取实际像素后才能判定是否高清"};
}

// Sequential fallback across a capped set of distinct HTTPS original candidates.
// A visible thumbnail or image-size field is never accepted as original proof.
async function verifyCandidates(image,loader,{maxCandidates=3,minPixels=MIN_LARGE_PIXELS,isCancelled=()=>false}={}){
 if(typeof loader!=="function")throw new TypeError("loader must be a function");
 if(isCancelled())return {status:"cancelled",attempted:0,failed:0,reason:"任务切换，停止核验"};
 const selected=chooseOriginalCandidate(image);
 if(selected.status!=="candidate")return {status:"no-original",attempted:0,failed:0,
   reason:selected.reason,urls:[]};
 const limit=Math.max(1,Math.min(3,Math.floor(Number(maxCandidates)||3)));
 const urls=selected.urls.slice(0,limit);
 let attempted=0,failed=0,best=null;
 const failures={};
 const recordFailure=category=>{failed++;failures[category]=(failures[category]||0)+1;};
 for(const url of urls){
   if(isCancelled())return {status:"cancelled",attempted,failed,reason:"任务切换，停止核验"};
   attempted++;
   try{
     const loaded=await loader(url);
     if(isCancelled())return {status:"cancelled",attempted,failed,reason:"任务切换，停止核验"};
     const decision=verifiedDecision(loaded?.width,loaded?.height,minPixels);
     if(decision.status==="unverified"){recordFailure("INVALID_PIXELS");continue;}
     const byteEvidence=Number.isSafeInteger(loaded?.byteLength)&&loaded.byteLength>0&&loaded.byteLength<=30*1024*1024&&/^[a-f0-9]{64}$/.test(String(loaded?.sha256||''))&&['PNG','JPEG','GIF','WebP','AVIF','BMP'].includes(loaded?.format)
       ?{byteLength:loaded.byteLength,sha256:loaded.sha256,format:loaded.format,finalUrl:typeof loaded.finalUrl==='string'?loaded.finalUrl:url}:null;
     const entry={url,width:decision.width,height:decision.height,pixels:decision.pixels,
       ...(byteEvidence?{byteEvidence}:{}),status:decision.status};
     if(!best||entry.pixels>best.pixels)best=entry;
     if(entry.status==="verified-large")break;
   }catch(error){
     if(isCancelled())return {status:"cancelled",attempted,failed,reason:"任务切换，停止核验"};
     recordFailure(probeFailureCategory(error));
   }
 }
 if(best)return {...best,attempted,failed,failureCategories:failures,reason:best.status==="verified-large"?
   "已读取实际原图像素，达到4MP门槛":"已读取实际原图像素，但未达到4MP门槛"};
 return {status:"unverified",attempted,failed,failureCategories:failures,
   reason:"已尝试 "+attempted+" 个原图候选，均未能读取有效像素；不代表图片质量低"};
}
function dominantProbeFailure(categories){
 const rows=Object.entries(categories||{}).filter(([key,count])=>
   /^[A-Z_]{3,35}$/.test(key)&&Number(count)>0)
   .sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 return rows[0]?.[0]||"";
}
function candidateKey(image){const selected=chooseOriginalCandidate(image);return JSON.stringify([selected.status,selected.urls]);}
// Snapshot the exact card, source membership, candidate ordering and existing
// audit state before asynchronous probing. A second window may finish first.
const ORIGINAL_AUDIT_FIELDS=['originalWidth','originalHeight','originalVerified','verifiedOriginalUrl','originalBytesVerified','originalByteLength','originalFormat','originalSha256','assetId','originalBytesVerifiedUrl','originalBytesFinalUrl','originalVerificationInputKey','originalVerificationCandidateKey','originalVerificationStatus','originalVerificationFailure','originalVerificationReason'];
function originalAuditIdentity(image){return JSON.stringify([image?.resultId||'',image?.engineId||'',image?.url||'',image?.sourcePage||'',Array.isArray(image?.sourcePages)?image.sourcePages:[],candidateKey(image),ORIGINAL_AUDIT_FIELDS.map(k=>image?.[k]??null)]);}
// A comparison can only authorize an advisory download for the same unique
// current card. Keep source and candidate provenance bound to the read snapshot.
function comparisonCardIdentity(image){return JSON.stringify([originalAuditIdentity(image),image?.variants??[],image?.originalCandidateUrl??null,image?.originalUrl??null]);}
function currentComparisonCard(rows,id,identity){if(!id||typeof identity!=='string'||!Array.isArray(rows))return null;const matches=rows.filter(row=>String(row?.resultId||row?.url||'')===id);return matches.length===1&&comparisonCardIdentity(matches[0])===identity?matches[0]:null;}
// Durable per-card batch checkpoint. Historical comparisons never grant a new download.
function batchComparisonReceipt(image,choices,reference,result,context,now=Date.now()){
 const identity=comparisonCardIdentity(image),urls=choices.map(x=>typeof x==='string'?x:x.url);
 const {taskId,createdAt}=context||{},checked=result?.checked,best=result?.best||null;
 const dimensions=(w,h)=>measuredPixels(w,h)&&w<=8192&&h<=8192&&w*h<=24000000;
 if(typeof taskId!=='string'||!taskId||!Number.isFinite(createdAt)||createdAt<0||!image?.resultId||identity.length>16384||!Number.isSafeInteger(now)||now<1||now>Date.now()||!urls.length||urls.length>6||new Set(urls).size!==urls.length||urls.some(u=>typeof u!=='string'||u.length>2048||!publicHttpsUrl(u)||u===image.url)||!dimensions(reference?.width,reference?.height)||checked!==Math.min(3,urls.length)||result.failed!==0||result.pending!==urls.length-checked)throw Error('批量比较凭证不完整');
 let candidate=null;
 if(best){const {url,width,height,visual,shape,color,spatial}=best;
  if(!urls.slice(0,checked).includes(url)||!dimensions(width,height)||width<reference.width||height<reference.height||width*height<=reference.width*reference.height||Math.abs(Math.log((width/height)/(reference.width/reference.height)))>0.05||![[visual,95],[shape,90],[color,90],[spatial,95]].every(([v,min])=>Number.isFinite(v)&&v>=min&&v<=100))throw Error('批量比较候选证据不一致');
  candidate={url,width,height,visual,shape,color,spatial};
 }
 return {version:1,taskId,createdAt,identity,urls,referenceWidth:reference.width,referenceHeight:reference.height,checked,pending:result.pending,best:candidate,comparedAt:now,originalVerified:false};
}
function batchComparisonRecord(image,choices,context){
 try{const r=image?.hdBatchEvidence;if(!r)return null;const expected=batchComparisonReceipt(image,choices,{width:r.referenceWidth,height:r.referenceHeight},{checked:r.checked,failed:0,pending:r.pending,best:r.best},context,r.comparedAt);return sameData(r,expected)?r:null;}catch{return null;}
}
function batchComparisonMatches(image,choices,context,receipt){const record=batchComparisonRecord(image,choices,context);return !!record&&sameData(record,receipt);}
function appendBatchComparison(image,receipt,expected,context){
 if(!sameData(image.hdBatchEvidence??null,expected??null)||!batchComparisonRecord({...image,hdBatchEvidence:receipt},receipt.urls,context))throw Error('批量比较凭证或并发版本已变化');
 return {...image,hdBatchEvidence:receipt};
}
function guardedVerificationPatch(image,identity,checked){
 if(typeof identity!=='string'||originalAuditIdentity(image)!==identity)return {};
 return verificationPatch(image,checked);
}
function verificationPatch(image,checked){
 if(checked?.status==="verified-large"||checked?.status==="verified-below-threshold"){
   const existing=candidates(image);
   if(!existing.includes(checked.url)||verifiedDecision(checked.width,checked.height).status!==checked.status)return {};
   const ordered=[checked.url,...existing.filter(url=>url!==checked.url)];
   const b=checked.byteEvidence,bytesVerified=!!(b&&Number.isSafeInteger(b.byteLength)&&b.byteLength>0&&b.byteLength<=30*1024*1024&&/^[a-f0-9]{64}$/.test(String(b.sha256||''))&&['PNG','JPEG','GIF','WebP','AVIF','BMP'].includes(b.format));
   const verifiedAt=Date.now(),assetId=bytesVerified?'asset:sha256:'+b.sha256:'';
   let identity=null;
   if(bytesVerified&&image?.identity){const refs=I.validateRefs(image.identity);identity=I.validateRefs({...refs,assetId,
    evidenceId:'evidence:'+JSON.stringify([refs.searchTaskId,image.resultId,b.sha256,verifiedAt]),
    verificationId:'verification:'+JSON.stringify([refs.searchTaskId,image.resultId,b.sha256,verifiedAt])});}
   return {originalCandidateUrl:checked.url,originalCandidateUrls:ordered,
     originalVerificationInputKey:candidateKey(image),originalWidth:checked.width,originalHeight:checked.height,
     originalVerified:true,verifiedOriginalUrl:checked.url,originalBytesVerified:bytesVerified,
     originalByteLength:bytesVerified?b.byteLength:0,originalFormat:bytesVerified?b.format:'',
     originalSha256:bytesVerified?b.sha256:'',assetId,originalBytesVerifiedUrl:bytesVerified?checked.url:'',
     originalBytesFinalUrl:bytesVerified?(b.finalUrl||checked.url):'',originalVerifiedAt:bytesVerified?verifiedAt:0,
     ...(identity?{identity}:{}),
     originalVerificationStatus:checked.status,originalVerificationFailure:dominantProbeFailure(checked.failureCategories),
     originalVerificationReason:checked.reason};
 }
 if(!["unverified","no-original"].includes(checked?.status))return {};
 return {originalVerified:false,verifiedOriginalUrl:"",originalBytesVerified:false,originalByteLength:0,
   originalFormat:"",originalSha256:"",originalBytesVerifiedUrl:"",originalBytesFinalUrl:"",
   originalVerificationInputKey:"",originalVerificationCandidateKey:candidateKey(image),
   originalVerificationFailure:dominantProbeFailure(checked?.failureCategories),
   originalVerificationStatus:checked?.status||"unverified",
   originalVerificationReason:String(checked?.reason||"原图未核验").slice(0,180)};
}

// A progressive refresh must not erase already saved audit evidence for the
// same card. The input candidate fingerprint also covers promoted fallbacks.
function retainAudit(fresh,saved){
 if(!fresh?.resultId||fresh.resultId!==saved?.resultId||fresh.url!==saved.url||fresh.engineId!==saved.engineId||fresh.sourcePage!==saved.sourcePage||!sameData(fresh.sourcePages||[],saved.sourcePages||[]))return fresh;

 const freshKey=candidateKey(fresh),savedKey=candidateKey(saved);
 if(freshKey!==savedKey&&freshKey!==saved.originalVerificationInputKey)return fresh;
 if(verifiedOriginalMatches(saved)){
   const patch=verificationPatch(fresh,{status:verifiedDecision(saved.originalWidth,saved.originalHeight).status,
     url:saved.verifiedOriginalUrl,width:saved.originalWidth,height:saved.originalHeight,
     ...(saved.originalBytesVerified===true?{byteEvidence:{byteLength:saved.originalByteLength,format:saved.originalFormat,sha256:saved.originalSha256,finalUrl:saved.originalBytesFinalUrl||saved.verifiedOriginalUrl}}:{}),
     reason:saved.originalVerificationReason});
   if(!patch.originalVerified)return fresh;
   return {...fresh,...patch,originalVerificationFailure:saved.originalVerificationFailure||""};
 }
 if(!verifiedOriginalMatches(fresh)&&["unverified","no-original"].includes(saved.originalVerificationStatus)&&
    freshKey===savedKey&&(saved.originalVerificationCandidateKey===freshKey||
      saved.originalVerificationCandidateKey===JSON.stringify(candidates(fresh)))){
   return {...fresh,...verificationPatch(fresh,{status:saved.originalVerificationStatus,reason:saved.originalVerificationReason}),
     originalVerificationFailure:saved.originalVerificationFailure||""};
 }
 return fresh;
}
// Bounded async pool: preserve input order while limiting simultaneous remote reads.
async function mapLimit(items,limit,worker){
 const list=Array.isArray(items)?items:[];
 if(typeof worker!=="function")throw new TypeError("worker must be a function");
 if(!list.length)return [];
 const numericLimit=typeof limit==="number"&&Number.isFinite(limit)?Math.floor(limit):1;
 const concurrency=Math.max(1,Math.min(3,list.length,numericLimit));
 const results=new Array(list.length);let cursor=0;
 async function run(){
  while(true){
   const index=cursor++;
   if(index>=list.length)return;
   results[index]=await worker(list[index],index);
  }
 }
 await Promise.all(Array.from({length:concurrency},run));
 return results;
}

function verifiedDecision(width,height,threshold=MIN_LARGE_PIXELS){
 const w=width,h=height,pixels=measuredPixels(w,h);
 if(!pixels)return {status:"unverified",pixels:0};
 return {status:pixels>=threshold?"verified-large":"verified-below-threshold",pixels,
   width:w,height:h};
}
// Audit in bounded batches. Already-attempted images are not repeatedly
// fetched without user selection; selecting cards explicitly permits retry.
function selectAuditBatch(visible,selected,identify,{limit=30,all=false}={}){
 const images=Array.isArray(visible)?visible:[];
 const chosen=new Set(selected||[]);
 const hasSelection=images.some(image=>chosen.has(identify(image)));
 const untested=image=>{
   if(verifiedOriginalMatches(image))return false;
   // A stale or incomplete positive audit cannot exclude the new preferred image.
   if(image?.originalVerified===true)return true;
   if(image?.originalVerificationStatus==="no-original"&&candidates(image).length>0)return true;
   if(typeof image?.originalVerificationCandidateKey==="string"&&
      image.originalVerificationCandidateKey!==candidateKey(image)&&
      image.originalVerificationCandidateKey!==JSON.stringify(candidates(image)))return true;
   return !["unverified","no-original","verified-below-threshold","verified-large"].includes(
     String(image?.originalVerificationStatus||""));
 };
 const explicit=images.filter(image=>chosen.has(identify(image)));
 // With >30 selected images, finish untested selections first; when all have
 // been attempted, an explicit subsequent click permits full manual retries.
 const pending=explicit.filter(untested);
 const auditTargets=hasSelection?(pending.length?pending:explicit):images.filter(untested);
 const cap=all?auditTargets.length:Math.max(1,Math.min(30,Math.floor(Number(limit)||30)));
 return {targets:auditTargets.slice(0,cap),remaining:Math.max(0,auditTargets.length-cap),
   eligible:auditTargets.length,selected:hasSelection};
}
// One shared lock across cooperating worker and gallery contexts. The saved
// named snapshot is authoritative; legacy aliases are updated only if still bound.
const GALLERY_STORAGE_LOCK='jingsou:gallery-storage:v1';
function sameData(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;if(Array.isArray(a))return a.length===b.length&&a.every((v,i)=>sameData(v,b[i]));const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&sameData(a[k],b[k]));}
function withGalleryStorage(locks,action){if(!locks?.request)throw Error('图库存储锁不可用');return locks.request(GALLERY_STORAGE_LOCK,action);}

const PHOTO_EVIDENCE_KEY='jingsouPhotoEvidenceV1',PHOTO_EVIDENCE_LIMIT=10000;
function cleanPhotoEvidenceRecord(raw){
 const required='assetId,candidateUrl,evidenceId,engineId,finalUrl,format,galleryId,galleryItemId,height,method,previewUrl,resultId,sha256,sourceUrl,status,taskCreatedAt,taskId,verifiedAt,version,width,byteLength'.split(',').sort().join(',');
 const keys=Object.keys(raw||{}).sort().join(','),withIdentity=[...required.split(','),'identity'].sort().join(',');
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||keys!==required&&keys!==withIdentity)throw Error('照片证据记录字段无效');
 const safe=value=>{if(value==='')return '';const u=publicHttpsUrl(value);return u&&u.href===value?value:'';};
 if(raw.version!==1||typeof raw.taskId!=='string'||!raw.taskId||raw.taskId.length>180||
   typeof raw.resultId!=='string'||!raw.resultId||raw.resultId.length>2048||
   typeof raw.engineId!=='string'||!raw.engineId||raw.engineId.length>128||
   typeof raw.evidenceId!=='string'||!raw.evidenceId||raw.evidenceId.length>4096||
   typeof raw.sha256!=='string'||!/^[a-f0-9]{64}$/.test(raw.sha256)||raw.assetId!=='asset:sha256:'+raw.sha256||
   !Number.isSafeInteger(raw.taskCreatedAt)||raw.taskCreatedAt<0||!Number.isSafeInteger(raw.verifiedAt)||raw.verifiedAt<1||
   !Number.isSafeInteger(raw.width)||raw.width<1||!Number.isSafeInteger(raw.height)||raw.height<1||
   !Number.isSafeInteger(raw.byteLength)||raw.byteLength<1||raw.byteLength>30*1024*1024||
   !['PNG','JPEG','GIF','WebP','AVIF','BMP'].includes(raw.format)||
   !['verified-large','verified-below-threshold'].includes(raw.status)||raw.method!=='fetch-bytes-sha256-v1'||
   typeof raw.galleryId!=='string'||!raw.galleryId||typeof raw.galleryItemId!=='string'||!raw.galleryItemId||
   safe(raw.candidateUrl)!==raw.candidateUrl||safe(raw.finalUrl)!==raw.finalUrl||
   safe(raw.previewUrl)!==raw.previewUrl||safe(raw.sourceUrl)!==raw.sourceUrl)throw Error('照片证据内容无效');
 const identity=raw.identity?I.validateRefs(raw.identity):null;
 if(identity&&(identity.searchTaskId!==raw.taskId||identity.galleryId!==raw.galleryId||identity.galleryItemId!==raw.galleryItemId||
   identity.evidenceId!==raw.evidenceId||identity.assetId!==raw.assetId)||!identity&&raw.galleryId!==raw.taskId)throw Error('照片证据共享身份映射无效');
 return identity?{...raw,identity}:raw;
}
function photoEvidenceRecord(image,checked,{taskId,createdAt},now=Date.now()){
 const b=checked?.byteEvidence;
 if(!b||!Number.isSafeInteger(b.byteLength)||b.byteLength<1||b.byteLength>30*1024*1024||
   !/^[a-f0-9]{64}$/.test(String(b.sha256||''))||!['PNG','JPEG','GIF','WebP','AVIF','BMP'].includes(b.format)||
   !['verified-large','verified-below-threshold'].includes(checked.status))return null;
 const resultId=String(image?.resultId||'');
 if(!resultId||resultId.length>2048||typeof taskId!=='string'||!taskId||!Number.isSafeInteger(createdAt)||createdAt<0||!Number.isSafeInteger(now)||now<1)throw Error('照片证据来源身份无效');
 const candidate=publicHttpsUrl(checked.url),final=publicHttpsUrl(b.finalUrl||checked.url);
 if(!candidate||candidate.href!==checked.url||!final||final.href!==(b.finalUrl||checked.url))throw Error('原图候选来源地址无效');
 const optional=value=>{const u=publicHttpsUrl(value);return u&&u.href===value?value:'';};
 const source=optional(image.sourcePage)||(Array.isArray(image.sourcePages)?image.sourcePages.map(optional).find(Boolean):'')||'';
 const verifiedAt=Number.isSafeInteger(image.originalVerifiedAt)&&image.originalVerifiedAt>0?image.originalVerifiedAt:now;
 let identity=null;if(image.identity){const refs=I.validateRefs(image.identity),assetId='asset:sha256:'+b.sha256;
  identity=I.validateRefs({...refs,assetId,evidenceId:'evidence:'+JSON.stringify([taskId,resultId,b.sha256,verifiedAt]),
   verificationId:'verification:'+JSON.stringify([taskId,resultId,b.sha256,verifiedAt])});
  if(identity.searchTaskId!==taskId)throw Error('照片证据任务身份与共享身份不匹配');
 }
 const record={version:1,evidenceId:identity?.evidenceId||JSON.stringify([taskId,resultId,b.sha256,verifiedAt]),
  assetId:'asset:sha256:'+b.sha256,taskId,taskCreatedAt:createdAt,galleryId:identity?.galleryId||taskId,
  galleryItemId:identity?.galleryItemId||JSON.stringify([taskId,String(image.engineId||''),resultId]),resultId,engineId:String(image.engineId||''),
  sourceUrl:source,previewUrl:optional(image.url),candidateUrl:candidate.href,finalUrl:final.href,
  width:checked.width,height:checked.height,format:b.format,byteLength:b.byteLength,sha256:b.sha256,
  status:checked.status,verifiedAt,method:'fetch-bytes-sha256-v1'};
 if(identity)record.identity=identity;
 return cleanPhotoEvidenceRecord(record);
}
function photoEvidenceLedger(raw){
 if(raw==null)return {version:1,entries:[]};
 if(!raw||raw.version!==1||Object.keys(raw).sort().join(',')!=='entries,version'||!Array.isArray(raw.entries)||raw.entries.length>PHOTO_EVIDENCE_LIMIT)throw Error('照片证据库结构损坏');
 const seen=new Map(),entries=raw.entries.map(row=>{const x=cleanPhotoEvidenceRecord(row);if(seen.has(x.evidenceId))throw Error('照片证据库存在重复身份');seen.set(x.evidenceId,x);return x;});
 return {version:1,entries};
}
async function readPhotoEvidenceLedger(storage,{taskId=null,assetId=null,limit=1000}={}){
 if(!storage||typeof storage.get!=='function')throw Error('照片证据存储不可用');
 if(taskId!==null&&(typeof taskId!=='string'||!taskId||taskId.length>180))throw Error('照片证据任务筛选无效');
 if(assetId!==null&&(typeof assetId!=='string'||!/^asset:sha256:[a-f0-9]{64}$/.test(assetId)))throw Error('照片资产筛选无效');
 if(!Number.isInteger(limit)||limit<1||limit>PHOTO_EVIDENCE_LIMIT)throw Error('照片证据读取上限无效');
 const raw=(await storage.get(PHOTO_EVIDENCE_KEY))[PHOTO_EVIDENCE_KEY];
 const ledger=photoEvidenceLedger(raw),filtered=ledger.entries.filter(x=>(taskId===null||x.taskId===taskId)&&(assetId===null||x.assetId===assetId));
 return {version:1,total:filtered.length,entries:filtered.slice(-limit).reverse()};
}
function mergePhotoEvidence(raw,records,taskId,createdAt,images){
 const ledger=photoEvidenceLedger(raw),map=new Map(ledger.entries.map(x=>[x.evidenceId,x]));let changed=false;
 const counts=new Map();for(const image of images){const id=String(image?.resultId||'');counts.set(id,(counts.get(id)||0)+1);}
 for(const input of records){
  const record=cleanPhotoEvidenceRecord(input);
  if(record.taskId!==taskId||record.taskCreatedAt!==createdAt||counts.get(record.resultId)!==1)throw Error('照片证据与当前图库任务不匹配');
  const image=images.find(x=>x.resultId===record.resultId&&x.engineId===record.engineId);
  if(!image||image.originalBytesVerified!==true||image.originalSha256!==record.sha256||
    image.originalByteLength!==record.byteLength||image.originalFormat!==record.format||
    image.verifiedOriginalUrl!==record.candidateUrl)throw Error('照片证据与图集大图核验结果不一致');
  const prior=map.get(record.evidenceId);
  if(prior){if(!sameData(prior,record))throw Error('相同照片证据身份内容冲突');continue;}
  if(map.size>=PHOTO_EVIDENCE_LIMIT)throw Error('照片证据库容量已满；保留现有历史，不自动删除');
  map.set(record.evidenceId,record);changed=true;
 }
 return {ledger:{version:1,entries:[...map.values()]},changed};
}
// Read the authoritative task snapshot under the same lock as evidence writers.
// The caller still rechecks its local identity after the await. This is an
// admission snapshot, not a transaction spanning an external browser download.
async function readGalleryEvidence(storage,locks,{taskId,createdAt,current}){
 if(typeof taskId!=='string'||!Number.isFinite(createdAt)||typeof current!=='function')throw Error('图库任务身份无效');
 const key=taskId?'galleryTask:'+taskId:'extractedImages';
 return withGalleryStorage(locks,async()=>{
  if(!current())return null;
  const latest=(await storage.get(key))[key];
  return current()&&latest&&(latest.taskId||'')===taskId&&(Number(latest.createdAt)||0)===createdAt&&Array.isArray(latest.images)?latest:null;
 });
}
async function commitGalleryEvidence(storage,locks,{taskId,createdAt,current,transform,acceptSnapshot=null,photoEvidenceRecords=[]}){
 if(typeof taskId!=='string'||!Number.isFinite(createdAt)||typeof current!=='function'||typeof transform!=='function'||!Array.isArray(photoEvidenceRecords)||photoEvidenceRecords.length>30)throw Error('图库任务身份无效');
 const key=taskId?'galleryTask:'+taskId:'extractedImages';
 return withGalleryStorage(locks,async()=>{
  const latest=(await storage.get(key))[key];
  if(!current()||!latest||(latest.taskId||'')!==taskId||(Number(latest.createdAt)||0)!==createdAt||!Array.isArray(latest.images))return null;
  if(acceptSnapshot&&(!await acceptSnapshot(latest)||!current()))return null;
  const images=transform(latest.images);
  if(!Array.isArray(images)||images.length!==latest.images.length||images.some((x,i)=>!x||x.resultId!==latest.images[i].resultId||x.url!==latest.images[i].url||x.engineId!==latest.images[i].engineId))throw Error('证据提交不能改变图库范围');
  const counts=new Map();for(const image of latest.images){const id=image.resultId||image.url;counts.set(id,(counts.get(id)||0)+1);}
  if(images.some((x,i)=>!sameData(x,latest.images[i])&&counts.get(x.resultId||x.url)!==1))throw Error('图片身份不唯一，未写入证据');
  const ledgerKey=PHOTO_EVIDENCE_KEY,oldLedger=(await storage.get(ledgerKey))[ledgerKey];
  const merged=mergePhotoEvidence(oldLedger,photoEvidenceRecords,taskId,createdAt,images);
  const imagesChanged=!sameData(images,latest.images);
  if(!imagesChanged&&!merged.changed)return latest;
  if(!current())return null;
  const next=imagesChanged?{...latest,images,updatedAt:Date.now()}:latest,values={[key]:next};
  if(imagesChanged&&taskId){const alias=(await storage.get('extractedImages')).extractedImages;if(alias?.taskId===taskId&&(Number(alias.createdAt)||0)===createdAt)values.extractedImages=next;}
  if(merged.changed)values[ledgerKey]=merged.ledger;
  if(!current()||acceptSnapshot&&(!await acceptSnapshot(latest)||!current()))return null;
  await storage.set(values);
  const saved=(await storage.get(key))[key];if(!sameData(saved,next))throw Error('图库证据写入未确认');
  if(imagesChanged&&taskId&&values.extractedImages&&!sameData((await storage.get('extractedImages')).extractedImages,next))throw Error('图库别名写入未确认');
  if(merged.changed&&!sameData((await storage.get(ledgerKey))[ledgerKey],merged.ledger))throw Error('照片证据库写入未确认');
  return saved;
 });
}
function preserveGalleryEvidence(snapshot,existing){
 // Comparison receipts have one authoritative writer: the named saved snapshot.
 // Never revive a receipt carried by a delayed publisher, even on generation changes.
 if(Array.isArray(snapshot.images))snapshot={...snapshot,images:snapshot.images.map(image=>{if(!image||!(Object.hasOwn(image,'hdBatchEvidence')||Object.hasOwn(image,'learnerComparisons')))return image;const {hdBatchEvidence,learnerComparisons,...clean}=image;return clean;})};
 if(!existing||snapshot.taskId!==existing.taskId||snapshot.createdAt!==existing.createdAt||!Array.isArray(snapshot.images)||!Array.isArray(existing.images))return snapshot;
 const byId=new Map(),duplicates=new Set();for(const image of existing.images){const id=image.resultId;if(!id)continue;if(byId.has(id))duplicates.add(id);byId.set(id,image);}
 const freshIds=new Set(),freshDuplicates=new Set();for(const image of snapshot.images){if(freshIds.has(image.resultId))freshDuplicates.add(image.resultId);freshIds.add(image.resultId);}
 return {...snapshot,images:snapshot.images.map(image=>{const id=image.resultId,old=byId.get(id);if(!id||duplicates.has(id)||freshDuplicates.has(id)||!old||image.url!==old.url||image.engineId!==old.engineId)return image;let next=retainAudit(image,old);
  // Source-page evidence must not survive a change of source URL or membership.
  const {hdBatchEvidence:discarded,...clean}=next;next=clean;
  const batch=old.hdBatchEvidence&&batchComparisonRecord({...next,hdBatchEvidence:old.hdBatchEvidence},old.hdBatchEvidence.urls,{taskId:snapshot.taskId,createdAt:snapshot.createdAt});if(batch)next={...next,hdBatchEvidence:batch};
  if(image.sourcePage===old.sourcePage&&JSON.stringify(image.sourcePages||[])===JSON.stringify(old.sourcePages||[])){const records=learnerComparisonRecords(old);if(records.length)next={...next,learnerComparisons:records};for(const k of ['sourcePageTitles','sourcePageTitle','sourcePageIndexedUrls','sourceText'])if(Object.prototype.hasOwnProperty.call(old,k))next={...next,[k]:old[k]};}return next;})};
}
return {PHOTO_EVIDENCE_KEY,photoEvidenceRecord,photoEvidenceLedger,readPhotoEvidenceLedger,readOriginalImageBytes,sniffRasterFormat,batchComparisonReceipt,batchComparisonRecord,batchComparisonMatches,appendBatchComparison,learnerComparisonReceipt,learnerComparisonRecords,appendLearnerComparison,learnerImageEvidence,parseLearnerImageEvidence,learnerImageCandidate,withGalleryStorage,readGalleryEvidence,commitGalleryEvidence,preserveGalleryEvidence,publicHttpsUrl,retainAudit,candidateKey,originalAuditIdentity,comparisonCardIdentity,currentComparisonCard,guardedVerificationPatch,selectAuditBatch,classify,keepLarge,explain,candidates,verifiedOriginalMatches,effectiveDimensions,chooseOriginalCandidate,verifyCandidates,verificationPatch,verifiedDecision,probeFailureCategory,dominantProbeFailure,mapLimit,MIN_LARGE_PIXELS};
});
