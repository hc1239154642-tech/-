/* Gallery quality classification; visual evidence is not inferred from a URL.
 * A missing preview size or an unverified original is a CANDIDATE, not failure.
 */
(function(root,factory){const identity=root?.JingSouIdentity||(typeof require==="function"?require("./resource/identity.js"):null);const api=factory(identity);if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.JingSouGalleryQuality=api;})(typeof globalThis!=="undefined"?globalThis:this,function(Identity){
"use strict";
if(!Identity)throw Error('JingSouIdentity unavailable');
const MIN_LARGE_PIXELS=4000000;
function positive(v){if(typeof v!=="number"&&!(typeof v==="string"&&/^\d+$/.test(v.trim())))return 0;const n=Number(v);return Number.isSafeInteger(n)&&n>0?n:0;}
function measuredPixels(w,h){return Number.isSafeInteger(w)&&w>0&&Number.isSafeInteger(h)&&h>0&&Number.isSafeInteger(w*h)?w*h:0;}
function validOriginalByteEvidence(value){
 if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).sort().join(",")!=="byteLength,finalUrl,method,mimeType,sha256")return null;
 if(!Number.isSafeInteger(value.byteLength)||value.byteLength<1||value.byteLength>16*1024*1024||typeof value.sha256!=="string"||!/^[a-f0-9]{64}$/i.test(value.sha256)||typeof value.mimeType!=="string"||!/^image\/(?:jpeg|png|webp|gif|bmp|avif|tiff?)$/i.test(value.mimeType)||value.method!=="fetched-bytes-sha256-v1")return null;
 const finalUrl=publicHttpsUrl(value.finalUrl);if(!finalUrl||finalUrl.href!==value.finalUrl)return null;
 return {byteLength:value.byteLength,finalUrl:finalUrl.href,mimeType:value.mimeType.toLowerCase(),method:value.method,sha256:value.sha256.toLowerCase()};
}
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
// Explicit desktop downloader handoff: public HTTP(S) names only. This is
// lexical admission, not a claim about DNS or the desktop client's redirects.
function externalDownloadUrl(raw){
 if(typeof raw!=="string"||raw.length>8192||/[\x00-\x20\x7f]/.test(raw))return null;
 try{
  const u=new URL(raw),host=u.hostname.toLowerCase().replace(/\.+$/,'');
  if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.port||host.includes(':')||/^\d+(?:\.\d+){3}$/.test(host)||/\.(?:test|invalid)$/.test(host))return null;
  const probe=new URL(u.href);probe.protocol='https:';
  if(!publicHttpsUrl(probe.href))return null;
  u.hash='';return u;
 }catch{return null;}
}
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
// Compare network resource identity, not cosmetic spelling or a fragment.
function candidateResourceKey(value){
 if(typeof value!=="string"||!value.trim())return "";
 const u=publicHttpsUrl(value.trim());if(!u)return "";
 u.hostname=u.hostname.toLowerCase().replace(/\.+$/,'');
 for(const key of [...u.searchParams.keys()])if(/^(?:token|access[_-]?token|auth(?:orization)?|auth[_-]?token|session(?:[_-]?id)?|sid|signature|sig|key|api[_-]?key|jwt|auth[_-]?key|hdnts|hdnea|awsaccesskeyid|googleaccessid|key-pair-id|policy|expires|x-amz-.+|x-goog-.+|__gda__|cf_clearance|__cf_bm)$/i.test(key))u.searchParams.delete(key);
 u.hash="";return u.href;
}
function redirectsToPreview(image,bytes){
 const preview=candidateResourceKey(image?.url);
 return !!preview&&candidateResourceKey(bytes?.finalUrl)===preview;
}
function selectedDetailPageCandidateUrls(image){
 if(!image||image.candidateKind==="detail-page-image")return [];
 const relations=Array.isArray(image.detailPageCandidates)?image.detailPageCandidates:[];
 const requested=Array.isArray(image.detailPageCandidateSelections)?image.detailPageCandidateSelections:[];
 const preview=candidateResourceKey(image.url),selected=[];
 for(const raw of requested.slice(0,12)){
  if(typeof raw!=="string")continue;
  const key=candidateResourceKey(raw);if(!key||key!==raw||key===preview)continue;
  const relation=relations.find(row=>row?.confidence==="low"&&row?.evidence==="same-origin-image-anchor"&&row.url===raw);
  if(!relation)continue;
  const candidate=publicHttpsUrl(relation.url),detailPage=publicHttpsUrl(relation.detailPageUrl);
  if(!candidate||candidate.href!==raw||!detailPage||detailPage.href!==relation.detailPageUrl||candidateResourceKey(relation.detailPageUrl)!==relation.detailPageUrl)continue;
  const width=Number(relation.width),height=Number(relation.height);
  const parentWidth=Number(image.width),parentHeight=Number(image.height);
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||
     width*height<250000||!Number.isSafeInteger(parentWidth)||!Number.isSafeInteger(parentHeight)||
     parentWidth<1||parentHeight<1||width*height<Math.max(250000,parentWidth*parentHeight*1.2))continue;
  if(!selected.includes(candidate.href))selected.push(candidate.href);
  if(selected.length>=3)break;
 }
 return selected;
}
function selectDetailPageCandidate(image,rawUrl){
 if(!image||typeof image!=="object"||Array.isArray(image)||image.candidateKind==="detail-page-image")throw Error("详情页候选不能作为独立原图核验对象");
 const key=candidateResourceKey(rawUrl);
 if(typeof rawUrl!=="string"||!key||key!==rawUrl||key===candidateResourceKey(image.url))throw Error("详情页候选地址无效");
 const relation=(Array.isArray(image.detailPageCandidates)?image.detailPageCandidates:[])
  .find(row=>row?.url===key&&row?.confidence==="low"&&row?.evidence==="same-origin-image-anchor");
 const candidate=relation&&publicHttpsUrl(relation.url),detailPage=relation&&publicHttpsUrl(relation.detailPageUrl);
 if(!candidate||candidate.href!==key||!detailPage||detailPage.href!==relation.detailPageUrl||candidateResourceKey(relation.detailPageUrl)!==relation.detailPageUrl)
  throw Error("详情页候选与当前父图关系未验证");
 const selected=selectedDetailPageCandidateUrls(image);
 if(selected.includes(key))return image;
 if(selected.length>=3)throw Error("每张图片最多显式选择三个详情页原图候选");
 const width=Number(relation.width),height=Number(relation.height);
 const parentWidth=Number(image.width),parentHeight=Number(image.height);
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||
    width*height<250000||!Number.isSafeInteger(parentWidth)||!Number.isSafeInteger(parentHeight)||
    parentWidth<1||parentHeight<1||width*height<Math.max(250000,parentWidth*parentHeight*1.2))
  throw Error("详情页候选未达到独立原图候选的尺寸门槛");
 return {...image,detailPageCandidateSelections:[...selected,key]};
}
function originalCandidateSources(image){
 if(image?.candidateKind==="detail-page-image")return [];
 const selected=selectedDetailPageCandidateUrls(image),selectedKeys=new Set(selected.map(candidateResourceKey));
 const detailUrls=new Set((Array.isArray(image?.detailPageCandidates)?image.detailPageCandidates:[])
  .map(x=>candidateResourceKey(x?.url)).filter(key=>key&&!selectedKeys.has(key)));
 return [image?.originalCandidateUrl,image?.originalUrl,
   ...(Array.isArray(image?.originalCandidateUrls)?image.originalCandidateUrls:[]),
   ...(Array.isArray(image?.variants)?image.variants.map(x=>typeof x==="string"?x:x?.url):[]),
   ...selected]
  .filter(raw=>typeof raw==="string"&&!detailUrls.has(candidateResourceKey(raw)));
}
function candidates(image){
 const preview=candidateResourceKey(image?.url);
 const sources=originalCandidateSources(image);
 const seen=new Set(),urls=[];
 for(const entry of sources){
   if(typeof entry!=="string")continue;
   const parsed=publicHttpsUrl(entry.trim()),key=candidateResourceKey(entry);
   if(!parsed||!key||key===preview||seen.has(key))continue;
   seen.add(key);urls.push(parsed.href);
 }
 return urls;
}
function verifiedOriginalMatches(image){
 const url=String(image?.verifiedOriginalUrl||"").trim(),bytes=validOriginalByteEvidence(image?.originalByteEvidence);
 if(image?.originalVerified!==true||!url||!bytes||redirectsToPreview(image,bytes)||!measuredPixels(image.originalWidth,image.originalHeight))return false;
 // A recorded asset identity must match the digest of these exact bytes.
 if(image.assetId!=null&&image.assetId!==""&&image.assetId!==Identity.assetId(bytes.sha256))return false;
 // Verification belongs to the CURRENT preferred URL, not an old variant
 // retained in originalCandidateUrls after an engine refresh.
 // Legacy dimensions without verifiedOriginalUrl cannot prove original quality.
 const current=chooseOriginalCandidate(image);
 return current.status==="candidate"&&current.url===url;
}
// One file-size metric for filtering, sorting and card labels. A verified
// current original carries the actual byte count in originalByteEvidence;
// legacy originalBytes/bytes remain metadata hints, never certification.
function effectiveBytes(image){
 if(verifiedOriginalMatches(image))return validOriginalByteEvidence(image.originalByteEvidence).byteLength;
 return positive(image?.originalBytes)||positive(image?.bytes);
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
 if(image?.candidateKind==="detail-page-image")return false;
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
   const sources=originalCandidateSources(image);
   const hasDistinct=sources.some(raw=>typeof raw==="string"&&raw.trim()&&raw.trim()!==preview&&(!candidateResourceKey(raw)||candidateResourceKey(raw)!==candidateResourceKey(preview)));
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
 if(image?.candidateKind==="detail-page-image")return {status:"no-original",attempted:0,failed:0,reason:"详情页低置信度候选不参与原图核验",urls:[]};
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
     const byteEvidence=validOriginalByteEvidence(loaded?.byteEvidence);
     if(!byteEvidence){recordFailure("BYTE_EVIDENCE_MISSING");continue;}
     if(redirectsToPreview(image,byteEvidence)){recordFailure("PREVIEW_REDIRECT");continue;}
     const entry={url,width:decision.width,height:decision.height,pixels:decision.pixels,status:decision.status,byteEvidence};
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
const ORIGINAL_AUDIT_FIELDS=['originalWidth','originalHeight','originalVerified','verifiedOriginalUrl','originalVerificationInputKey','originalVerificationCandidateKey','originalVerificationStatus','originalVerificationFailure','originalVerificationReason','originalByteEvidence','assetId','photoEvidenceId','photoEvidenceSyncStatus'];
function originalAuditIdentity(image){return JSON.stringify([image?.resultId||'',image?.engineId||'',image?.url||'',image?.sourcePage||'',Array.isArray(image?.sourcePages)?image.sourcePages:[],candidateKey(image),ORIGINAL_AUDIT_FIELDS.map(k=>image?.[k]??null)]);}
// A comparison can only authorize an advisory download for the same unique
// current card. Keep source and candidate provenance bound to the read snapshot.
function comparisonCardIdentity(image){return JSON.stringify([originalAuditIdentity(image),image?.variants??[],image?.originalCandidateUrl??null,image?.originalUrl??null]);}
function currentComparisonCard(rows,id,identity){if(!id||typeof identity!=='string'||!Array.isArray(rows))return null;const matches=rows.filter(row=>String(row?.resultId||row?.url||'')===id);return matches.length===1&&comparisonCardIdentity(matches[0])===identity?matches[0]:null;}
// Durable per-card batch checkpoint. Historical comparisons never grant a new download.
function isSafeGalleryGeneration(value){
 return (typeof value==="number"&&Number.isSafeInteger(value)&&value>=0)||
  (typeof value==="string"&&Number.isSafeInteger(Number(value))&&Number(value)>=0&&String(Number(value))===value);
}
function batchComparisonReceipt(image,choices,reference,result,context,now=Date.now()){
 const identity=comparisonCardIdentity(image),urls=choices.map(x=>typeof x==='string'?x:x.url);
 const {taskId,createdAt:rawCreatedAt}=context||{},createdAt=Number(rawCreatedAt),checked=result?.checked,best=result?.best||null;
 const dimensions=(w,h)=>measuredPixels(w,h)&&w<=8192&&h<=8192&&w*h<=24000000;
 if(typeof taskId!=='string'||!taskId||!isSafeGalleryGeneration(rawCreatedAt)||!image?.resultId||identity.length>16384||!Number.isSafeInteger(now)||now<1||now>Date.now()+1000||!urls.length||urls.length>6||new Set(urls).size!==urls.length||urls.some(u=>typeof u!=='string'||u.length>2048||!publicHttpsUrl(u)||u===image.url)||!dimensions(reference?.width,reference?.height)||checked!==Math.min(3,urls.length)||result.failed!==0||result.pending!==urls.length-checked)throw Error('批量比较凭证不完整');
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
function photoEvidenceRecord(image,checked,context,now=Date.now()){
 const taskId=context?.taskId,createdAt=context?.createdAt,bytes=validOriginalByteEvidence(checked?.byteEvidence);
 const preview=publicHttpsUrl(image?.url),candidate=publicHttpsUrl(checked?.url),resultId=String(image?.resultId||image?.url||"");
 if(typeof taskId!=="string"||!taskId||taskId.length>512||!Number.isSafeInteger(createdAt)||createdAt<1||typeof image?.engineId!=="string"||!image.engineId||image.engineId.length>128||!resultId||resultId.length>2048||!preview||preview.href!==image.url||!candidate||candidate.href!==checked.url||!bytes||redirectsToPreview(image,bytes)||!Number.isSafeInteger(now)||now<1||now>Date.now()+1000||!["verified-large","verified-below-threshold"].includes(checked?.status)||verifiedDecision(checked.width,checked.height).status!==checked.status)throw Error("照片证据身份或原图字节凭据无效");
 const selected=chooseOriginalCandidate(image);if(selected.status!=="candidate"||!selected.urls.includes(candidate.href))throw Error("验证地址不属于当前图片原图候选");
 const sourcePage=publicHttpsUrl(image.sourcePage)?.href||"",sourcePages=[...new Set([sourcePage,...(Array.isArray(image.sourcePages)?image.sourcePages:[]).map(x=>publicHttpsUrl(x)?.href)].filter(Boolean))].slice(0,32);
 const identity=Identity.galleryItemId(taskId,createdAt,image.engineId,resultId,preview.href);
 const evidenceId=Identity.photoEvidenceId(taskId,createdAt,image.engineId,resultId,bytes.sha256,candidate.href,bytes.finalUrl);
 const sourceId=Identity.sourceId(sourcePage);
 const record={format:"jingsou-photo-evidence",version:2,searchTaskId:Identity.searchTaskId(taskId),engineRunId:Identity.engineRunId(taskId,image.engineId),galleryId:Identity.galleryId(taskId),galleryItemId:identity,assetId:Identity.assetId(bytes.sha256),evidenceId,verificationId:Identity.verificationId(evidenceId),sourceId,sourceUrl:sourcePage,identity,taskId,createdAt,engineId:image.engineId,resultId,previewUrl:preview.href,sourcePage,sourcePages,candidateUrl:candidate.href,finalUrl:bytes.finalUrl,width:checked.width,height:checked.height,byteLength:bytes.byteLength,mimeType:bytes.mimeType,sha256:bytes.sha256,method:bytes.method,status:checked.status,verifiedAt:now};
 if(JSON.stringify(record).length>12288)throw Error("照片证据记录超限");return record;
}
const PHOTO_EVIDENCE_V1_KEYS="byteLength,candidateUrl,createdAt,engineId,evidenceId,finalUrl,format,height,identity,method,mimeType,previewUrl,resultId,sha256,sourcePage,sourcePages,status,taskId,verifiedAt,version,width";
const PHOTO_EVIDENCE_V2_KEYS="assetId,byteLength,candidateUrl,createdAt,engineId,engineRunId,evidenceId,finalUrl,format,galleryId,galleryItemId,height,identity,method,mimeType,previewUrl,resultId,searchTaskId,sha256,sourceId,sourcePage,sourcePages,sourceUrl,status,taskId,verificationId,verifiedAt,version,width";
function validPhotoEvidenceRecord(record){
 try{
  if(!record||typeof record!=="object"||Array.isArray(record)||record.format!=="jingsou-photo-evidence"||!([1,2].includes(record.version))||Object.keys(record).sort().join(",")!==(record.version===1?PHOTO_EVIDENCE_V1_KEYS:PHOTO_EVIDENCE_V2_KEYS))return false;
  if(typeof record.taskId!=="string"||!record.taskId||!Number.isSafeInteger(record.createdAt)||record.createdAt<1||typeof record.engineId!=="string"||!record.engineId||typeof record.resultId!=="string"||!record.resultId||!Number.isSafeInteger(record.verifiedAt)||record.verifiedAt<1||record.verifiedAt>Date.now()+1000||!["verified-large","verified-below-threshold"].includes(record.status)||!Number.isSafeInteger(record.width)||!Number.isSafeInteger(record.height)||verifiedDecision(record.width,record.height).status!==record.status||!Array.isArray(record.sourcePages)||record.sourcePages.length>32||typeof record.sourcePage!=="string"||(record.sourcePage&&(!publicHttpsUrl(record.sourcePage)||publicHttpsUrl(record.sourcePage).href!==record.sourcePage))||record.sourcePages.some(x=>!publicHttpsUrl(x)||publicHttpsUrl(x).href!==x))return false;
  // Provenance must be unique and include the declared primary source.
  if(new Set(record.sourcePages).size!==record.sourcePages.length||record.sourcePage&&!record.sourcePages.includes(record.sourcePage))return false;
  const preview=publicHttpsUrl(record.previewUrl),candidate=publicHttpsUrl(record.candidateUrl),finalUrl=publicHttpsUrl(record.finalUrl);
  const bytes=validOriginalByteEvidence({byteLength:record.byteLength,finalUrl:record.finalUrl,mimeType:record.mimeType,method:record.method,sha256:record.sha256});
  if(!preview||preview.href!==record.previewUrl||!candidate||candidate.href!==record.candidateUrl||!finalUrl||finalUrl.href!==record.finalUrl||!bytes)return false;
  const identity=Identity.galleryItemId(record.taskId,record.createdAt,record.engineId,record.resultId,record.previewUrl),evidenceId=Identity.photoEvidenceId(record.taskId,record.createdAt,record.engineId,record.resultId,record.sha256,record.candidateUrl,record.finalUrl);
  if(record.identity!==identity||record.evidenceId!==evidenceId)return false;
  if(record.version===1)return true;
  const sourceId=Identity.sourceId(record.sourcePage);
  return record.searchTaskId===Identity.searchTaskId(record.taskId)&&record.galleryId===Identity.galleryId(record.taskId)&&record.galleryItemId===identity&&record.engineRunId===Identity.engineRunId(record.taskId,record.engineId)&&record.assetId===Identity.assetId(record.sha256)&&record.verificationId===Identity.verificationId(evidenceId)&&record.sourceUrl===record.sourcePage&&record.sourceId===sourceId;
 }catch{return false;}
}
function upgradeLegacyPhotoEvidence(record){
 if(record?.version!==1)return record;
 const sourceId=Identity.sourceId(record.sourcePage);
 return {...record,version:2,searchTaskId:Identity.searchTaskId(record.taskId),engineRunId:Identity.engineRunId(record.taskId,record.engineId),galleryId:Identity.galleryId(record.taskId),galleryItemId:record.identity,assetId:Identity.assetId(record.sha256),verificationId:Identity.verificationId(record.evidenceId),sourceId,sourceUrl:record.sourcePage};
}
function samePhotoEvidencePayload(a,b){if(!validPhotoEvidenceRecord(a)||!validPhotoEvidenceRecord(b))return false;return sameData({...upgradeLegacyPhotoEvidence(a),verifiedAt:0},{...upgradeLegacyPhotoEvidence(b),verifiedAt:0});}
function normalizePhotoEvidenceLedger(value){
 if(value===undefined||value===null)return {schema:1,records:[]};
 if(!value||typeof value!=="object"||Array.isArray(value)||value.schema!==1||!Array.isArray(value.records)||value.records.length>10000)throw Error("照片证据库结构无效");
 const seen=new Map();for(const raw of value.records){if(!validPhotoEvidenceRecord(raw))throw Error("照片证据库包含无效记录");const row=upgradeLegacyPhotoEvidence(raw),old=seen.get(row.evidenceId);if(old&&!samePhotoEvidencePayload(old,row))throw Error("照片证据身份冲突");seen.set(row.evidenceId,row);}
 return {schema:1,records:[...seen.values()]};
}
function photoEvidenceLedger(raw){
 if(raw==null)return {version:1,entries:[]};
 if(raw?.schema===1&&Array.isArray(raw.records)){
  const normalized=normalizePhotoEvidenceLedger(raw);
  return {version:1,entries:normalized.records};
 }
 // M151 used {version:1,entries}; expose it read-only to the compatibility
 // reconciler. Normal writers still reject this envelope until explicit review.
 if(raw?.version===1&&Array.isArray(raw.entries)&&raw.entries.length<=10000)return {version:1,entries:raw.entries.slice()};
 throw Error('照片证据库结构无效');
}
async function readPhotoEvidenceLedger(storage,{taskId=null,assetId=null,limit=100}={}){
 if(!storage?.get)throw Error('照片证据存储不可用');
 if(taskId!==null&&(typeof taskId!=='string'||!taskId||taskId.length>512))throw Error('照片证据任务筛选无效');
 if(assetId!==null&&(typeof assetId!=="string"||!/^asset:sha256:[a-f0-9]{64}$/.test(assetId)))throw Error("照片证据资产筛选无效");
 if(!Number.isInteger(limit)||limit<1||limit>1000)throw Error('照片证据读取上限无效');
 const raw=(await storage.get(PHOTO_EVIDENCE_KEY))[PHOTO_EVIDENCE_KEY],ledger=photoEvidenceLedger(raw);
 const filtered=ledger.entries.filter(x=>(taskId===null||x.taskId===taskId)&&(assetId===null||x.assetId===assetId));
 return {version:1,total:filtered.length,entries:filtered.slice(-limit).reverse(),legacyFormat:raw?.version===1&&Array.isArray(raw.entries)};
}
function photoEvidenceMatchesImage(image,record,{taskId,createdAt}={}){
 if(!image||!validPhotoEvidenceRecord(record)||image.photoEvidenceSyncStatus!=="synced"||!image.photoEvidenceId)return false;
 const bytes=validOriginalByteEvidence(image.originalByteEvidence);
 if(!bytes||image.originalVerified!==true||record.evidenceId!==image.photoEvidenceId||
    record.taskId!==taskId||record.createdAt!==createdAt||
    record.engineId!==image.engineId||record.resultId!==String(image.resultId||image.url||"")||
    record.previewUrl!==image.url||record.candidateUrl!==image.verifiedOriginalUrl||
    record.finalUrl!==bytes.finalUrl||record.sha256!==bytes.sha256||
    record.byteLength!==bytes.byteLength||record.mimeType!==bytes.mimeType||
    record.width!==image.originalWidth||record.height!==image.originalHeight||
    record.assetId!==image.assetId||record.status!==image.originalVerificationStatus)return false;
 const identityFields=["searchTaskId","engineRunId","galleryId","galleryItemId","evidenceId","verificationId","sourceId","sourceUrl"];
 if(identityFields.some(field=>image[field]!=null&&image[field]!==record[field]))return false;
 const sourcePage=publicHttpsUrl(image.sourcePage)?.href||"";
 const sourcePages=[...new Set([sourcePage,...(Array.isArray(image.sourcePages)?image.sourcePages:[]).map(x=>publicHttpsUrl(x)?.href)].filter(Boolean))].slice(0,32);
 return record.sourcePage===sourcePage&&sameData(record.sourcePages,sourcePages);
}
async function readGalleryDownloadEvidence(storage,locks,{taskId,createdAt,current}){
 if(typeof taskId!=="string"||!Number.isSafeInteger(createdAt)||createdAt<1||typeof current!=="function")throw Error("图库下载证据任务身份无效");
 return withGalleryStorage(locks,async()=>{
  if(!current())return null;
  const key=taskId?"galleryTask:"+taskId:"extractedImages",values=await storage.get([key,"extractedImages",PHOTO_EVIDENCE_KEY]);
  const snapshot=values[key]||(values.extractedImages?.taskId===taskId?values.extractedImages:null);
  if(!current()||!snapshot||(snapshot.taskId||"")!==taskId||!Number.isSafeInteger(snapshot.createdAt)||snapshot.createdAt!==createdAt||!Array.isArray(snapshot.images))return null;
  const ledger=photoEvidenceLedger(values[PHOTO_EVIDENCE_KEY]);
  return {snapshot,photoEvidence:ledger.entries.filter(row=>row.taskId===taskId&&row.createdAt===createdAt)};
 });
}

function guardedVerificationPatch(image,identity,checked,context=null){
 if(typeof identity!=='string'||originalAuditIdentity(image)!==identity)return {};
 return verificationPatch(image,checked,context);
}
function verificationPatch(image,checked,context=null){
 if(checked?.status==="verified-large"||checked?.status==="verified-below-threshold"){
  const existing=candidates(image),bytes=validOriginalByteEvidence(checked?.byteEvidence);
  if(!bytes||checked.assetId!=null&&checked.assetId!==Identity.assetId(bytes.sha256)||redirectsToPreview(image,bytes)||!existing.includes(checked.url)||verifiedDecision(checked.width,checked.height).status!==checked.status)return {};
  const ordered=[checked.url,...existing.filter(url=>url!==checked.url)],record=context?photoEvidenceRecord(image,checked,context):null;
  return {originalCandidateUrl:checked.url,originalCandidateUrls:ordered,originalVerificationInputKey:candidateKey(image),originalWidth:checked.width,originalHeight:checked.height,originalVerified:true,verifiedOriginalUrl:checked.url,originalByteEvidence:bytes,assetId:Identity.assetId(bytes.sha256),photoEvidenceId:record?.evidenceId||"",photoEvidenceSyncStatus:record?"pending":"not-synced",originalVerificationStatus:checked.status,originalVerificationFailure:dominantProbeFailure(checked.failureCategories),originalVerificationReason:checked.reason,...(record?{searchTaskId:record.searchTaskId,engineRunId:record.engineRunId,galleryId:record.galleryId,galleryItemId:record.galleryItemId,assetId:record.assetId,evidenceId:record.evidenceId,verificationId:record.verificationId,sourceId:record.sourceId,sourceUrl:record.sourceUrl}:{})};
 }
 if(!["unverified","no-original"].includes(checked?.status))return {};
 return {originalVerified:false,verifiedOriginalUrl:"",originalVerificationInputKey:"",originalByteEvidence:null,photoEvidenceId:"",photoEvidenceSyncStatus:"not-applicable",originalVerificationCandidateKey:candidateKey(image),originalVerificationFailure:dominantProbeFailure(checked?.failureCategories),originalVerificationStatus:checked?.status||"unverified",originalVerificationReason:String(checked?.reason||"原图未核验").slice(0,180)};
}

// A progressive refresh must not erase already saved audit evidence for the
// same card. The input candidate fingerprint also covers promoted fallbacks.
function retainAudit(fresh,saved,context=null){
 if(!fresh?.resultId||fresh.resultId!==saved?.resultId||fresh.url!==saved.url||fresh.engineId!==saved.engineId||fresh.sourcePage!==saved.sourcePage||!sameData(fresh.sourcePages||[],saved.sourcePages||[]))return fresh;
 const freshKey=candidateKey(fresh),savedKey=candidateKey(saved);
 if(freshKey!==savedKey&&freshKey!==saved.originalVerificationInputKey)return fresh;
 if(verifiedOriginalMatches(saved)){
  const patch=verificationPatch(fresh,{status:verifiedDecision(saved.originalWidth,saved.originalHeight).status,url:saved.verifiedOriginalUrl,width:saved.originalWidth,height:saved.originalHeight,byteEvidence:saved.originalByteEvidence,reason:saved.originalVerificationReason});
  if(!patch.originalVerified)return fresh;
  const next={...fresh,...patch,photoEvidenceId:saved.photoEvidenceId||"",photoEvidenceSyncStatus:saved.photoEvidenceSyncStatus||"pending",originalVerificationFailure:saved.originalVerificationFailure||""};
  // The named snapshot owns the synced receipt. Retain its complete canonical
  // identity only for the exact same task generation, card, candidate and bytes.
  const fields=['searchTaskId','engineRunId','galleryId','galleryItemId','evidenceId','verificationId','sourceId','sourceUrl'];
  if(saved.photoEvidenceId||saved.photoEvidenceSyncStatus==='synced'){
   for(const k of fields)delete next[k];
   next.photoEvidenceSyncStatus='pending';
   if(context)try{
    const record=photoEvidenceRecord(next,{status:verifiedDecision(saved.originalWidth,saved.originalHeight).status,url:saved.verifiedOriginalUrl,width:saved.originalWidth,height:saved.originalHeight,byteEvidence:saved.originalByteEvidence},context);
    if(saved.photoEvidenceId===record.evidenceId){
     for(const k of fields)if(Object.hasOwn(saved,k)&&saved[k]===record[k])next[k]=saved[k];
     if(saved.photoEvidenceSyncStatus==='synced'&&fields.every(k=>Object.hasOwn(next,k)))next.photoEvidenceSyncStatus='synced';
    }else next.photoEvidenceId='';
   }catch{next.photoEvidenceId='';}
  }
  return next;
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
 const eligible=image=>image?.candidateKind!=="detail-page-image";
 const hasSelection=images.some(image=>eligible(image)&&chosen.has(identify(image)));
 const untested=image=>{
   if(!eligible(image))return false;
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
 const explicit=images.filter(image=>eligible(image)&&chosen.has(identify(image)));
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
const PHOTO_EVIDENCE_KEY='jingsouPhotoEvidenceV1';
function sameData(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;if(Array.isArray(a))return a.length===b.length&&a.every((v,i)=>sameData(v,b[i]));const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&sameData(a[k],b[k]));}
async function restoreCommittedValues(storage,before,committed){
 const keys=Object.keys(committed),current=(await storage.get(keys))||{},restore={},remove=[],conflicts=[];
 for(const key of keys){
  const beforeHas=Object.hasOwn(before,key),currentHas=Object.hasOwn(current,key);
  if(currentHas===beforeHas&&sameData(current[key],before[key]))continue;
  if(currentHas&&sameData(current[key],committed[key])){
   if(beforeHas)restore[key]=before[key];else remove.push(key);
  }else conflicts.push(key);
 }
 if(Object.keys(restore).length)await storage.set(restore);
 if(remove.length){if(typeof storage.remove!=='function')throw Error('图库存储不支持补偿删除');await storage.remove(remove);}
 const verified=(await storage.get(keys))||{};
 const mismatches=keys.filter(key=>Object.hasOwn(verified,key)!==Object.hasOwn(before,key)||!sameData(verified[key],before[key]));
 if(conflicts.length||mismatches.length)throw Error('补偿回滚存在并发冲突或回读不一致：'+[...new Set([...conflicts,...mismatches])].join(','));
}
function appendPhotoEvidenceRecords(value,incoming){
 const ledger=normalizePhotoEvidenceLedger(value),rows=ledger.records.slice(),seen=new Map(rows.map(x=>[x.evidenceId,x]));
 for(const row of incoming){if(!validPhotoEvidenceRecord(row))throw Error("照片证据记录无效");const old=seen.get(row.evidenceId);if(old){if(!samePhotoEvidencePayload(old,row))throw Error("重复照片证据内容冲突");continue;}rows.push(row);seen.set(row.evidenceId,row);}
 if(rows.length>10000)throw Error("照片证据库容量已满；未丢弃历史记录");return {schema:1,records:rows};
}
function withGalleryStorage(locks,action){if(!locks?.request)throw Error('图库存储锁不可用');return locks.request(GALLERY_STORAGE_LOCK,action);}
// Read the authoritative task snapshot under the same lock as evidence writers.
// The caller still rechecks its local identity after the await. This is an
// admission snapshot, not a transaction spanning an external browser download.
async function readGalleryEvidence(storage,locks,{taskId,createdAt,current}){
 if(typeof taskId!=='string'||!isSafeGalleryGeneration(createdAt)||typeof current!=='function')throw Error('图库任务身份无效');
 createdAt=Number(createdAt);
 const key=taskId?'galleryTask:'+taskId:'extractedImages';
 return withGalleryStorage(locks,async()=>{
  if(!current())return null;
  const latest=(await storage.get(key))[key];
  return current()&&latest&&(latest.taskId||'')===taskId&&isSafeGalleryGeneration(latest.createdAt)&&Number(latest.createdAt)===createdAt&&Array.isArray(latest.images)?latest:null;
 });
}
async function commitGalleryEvidence(storage,locks,{taskId,createdAt,current,transform,acceptSnapshot=null,photoEvidenceRecords=[]}){
 if(typeof taskId!=='string'||!isSafeGalleryGeneration(createdAt)||typeof current!=='function'||typeof transform!=='function')throw Error('图库任务身份无效');
 createdAt=Number(createdAt);
 if(!Array.isArray(photoEvidenceRecords)||photoEvidenceRecords.length>30)throw Error('照片证据批次无效');
 // Keep caller-owned receipts independent of the pending storage lock.
 photoEvidenceRecords=structuredClone(photoEvidenceRecords);
 const key=taskId?'galleryTask:'+taskId:'extractedImages';
 return withGalleryStorage(locks,async()=>{
  const latest=(await storage.get(key))[key];
  if(!current()||!latest||(latest.taskId||'')!==taskId||!isSafeGalleryGeneration(latest.createdAt)||Number(latest.createdAt)!==createdAt||!Array.isArray(latest.images))return null;
  if(acceptSnapshot&&(!await acceptSnapshot(latest)||!current()))return null;
  const rawImages=transform(latest.images);
  if(!Array.isArray(rawImages)||rawImages.length!==latest.images.length||rawImages.some((x,i)=>!x||x.resultId!==latest.images[i].resultId||x.url!==latest.images[i].url||x.engineId!==latest.images[i].engineId))throw Error('证据提交不能改变图库范围');
  const counts=new Map();for(const image of latest.images){const id=image.resultId||image.url;counts.set(id,(counts.get(id)||0)+1);}
  if(rawImages.some((x,i)=>!sameData(x,latest.images[i])&&counts.get(x.resultId||x.url)!==1))throw Error('图片身份不唯一，未写入证据');
  let images=rawImages,ledger=null,ledgerChanged=false;
  if(photoEvidenceRecords.length){
   if(photoEvidenceRecords.some(row=>!validPhotoEvidenceRecord(row)||row.taskId!==taskId||row.createdAt!==createdAt))throw Error('照片证据与当前图库任务身份不符');
   // Upgrade validated historical receipts before linking or persisting them.
   photoEvidenceRecords=photoEvidenceRecords.map(upgradeLegacyPhotoEvidence);
   const used=new Set();
   images=rawImages.map(image=>{
    const matches=photoEvidenceRecords.filter(row=>row.engineId===image.engineId&&row.resultId===String(image.resultId||image.url||'')&&row.previewUrl===image.url);
    if(!matches.length)return image;
    if(matches.length!==1||used.has(matches[0].evidenceId))throw Error('照片证据与图库图片身份不唯一');
    const row=matches[0],bytes=validOriginalByteEvidence(image.originalByteEvidence);
    const identityFields=['searchTaskId','engineRunId','galleryId','galleryItemId','assetId','evidenceId','verificationId','sourceId','sourceUrl'];
    if(!verifiedOriginalMatches(image)||image.verifiedOriginalUrl!==row.candidateUrl||image.originalWidth!==row.width||image.originalHeight!==row.height||!bytes||image.photoEvidenceId!==row.evidenceId||identityFields.some(k=>Object.hasOwn(image,k)&&image[k]!==row[k]))throw Error('照片证据与图库跨模块身份或验证结果不一致');
    // Bind the full receipt to the current card, not merely the byte hash.
    const expected=photoEvidenceRecord(image,{url:image.verifiedOriginalUrl,width:image.originalWidth,height:image.originalHeight,status:row.status,byteEvidence:bytes},{taskId,createdAt},row.verifiedAt);
    if(!sameData(row,expected))throw Error('照片证据与图库来源或原图字节回执不一致');
    used.add(row.evidenceId);return {...image,searchTaskId:row.searchTaskId,engineRunId:row.engineRunId,galleryId:row.galleryId,galleryItemId:row.galleryItemId,assetId:row.assetId,evidenceId:row.evidenceId,verificationId:row.verificationId,sourceId:row.sourceId,sourceUrl:row.sourceUrl,photoEvidenceSyncStatus:'synced'};
   });
   if(used.size!==photoEvidenceRecords.length)throw Error('照片证据未能唯一关联到图库图片');
   const oldLedger=normalizePhotoEvidenceLedger((await storage.get(PHOTO_EVIDENCE_KEY))[PHOTO_EVIDENCE_KEY]);
   ledger=appendPhotoEvidenceRecords(oldLedger,photoEvidenceRecords);ledgerChanged=!sameData(ledger,oldLedger);
  }
  const changed=!sameData(images,latest.images)||ledgerChanged;if(!changed)return latest;if(!current())return null;
  const next={...latest,images,galleryWriteRevision:(Number.isSafeInteger(latest.galleryWriteRevision)?latest.galleryWriteRevision:0)+1,updatedAt:Date.now()},values={[key]:next};
  if(taskId){const alias=(await storage.get('extractedImages')).extractedImages;if(alias?.taskId===taskId&&isSafeGalleryGeneration(alias.createdAt)&&Number(alias.createdAt)===createdAt)values.extractedImages=next;}
  if(ledgerChanged)values[PHOTO_EVIDENCE_KEY]=ledger;
  if(!current()||acceptSnapshot&&(!await acceptSnapshot(latest)||!current()))return null;
  const before=(await storage.get(Object.keys(values)))||{};
  // The backup read can yield to cancellation or a different gallery selection.
  if(!current())return null;
  try{
   await storage.set(values);
   const readback=(await storage.get(Object.keys(values)))||{};
   if(!sameData(readback[key],next))throw Error('图库证据写入未确认');
   if(taskId&&values.extractedImages&&!sameData(readback.extractedImages,next))throw Error('图库别名写入未确认');
   if(ledgerChanged&&!sameData(normalizePhotoEvidenceLedger(readback[PHOTO_EVIDENCE_KEY]),ledger))throw Error('照片证据同步回读未确认');
   return readback[key];
  }catch(error){
   try{await restoreCommittedValues(storage,before,values);}
   catch(rollbackError){const failure=Error('图库证据提交失败，补偿回滚未能确认：'+String(rollbackError?.message||rollbackError));failure.cause=error;throw failure;}
   throw error;
  }
 });
}
async function readPhotoEvidence(storage,locks,{taskId,createdAt,current=()=>true}){
 if(typeof taskId!=='string'||!taskId||!Number.isSafeInteger(createdAt)||typeof current!=='function')throw Error('照片证据查询身份无效');
 return withGalleryStorage(locks,async()=>{if(!current())return null;const ledger=normalizePhotoEvidenceLedger((await storage.get(PHOTO_EVIDENCE_KEY))[PHOTO_EVIDENCE_KEY]);if(!current())return null;return ledger.records.filter(row=>row.taskId===taskId&&row.createdAt===createdAt);});
}
// Explicit, scoped legacy migration. Only a complete already-recorded byte receipt
// can supply identity fields; unmatched or conflicting cards remain untouched.


/* Read-only M151 opaque identity audit; source equality is not ID equivalence. */
async function auditLegacyIdentityIndex(raw,data,digest=globalThis.crypto?.subtle?.digest?.bind(globalThis.crypto.subtle)){
 const out={entries:0,valid:0,invalid:0,duplicate:0,matchedSource:0,changedSource:0,missingSource:0,unsupportedStore:0,unverified:0};
 if(raw==null)return out;
 const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
 const exact=(x,keys)=>plain(x)&&Object.keys(x).sort().join(',')===keys.slice().sort().join(',');
 const part=(x,n)=>typeof x==='string'&&x.length>0&&x.length<=n&&x.trim()===x&&!/[\x00-\x1f\x7f]/.test(x);
 const refs=['searchTaskId','engineRunId','galleryId','galleryItemId','evidenceId','sourceId','verificationId','sessionId'];
 if(!exact(raw,['version','entries'])||raw.version!==1||!Array.isArray(raw.entries)||raw.entries.length>20000){out.invalid++;return out;}
 out.entries=raw.entries.length;
 function canonical(v,seen=new Set(),depth=0){
  if(depth>64)throw Error('legacy nesting');
  if(v===null||typeof v==='string'||typeof v==='boolean')return JSON.stringify(v);
  if(typeof v==='number')return Number.isFinite(v)?JSON.stringify(v):null;
  if(typeof v!=='object'||seen.has(v))throw Error('legacy data');
  seen.add(v);let result;
  if(Array.isArray(v))result='['+v.map(x=>canonical(x,seen,depth+1)??'null').join(',')+']';
  else if(plain(v))result='{'+Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonical(v[k],seen,depth+1)).join(',')+'}';
  else throw Error('legacy data');
  seen.delete(v);if(result.length>2*1024*1024)throw Error('legacy size');return result;
 }
 const counts=new Map(),sources=new Map();
 for(const x of raw.entries){if(typeof x?.legacyKey==='string')counts.set(x.legacyKey,(counts.get(x.legacyKey)||0)+1);if(x?.store==='galleryTask'&&part(x.key,1024))sources.set(x.key,(sources.get(x.key)||0)+1);}
 let budget=0;
 for(const x of raw.entries){
  if(!exact(x,['legacyKey','namespace','store','key','sourceFingerprint','refs','createdAt','updatedAt'])||!part(x.namespace,128)||!part(x.store,64)||!part(x.key,1024)||x.legacyKey!==JSON.stringify([x.namespace,x.store,x.key])||!/^[a-f0-9]{64}$/.test(x.sourceFingerprint)||!Number.isSafeInteger(x.createdAt)||x.createdAt<1||!Number.isSafeInteger(x.updatedAt)||x.updatedAt<x.createdAt||!exact(x.refs,[...refs,'assetId'])||refs.some(k=>typeof x.refs[k]!=='string'||!x.refs[k].trim()||x.refs[k].trim()!==x.refs[k]||x.refs[k].length>512)||x.refs.engineRunId===x.refs.searchTaskId||x.refs.galleryItemId===x.refs.galleryId||x.refs.assetId!==null&&!(typeof x.refs.assetId==='string'&&/^asset:sha256:[a-f0-9]{64}$/i.test(x.refs.assetId))){out.invalid++;continue;}
  if(counts.get(x.legacyKey)!==1||x.store==='galleryTask'&&sources.get(x.key)!==1){out.duplicate++;continue;}
  out.valid++;
  if(x.store!=='galleryTask'){out.unsupportedStore++;continue;}
  const key='galleryTask:'+x.key;
  if(!Object.hasOwn(data,key)||data[key]?.taskId!==x.key){out.missingSource++;continue;}
  if(typeof digest!=='function'){out.unverified++;continue;}
  try{
   const serialized=canonical(data[key]);budget+=serialized.length;
   if(budget>16*1024*1024){out.unverified++;continue;}
   const hash=await digest('SHA-256',new TextEncoder().encode(serialized));
   const actual=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
   if(!/^[a-f0-9]{64}$/.test(actual)){out.unverified++;continue;}
   if(actual===x.sourceFingerprint)out.matchedSource++;else out.changedSource++;
  }catch{out.unverified++;}
 }
 return out;
}

async function auditSavedPhotoEvidence(storage,locks){
 if(!storage?.get)throw Error('照片证据存储不可用');
 return withGalleryStorage(locks,async()=>{
  const wanted=k=>k.startsWith('galleryTask:')||[PHOTO_EVIDENCE_KEY,'extractedImages','jingsouIdentityMigrationV1'].includes(k);
  let data;
  if(typeof storage.getKeys==='function'){
   const keys=(await storage.getKeys()).filter(wanted);
   if(keys.filter(k=>k.startsWith('galleryTask:')).length>1000)throw Error('图库数量超过本次核对上限');
   data=await storage.get(keys);
  }else data=await storage.get(null);
  const raw=data[PHOTO_EVIDENCE_KEY],legacyIndex=data.jingsouIdentityMigrationV1;
  const report={galleries:0,galleryVerified:0,ledgerEntries:0,matched:0,galleryOnly:0,ledgerOnly:0,conflicts:0,invalidRecords:0,legacyRecords:0,needsIdentity:0,unmappedActiveGallery:0,legacyIndexPresent:legacyIndex!=null,consistent:false};
  if(raw!=null&&(raw.schema!==1||!Array.isArray(raw.records)||raw.records.length>10000))throw Error('照片证据库结构无效');
  const rows=new Map(),used=new Set();
  for(const row of raw?.records||[]){
   report.ledgerEntries++;
   if(!validPhotoEvidenceRecord(row)){report.invalidRecords++;continue;}
   if(row.version===1)report.legacyRecords++;
   const list=rows.get(row.evidenceId)||[];list.push(upgradeLegacyPhotoEvidence(row));rows.set(row.evidenceId,list);
  }
  const tasks=Object.entries(data).filter(([key])=>key.startsWith('galleryTask:'));
  if(tasks.length>1000)throw Error('图库数量超过本次核对上限');
  let total=0;
  const fields=['searchTaskId','engineRunId','galleryId','galleryItemId','assetId','evidenceId','verificationId','sourceId','sourceUrl'];
  for(const [key,task] of tasks){
   if(!task||typeof task.taskId!=='string'||!task.taskId||key!=='galleryTask:'+task.taskId||!Number.isSafeInteger(task.createdAt)||task.createdAt<1||!Array.isArray(task.images)){report.invalidRecords++;continue;}
   report.galleries++;total+=task.images.length;if(total>100000)throw Error('图片数量超过本次核对上限');
   const counts=new Map();for(const image of task.images){const id=image?.resultId||image?.url;counts.set(id,(counts.get(id)||0)+1);}
   for(const image of task.images){
    if(!image||image.originalVerified!==true&&!image.photoEvidenceId)continue;
    report.galleryVerified++;
    const list=rows.get(image.photoEvidenceId)||[];
    if(!list.length){report.galleryOnly++;continue;}
    for(const row of list)used.add(row.evidenceId);
    if(list.length!==1||counts.get(image.resultId||image.url)!==1){report.conflicts++;continue;}
    const row=list[0];
    try{
     if(!verifiedOriginalMatches(image)||fields.some(k=>Object.hasOwn(image,k)&&image[k]!==row[k]))throw Error('identity');
     const expected=photoEvidenceRecord(image,{url:image.verifiedOriginalUrl,width:image.originalWidth,height:image.originalHeight,status:row.status,byteEvidence:image.originalByteEvidence},{taskId:task.taskId,createdAt:task.createdAt},row.verifiedAt);
     if(!sameData(expected,row))throw Error('evidence');
     report.matched++;
     if(fields.some(k=>!Object.hasOwn(image,k))||image.photoEvidenceSyncStatus!=='synced')report.needsIdentity++;
    }catch{report.conflicts++;}
   }
  }
  for(const [id,list] of rows){if(!used.has(id)){report.ledgerOnly+=list.length;if(list.length>1)report.conflicts++;}}
  const alias=data.extractedImages;
  if(alias!=null){const named=alias?.taskId?data['galleryTask:'+alias.taskId]:null;if(!named)report.unmappedActiveGallery++;else if(!sameData(named,alias))report.conflicts++;}
  report.legacyIndex=await auditLegacyIdentityIndex(legacyIndex,data);
  report.consistent=!report.galleryOnly&&!report.ledgerOnly&&!report.conflicts&&!report.invalidRecords&&!report.unmappedActiveGallery;
  return report;
 });
}

async function migrateSavedPhotoEvidence(storage,locks,{taskId,createdAt,current=()=>true,apply=false,prepare=false,expectedSnapshot=null}){
 if(typeof taskId!=='string'||!taskId||!Number.isSafeInteger(createdAt)||createdAt<1||typeof current!=='function'||typeof apply!=='boolean')throw Error('照片证据迁移任务身份无效');
 const key='galleryTask:'+taskId,keys=[key,'extractedImages',PHOTO_EVIDENCE_KEY];
 return withGalleryStorage(locks,async()=>{
  const before=await storage.get(keys),latest=before[key],raw=before[PHOTO_EVIDENCE_KEY];
  if(!current()||latest?.taskId!==taskId||latest.createdAt!==createdAt||latest.running===true||!Array.isArray(latest.images)||expectedSnapshot&&!sameData(before,expectedSnapshot))throw Error('照片证据迁移图库已变化');
  const ledger=normalizePhotoEvidenceLedger(raw),byId=new Map(ledger.records.map(row=>[row.evidenceId,row])),counts=new Map(),rawCounts=new Map(),accepted=new Set();
  for(const i of latest.images){const id=i.resultId||i.url;counts.set(id,(counts.get(id)||0)+1);}
  for(const row of raw?.records||[])rawCounts.set(row.evidenceId,(rawCounts.get(row.evidenceId)||0)+1);
  let matched=0,unresolved=0,conflicts=0,changed=0;
  const fields=['searchTaskId','engineRunId','galleryId','galleryItemId','assetId','evidenceId','verificationId','sourceId','sourceUrl'];
  const images=latest.images.map(image=>{
   if(image.originalVerified!==true&&!image.photoEvidenceId)return image;
   const row=byId.get(image.photoEvidenceId);
   if(!row||!image.originalByteEvidence){unresolved++;return image;}
   try{
    if(counts.get(image.resultId||image.url)!==1||rawCounts.get(row.evidenceId)!==1||!verifiedOriginalMatches(image)||fields.some(k=>Object.hasOwn(image,k)&&image[k]!==row[k]))throw Error('identity');
    const expected=photoEvidenceRecord(image,{url:image.verifiedOriginalUrl,width:image.originalWidth,height:image.originalHeight,status:row.status,byteEvidence:image.originalByteEvidence},{taskId,createdAt},row.verifiedAt);
    if(!sameData(expected,row))throw Error('evidence');
   }catch{conflicts++;return image;}
   matched++;accepted.add(row.evidenceId);const next={...image,...Object.fromEntries(fields.map(k=>[k,row[k]])),photoEvidenceSyncStatus:'synced'};
   if(!sameData(next,image))changed++;return next;
  });
  const upgraded=(raw?.records||[]).filter(row=>row.version===1&&accepted.has(row.evidenceId)).length;
  const summary={matched,unresolved,conflicts,changed,upgraded,applied:false};
  // Mixed unresolved or conflicting plans are read-only. Bind confirmation to exact preview.
  if(conflicts||unresolved)return summary;
  if(!apply){if(prepare&&(changed||upgraded))Object.defineProperty(summary,'commit',{value:()=>migrateSavedPhotoEvidence(storage,locks,{taskId,createdAt,current,apply:true,expectedSnapshot:before}),enumerable:false});return summary;}
  if(!changed&&!upgraded)return summary;
  if(!current())throw Error('照片证据迁移图库已变化');
  const values={},next={...latest,images,updatedAt:Date.now()};
  if(changed){values[key]=next;const alias=before.extractedImages;if(alias?.taskId===taskId&&alias.createdAt===createdAt){if(!sameData(alias,latest))throw Error('照片证据迁移活动图库冲突');values.extractedImages=next;}}
  if(upgraded)values[PHOTO_EVIDENCE_KEY]={...raw,records:raw.records.map(row=>accepted.has(row.evidenceId)?upgradeLegacyPhotoEvidence(row):row)};
  const check=await storage.get(keys);if(!current()||!sameData(check,before))throw Error('照片证据迁移存储已变化');
  try{await storage.set(values);const read=await storage.get(Object.keys(values));if(!current()||Object.keys(values).some(k=>!sameData(read[k],values[k])))throw Error('照片证据迁移回读未确认');}
  catch(error){await restoreCommittedValues(storage,before,values);throw error;}
  return {...summary,applied:true};
 });
}
function preserveGalleryEvidence(snapshot,existing){
 // Comparison receipts have one authoritative writer: the named saved snapshot.
 // Never revive a receipt carried by a delayed publisher, even on generation changes.
 if(Array.isArray(snapshot.images))snapshot={...snapshot,images:snapshot.images.map(image=>{if(!image||!(Object.hasOwn(image,'hdBatchEvidence')||Object.hasOwn(image,'learnerComparisons')))return image;const {hdBatchEvidence,learnerComparisons,...clean}=image;return clean;})};
 if(!existing||snapshot.taskId!==existing.taskId||snapshot.createdAt!==existing.createdAt||!Array.isArray(snapshot.images)||!Array.isArray(existing.images))return snapshot;
 const byId=new Map(),duplicates=new Set();for(const image of existing.images){const id=image.resultId;if(!id)continue;if(byId.has(id))duplicates.add(id);byId.set(id,image);}
 const freshIds=new Set(),freshDuplicates=new Set();for(const image of snapshot.images){if(freshIds.has(image.resultId))freshDuplicates.add(image.resultId);freshIds.add(image.resultId);}
 return {...snapshot,images:snapshot.images.map(image=>{const id=image.resultId,old=byId.get(id);if(!id||duplicates.has(id)||freshDuplicates.has(id)||!old||image.url!==old.url||image.engineId!==old.engineId)return image;let next=retainAudit(image,old,{taskId:snapshot.taskId,createdAt:snapshot.createdAt});
  // Source-page evidence must not survive a change of source URL or membership.
  const {hdBatchEvidence:discarded,...clean}=next;next=clean;
  const batch=old.hdBatchEvidence&&batchComparisonRecord({...next,hdBatchEvidence:old.hdBatchEvidence},old.hdBatchEvidence.urls,{taskId:snapshot.taskId,createdAt:snapshot.createdAt});if(batch)next={...next,hdBatchEvidence:batch};
  if(image.sourcePage===old.sourcePage&&JSON.stringify(image.sourcePages||[])===JSON.stringify(old.sourcePages||[])){const records=learnerComparisonRecords(old);if(records.length)next={...next,learnerComparisons:records};for(const k of ['sourcePageTitles','sourcePageTitle','sourcePageIndexedUrls','sourceText'])if(Object.prototype.hasOwnProperty.call(old,k))next={...next,[k]:old[k]};}return next;})};
}
return {photoEvidenceLedger,readPhotoEvidenceLedger,readGalleryDownloadEvidence,photoEvidenceMatchesImage,selectedDetailPageCandidateUrls,selectDetailPageCandidate,batchComparisonReceipt,batchComparisonRecord,batchComparisonMatches,appendBatchComparison,learnerComparisonReceipt,learnerComparisonRecords,appendLearnerComparison,learnerImageEvidence,parseLearnerImageEvidence,learnerImageCandidate,withGalleryStorage,readGalleryEvidence,commitGalleryEvidence,readPhotoEvidence,auditLegacyIdentityIndex,auditSavedPhotoEvidence,migrateSavedPhotoEvidence,photoEvidenceRecord,validPhotoEvidenceRecord,validOriginalByteEvidence,PHOTO_EVIDENCE_KEY,preserveGalleryEvidence,publicHttpsUrl,externalDownloadUrl,retainAudit,candidateKey,originalAuditIdentity,comparisonCardIdentity,currentComparisonCard,guardedVerificationPatch,selectAuditBatch,classify,keepLarge,explain,candidates,verifiedOriginalMatches,effectiveBytes,effectiveDimensions,chooseOriginalCandidate,verifyCandidates,verificationPatch,verifiedDecision,probeFailureCategory,dominantProbeFailure,mapLimit,MIN_LARGE_PIXELS};
});
