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
  function logicalKey(r){
    return JSON.stringify([clean(r.taskId),clean(r.resultId)]);
  }
  function summarize(audit,checks={}){
    const groups=new Map();
    const source=Object.values(audit&&typeof audit==="object"?audit:{});
    for(const r of source){
      if(!r||!Number.isInteger(Number(r.id))||!r.resultId)continue;
      const key=logicalKey(r);
      if(!groups.has(key))groups.set(key,{key,taskId:clean(r.taskId),resultId:clean(r.resultId),
        qualityIntent:clean(r.requestedQuality||"original"),attempts:[]});
      groups.get(key).attempts.push({
        downloadId:Number(r.id),attemptId:clean(r.attemptId||("chrome-"+r.id)),status:clean(r.status||"unknown",30),
        sourceEngine:clean(r.sourceEngine||"unknown",100),originalLinkStatus:clean(r.originalLinkStatus||"unknown",40),
        retryMode:clean(r.retryMode,30),failureCategory:clean(r.failureCategory,60),
        errorCode:clean(r.errorCode,80),updatedAt:num(r.updatedAt),
        previewWidth:num(r.previewWidth),previewHeight:num(r.previewHeight),
        expectedWidth:num(r.verifiedOriginalWidth),expectedHeight:num(r.verifiedOriginalHeight),
        bytesReceived:num(r.bytesReceived),totalBytes:num(r.totalBytes),
        reportedMime:clean(r.reportedMime,100),quality:clean(r.quality,50),
        verification:checks[String(r.id)]||null
      });
    }
    return [...groups.values()].map(g=>{
      g.attempts.sort((a,b)=>a.updatedAt-b.updatedAt||a.downloadId-b.downloadId);
      g.latest=g.attempts[g.attempts.length-1];
      g.downloadAttempts=g.attempts.length;
      g.manualRetries=g.attempts.filter(a=>a.retryMode==="original"||a.retryMode==="preview").length;
      g.completed=g.attempts.some(a=>a.status==="completed");
      g.verified=g.attempts.some(a=>a.status==="completed"&&a.verification?.status==="verified-pass");
      g.failed=!g.completed&&TERMINAL.has(g.latest.status)&&g.latest.status!=="completed";
      return g;
    }).sort((a,b)=>b.latest.updatedAt-a.latest.updatedAt);
  }
  function checkFile({format,width,height,size},record){
    const w=num(width),h=num(height),bytes=num(size);
    if(!format||!w||!h||!bytes)return {status:"verified-fail",reason:"INVALID_IMAGE"};
    const expectedW=num(record?.expectedWidth),expectedH=num(record?.expectedHeight);
    const previewW=num(record?.previewWidth),previewH=num(record?.previewHeight);
    const referenceW=expectedW||previewW,referenceH=expectedH||previewH;
    const status=referenceW&&referenceH&&w>=referenceW&&h>=referenceH?"verified-pass":"verification-inconclusive";
    return {status,reason:!referenceW||!referenceH?"NO_DIMENSION_BASELINE":status==="verified-pass"?"PIXEL_THRESHOLD_MET":"BELOW_DECLARED_DIMENSIONS",
      format:clean(format,10),width:w,height:h,bytes,checkedAt:Date.now(),
      // A pixel threshold match is not proof that a source URL is the original image.
      originalAuthenticity:"not-established"};
  }
  const FIELDS=["taskId","resultId","qualityIntent","attemptId","downloadId","sourceEngine","originalLinkStatus","status","retryMode","failureCategory","errorCode","updatedAt","downloadAttempts","manualRetries","reportedMime","bytesReceived","expectedWidth","expectedHeight","actualWidth","actualHeight","actualFormat","verificationStatus","verificationReason"];
  function rows(groups){
    return groups.flatMap(g=>g.attempts.map(a=>({
      taskId:g.taskId,resultId:g.resultId,qualityIntent:g.qualityIntent,attemptId:a.attemptId,downloadId:a.downloadId,
      status:a.status,sourceEngine:a.sourceEngine,originalLinkStatus:a.originalLinkStatus,retryMode:a.retryMode,failureCategory:a.failureCategory,errorCode:a.errorCode,
      updatedAt:a.updatedAt,downloadAttempts:g.downloadAttempts,manualRetries:g.manualRetries,
      reportedMime:a.reportedMime,bytesReceived:a.bytesReceived,expectedWidth:a.expectedWidth||a.previewWidth,
      expectedHeight:a.expectedHeight||a.previewHeight,actualWidth:a.verification?.width||"",
      actualHeight:a.verification?.height||"",actualFormat:a.verification?.format||"",
      verificationStatus:a.verification?.status||"unverified",verificationReason:a.verification?.reason||""
    })));
  }
  function csv(groups){
    const esc=v=>'"'+String(v??"").replace(/"/g,'""').replace(/^[=+@-]/,"'$&")+'"';
    return [FIELDS.map(esc).join(","),...rows(groups).map(r=>FIELDS.map(k=>esc(r[k])).join(","))].join("\r\n");
  }
  function json(groups){
    return JSON.stringify({schema:"jingsou-download-quality-v1",version:"1.19.28",exportedAt:new Date().toISOString(),
      note:"Browser completion and file-quality verification are separate; pixel checks do not prove source authenticity.",
      records:rows(groups)},null,2);
  }
  return {logicalKey,summarize,checkFile,rows,csv,json,FIELDS};
});
