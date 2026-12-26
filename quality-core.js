/* JingSou v1.19.28 - pure quality/report functions; no network or URL persistence. */
(function(root,factory){
  const api=factory();
  if(typeof module==="object" && module.exports)module.exports=api;
  if(root)root.JingSouQualityCore=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const TERMINAL=new Set(["completed","interrupted","canceled"]);
  const clean=(v,max=140)=>String(v??"").replace(/https?:\/\/\S+/gi,"[URL_REDACTED]").replace(/[A-Za-z]:\\[^\s]+/g,"[PATH_REDACTED]").replace(/[\r\n\t]/g," ").slice(0,max);
  const num=v=>Math.max(0,Number.isFinite(Number(v))?Number(v):0);
  function canonical(value){if(Array.isArray(value))return value.map(canonical);if(value&&typeof value==="object")return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));return value;}
  function verificationReceipt(check){const data={};for(const key of Object.keys(check||{}))if(key!=="verificationReceipt")data[key]=check[key];return JSON.stringify(canonical(data));}
  function validDownloadId(value){
    if(typeof value==='string'&&/^(0|[1-9]\d*)$/.test(value))value=Number(value);
    return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
  }
  function taskGeneration(r){
    // Absence is the legacy generation; explicitly persisted malformed values are isolated.
    if(!Object.hasOwn(r,'taskCreatedAt'))return 0;
    const value=r.taskCreatedAt;
    if(typeof value==='number')return Number.isSafeInteger(value)&&value>0?value:null;
    if(typeof value==='string'&&/^[1-9]\d*$/.test(value)){
      const parsed=Number(value);
      return Number.isSafeInteger(parsed)&&parsed>0?parsed:null;
    }
    return null;
  }
  function logicalKey(r){
    // The durable hash remains stable across generations for compatibility;
    // generation is an independent dimension so reused task IDs never merge.
    const generation=taskGeneration(r);
    // Corrupt generation identity is isolated per attempt rather than merged
    // with legacy (missing-generation) records or another malformed attempt.
    if(generation===null)return JSON.stringify(['unconfirmed-attempt',Number(r.id)]);
    if(typeof r.identityHash==='string'&&/^[a-f0-9]{64}$/i.test(r.identityHash))
      return JSON.stringify(['sha256',r.identityHash.toLowerCase(),clean(r.taskId),generation]);
    // Malformed nonempty hashes cannot be treated as trusted legacy identities.
    if(r.identityHash!=null&&r.identityHash!=='')return JSON.stringify(['unconfirmed-attempt',Number(r.id)]);
    return JSON.stringify([clean(r.taskId),generation,clean(r.resultId)]);
  }
  // Verification is evidence for the current download baseline, not
  // perpetual approval of a numeric browser download ID.
  function currentVerification(check,record){
    if(!check||typeof check!=="object")return null;
    if(typeof check.verificationReceipt==="string"&&check.verificationReceipt!==verificationReceipt(check))
      return {...check,status:"verification-inconclusive",reason:"DOWNLOAD_VERIFICATION_BASELINE_CHANGED",originalAuthenticity:"not-established",contentHashStatus:"stale"};
    // A valid receipt must remain bound to the exact source attempt on the
    // current download row. A later ledger rewrite to another engine attempt,
    // region, generation or manifest must invalidate the old verification.
    const sourceFields=["sourceRunContextStatus","sourceRunContextManifest","sourceRunContextSha256","sourceAttemptId",
      "sourceEngineRunId","sourceManagerTaskId","sourceRegion","sourceManagerGeneration","sourceItemIndex"];
    const sourceValue=(row,field)=>row?.[field]===undefined||row?.[field]===null||row?.[field]===""?null:row[field];
    if(sourceFields.some(field=>JSON.stringify(canonical(sourceValue(check,field)))!==JSON.stringify(canonical(sourceValue(record,field)))))
      return {...check,status:"verification-inconclusive",reason:"DOWNLOAD_SOURCE_CONTEXT_CHANGED",originalAuthenticity:"not-established",contentHashStatus:"stale"};
    const strong=["PIXELS_AND_TRANSFER_BYTES_MATCH","PIXELS_TRANSFER_BYTES_AND_ORIGINAL_SHA256_MATCH","ORIGINAL_SHA256_MISMATCH"].includes(check.reason)||
      ["sha256-match","mismatch"].includes(check.originalAuthenticity);
    if(!strong)return check;
    const diskState=record?.fileExists===true?"present":record?.fileExists===false?"missing":"unknown";
    // Revalidate the historical byte/source basis independently of today's
    // disk presence. A removed file does not erase a valid past receipt.
    const basis={...record,fileExists:true,expectedWidth:record.verifiedOriginalWidth||record.expectedWidth,expectedHeight:record.verifiedOriginalHeight||record.expectedHeight};
    const observed=checkFile({format:check.format,width:check.width,height:check.height,size:check.bytes,sha256:check.sha256},basis);
    const expectedWidth=num(record.verifiedOriginalWidth)||num(record.expectedWidth);
    const expectedHeight=num(record.verifiedOriginalHeight)||num(record.expectedHeight);
    const mime=String(record.reportedMime||"").toLowerCase().split(";")[0].trim();
    const expectedFormat=({"image/jpeg":"JPEG","image/jpg":"JPEG","image/png":"PNG","image/gif":"GIF","image/webp":"WEBP","image/avif":"AVIF","image/bmp":"BMP"})[mime]||"";
    // A historical receipt is bound to the exact verified asset metadata,
    // not merely to dimensions that remain above a minimum threshold.
    const exactBaseline=(!expectedWidth||check.width===expectedWidth)&&
      (!expectedHeight||check.height===expectedHeight)&&(!expectedFormat||check.format===expectedFormat);
    const fields=["taskId","taskCreatedAt","resultId","sourceEngine","format","width","height","bytes","status","reason","originalAuthenticity","contentHashStatus","expectedSha256","expectedOriginalBytes","photoEvidenceId","sha256"];
    if(exactBaseline&&(check.downloadId==null||Number(check.downloadId)===Number(record.id))&&fields.every(k=>observed[k]===check[k]))
      return diskState==="present"?check:{...check,currentDiskStatus:diskState};
    return {...check,status:"verification-inconclusive",reason:"DOWNLOAD_VERIFICATION_BASELINE_CHANGED",originalAuthenticity:"not-established",contentHashStatus:"stale"};
  }
  function summarize(audit,checks={}){
    const groups=new Map();
    const source=Object.values(audit&&typeof audit==="object"?audit:{});
    for(const r of source){
      if(!r||!validDownloadId(r.id)||!r.resultId)continue;
      const key=logicalKey(r);
      if(!groups.has(key))groups.set(key,{key,taskId:clean(r.taskId),resultId:clean(r.resultId),resultIds:[],
        qualityIntent:clean(r.requestedQuality||"original"),attempts:[]});
      const group=groups.get(key),resultId=clean(r.resultId);
      if(resultId&&!group.resultIds.includes(resultId))group.resultIds.push(resultId);
      group.attempts.push({
        resultId,downloadId:Number(r.id),attemptId:clean(r.attemptId||("chrome-"+r.id)),taskCreatedAt:taskGeneration(r),status:clean(r.status||"unknown",30),
        sourceEngine:clean(r.sourceEngine||"unknown",100),originalLinkStatus:clean(r.originalLinkStatus||"unknown",40),
        retryMode:clean(r.retryMode,30),failureCategory:clean(r.failureCategory,60),
        errorCode:clean(r.errorCode,80),updatedAt:num(r.updatedAt),
        previewWidth:num(r.previewWidth),previewHeight:num(r.previewHeight),
        expectedWidth:num(r.verifiedOriginalWidth),expectedHeight:num(r.verifiedOriginalHeight),verifiedOriginalByteLength:num(r.verifiedOriginalByteLength),
        bytesReceived:num(r.bytesReceived),totalBytes:num(r.totalBytes),fileExists:r.fileExists===true,diskCheckedAt:num(r.diskCheckedAt),
        reportedMime:clean(r.reportedMime,100),quality:clean(r.quality,50),
        verifiedOriginalSha256:clean(r.verifiedOriginalSha256,64),photoEvidenceId:clean(r.photoEvidenceId,140),
        verification:currentVerification(checks[String(r.id)],r)
      });
    }
    return [...groups.values()].map(g=>{
      g.attempts.sort((a,b)=>a.updatedAt-b.updatedAt||a.downloadId-b.downloadId);
      g.latest=g.attempts[g.attempts.length-1];
      g.downloadAttempts=g.attempts.length;
      g.manualRetries=g.attempts.filter(a=>a.retryMode==="original"||a.retryMode==="preview").length;
      g.completed=g.attempts.some(a=>a.status==="completed");
      // Legacy checks did not validate the browser's actual received byte count.
      // They cannot qualify as the stronger RC4.3 completed-file proof.
      g.verified=g.attempts.some(a=>a.status==="completed"&&a.fileExists===true&&
        a.verification?.status==="verified-pass"&&
        ["PIXELS_AND_TRANSFER_BYTES_MATCH","PIXELS_TRANSFER_BYTES_AND_ORIGINAL_SHA256_MATCH"].includes(a.verification?.reason));
      g.originalHashMatched=g.attempts.some(a=>a.status==="completed"&&a.fileExists===true&&a.verification?.originalAuthenticity==="sha256-match");
      g.originalHashMismatch=!g.originalHashMatched&&g.attempts.some(a=>a.status==="completed"&&a.fileExists===true&&a.verification?.originalAuthenticity==="mismatch");
      g.verificationFailed=!g.verified&&g.attempts.some(a=>a.verification?.status==="verified-fail");
      g.failed=!g.completed&&TERMINAL.has(g.latest.status)&&g.latest.status!=="completed";
      return g;
    }).sort((a,b)=>b.latest.updatedAt-a.latest.updatedAt);
  }
  // Chrome says it finished a transfer, but that is not evidence a selected
  // local file is the one it downloaded. Require its actual byte size to
  // match the download ledger; even that cannot prove source authenticity.
  const positiveInteger=v=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0?v:0;
  function transferProof(record,localBytes){
    if(record?.status!=="completed")return {matched:false,reason:"DOWNLOAD_NOT_COMPLETE"};
    if(record?.fileExists!==true)return {matched:false,reason:record?.fileExists===false?"DISK_FILE_MISSING":"DISK_FILE_EXISTENCE_UNCONFIRMED"};
    const received=positiveInteger(record?.bytesReceived),expected=positiveInteger(record?.totalBytes),size=positiveInteger(localBytes);
    if(record?.totalBytes!=null&&record.totalBytes!==0&&!expected)return {matched:false,reason:"INVALID_BROWSER_BYTE_COUNT"};
    if(!received||!size)return {matched:false,reason:"BROWSER_BYTES_MISSING"};
    if(expected&&expected!==received)return {matched:false,reason:"BROWSER_TRANSFER_INCOMPLETE"};
    if(received!==size)return {matched:false,reason:"SELECTED_FILE_SIZE_MISMATCH"};
    return {matched:true,reason:"TRANSFER_BYTES_MATCH"};
  }
  function browserFileProof(item,file,attempt){
    if(!item||item.id!==Number(attempt?.id))return {matched:false,reason:"BROWSER_DOWNLOAD_ITEM_MISMATCH"};
    if(item.state!=="complete")return {matched:false,reason:"BROWSER_DOWNLOAD_NOT_COMPLETE"};
    if(item.exists!==true)return {matched:false,reason:"DISK_FILE_MISSING"};
    const browserName=String(item.filename||"").split(/[\\/]/).pop();
    if(!browserName||typeof file?.name!=="string"||file.name!==browserName)return {matched:false,reason:"BROWSER_FILENAME_MISMATCH"};
    const size=positiveInteger(file.size),received=positiveInteger(item.bytesReceived),baseline=positiveInteger(attempt?.bytesReceived);
    if(!size||!received||!baseline||size!==received||received!==baseline)return {matched:false,reason:"BROWSER_FILE_BYTES_MISMATCH"};
    const browserTotal=positiveInteger(item.totalBytes),baselineTotal=positiveInteger(attempt?.totalBytes);
    if((Number(item.totalBytes)>0&&!browserTotal)||(baselineTotal&&browserTotal!==baselineTotal))return {matched:false,reason:"BROWSER_TOTAL_BYTES_MISMATCH"};
    return {matched:true,reason:"BROWSER_FILE_IDENTITY_MATCH"};
  }
  function checkFile({format,width,height,size,sha256},record){
    const w=positiveInteger(width),h=positiveInteger(height),bytes=positiveInteger(size);
    const knownFormats=new Set(["JPEG","PNG","GIF","WEBP","AVIF","BMP"]);
    const actualSha=typeof sha256==="string"&&/^[a-f0-9]{64}$/i.test(sha256)?sha256.toLowerCase():"";
    const expectedSha=typeof record?.verifiedOriginalSha256==="string"&&/^[a-f0-9]{64}$/i.test(record.verifiedOriginalSha256)?record.verifiedOriginalSha256.toLowerCase():"";
    const evidenceId=clean(record?.photoEvidenceId,140);
    const expectedOriginalBytes=positiveInteger(record?.verifiedOriginalByteLength);
    const generation=taskGeneration(record||{});
    const common={taskId:clean(record?.taskId,140),taskCreatedAt:Object.hasOwn(record||{},"taskCreatedAt")?generation:undefined,resultId:clean(record?.resultId,140),sourceEngine:clean(record?.sourceEngine,100),format:clean(format,10),width:w,height:h,bytes,sha256:actualSha,
      expectedSha256:expectedSha,expectedOriginalBytes,photoEvidenceId:evidenceId,contentHashStatus:expectedSha?"pending":"not-comparable",
      checkedAt:Date.now(),originalAuthenticity:"not-established"};
    if(!knownFormats.has(String(format).toUpperCase())||!w||!h||!Number.isSafeInteger(w*h)||!bytes)return {...common,status:"verified-fail",reason:"INVALID_IMAGE"};
    if(generation===null)return {...common,status:"verification-inconclusive",reason:"DOWNLOAD_TASK_GENERATION_INVALID"};
    const transfer=transferProof(record,bytes);
    if(!transfer.matched)return {...common,status:"verification-inconclusive",reason:transfer.reason};
    if(expectedOriginalBytes&&bytes!==expectedOriginalBytes)
      return {...common,status:"verification-inconclusive",reason:"ORIGINAL_BYTE_LENGTH_MISMATCH"};
    const claimed=String(record?.reportedMime||"").toLowerCase().split(";")[0].trim();
    const actual=({JPEG:"image/jpeg",PNG:"image/png",GIF:"image/gif",WEBP:"image/webp",
      AVIF:"image/avif",BMP:"image/bmp"})[String(format).toUpperCase()]||"";
    if(claimed.startsWith("image/")&&actual&&claimed!==actual)
      return {...common,status:"verification-inconclusive",reason:"MIME_HEADER_MISMATCH"};
    const expectedW=num(record?.expectedWidth),expectedH=num(record?.expectedHeight);
    const previewW=num(record?.previewWidth),previewH=num(record?.previewHeight);
    const referenceW=expectedW||previewW,referenceH=expectedH||previewH;
    if(!referenceW||!referenceH)
      return {...common,status:"verification-inconclusive",reason:"NO_DIMENSION_BASELINE"};
    if(w<referenceW||h<referenceH)
      return {...common,status:"verification-inconclusive",reason:"BELOW_DECLARED_DIMENSIONS"};
    if(record?.quality==="verified-original"&&!expectedSha)
      return {...common,contentHashStatus:"missing-baseline",status:"verification-inconclusive",reason:"ORIGINAL_SHA256_BASELINE_MISSING"};
    if(expectedSha&&!evidenceId)
      return {...common,contentHashStatus:"missing-evidence-id",status:"verification-inconclusive",reason:"ORIGINAL_EVIDENCE_ID_MISSING"};
    if(expectedSha&&!actualSha)
      return {...common,contentHashStatus:"not-computed",status:"verification-inconclusive",reason:"LOCAL_SHA256_MISSING"};
    if(expectedSha&&actualSha!==expectedSha)
      return {...common,contentHashStatus:"mismatch",originalAuthenticity:"mismatch",status:"verified-fail",reason:"ORIGINAL_SHA256_MISMATCH"};
    if(expectedSha)
      return {...common,contentHashStatus:"matched",originalAuthenticity:"sha256-match",status:"verified-pass",reason:"PIXELS_TRANSFER_BYTES_AND_ORIGINAL_SHA256_MATCH"};
    return {...common,contentHashStatus:actualSha?"computed-no-baseline":"not-computed",status:"verified-pass",reason:"PIXELS_AND_TRANSFER_BYTES_MATCH"};
  }
  async function sha256Bytes(value,cryptoApi=globalThis.crypto){
    if(!cryptoApi?.subtle?.digest)throw Error("WEB_CRYPTO_UNAVAILABLE");
    const bytes=value instanceof Uint8Array?value:new Uint8Array(value);
    if(!bytes.byteLength)throw Error("EMPTY_FILE");
    const digest=await cryptoApi.subtle.digest("SHA-256",bytes);
    return [...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,"0")).join("");
  }
  const FIELDS=["taskId","resultId","resultIds","qualityIntent","attemptId","downloadId","sourceEngine","originalLinkStatus","status","retryMode","failureCategory","errorCode","updatedAt","downloadAttempts","manualRetries","reportedMime","bytesReceived","fileExists","diskCheckedAt","taskCreatedAt","expectedWidth","expectedHeight","expectedOriginalBytes","sourceSha256","photoEvidenceId","actualSha256","expectedSha256","contentHashStatus","actualWidth","actualHeight","actualFormat","verificationStatus","verificationReason","currentDiskStatus"];
  function rows(groups){
    return groups.flatMap(g=>g.attempts.map(a=>({
      taskId:g.taskId,resultId:a.resultId||g.resultId,resultIds:(g.resultIds||[]).join("|"),qualityIntent:g.qualityIntent,attemptId:a.attemptId,downloadId:a.downloadId,
      status:a.status,sourceEngine:a.sourceEngine,originalLinkStatus:a.originalLinkStatus,retryMode:a.retryMode,failureCategory:a.failureCategory,errorCode:a.errorCode,
      updatedAt:a.updatedAt,downloadAttempts:g.downloadAttempts,manualRetries:g.manualRetries,
      reportedMime:a.reportedMime,bytesReceived:a.bytesReceived,fileExists:a.fileExists,diskCheckedAt:a.diskCheckedAt,taskCreatedAt:a.taskCreatedAt,expectedWidth:a.expectedWidth||a.previewWidth,
      expectedHeight:a.expectedHeight||a.previewHeight,expectedOriginalBytes:a.verifiedOriginalByteLength||"",sourceSha256:a.verifiedOriginalSha256||"",photoEvidenceId:a.photoEvidenceId||"",
      actualSha256:a.verification?.sha256||"",expectedSha256:a.verification?.expectedSha256||"",
      contentHashStatus:a.verification?.contentHashStatus||"unverified",actualWidth:a.verification?.width||"",
      actualHeight:a.verification?.height||"",actualFormat:a.verification?.format||"",
      verificationStatus:a.verification?.status||"unverified",verificationReason:a.verification?.reason||"",currentDiskStatus:a.verification?.currentDiskStatus||(a.fileExists===true?"present":a.fileExists===false?"missing":"unknown")
    })));
  }
  function csv(groups){
    const esc=v=>'"'+String(v??"").replace(/"/g,'""').replace(/^[=+@-]/,"'$&")+'"';
    return [FIELDS.map(esc).join(","),...rows(groups).map(r=>FIELDS.map(k=>esc(r[k])).join(","))].join("\r\n");
  }
  function json(groups){
    return JSON.stringify({schema:"jingsou-download-quality-v1",version:"1.19.29",exportedAt:new Date().toISOString(),
      note:"Browser completion and file-quality verification are separate; pixel checks do not prove source authenticity.",
      records:rows(groups)},null,2);
  }
  return {logicalKey,summarize,checkFile,transferProof,browserFileProof,sha256Bytes,verificationReceipt,rows,csv,json,FIELDS};
});
