/* Explicit read-only review sidecar. Never writes production task/image records. */
(()=>{'use strict';
const $=id=>document.getElementById(id),read=$('apiEvidenceRead'),select=$('apiEvidenceGroup'),status=$('apiEvidenceStatus'),box=$('apiEvidenceRows');
if(!read||!select||!status||!box)return;
const groups=V4GroupsN.api(V4CandidatesN.catalog(V4VisualCandidates,V4Expansion),V4Expansion,V4ContractsN);
const providers=new Set(['v4-adobe-stock-api','v4-google-cloud-vision','v4-shutterstock-api']);
let generation=0;
function clear(){box.replaceChildren();select.replaceChildren();select.disabled=true;}
function option(value,text){const o=document.createElement('option');o.value=value;o.textContent=text;select.append(o);}
async function load(groupId){const token=++generation;read.disabled=true;select.disabled=true;box.replaceChildren();try{
 const result=await chrome.storage.local.get(V4GroupsN.KEY);if(token!==generation)return;
 const state=result[V4GroupsN.KEY]===undefined?groups.empty():groups.validate(result[V4GroupsN.KEY]);
 const available=state.groups.filter(g=>g.items.some(x=>providers.has(x.provider)));
 select.replaceChildren();option('','请选择审查组');for(const g of available)option(g.id,g.title);
 const group=available.find(g=>g.id===groupId);if(group){select.value=group.id;const evidence=JingSouLabBridge.evidenceView(group.items.filter(x=>providers.has(x.provider)),rows=>groups.view(rows));
 for(const row of evidence){const item=document.createElement('p');item.textContent=`${row.engineId} · ${row.assetId||'无素材 ID'} · 未核验 / 许可未知 · ${row.url} · 来源：${row.sourcePages.join('、')||'未提供'}`;item.style.overflowWrap='anywhere';box.append(item);}status.textContent=`${evidence.length} 条独立证据（含人工导入，不证明授权 API 实际调用）。`;
 }else status.textContent=groupId?'审查组已变化，请重新选择。':`${available.length} 个可用审查组；请选择。`;
 select.disabled=!available.length;
 }catch{if(token===generation){clear();status.textContent='审查记录无法验证，拒绝展示。';}}finally{if(token===generation)read.disabled=false;}}
read.onclick=()=>load(select.value);select.onchange=()=>load(select.value);
})();
