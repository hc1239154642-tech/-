/* Source references are observable here, but only the worker resolves/executes formal engines. */
(()=>{'use strict';
const $=id=>document.getElementById(id), select=$('formalEngine'), run=$('formalRun'), value=$('formalValue'), consent=$('formalConsent'), status=$('formalStatus'), file=$('formalFile');
let library=null, busy=false, engine=null;
const labels=['搜索入口','关键词输入','视觉入口','弹窗接口','识别词','文件控件','上传方式','特殊结构','上传限制','结果页','结果解析','分页机制','负面识别','异常诊断','恢复机制','证据核验'];
function update(){const type=JingSouLabBridge.kind(engine);run.disabled=busy||!type||!consent.checked||(type==='file'?!file.files[0]:!value.value.trim());}
function choose(){engine=ENGINE_CATALOG.find(e=>e.id===select.value)||null;consent.checked=false;value.value='';file.value='';const box=$('formalFacets');box.replaceChildren();const row=library?.rows.find(r=>r.id===engine?.id);if(!row){update();return;}
 const type=JingSouLabBridge.kind(engine);$('formalTextLabel').hidden=type==='file'||!type;$('formalFileLabel').hidden=type!=='file';value.placeholder=type==='keyword'?'填写关键词':type==='url'?'填写图片网址':'此引擎需在主面板选图上传';
 $('formalRuleStatus').textContent=`${row.name} · ${type?'可发起正式搜索（实际结果待验）':'需官方客户端，不支持网页上传'} · 规则来源仅供审查`;
 for(const [i,key] of JingSouReverseRuleExtractor.FACETS.entries()){const p=document.createElement('p'),f=row.facets[key];p.textContent=`R${String(i+1).padStart(2,'0')} ${labels[i]}：${f.state==='unknown'?'未知/待适配':f.scope+' · '+f.source.join('、')}`;box.append(p);}update();}
async function init(){try{library=JingSouReverseRuleExtractor.build(JingSouEngineRuleSeeds.current());const settings=await chrome.storage.local.get('hiddenEngineKeys');const allowed=jingsouVisibleEngines(ENGINE_CATALOG,settings.hiddenEngineKeys);select.replaceChildren();for(const e of allowed){const o=document.createElement('option');o.value=e.id;o.textContent=e.name;select.append(o);}choose();status.textContent=`正式目录 ${allowed.length}/${library.rows.length} 项可见；研究候选仍独立，不自动启用。`;}catch(e){status.textContent='规则目录加载失败：'+e.message;run.disabled=true;}}
select.onchange=choose;value.oninput=file.onchange=()=>{consent.checked=false;update();};consent.onchange=update;
run.onclick=async()=>{if(run.disabled||busy)return;const selected=engine,type=JingSouLabBridge.kind(selected),f=file.files[0],text=value.value;try{
 if(type==='file'&&(!f||!/^image\/(png|jpeg|webp|gif|bmp|avif)$/.test(f.type)||!f.size||f.size>JingSouLabBridge.MAX_FILE))throw Error('请选择8 MiB以内的支持图片');
 if(!confirm('通过正式搜索执行器发送该输入？'))return;busy=true;select.disabled=value.disabled=file.disabled=consent.disabled=true;update();
 const input=type==='file'?await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('图片读取失败'));r.readAsDataURL(f);}):text;
 if(engine!==selected||!consent.checked||(type==='file'?file.files[0]!==f:value.value!==text))throw Error('输入已变化，请重新授权');
 const message={type:'labRunFormalSearch',engineId:selected.id,mode:type,value:input,consent:true};JingSouLabBridge.request(selected,message);
 const r=await chrome.runtime.sendMessage(message);if(r?.ok!==true||r.opened!==true||typeof r.taskId!=='string'||!r.taskId.trim()||!Number.isSafeInteger(r.galleryTabId)||r.galleryTabId<0)throw Error(r?.error||'未确认实际图库打开');status.textContent='正式图库已打开，搜索进度及结果证据以图库为准。';
 }catch(e){status.textContent='未确认启动：'+e.message;}finally{busy=false;select.disabled=value.disabled=file.disabled=consent.disabled=false;consent.checked=false;update();}};
void init();
})();
