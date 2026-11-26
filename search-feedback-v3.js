/* Task-local search feedback, no persistence or automatic search. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.JingSouFeedbackV3=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
function summarize({images=[],statuses={},running=false}={}){
 const rows=Array.isArray(images)?images:[];const counts=new Map();
 for(const x of rows)if(typeof x?.engineId==='string'&&x.engineId)counts.set(x.engineId,(counts.get(x.engineId)||0)+1);
 const engines=Object.entries(statuses||{}).map(([id,s])=>({id,status:s?.status||'unknown',count:counts.get(id)||0}));
 const active=running===true||engines.some(e=>['pending','searching','running','continuing'].includes(e.status));
 const failed=engines.filter(e=>['failed','partial','interrupted'].includes(e.status));
 const empty=engines.filter(e=>e.status==='done'&&!e.count);
 return {raw:rows.length,engines,active,failed:failed.length,empty:empty.length,reason:active?'仍在采集，暂不判断检索成效':failed.length?'存在失败、部分成功或中断；先检查引擎状态，不将采集失败解释成关键词无效':!rows.length?'当前没有资源；可检查关键词与网站状态':'已有资源；可按案例、构造、材质等意图细化下一次搜索'};
}
function proposals(draft,report,strategy,options={}){if(report.active||options.constrained||(report.failed>0&&!report.raw))return [];return strategy.suggestions(draft,options);}
return {summarize,proposals};
});
