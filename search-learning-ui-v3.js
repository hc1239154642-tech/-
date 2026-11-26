/* Shared workbench and gallery UI. No automatic recording or search. */
(()=>{
'use strict';
const L=JingSouSearchLearning, by=id=>document.getElementById(id), status=by('intentLearningStatus');
if(!status)return;
let busy=false,db=null;
const labels={reference:'案例参考',detail:'构造细节',material:'材质意向',built:'实景照片',drawing:'图纸参考'};
function show(){const rows=L.stats(db);status.textContent=`已保存 ${db.entries.length}/${L.LIMIT} 条人工评价。`+rows.map(x=>`${labels[x.intent]} ${x.useful}赞/${x.unhelpful}反例`).join(' · ')+'。评价仅代表建议有用性，不证明结果质量。';}
async function run(fn){if(busy)return;busy=true;try{await fn();}catch(e){db=null;status.textContent='经验读取或写入未确认：'+String(e.message||e).slice(0,150)+'。保留原记录；使用默认建议。';}finally{busy=false;}}
by('intentLearningRefresh').onclick=()=>void run(async()=>{db=await L.read(chrome.storage.local);show();});
by('intentLearningExport').onclick=()=>void run(async()=>{const values=await chrome.storage.local.get(L.KEY);const raw=Object.prototype.hasOwnProperty.call(values,L.KEY)?values[L.KEY]:L.empty();const blob=new Blob([JSON.stringify({kind:'JingSouIntentFeedbackEvidence',data:raw},null,2)],{type:'application/json'});if(blob.size>1024*1024)throw Error('EXPORT_LIMIT');const url=URL.createObjectURL(blob),a=document.createElement('a');try{a.href=url;a.download='JingSou-intent-feedback.json';a.click();status.textContent='已请求导出原始经验（含可能的损坏证据），请核对下载文件。';}finally{setTimeout(()=>URL.revokeObjectURL(url),30000);}});
// Separate validated backup from raw forensic export; never replace corrupt storage.
const backupButton=by('intentLearningBackup'),restoreInput=by('intentLearningRestore');
if(backupButton)backupButton.onclick=()=>void run(async()=>{const raw=await L.createBackup(chrome.storage.local,crypto.subtle);const blob=new Blob([JSON.stringify(raw,null,2)],{type:'application/json'});if(blob.size>L.MAX_BACKUP_BYTES)throw Error('EXPORT_LIMIT');const url=URL.createObjectURL(blob),a=document.createElement('a');try{a.href=url;a.download='JingSou-intent-feedback-backup.json';a.click();status.textContent='已请求导出带校验值的有效备份，请核对下载文件。';}finally{setTimeout(()=>URL.revokeObjectURL(url),30000);}});
if(restoreInput)restoreInput.onchange=()=>{const file=restoreInput.files?.[0];restoreInput.value='';if(!file||busy)return;void run(async()=>{if(file.size>L.MAX_BACKUP_BYTES)throw Error('IMPORT_LIMIT');const raw=JSON.parse(await file.text());const incoming=await L.verifyBackup(raw,crypto.subtle);if(!confirm(`合并 ${incoming.entries.length} 条人工评价？不会覆盖冲突或损坏记录。仅导入可信本地备份。`))return;const result=await L.restoreBackup(chrome.storage.local,navigator.locks,raw,crypto.subtle);db=result.db;show();status.textContent+=` 新增 ${result.added} 条；未覆盖原有记录。`;});};
if(!by('intentLearningRank')){
 // Resource workbench may use design-category preferences, but may not record
 // feedback without the completed gallery task context. Query edits are explicit.
 if(by('intentHubSuggest')){let draft=null,epoch=0;const input=by('keyword'),select=by('intentHubChoices'),apply=by('intentHubApply');
 const clear=()=>{epoch++;draft=null;select.replaceChildren();apply.disabled=true;};
 input.addEventListener('input',clear);
 by('intentHubSuggest').onclick=()=>void run(async()=>{clear();const original=input.value,revision=epoch;const choices=JingSouStrategyV3.suggestions(original);db=await L.read(chrome.storage.local);if(input.value!==original||revision!==epoch)throw Error('搜索草稿已变化');const ranked=L.rank(choices,db,'design',/[\u3400-\u9fff]/.test(original)?'zh':'en');draft={original,ranked};for(const x of ranked){const o=document.createElement('option');o.value=x.id;o.textContent=x.label+' · '+x.query;select.append(o);}apply.disabled=!ranked.length;show();status.textContent+=ranked.length?' 可手动采用设计意图建议。':' 此关键词不适用本地设计意图规则。';});
 apply.onclick=()=>{if(busy||!draft||draft.original!==input.value){clear();return;}const x=draft.ranked.find(x=>x.id===select.value);if(!x)return;input.value=x.query;input.dispatchEvent(new Event('input',{bubbles:true}));status.textContent='仅更新搜索草稿；原采集结果、历史及规则均保留，请手动生成搜索任务。';};
 }
 return;
}
const context=()=>{const f=feedbackDraft,input=by('galleryLiveKeyword');if(!f||!state.taskId||state.running||f.taskId!==state.taskId||f.draft!==input.value||!['keyword','design'].includes(state.engineCategory)||!f.choices.length)return null;return {f,task:state.taskId,category:state.engineCategory,language:/[\u3400-\u9fff]/.test(f.draft)?'zh':'en',intent:by('searchFeedbackIntent').value};};
const unchanged=c=>{const n=context();return n&&n.f===c.f&&n.task===c.task&&n.category===c.category&&n.language===c.language&&n.intent===c.intent;};
by('intentLearningRank').onclick=()=>void run(async()=>{const c=context();if(!c)throw Error('请先生成当前任务的有效建议');db=await L.read(chrome.storage.local);if(!unchanged(c))throw Error('建议上下文已变化');const ranked=L.rank(c.f.choices,db,c.category,c.language),select=by('searchFeedbackIntent');select.replaceChildren();for(const x of ranked){const option=document.createElement('option');option.value=x.id;option.textContent=x.label+' · '+x.query;select.append(option);}select.value=c.intent;show();status.textContent+=' 已按同类、同语种人工经验重排；当前选择保留。';});
for(const [id,decision] of [['intentLearningUseful','useful'],['intentLearningUnhelpful','unhelpful']])by(id).onclick=()=>void run(async()=>{const c=context();if(!c||!c.f.choices.some(x=>x.id===c.intent))throw Error('请先选定当前任务建议');const task=await L.taskHash(c.task,crypto.subtle);if(!unchanged(c))throw Error('建议上下文已变化');const guardedLocks={request:(key,fn)=>{if(!navigator.locks?.request)throw Error('LOCK_UNAVAILABLE');return navigator.locks.request(key,()=>{if(!unchanged(c))throw Error('建议上下文已变化');return fn();});}};const result=await L.record(chrome.storage.local,guardedLocks,{task,category:c.category,language:c.language,intent:c.intent,decision});db=result.db;show();status.textContent+=result.status==='unchanged'?' 相同评价已存在。':' 已回读确认。';});
by('nearPreviewView').onchange=()=>render();
})();
