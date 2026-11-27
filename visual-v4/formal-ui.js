/* Source references are observable here, but only the worker resolves/executes formal engines. */
(()=>{'use strict';
const $=id=>document.getElementById(id), select=$('formalEngine'), run=$('formalRun'), value=$('formalValue'), consent=$('formalConsent'), status=$('formalStatus');
let library=null, busy=false, engine=null;
const labels=['搜索入口','关键词输入','视觉入口','弹窗接口','识别词','文件控件','上传方式','特殊结构','上传限制','结果页','结果解析','分页机制','负面识别','异常诊断','恢复机制','证据核验'];
function update(){run.disabled=busy||!engine||!JingSouLabBridge.kind(engine)||!consent.checked||!value.value.trim();}
function choose(){engine=ENGINE_CATALOG.find(e=>e.id===select.value)||null;consent.checked=false;value.value='';const box=$('formalFacets');box.replaceChildren();const row=library?.rows.find(r=>r.id===engine?.id);if(!row){update();return;}
 const type=JingSouLabBridge.kind(engine);value.placeholder=type==='keyword'?'填写关键词':type==='url'?'填写图片网址':'此引擎需在主面板选图上传';
 $('formalRuleStatus').textContent=`${row.name} · ${type?'可发起正式搜索（实际结果待验）':'保留原专用适配器，主面板操作'} · 规则来源仅供审查`;
 for(const [i,key] of JingSouReverseRuleExtractor.FACETS.entries()){const p=document.createElement('p'),f=row.facets[key];p.textContent=`R${String(i+1).padStart(2,'0')} ${labels[i]}：${f.state==='unknown'?'未知/待适配':f.scope+' · '+f.source.join('、')}`;box.append(p);}update();}
async function init(){try{library=JingSouReverseRuleExtractor.build(JingSouEngineRuleSeeds.current());const settings=await chrome.storage.local.get('hiddenEngineKeys');const allowed=jingsouVisibleEngines(ENGINE_CATALOG,settings.hiddenEngineKeys);select.replaceChildren();for(const e of allowed){const o=document.createElement('option');o.value=e.id;o.textContent=e.name;select.append(o);}choose();status.textContent=`正式目录 ${allowed.length}/${library.rows.length} 项可见；研究候选仍独立，不自动启用。`;}catch(e){status.textContent='规则目录加载失败：'+e.message;run.disabled=true;}}
select.onchange=choose;value.oninput=()=>{consent.checked=false;update();};consent.onchange=update;
run.onclick=async()=>{if(run.disabled||busy)return;const message={type:'labRunFormalSearch',engineId:engine.id,mode:JingSouLabBridge.kind(engine),value:value.value,consent:consent.checked};try{JingSouLabBridge.request(engine,message);if(!confirm('通过正式搜索执行器发送该输入？'))return;busy=true;select.disabled=value.disabled=consent.disabled=true;update();const r=await chrome.runtime.sendMessage(message);if(!r?.ok)throw Error(r?.error||'未确认启动');status.textContent='正式图库已打开，搜索进度及结果证据以图库为准。';}catch(e){status.textContent='未确认启动：'+e.message;}finally{busy=false;select.disabled=value.disabled=consent.disabled=false;consent.checked=false;update();}};
void init();
})();
