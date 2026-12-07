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
 return {raw:rows.length,engines,active,failed:failed.length,empty:empty.length,reason:active?'仍在采集；可生成草稿建议，暂不判断检索成效':failed.length?'存在失败、部分成功或中断；先检查引擎状态，不将采集失败解释成关键词无效':!rows.length?'当前没有资源；可检查关键词与网站状态':'已有资源；可按案例、构造、材质等意图细化下一次搜索'};
}
function proposals(draft,report,strategy,options={}){if(report.active||options.constrained||(report.failed>0&&!report.raw))return [];return strategy.suggestions(draft,options);}
// Draft suggestions never infer search quality from an unfinished search.
function draftProposals(draft,report,strategy,options={}){
 if(options.constrained)return [];
 const original=String(draft||'').trim();
 if(!original||original.length>350||/[\r\n；;|｜"“”():：<>\[\]{}]/.test(original)||/(^|\s)(?:[-+]|OR\b|AND\b|NOT\b)/i.test(original)||/https?:\/\//i.test(original))return [];
 const base=strategy.suggestions(original,options);
 if(base.length)return base;
 if(/жалюзи/i.test(original)&&/деревян/i.test(original))return [
 {id:'short-ru',label:'俄语精简',query:'Деревянные жалюзи'},
 {id:'short-zh',label:'中文参考',query:'木质百叶窗'},
 {id:'short-en',label:'英文参考',query:'Wooden Venetian blinds'},
 {id:'short-scene',label:'场景拓展',query:'Wooden blinds interior design'}];
 const zh=/[\u3400-\u9fff]/.test(original),ru=/[А-Яа-яЁё]/.test(original);
 if(!zh&&!ru&&!/^[\x20-\x7e]+$/.test(original))return [];
 const suffixes=ru?[['reference','案例参考','примеры дизайна'],['detail','构造细节','детали конструкции']]:zh?[['reference','案例参考','设计案例'],['detail','构造细节','构造细节']]:[['reference','案例参考','design examples'],['detail','构造细节','construction details']];
 return suffixes.filter(x=>!original.toLowerCase().includes(x[2].toLowerCase())).map(([id,label,suffix])=>({id,label,query:original+' '+suffix})).filter(x=>x.query.length<=350);
}
return {summarize,proposals,draftProposals};
});
