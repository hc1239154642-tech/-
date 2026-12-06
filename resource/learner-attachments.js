(function learnerLocalAttachments(){
 'use strict';
 const DB_NAME='jingsou-learner-attachments-v1',STORE='attachments';
 const MAX_FILES=20,MAX_FILE_BYTES=10*1024*1024,MAX_TOTAL_BYTES=100*1024*1024;
 const TYPES={
  '.pdf':['application/pdf','application/octet-stream'],
  '.txt':['text/plain','application/octet-stream'],
  '.md':['text/markdown','text/plain','application/octet-stream'],
  '.json':['application/json','text/json','text/plain','application/octet-stream'],
  '.csv':['text/csv','application/vnd.ms-excel','text/plain','application/octet-stream'],
  '.png':['image/png'],'.jpg':['image/jpeg'],'.jpeg':['image/jpeg'],'.webp':['image/webp']
 };
 const byId=id=>document.getElementById(id);
 const input=byId('learnerAttachmentInput'),list=byId('learnerAttachmentList'),status=byId('learnerAttachmentStatus');
 const history=byId('workflowHistory');
 const exportButton=byId('learnerAttachmentExportIndex'),clearButton=byId('learnerAttachmentClear');
 if(!input||!list||!status||!exportButton||!clearButton)return;
 let dbPromise=null;
 function openDb(){
  if(dbPromise)return dbPromise;
  if(!window.indexedDB)return Promise.reject(new Error('当前浏览器不支持本机附件存储'));
  dbPromise=new Promise((resolve,reject)=>{
   const request=indexedDB.open(DB_NAME,1);
   request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'});};
   request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();resolve(db);};
   request.onerror=()=>{dbPromise=null;reject(request.error||new Error('打开本机附件库失败'));};
   request.onblocked=()=>{dbPromise=null;reject(new Error('本机附件库正在被其他页面占用，请关闭重复学习台后重试'));};
  });
  return dbPromise;
 }
 function requestValue(request){return new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('读取本机附件失败'));});}
 function transactionDone(tx){return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error||new Error('本机附件事务已取消'));tx.onerror=()=>reject(tx.error||new Error('本机附件写入失败'));});}
 async function readAll(){const db=await openDb(),tx=db.transaction(STORE,'readonly'),done=transactionDone(tx);const rows=await requestValue(tx.objectStore(STORE).getAll());await done;return Array.isArray(rows)?rows:[];}
 async function readOne(id){const db=await openDb(),tx=db.transaction(STORE,'readonly'),done=transactionDone(tx);const row=await requestValue(tx.objectStore(STORE).get(id));await done;return row||null;}
 function safeName(value){return String(value||'附件').replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g,'_').trim().slice(0,180)||'attachment';}
 function extension(name){const value=String(name||''),index=value.lastIndexOf('.');return index<0?'':value.slice(index).toLowerCase();}
 function formatBytes(value){const bytes=Math.max(0,Number(value)||0);if(bytes<1024)return bytes+' B';if(bytes<1024*1024)return(bytes/1024).toFixed(1)+' KiB';return(bytes/(1024*1024)).toFixed(1)+' MiB';}
 function formatTime(value){const date=new Date(Number(value)||0);return Number.isNaN(date.getTime())?'时间未知':date.toLocaleString();}
 function setStatus(message){status.textContent=String(message||'');}
 function makeButton(text,action,label){const button=document.createElement('button');button.type='button';button.textContent=text;button.dataset.action=action;button.setAttribute('aria-label',label);return button;}
 function triggerDownload(blob,filename){const url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=safeName(filename);anchor.hidden=true;document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
 async function render(){
  try{
   const rows=(await readAll()).sort((a,b)=>(Number(b.addedAt)||0)-(Number(a.addedAt)||0));
   const total=rows.reduce((sum,row)=>sum+(Number(row.size)||0),0);
   list.replaceChildren(...rows.map(row=>{
    const item=document.createElement('li');item.className='learner-attachment-item';item.dataset.attachmentId=row.id;
    const info=document.createElement('span');info.className='learner-attachment-info';
    const name=document.createElement('strong');name.textContent=safeName(row.name);
    const meta=document.createElement('small');meta.textContent=[row.mimeType||'未知类型',formatBytes(row.size),formatTime(row.addedAt)].join(' · ');
    info.append(name,meta);
    if(row.workflow){const linked=document.createElement('small');linked.textContent='行为链修订 r'+row.workflow.rev+' · '+row.workflow.site;info.append(linked);}
    const actions=document.createElement('span');actions.className='learner-attachment-actions';
    const download=makeButton('下载','download','下载附件 '+safeName(row.name));download.addEventListener('click',()=>void downloadOne(row.id));
    const remove=makeButton('删除','delete','删除附件 '+safeName(row.name));remove.addEventListener('click',()=>void deleteOne(row.id));
    actions.append(download,remove);
    if(history){
     const link=makeButton('关联已选修订','link','关联附件 '+safeName(row.name));
     link.addEventListener('click',()=>void linkRevision(row.id));
     actions.append(link);
     if(row.workflow){
      const unlink=makeButton('解除关联','unlink','解除附件关联 '+safeName(row.name));
      unlink.addEventListener('click',()=>void updateRevision(row.id,null));
      actions.append(unlink);
     }
    }
    item.append(info,actions);return item;
   }));
   exportButton.disabled=rows.length===0;clearButton.disabled=rows.length===0;
   setStatus(rows.length?'已保存 '+rows.length+'/'+MAX_FILES+' 个附件，占用 '+formatBytes(total)+' / '+formatBytes(MAX_TOTAL_BYTES)+'。仅保存在本机，不会自动上传。':'尚未添加附件。附件只保存在本机，不会自动上传。');
  }catch(error){exportButton.disabled=true;clearButton.disabled=true;setStatus('本机附件库读取失败：'+String(error?.message||error));}
 }
 async function addFiles(files){
  const incoming=Array.from(files||[]);if(!incoming.length)return;
  try{
   const db=await openDb(),tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE);
   const done=transactionDone(tx);
   // Check and reserve quota inside the same write transaction across tabs.
   const result=requestValue(store.getAll()).then(existing=>{
    let count=existing.length,total=existing.reduce((sum,row)=>sum+(Number(row.size)||0),0);
    const accepted=[],rejected=[];
    for(const file of incoming){
     const ext=extension(file.name),allowed=TYPES[ext];let reason='';
     if(!allowed)reason='不支持的文件类型';
     else if(file.type&&!allowed.includes(String(file.type).toLowerCase()))reason='文件类型与扩展名不匹配';
     else if(!Number.isFinite(file.size)||file.size<=0)reason='文件为空或大小无效';
     else if(file.size>MAX_FILE_BYTES)reason='单个附件超过 10 MiB 限制';
     else if(count>=MAX_FILES)reason='最多 20 个附件';
     else if(total+file.size>MAX_TOTAL_BYTES)reason='附件总量超过 100 MiB 限制';
     if(reason){rejected.push(safeName(file.name)+'：'+reason);continue;}
     const mimeType=String(file.type||allowed[0]).toLowerCase();
     accepted.push({id:crypto.randomUUID(),name:safeName(file.name),mimeType,size:file.size,lastModified:Number(file.lastModified)||0,addedAt:Date.now(),blob:file.slice(0,file.size,mimeType)});
     count++;total+=file.size;
    }
    for(const row of accepted)store.add(row);
    return {accepted,rejected};
   });
   const [{accepted,rejected}]=await Promise.all([result,done]);
   await render();
   const message=['已添加 '+accepted.length+' 个附件。'];if(rejected.length)message.push('跳过 '+rejected.length+' 个：'+rejected.join('；'));setStatus(message.join(' '));
  }catch(error){setStatus('附件保存失败：'+String(error?.message||error)+'。请检查本机存储空间后重试。');}
 }
 async function linkRevision(id){
  try{
   const option=history.selectedOptions[0],site=option?.dataset.site,rev=Number(option?.value),at=Number(option?.dataset.savedAt);
   if(!site||!Number.isSafeInteger(rev)||rev<1||!Number.isSafeInteger(at)||at<=0)
    throw new Error('请先在行为链修订历史中选择本站已保存修订');
   const data=await ResourceAdaptive.workflowHistory(chrome.storage.local,site);
   if(history.selectedOptions[0]!==option||!data.rows.some(row=>row.rev===rev&&row.at===at&&row.pack.site===site))
    throw new Error('所选行为链修订已变化，请刷新历史');
   await updateRevision(id,{site,rev,at});
  }catch(error){setStatus('附件关联失败：'+String(error?.message||error));}
 }
 async function updateRevision(id,workflow){
  try{
   const db=await openDb(),tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE);
   const done=transactionDone(tx);
   const update=requestValue(store.get(id)).then(row=>{
    if(!row)throw new Error('附件已删除');
    if(workflow)row.workflow=workflow;
    else delete row.workflow;
    store.put(row);
   });
   await Promise.all([update,done]);
   await render();
   setStatus(workflow?'已关联行为链修订 r'+workflow.rev+'。':'已解除修订关联。');
  }catch(error){setStatus('附件关联写入失败：'+String(error?.message||error));}
 }
 async function downloadOne(id){try{const row=await readOne(id);if(!row||!(row.blob instanceof Blob))throw new Error('附件不存在或文件数据不可用');triggerDownload(row.blob,row.name);setStatus('已请求下载 '+safeName(row.name)+'；请在浏览器下载记录中确认保存。');}catch(error){setStatus('附件下载失败：'+String(error?.message||error));}}
 async function deleteOne(id){try{const row=await readOne(id);if(!row)return;if(!confirm('确定从本机附件库删除「'+safeName(row.name)+'」？'))return;const db=await openDb(),tx=db.transaction(STORE,'readwrite'),done=transactionDone(tx);tx.objectStore(STORE).delete(id);await done;await render();setStatus('已删除附件 '+safeName(row.name)+'。');}catch(error){setStatus('删除附件失败：'+String(error?.message||error));}}
 async function clearAll(){try{const rows=await readAll();if(!rows.length)return;if(!confirm('确定清空本机附件库中的 '+rows.length+' 个文件？此操作不可撤销。'))return;const db=await openDb(),tx=db.transaction(STORE,'readwrite'),done=transactionDone(tx);tx.objectStore(STORE).clear();await done;await render();setStatus('已清空本机附件库。');}catch(error){setStatus('清空附件失败：'+String(error?.message||error));}}
 async function exportIndex(){
  try{
   const rows=await readAll();if(!rows.length)throw new Error('当前没有可导出的附件');
   const manifest={format:'jingsou-learner-attachment-index',version:1,exportedAt:new Date().toISOString(),contentIncluded:false,restoreSupported:false,attachments:rows.map(row=>({id:row.id,name:safeName(row.name),mimeType:row.mimeType,size:row.size,lastModified:row.lastModified,addedAt:row.addedAt,...(row.workflow?{workflow:row.workflow}:{})}))};
   const blob=new Blob([JSON.stringify(manifest,null,2)],{type:'application/json'}),day=new Date().toISOString().slice(0,10);
   triggerDownload(blob,'JingSou-Learner-Attachments-'+day+'.json');
   setStatus('已导出附件清单；清单不包含文件内容，原文件请逐项下载。');
  }catch(error){setStatus('导出附件清单失败：'+String(error?.message||error));}
 }
 input.addEventListener('change',()=>{const files=Array.from(input.files||[]);input.value='';if(files.length)void addFiles(files);});
 exportButton.addEventListener('click',()=>void exportIndex());
 clearButton.addEventListener('click',()=>void clearAll());
 void render();
})();
