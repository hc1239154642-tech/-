/* v1.19.28 Download quality management. Explicit local-file binding, no background file access. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const core=globalThis.JingSouQualityCore;
if(!core)return;
let audit={},checks={},filter="all";
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
function saveBlob(name,type,content){
  const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=el("a");
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function statusLabel(g){
  if(g.verified)return "本地像素核验通过（原图真实性未证明）";
  if(g.completed)return "下载完成 · 本地质量待核验";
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
  $("qualityStats").textContent=`图片任务 ${groups.length} · 已下载 ${groups.filter(g=>g.completed).length} · 已核验 ${groups.filter(g=>g.verified).length} · 失败 ${groups.filter(g=>g.failed).length} · 下载尝试 ${groups.reduce((n,g)=>n+g.downloadAttempts,0)}`;
  if(!visible.length){host.append(el("p","当前筛选没有任务"));return;}
  for(const g of visible.slice(0,100)){
    const details=el("details",null,"quality-task");
    const title=el("summary",`${g.resultId} · ${g.latest.sourceEngine||"未知引擎"} · 原图链接 ${g.latest.originalLinkStatus||"未知"} · ${statusLabel(g)} · 尝试 ${g.downloadAttempts} 次 · 手动重试 ${g.manualRetries} 次`);
    details.append(title);
    const history=el("ol");
    for(const attempt of g.attempts.slice().reverse()){
      const item=el("li",`#${attempt.downloadId} · ${attempt.sourceEngine} · ${attempt.status} · ${attempt.failureCategory||"无错误分类"} · ${attempt.verification?.status||"未核验"} · ${attempt.updatedAt?new Date(attempt.updatedAt).toLocaleString():"未知时间"}`);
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
      const output=el("span","请明确选择与该下载 ID 对应的本地文件。不会上传图片。");
      input.addEventListener("change",async()=>{
        const f=input.files?.[0];if(!f)return;
        let bitmap;
        try{
          const bytes=new Uint8Array(await f.slice(0,32).arrayBuffer());
          const format=sniff(bytes);
          if(!format)throw new Error("不支持的图像文件头");
          bitmap=await createImageBitmap(f);
          const id=sel.value,record=completed.find(a=>String(a.downloadId)===id);
          if(!confirm(`确认将所选文件的核验结果关联到下载 ID #${id}？必须先核对文件与下载记录对应。`))return;
          const result=core.checkFile({format,width:bitmap.width,height:bitmap.height,size:f.size},record);
          checks={...checks,[id]:result};
          if(globalThis.JingSouDownloadLedger)await JingSouDownloadLedger.putCheck({...result,downloadId:Number(id)});
          await chrome.storage.local.set({downloadQualityChecks:checks});
          output.textContent=`${result.status} · ${result.width}×${result.height}px · ${format} · ${result.reason}`;
          render();
        }catch(e){output.textContent="核验失败："+String(e?.message||e);}
        finally{bitmap?.close?.();input.value="";}
      });
      label.append(sel);details.append(label,input,output);
    }
    host.append(details);
  }
  if(visible.length>100)host.append(el("p",`当前显示最近 100 项，共 ${visible.length} 项；导出 JSON/CSV 包含全部历史。`));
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
async function refreshDurableAudit(){
  if(!globalThis.JingSouDownloadLedger)return;
  const rows=await JingSouDownloadLedger.list();
  const storedChecks=await JingSouDownloadLedger.checks();
  const snapshot=Object.fromEntries(rows.map(r=>[String(r.id),r]));
  audit={...snapshot,...audit};
  checks={...Object.fromEntries(storedChecks.map(r=>[String(r.downloadId),r])),...checks};
  render();
}
document.addEventListener("DOMContentLoaded",async()=>{
  const data=await chrome.storage.local.get(["downloadAudit","downloadQualityChecks"]);
  audit=data.downloadAudit||{};checks=data.downloadQualityChecks||{};
  try{
    if(globalThis.JingSouDownloadLedger)await JingSouDownloadLedger.migrate(audit);
    await refreshDurableAudit();
  }catch(e){console.warn("下载账本读取失败，使用兼容快照",String(e?.message||e));}
  $("qualityFilter")?.addEventListener("change",e=>{filter=e.target.value;render();});
  $("qualityJSON")?.addEventListener("click",()=>saveBlob("jingsou-quality-1.19.28.json","application/json",core.json(core.summarize(audit,checks))));
  $("qualityCSV")?.addEventListener("click",()=>saveBlob("jingsou-quality-1.19.28.csv","text/csv;charset=utf-8","\uFEFF"+core.csv(core.summarize(audit,checks))));
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area!=="local")return;
    if(changes.downloadAudit)audit=changes.downloadAudit.newValue||{};
    if(changes.downloadQualityChecks)checks=changes.downloadQualityChecks.newValue||{};
    if(changes.downloadAudit||changes.downloadQualityChecks){render();
      void refreshDurableAudit().catch(()=>{});
    }
  });
  render();
});
})();