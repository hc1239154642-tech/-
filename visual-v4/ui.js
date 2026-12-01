'use strict';
const $=id=>document.getElementById(id), ex=V4Expansion, cat=V4CandidatesN.catalog(V4VisualCandidates,ex), groups=V4GroupsN.api(cat,ex,V4ContractsN), KEY=V4GroupsN.KEY;
let staged=[], pendingProvider='', stageValid=false, history=groups.empty(), known=false, busy=false, page=0, requestEpoch=0;
const add=(p,t,s)=>{const e=document.createElement(t);e.textContent=s;p.append(e);return e;};
function link(p,s,url){if(!ex.safeUrl(url))return;const a=add(p,'a',s);a.href=url;a.target='_blank';a.rel='noopener noreferrer';}
const status=s=>{$('status').textContent=s;};
async function openManualCandidate(id){
 try{const r=await chrome.runtime.sendMessage({type:'openManualVisualHandoff',candidateId:id});if(!r?.ok||r.status!=='OFFICIAL_PAGE_OPENED')throw Error(r?.error||'官方页面打开未确认');status('已打开官方页面；请本人完成上传。镜搜不会自动上传、提交或采集。');}
 catch(e){status('人工交接失败：'+String(e?.message||e));}
}
function catalog(){const q=$('filter').value.toLowerCase();const mode=$('catalogMode').value,sort=$('catalogSort').value;const list=cat.filter(x=>(!mode||x.mode===mode)&&[x.name,x.region,x.kind,x.mode].join(' ').toLowerCase().includes(q));if(sort==='name'||sort==='region')list.sort((a,b)=>a[sort].localeCompare(b[sort]));$('count').textContent=`${list.length}/${cat.length} 项；全部未实站验收`;$('catalog').replaceChildren();for(const x of list){const a=add($('catalog'),'article','');const img=add(a,'img','');img.src='../icons/engines/'+({reverse:'google',stock:'bing',design:'bing',product:'baidu',semantic:'iqdb',api:'ascii2d',registry:'yandex'}[x.kind]||'tineye')+'.png';img.width=24;img.height=24;img.alt='分类图标（非品牌标识）';add(a,'h3',`${x.name} · ${x.region}`);add(a,'p',`${x.mode} · ${x.evidence} · ${x.note}`);link(a,'来源说明',x.source);if(x.mode==='manual'){const b=add(a,'button','人工交接');b.type='button';b.addEventListener('click',()=>void openManualCandidate(x.id));}else if(['semantic','explicit-post'].includes(x.mode)){add(a,'span','　');link(a,'官方入口（人工操作）',x.home);}}}
$('filter').oninput=$('catalogMode').onchange=$('catalogSort').onchange=catalog;catalog();for(const x of cat){for(const select of ['provider','viewProvider']){const o=add($(select),'option',x.name);o.value=x.id;}if(x.mode==='semantic'){const o=add($('semantic'),'option',x.name);o.value=x.id;}}
$('promptButton').onclick=()=>{try{const id=$('semantic').value;if(!cat.some(x=>x.id===id&&x.mode==='semantic'))throw Error('不是可交接语义平台');$('prompt').value=ex.prompt(id==='v4-claude'?'v4-chatgpt':id,$('goal').value,cat);}catch(e){$('prompt').value='拒绝：'+e.message;}};
$('semantic').onchange=$('goal').oninput=()=>{$('prompt').value='';};
function current(){return history.groups.find(g=>g.id===$('group').value);}
function controls(){$('save').disabled=busy||!known||!stageValid||!staged.length||pendingProvider!==$('provider').value;$('refresh').disabled=busy;$('stage').disabled=busy;$('group').disabled=busy;$('provider').disabled=busy;$('title').disabled=busy||!!current();}
function populate(){const selected=$('group').value;$('group').replaceChildren();const o=add($('group'),'option','新建组');o.value='';for(const g of history.groups){const opt=add($('group'),'option',`${g.title} · ${g.items.length} 条 · r${g.rev}`);opt.value=g.id;}if(history.groups.some(g=>g.id===selected))$('group').value=selected;controls();}
async function refresh(){if(busy)return;busy=true;known=false;controls();try{const r=await chrome.storage.local.get(KEY);history=r[KEY]===undefined?groups.empty():groups.validate(r[KEY]);known=true;populate();const requested=new URLSearchParams(location.search).get('group');if(requested&&history.groups.some(g=>g.id===requested)){$('group').value=requested;$('display').value='saved';}status('独立历史已读取；原图库未修改。');}catch(e){status('历史读取失败，禁止写入：'+e.message);}finally{busy=false;controls();render();}}
function render(){const items=$('display').value==='saved'?current()?.items||[]:staged;const r=groups.view(items,{provider:$('viewProvider').value,kind:$('kind').value,q:$('query').value,sort:$('sort').value});const pages=Math.max(1,Math.ceil(r.length/50));page=Math.min(page,pages-1);$('viewCount').textContent=`${r.length} 条 · ${page+1}/${pages} 页 · 未核验`;$('prev').disabled=page===0;$('next').disabled=page+1>=pages;$('results').replaceChildren();for(const row of r.slice(page*50,(page+1)*50)){const a=add($('results'),'article','');add(a,'p',`${cat.find(x=>x.id===row.provider)?.name||row.provider} · ${row.kind} · 许可未知`);if(row.assetId)add(a,'p','素材 ID：'+row.assetId);link(a,'打开图片地址（访问外站）',row.imageUrl);add(a,'p',row.imageUrl);if(row.sourceUrl)link(a,'原始来源（访问外站）',row.sourceUrl);}}
$('stage').onclick=()=>{stageValid=false;try{if($('input').value.length>2*1024*1024)throw Error('输入过大');const next=groups.parse($('mode').value,$('provider').value,JSON.parse($('input').value));staged=next;stageValid=true;pendingProvider=$('provider').value;$('display').value='stage';page=0;status(`已暂存 ${next.length} 条，尚未保存`);render();}catch(e){status('拒绝导入，原暂存保留：'+e.message);}controls();};
function invalidateStage(){stageValid=false;controls();status('输入已变化，需重新校验后才能保存；原暂存仍可查看。');}
$('provider').onchange=$('mode').onchange=$('input').oninput=invalidateStage;$('group').onchange=()=>{page=0;controls();render();};$('refresh').onclick=refresh;
$('save').onclick=async()=>{if(busy||!known||!stageValid||!staged.length||pendingProvider!==$('provider').value)return;const old=current(),title=old?.title||$('title').value.trim(),id=old?.id||'v4g-'+crypto.randomUUID();if(!confirm(`保存 ${staged.length} 条未核验记录到「${title}」？仅保存到 V4 独立审查库。`))return;busy=true;controls();try{const r=await groups.persist(chrome.storage.local,navigator.locks,{id,title,rev:old?.rev||0,now:Date.now(),items:staged});history=r.state;populate();$('group').value=id;$('display').value='saved';status(r.changed?'独立组保存并回读确认':'重复证据，未写入');}catch(e){known=false;status('未确认保存，请刷新核对：'+e.message);}finally{busy=false;controls();render();}};
$('export').onclick=()=>{const g=current();if(busy||!known||!g)return status('请先选择已保存组');const blob=new Blob([JSON.stringify({schema:'jingsou-v4-review-group-1',productionImport:false,group:g,evidence:globalThis.JingSouLabBridge.evidenceView(g.items,items=>groups.view(items))},null,2)],{type:'application/json'});const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=JingSouExportNames.filename('实验室审查组',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
for(const id of ['query','viewProvider','kind','sort','display'])$(id).oninput=()=>{page=0;render();};$('prev').onclick=()=>{page--;render();};$('next').onclick=()=>{page++;render();};
function clearRequest(){requestEpoch++;$('request').value='';$('apiConsent').checked=false;}
$('apiFile').onchange=clearRequest;$('apiConsent').onchange=()=>{requestEpoch++;$('request').value='';};$('clearRequest').onclick=()=>{clearRequest();$('apiFile').value='';$('uploadReceipt').value='';};
$('prepare').onclick=async()=>{const f=$('apiFile').files[0],e=++requestEpoch;$('request').value='';try{if(!f||!$('apiConsent').checked||f.size>V4ContractsN.MAX)throw Error('需要合规图片与授权');const bytes=new Uint8Array(await f.arrayBuffer());if(e!==requestEpoch||!$('apiConsent').checked||$('apiFile').files[0]!==f)return;$('request').value=JSON.stringify(V4ContractsN.upload(bytes,f.type,true));}catch(err){if(e===requestEpoch)$('request').value='拒绝：'+err.message;}};
$('prepareGet').onclick=()=>{requestEpoch++;try{$('request').value=JSON.stringify(V4ContractsN.similar(JSON.parse($('uploadReceipt').value)));}catch(e){$('request').value='拒绝：'+e.message;}};
controls();refresh();

/* Learner image candidates stay in a separate evidence ledger, never the search-result groups. */
(()=>{
 const H=globalThis.JingSouImageCandidateHandoff;
 if(!H||!document.getElementById('learnerCandidateSection'))return;
 const $id=id=>document.getElementById(id),params=new URLSearchParams(location.search);
 let pending=null,selected=null,saved=[];
 const say=message=>{$id('learnerCandidateStatus').textContent=message;};
 function link(parent,label,url){const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';parent.append(a);}
 function candidateCard(row,container,isPending=false){
  const card=document.createElement('article');card.className='learner-candidate-card';
  const title=document.createElement('strong');title.textContent=(isPending?'待接收':'已接收')+' · '+row.imageHost;
  const meta=document.createElement('p');meta.textContent=`${row.width} × ${row.height} px · ${new Date(row.createdAt).toLocaleString()} · 未核验 · 许可未知`;
  const source=document.createElement('p');link(source,'打开来源页面',row.sourcePage);
  const image=document.createElement('p');link(image,'打开图片候选',row.imageUrl);
  const note=document.createElement('p');note.textContent='来源：'+row.sourceOrigin+'；原图认证：否；不自动下载或导入正式图库。';
  card.append(title,meta,source,image,note);container.append(card);
 }
 function updateControls(){$id('learnerCandidateAccept').disabled=!pending;$id('learnerCandidateExport').disabled=!selected;}
 async function refresh(){
  pending=null;selected=null;$id('learnerCandidatePending').replaceChildren();$id('learnerCandidateRows').replaceChildren();
  try{
   const token=params.get('imageHandoff');
   if(token){pending=await H.receive(chrome.storage.session,token);candidateCard(pending,$id('learnerCandidatePending'),true);selected=pending;say('已读取一次性交接：目标来源与图片尺寸已绑定；请确认归档。');}
   else say('没有新的待接收令牌；以下为本机已接收候选。');
  }catch(error){say('待接收候选不可用：'+String(error?.message||error));}
  try{
   saved=await H.list(chrome.storage.local);
   for(const row of [...saved].reverse().slice(0,100)){candidateCard(row,$id('learnerCandidateRows'));if(!selected)selected=row;}
   if(!saved.length&&!pending)say('当前没有学习器图片候选；请先在学习台点选图片并交接。');
  }catch(error){say('候选库读取失败，未覆盖原记录：'+String(error?.message||error));}
  updateControls();
 }
 $id('learnerCandidateAccept').onclick=async()=>{
  if(!pending)return;$id('learnerCandidateAccept').disabled=true;
  try{
   const row=await H.accept(chrome.storage.session,chrome.storage.local,navigator.locks,pending.token);
   selected=row;pending=null;params.delete('imageHandoff');history.replaceState(null,'',location.pathname+(params.toString()?'?'+params.toString():''));
   say('已归档到独立候选库；状态仍为未核验，未写入普通图库或正式引擎。');await refresh();
  }catch(error){say('接收未确认：'+String(error?.message||error));updateControls();}
 };
 $id('learnerCandidateExport').onclick=()=>{
  if(!selected)return;
  try{const pack=H.exportRecord(selected),blob=new Blob([JSON.stringify(pack,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=JingSouExportNames.filename('学习器图片候选证据',chrome.runtime.getManifest().version);a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);say('已导出独立候选证据；仍未认证原图或许可。');}
  catch(error){say('导出失败：'+String(error?.message||error));}
 };
 $id('learnerCandidateRefresh').onclick=()=>void refresh();void refresh();
})();
