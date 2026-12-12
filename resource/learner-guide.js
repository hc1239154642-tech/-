(function(){
'use strict';
const $=id=>document.getElementById(id);
let mode='keyword',state={targetBound:false,recorded:false,recording:false,keywordTemplateReady:false,keywordSampleReady:false,engineRegistered:false,imageWorkflowBound:false,uploadDraftReady:false,uploadDraftApplied:false,uploadPromotionReady:false,manualOnly:false};
function setMode(next){
 if(!['keyword','image'].includes(next))return;
 mode=next;
 for(const button of document.querySelectorAll('[data-learning-mode]'))button.setAttribute('aria-pressed',String(button.dataset.learningMode===mode));
 const selector=$('workflowMode');if(selector){selector.value=mode;selector.dispatchEvent(new Event('change',{bubbles:true}));}
 render();
}
function reveal(panelId,focusId){
 const panel=$(panelId);if(!panel)return;
 let parent=panel.closest('details');while(parent){parent.open=true;parent=parent.parentElement?.closest('details')||null;}
 panel.scrollIntoView({behavior:'smooth',block:'start'});
 const focus=$(focusId);if(focus&&!focus.disabled)focus.focus({preventScroll:true});
}
function nextAction(){
 if(!state.targetBound){reveal('learnerTargetPanel','tabChoice');return;}
 if(!state.recorded){reveal('learnerRecordingPanel',state.recording?'stopActionChain':'startActionChain');return;}
 if(mode==='keyword'){
  if(!state.keywordTemplateReady){reveal('learnerRuleHistoryPanel','learnSearchKeyword');const advanced=$('learnerAdvancedTools');if(advanced)advanced.open=true;const card=$('card');if(card&&!card.disabled)card.focus({preventScroll:true});return;}
  if(!state.engineRegistered){reveal('learnerRuleHistoryPanel','handoffLearnedKeyword');return;}
  reveal('learnerRuleHistoryPanel',state.keywordSampleReady?'handoff':'sample');return;
 }
 if(state.engineRegistered&&!state.imageWorkflowBound){reveal('learnerRuleHistoryPanel','buildWorkflow');return;}
 if(state.uploadDraftReady&&!state.uploadDraftApplied){reveal('learnerRecordingPanel','useActionChainDraft');return;}
 const advanced=$('learnerAdvancedTools');if(advanced)advanced.open=true;
 const upload=$('learnedUploadProductization');if(upload)upload.open=true;
 reveal('learnerAdvancedTools',state.engineRegistered?'uploadEngineName':state.uploadPromotionReady?'registerUpload':state.uploadDraftApplied?'uploadFile':'uploadSelector');
}
function render(){
 const status=$('learnerGuideStatus'),next=$('learnerGuideNext');if(!status||!next)return;
 document.querySelectorAll('[data-guide-step]').forEach(item=>{
  const key=item.dataset.guideStep,done=key==='target'?state.targetBound:key==='record'?state.recorded:key==='verify'?(mode==='keyword'?state.keywordTemplateReady:state.uploadPromotionReady):key==='engine'?state.engineRegistered&&(mode==='keyword'||state.imageWorkflowBound):false;
  item.dataset.state=done?'done':'pending';
 });
 if(!state.targetBound){status.textContent='第 1 步：打开目标网站，在下方列表中选择并绑定当前网页。';next.textContent='下一步：绑定目标网站';}
 else if(!state.recorded){status.textContent=state.recording?'正在记录真实网页操作。完成一次搜索或上传流程后，回到学习台结束记录。':'第 2 步：开始记录，在真实网页上手动完成一次目标操作，再结束记录。';next.textContent=state.recording?'返回操作录制状态':'下一步：开始真实操作学习';}
 else if(mode==='keyword'&&!state.keywordTemplateReady){status.textContent='已记录真实操作。请在真实搜索结果页核对结果卡片字段，再用两个不同关键词提炼搜索模板；缺失控件才需要人工标记。';next.textContent='下一步：提炼关键词搜索模板';}
 else if(mode==='keyword'&&!state.engineRegistered){status.textContent='关键词模板候选已由两个不同关键词的结果样本提炼，但尚未完成引擎登记。送到设置页预览并手动保存后，学习台会核对登记状态。';next.textContent='下一步：送到设置页预览';}
 else if(mode==='keyword'&&!state.keywordSampleReady){status.textContent='关键词引擎已登记。请在当前结果页完成只读采样，再送到资源工作台进行正式双样本试运行。';next.textContent='下一步：核对当前结果样本';}
 else if(mode==='keyword'){status.textContent='关键词引擎已登记，当前结果样本已核对。送到资源工作台完成正式双样本试运行与部署；本页候选不等于部署完成。';next.textContent='下一步：送到资源工作台试运行';}
 else if(!state.uploadPromotionReady){status.textContent=state.uploadDraftReady&&!state.uploadDraftApplied?'系统已识别上传操作候选。先将候选填入现有草稿，再核对真实文件控件、结果采集规则，并完成两个独立文档的上传验证。':'已记录真实操作。请核对上传控件与结果采集规则，并完成两个独立文档的上传验证。';next.textContent='下一步：核对图片上传与结果';}
 else if(!state.engineRegistered){status.textContent='图片上传规则已满足登记条件。请核对引擎名称后登记；登记不等于自动启用或证明原图身份。';next.textContent='下一步：登记搜图引擎';}
 else if(!state.imageWorkflowBound){status.textContent='兼容版上传引擎已登记，但尚未绑定 V8 八步图片行为链。请继续完成真实操作学习与八步规则审核；当前不算完整搜图引擎。';next.textContent='下一步：完成 V8 图片行为链';}
 else{status.textContent='搜图引擎已登记并绑定当前 V8 图片行为链；正式运行仍逐次核验规则身份、回执和页面状态。';next.textContent='查看已登记搜图引擎状态';}
 $('learnerGuideNext').disabled=state.manualOnly;
 $('learnerGuideMark').disabled=!state.targetBound||state.manualOnly;
}
document.querySelectorAll('[data-learning-mode]').forEach(button=>button.addEventListener('click',()=>setMode(button.dataset.learningMode)));
$('learnerGuideNext')?.addEventListener('click',nextAction);
$('learnerGuideMark')?.addEventListener('click',()=>reveal('learnerMarkerPanel','markFeature'));
$('learnerGuideTools')?.addEventListener('click',()=>{const advanced=$('learnerAdvancedTools');if(advanced){advanced.open=true;advanced.scrollIntoView({behavior:'smooth',block:'start'});}});
window.JingSouLearnerGuide={update(next){state={...state,...next};if(next?.mode&&next.mode!==mode){mode=next.mode;for(const button of document.querySelectorAll('[data-learning-mode]'))button.setAttribute('aria-pressed',String(button.dataset.learningMode===mode));}render();},setMode,render};
setMode($('workflowMode')?.value||'keyword');
})();