/* v1.19.28 Download quality management. Explicit local-file binding, no background file access. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const core=globalThis.JingSouQualityCore;
if(!core)return;
let audit={},checks={},durableAudit={},filter="all",page=0;
const PAGE_SIZE=40;
let archiveReadySignature="",auditEpoch=0,durableReady=false,cleanupBusy=false;
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
function saveBlob(name,type,content){
  const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=el("a");
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function commitFallbackVerification(id,expectedAttempt,result,diskItem){
  if(!expectedAttempt||expectedAttempt.status!=="completed"||Number(expectedAttempt.id)!==Number(id))
    throw Error("VERIFICATION_BASELINE_REQUIRED");
  const received=Number(diskItem?.bytesReceived),expectedReceived=Number(expectedAttempt.bytesReceived);
  const total=Number(diskItem?.totalBytes)||0,expectedTotal=Number(expectedAttempt.totalBytes)||0;
  if(!diskItem||diskItem.id!==Number(id)||diskItem.state!=="complete"||diskItem.exists!==true)
    throw Error("DISK_FILE_NOT_CONFIRMED");
  const expectedSha=typeof expectedAttempt.verifiedOriginalSha256==="string"&&/^[a-f0-9]{64}$/i.test(expectedAttempt.verifiedOriginalSha256)?expectedAttempt.verifiedOriginalSha256.toLowerCase():"";
  if((result?.expectedSha256||"")!==expectedSha||
     (result?.photoEvidenceId||"")!==String(expectedAttempt.photoEvidenceId||"")||
     Number(result?.expectedOriginalBytes||0)!==(Number(expectedAttempt.verifiedOriginalByteLength)||0))
    throw Error("DOWNLOAD_SOURCE_EVIDENCE_MISMATCH");
  if(!Number.isSafeInteger(received)||received<=0||!Number.isSafeInteger(expectedReceived)||
     expectedReceived<=0||received!==expectedReceived||
     expectedTotal>0&&(!Number.isSafeInteger(total)||total!==expectedTotal))
    throw Error("DISK_FILE_BASELINE_CHANGED");
  if(typeof navigator==="undefined"||typeof navigator.locks?.request!=="function")
    throw Error("DOWNLOAD_LEDGER_LOCK_UNAVAILABLE");
  const key=String(id);
  const canonical=value=>JSON.stringify(value,(_name,v)=>v&&typeof v==="object"&&!Array.isArray(v)
    ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
  const same=(a,b)=>Boolean(a&&b&&canonical(a)===canonical(b));
  return navigator.locks.request("jingsou-download-ledger-sync",async()=>{
    const current=await chrome.storage.local.get(["downloadAudit","downloadQualityChecks"]);
    const currentAudit=current.downloadAudit&&typeof current.downloadAudit==="object"?current.downloadAudit:{};
    const currentChecks=current.downloadQualityChecks&&typeof current.downloadQualityChecks==="object"?current.downloadQualityChecks:{};
    if(!same(expectedAttempt,currentAudit[key]))throw Error("DOWNLOAD_ATTEMPT_CHANGED");
    const confirmed={...currentAudit[key],fileExists:true,diskCheckedAt:Date.now()};
    const nextAudit={...currentAudit,[key]:confirmed};
    const nextChecks={...currentChecks,[key]:result};
    await chrome.storage.local.set({downloadAudit:nextAudit,downloadQualityChecks:nextChecks});
    const readback=await chrome.storage.local.get(["downloadAudit","downloadQualityChecks"]);
    if(!same(confirmed,readback.downloadAudit?.[key])||
       canonical(result)!==canonical(readback.downloadQualityChecks?.[key]))
      throw Error("DOWNLOAD_VERIFICATION_READBACK_FAILED");
    return {audit:readback.downloadAudit,checks:readback.downloadQualityChecks};
  });
}
function statusLabel(g){
  // Historical SHA/quality receipts survive, but never imply a file remains on disk.
  if(g.completed&&g.latest?.fileExists===false)return "浏览器下载已完成 · 当前磁盘文件不存在（历史核验记录已保留）";
  if(g.completed&&g.latest?.fileExists!==true)return "浏览器下载已完成 · 当前磁盘存在性未确认（历史核验不代表文件仍存在）";
  if(g.originalHashMismatch)return "当前文件存在 · 历史原图 SHA-256 核验不一致";
  if(g.originalHashMatched)return "当前文件存在 · 历史 SHA-256 与原图字节证据一致";
  if(g.verificationFailed)return "当前文件存在 · 历史文件核验未通过："+String(g.latest?.verification?.reason||"图像证据不一致");
  if(g.verified)return "当前文件存在 · 历史下载字节数、格式与像素核验通过（原图来源未证明）";
  if(g.completed)return "当前磁盘文件存在 · 等待本地字节/像素核验";
  if(g.failed)return "失败 / 中断";
  return "排队 / 下载中";
}
function render(){
  const host=$("qualityTasks");if(!host)return;
  host.replaceChildren();
  const groups=core.summarize(audit,checks);
  const visible=groups.filter(g=>{
    if(filter==="failed")return g.failed;
    if(filter==="running")return !g.failed&&!g.completed;
    if(filter==="unverified")return g.completed&&!g.verified;
    if(filter==="verified")return g.verified;
    return true;
  });
  $("qualityStats").textContent=`下载任务 ${groups.length} · 已下载 ${groups.filter(g=>g.completed).length} · 已核验 ${groups.filter(g=>g.verified).length} · 失败 ${groups.filter(g=>g.failed).length} · 下载尝试 ${groups.reduce((n,g)=>n+g.downloadAttempts,0)}`;
  const pages=Math.max(1,Math.ceil(visible.length/PAGE_SIZE));
  page=Math.min(page,pages-1);
  const info=$("qualityPageInfo");if(info)info.textContent=`第 ${page+1} / ${pages} 页（共 ${visible.length} 个下载任务）`;
  if($("qualityPrev"))$("qualityPrev").disabled=page<=0;
  if($("qualityNext"))$("qualityNext").disabled=page>=pages-1;
  const pagination = $("qualityPagination");
  if(pagination)pagination.hidden = !visible.length;
  if(!visible.length){
    host.append(el("p", groups.length ? "当前筛选没有下载任务" : "暂无下载记录。采集到的照片在下方图库显示。"));
    return;
  }
  for(const g of visible.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE)){
    const details=el("details",null,"quality-task");
    const title=el("summary",`${g.resultId} · ${g.latest.sourceEngine||"未知引擎"} · 原图链接 ${g.latest.originalLinkStatus||"未知"} · ${statusLabel(g)} · 尝试 ${g.downloadAttempts} 次 · 手动重试 ${g.manualRetries} 次`);
    details.append(title);
    const history=el("ol");
    for(const attempt of g.attempts.slice().reverse()){
      const item=el("li",`#${attempt.downloadId} · ${attempt.sourceEngine} · ${attempt.status} · ${attempt.failureCategory||"无错误分类"} · 原图字节基准 ${attempt.verifiedOriginalByteLength||"未记录"} · ${attempt.verification?.status||"未核验"} · ${attempt.updatedAt?new Date(attempt.updatedAt).toLocaleString():"未知时间"}`);
      history.append(item);
    }
    details.append(history);
    const completed=g.attempts.filter(a=>a.status==="completed");
    if(completed.length){
      const label=el("label","将所选本地文件绑定至下载 ID：");
      const sel=el("select");
      for(const a of completed){
        const opt=el("option",String(a.downloadId));opt.value=String(a.downloadId);sel.append(opt);
      }
      const input=el("input");input.type="file";input.accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp";
      const output=el("span","先在浏览器下载记录中确认实际完成，再选择与该 ID 相符的磁盘图片；必须核对下载字节数、文件头及解码像素，不会上传图片。");
      // A file picker can return to a detached row after a ledger refresh.
      // Bind the raw attempt at render time, not a new row with the same ID.
      const renderedAttempts=new Map(completed.map(a=>[String(a.downloadId),audit[String(a.downloadId)]?{...audit[String(a.downloadId)]}:null]));
      const canonical=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
      const sameAttempt=(a,b)=>Boolean(a&&b&&canonical(a)===canonical(b));
      input.addEventListener("change",async()=>{
        const f=input.files?.[0];if(!f)return;
        const id=sel.value;
        const expectedAttempt=renderedAttempts.get(id);
        if(!expectedAttempt||expectedAttempt.status!=="completed"||!sameAttempt(expectedAttempt,audit[id])||(globalThis.JingSouDownloadLedger&&!durableReady)){input.value="";output.textContent="下载记录已变化，请重新选择。";return;}
        const record={...expectedAttempt,fileExists:true,diskCheckedAt:Date.now(),expectedWidth:expectedAttempt.verifiedOriginalWidth||expectedAttempt.expectedWidth,expectedHeight:expectedAttempt.verifiedOriginalHeight||expectedAttempt.expectedHeight};
        const confirmDiskItem=async()=>{
          const [item]=await chrome.downloads.search({id:Number(id)});
          const proof=core.browserFileProof(item,f,expectedAttempt);
          if(!proof.matched)throw new Error(({
            BROWSER_DOWNLOAD_ITEM_MISMATCH:"浏览器下载 ID 与核验记录不一致",
            BROWSER_DOWNLOAD_NOT_COMPLETE:"浏览器下载尚未完成",
            DISK_FILE_MISSING:"浏览器下载文件已不存在",
            BROWSER_FILENAME_MISMATCH:"所选文件名与浏览器下载记录不一致",
            BROWSER_FILE_BYTES_MISMATCH:"所选文件大小与浏览器实际接收字节数不一致",
            BROWSER_TOTAL_BYTES_MISMATCH:"浏览器报告的总字节数与下载记录不一致"
          })[proof.reason]||"浏览器文件状态未通过核验");
          return item;
        };
        input.disabled=true;
        sel.disabled=true;
        let bitmap;
        try{
          await confirmDiskItem();
          const bytes=new Uint8Array(await f.slice(0,32).arrayBuffer());
          const format=sniff(bytes);
          if(!format)throw new Error("不支持的图像文件头");
          bitmap=await createImageBitmap(f);
          if(!confirm(`确认将所选文件的核验结果关联到下载 ID #${id}？必须先核对文件与下载记录对应。`))return;
          const sha256=f.size<=64*1024*1024?await core.sha256Bytes(await f.arrayBuffer()):"";
          const diskItem=await confirmDiskItem();
          // Use the final browser receipt for this check; putCheck commits the
          // same fileExists/diskCheckedAt evidence into the ledger atomically.
          const verifiedRecord={...record,fileExists:true,diskCheckedAt:Date.now()};
          const result=core.checkFile({format,width:bitmap.width,height:bitmap.height,size:f.size,sha256},verifiedRecord);
          const sourceFields=["sourceRunContextStatus","sourceRunContextManifest","sourceRunContextSha256","sourceAttemptId","sourceEngineRunId","sourceManagerTaskId","sourceRegion","sourceManagerGeneration","sourceItemIndex"];
          const sourceBinding=Object.fromEntries(sourceFields.filter(field=>Object.hasOwn(expectedAttempt,field)).map(field=>[field,expectedAttempt[field]]));
          const boundResult={...result,...sourceBinding};
          if(globalThis.JingSouDownloadLedger){
            await JingSouDownloadLedger.withLock(()=>JingSouDownloadLedger.putCheck({...boundResult,downloadId:Number(id)},expectedAttempt,diskItem));
          }else{
            const persisted=await commitFallbackVerification(id,expectedAttempt,boundResult,diskItem);
            audit=persisted.audit;checks=persisted.checks;
          }
          if(globalThis.JingSouDownloadLedger)await refreshDurableAudit();
          output.textContent=`${result.status} · ${result.width}×${result.height}px · ${format} · SHA-256 ${result.contentHashStatus} · ${result.reason} · ${result.originalAuthenticity==="sha256-match"?"原图字节一致":result.originalAuthenticity==="mismatch"?"原图字节不一致":"来源真实性未证明"}`;
          render();
        }catch(e){output.textContent="核验失败："+String(e?.message||e);}
        finally{bitmap?.close?.();input.value="";input.disabled=false;sel.disabled=false;}
      });
      label.append(sel);details.append(label,input,output);
    }
    host.append(details);
  }

}
function sniff(b){
  const str=(s,l)=>String.fromCharCode(...b.slice(s,s+l));
  if(b.length>=8&&b[0]===137&&str(1,3)==="PNG")return "PNG";
  if(b[0]===255&&b[1]===216&&b[2]===255)return "JPEG";
  if(str(0,4)==="RIFF"&&str(8,4)==="WEBP")return "WebP";
  if(["GIF87a","GIF89a"].includes(str(0,6)))return "GIF";
  if(str(4,4)==="ftyp"&&/^(avif|avis)$/.test(str(8,4)))return "AVIF";
  if(b[0]===66&&b[1]===77)return "BMP";
  return "";
}
let durableRefreshPromise=null,durableRefreshAgain=false;
function refreshDurableAudit(){
  if(!globalThis.JingSouDownloadLedger)return Promise.resolve(false);
  if(durableRefreshPromise){durableRefreshAgain=true;return durableRefreshPromise;}
  const running=(async()=>{
    let result=false;
    do{
      durableRefreshAgain=false;
      result=await refreshDurableAuditOnce();
    }while(durableRefreshAgain);
    return result;
  })();
  durableRefreshPromise=running;
  running.finally(()=>{
    if(durableRefreshPromise===running)durableRefreshPromise=null;
    if(durableRefreshAgain)void refreshDurableAudit().catch(()=>{});
  }).catch(()=>{});
  return running;
}
async function refreshDurableAuditOnce(){
  if(!globalThis.JingSouDownloadLedger)return false;
  const epoch=++auditEpoch,initial=await JingSouDownloadLedger.snapshot();
  if(epoch!==auditEpoch)return false;
  durableReady=true;
  let checkedRows=initial.rows;
  try{
    const disk=globalThis.JingSouDownloadDiskEvidence;
    if(disk?.refresh)checkedRows=await disk.refresh(initial.rows);
    else checkedRows=initial.rows.map(row=>({...row,fileExists:null,diskEvidenceFresh:false}));
  }catch{checkedRows=initial.rows.map(row=>({...row,fileExists:null,diskEvidenceFresh:false}));}
  if(epoch!==auditEpoch)return false;
  // Re-read after disk probes: a status/attempt mutation during the browser
  // query must not be rendered as the stale completed snapshot we started with.
  const latest=await JingSouDownloadLedger.snapshot();
  if(epoch!==auditEpoch)return false;
  const disk=globalThis.JingSouDownloadDiskEvidence,observedById=new Map(checkedRows.map(row=>[row.id,row]));
  const currentRows=latest.rows.map(current=>{
    const observed=observedById.get(current.id);
    const fresh=observed?.diskEvidenceFresh===true&&typeof disk?.sameAttempt==="function"&&disk.sameAttempt(observed,current);
    const view={...current,fileExists:fresh?current.fileExists:null,diskEvidenceFresh:fresh};
    delete view.diskProbeId;
    if(!fresh)delete view.diskCheckedAt;
    return view;
  });
  durableAudit=Object.fromEntries(latest.rows.map(row=>[String(row.id),row]));
  audit=Object.fromEntries(currentRows.map(row=>{
    const view={...row};delete view.diskEvidenceFresh;delete view.diskProbeId;
    return [String(row.id),view];
  }));
  checks=Object.fromEntries(latest.checks.map(row=>[String(row.downloadId),row]));
  if(archiveReadySignature&&archiveReadySignature!==cleanupSignature(cleanupIds()))invalidateBackup();
  render();return true;
}
function cleanupIds(){
  const days=Number($("qualityCleanupDays")?.value||30);
  return globalThis.JingSouDownloadLedger?.eligibleForCleanup(Object.values(durableAudit),{days})||[];
}
function cleanupSignature(ids){
  return JingSouDownloadLedger.signature(ids,Object.values(durableAudit),Object.values(checks));
}
function exactCleanupBackup(ids){const eligible=new Set(ids),attempts=Object.values(durableAudit).filter(r=>eligible.has(r.id)),verified=Object.values(checks).filter(r=>eligible.has(r.downloadId));const subset=Object.fromEntries(attempts.map(r=>[String(r.id),r])),subsetChecks=Object.fromEntries(verified.map(r=>[String(r.downloadId),r]));return JSON.stringify({...JSON.parse(core.json(core.summarize(subset,subsetChecks))),backupSchema:"jingsou-download-ledger-cleanup-v1",attempts,checks:verified},null,2);}
function invalidateBackup(){
  archiveReadySignature="";
  if($("qualityBackupAcknowledged"))$("qualityBackupAcknowledged").checked=false;
  if($("qualityCleanup"))$("qualityCleanup").disabled=true;
}
function bindRetention(){
  $("qualityCleanupDays")?.addEventListener("change",()=>{
    invalidateBackup();
    $("qualityMaintenanceStatus").textContent="时间范围已变化，请重新导出待清理记录备份";
  });
  $("qualityBackupAcknowledged")?.addEventListener("change",()=>{
    const ready=$("qualityBackupAcknowledged").checked;
    $("qualityCleanup").disabled=!(ready&&archiveReadySignature&&archiveReadySignature===cleanupSignature(cleanupIds()));
  });
  $("qualityExportCleanup")?.addEventListener("click",async()=>{
    if(cleanupBusy)return;cleanupBusy=true;
    try{
    invalidateBackup();if(!await refreshDurableAudit())throw Error("账本已变化，请重试");
    const ids=cleanupIds();
    if(!ids.length){$("qualityMaintenanceStatus").textContent="没有符合条件的已结束记录";invalidateBackup();return;}
    saveBlob("jingsou-audit-backup-"+Date.now()+".json","application/json",exactCleanupBackup(ids));
    archiveReadySignature=cleanupSignature(ids);
    $("qualityBackupAcknowledged").checked=false;
    $("qualityCleanup").disabled=true;
    $("qualityMaintenanceStatus").textContent="已发起 "+ids.length+" 条记录的备份下载；请确认文件在本机保存成功后勾选确认";
    }catch(e){invalidateBackup();$("qualityMaintenanceStatus").textContent="备份未生成："+String(e?.message||e);}
    finally{cleanupBusy=false;}
  });
  $("qualityCleanup")?.addEventListener("click",async()=>{
    if(cleanupBusy)return;cleanupBusy=true;
    try{
    if(!await refreshDurableAudit())throw Error("账本已变化，请重试");
    const ids=cleanupIds(),signature=cleanupSignature(ids);
    if(!ids.length||!archiveReadySignature||signature!==archiveReadySignature||
       !$("qualityBackupAcknowledged").checked){invalidateBackup();return;}
    if(!confirm("确认删除 "+ids.length+" 条已结束的下载记录及对应质量核验信息？此操作不可撤销，且不会删除本地图片文件。"))return;
    $("qualityCleanup").disabled=true;
      // First remove matching records from the legacy cache, or an old snapshot
      // could migrate deleted rows back into the authoritative IDB ledger.
      const result=await JingSouDownloadLedger.withLock(async()=>{
      const fresh=await JingSouDownloadLedger.snapshot();
      if(JingSouDownloadLedger.signature(ids,fresh.rows,fresh.checks)!==signature)throw Error("下载记录或核验证据已变化，请重新备份");
      const deleted=new Set(ids);
      const cached=await chrome.storage.local.get("downloadAudit");
      const cleanSnapshot=Object.fromEntries(Object.entries(cached.downloadAudit||{}).filter(([id])=>!deleted.has(Number(id))));
      await chrome.storage.local.set({downloadAudit:cleanSnapshot});
      const removed=await JingSouDownloadLedger.remove(ids,signature);
      const localChecks=await chrome.storage.local.get("downloadQualityChecks");
      await chrome.storage.local.set({downloadQualityChecks:Object.fromEntries(Object.entries(localChecks.downloadQualityChecks||{}).filter(([id])=>!deleted.has(Number(id))))});
      return removed;
      });
      await refreshDurableAudit();
      $("qualityMaintenanceStatus").textContent="已清理 "+result.deleted+" 条，跳过 "+result.skipped+" 条；原始图片文件未修改";
    }catch(e){
      $("qualityMaintenanceStatus").textContent="清理未完成："+String(e?.message||e)+"；请重新核查账本";
      await refreshDurableAudit().catch(()=>{});
    }finally{cleanupBusy=false;invalidateBackup();}
  });
}

document.addEventListener("DOMContentLoaded",async()=>{
  const data=await chrome.storage.local.get(["downloadAudit","downloadQualityChecks"]);
  audit=data.downloadAudit||{};checks=data.downloadQualityChecks||{};
  try{
    if(globalThis.JingSouDownloadLedger)await JingSouDownloadLedger.withLock(async()=>{
      const current=await chrome.storage.local.get("downloadAudit");
      await JingSouDownloadLedger.migrate(current.downloadAudit||{});
    });
    await refreshDurableAudit();
  }catch(e){console.warn("下载账本读取失败，使用兼容快照",String(e?.message||e));}
  $("qualityFilter")?.addEventListener("change",e=>{filter=e.target.value;page=0;render();});
  $("qualityPrev")?.addEventListener("click",()=>{page=Math.max(0,page-1);render();});
  $("qualityNext")?.addEventListener("click",()=>{page++;render();});
  $("qualityJSON")?.addEventListener("click",()=>saveBlob("jingsou-quality-1.19.28.json","application/json",core.json(core.summarize(audit,checks))));
  bindRetention();
  $("qualityCSV")?.addEventListener("click",()=>saveBlob("jingsou-quality-1.19.28.csv","text/csv;charset=utf-8","\uFEFF"+core.csv(core.summarize(audit,checks))));
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area!=="local")return;
    if(!durableReady){if(changes.downloadAudit)audit=changes.downloadAudit.newValue||{};
    if(changes.downloadQualityChecks)checks=changes.downloadQualityChecks.newValue||{};}
    if(changes.downloadAudit||changes.downloadQualityChecks){render();
      void refreshDurableAudit().catch(()=>{});
    }
  });
  render();
});
})();