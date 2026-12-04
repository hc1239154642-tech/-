/* Local, opt-in query suggestions. No network calls, inferred facts, or automatic submission. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.JingSouStrategyV3=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const intents=Object.freeze({reference:{label:'案例参考',zh:'设计案例',en:'design precedent'},detail:{label:'构造细节',zh:'构造细节',en:'construction detail'},material:{label:'材质意向',zh:'材质参考',en:'material reference'},built:{label:'实景照片',zh:'实景照片',en:'built project photography'},drawing:{label:'图纸参考',zh:'平面图',en:'plan drawing'}});
const landscape=[[/庭院|花园|景观|园林|广场|公园|护坡|道路|水景|植物|铺装|建筑|courtyard|garden|landscape|plaza|park|architecture|paving|retaining wall/i,'landscape']];
function suggestions(value,{exact=false,mode='basic'}={}){
 const base=String(value??'').trim();
 // Preserve batch, quoted phrase, negative terms, and explicit operators verbatim.
 if(!base||base.length>300||exact||/[\r\n；;|｜"“”():：<>\[\]{}]/.test(base)||/(^|\s)(?:[-+]|OR\b|AND\b|NOT\b)/i.test(base)||/https?:\/\//i.test(base))return [];
 if(!['basic','google'].includes(mode))return [];
 const chinese=/[\u3400-\u9fff]/.test(base);
 const design=landscape.some(([rx])=>rx.test(base));
 if(!design)return [];
 const lower=base.toLowerCase();
 return Object.entries(intents).flatMap(([id,item])=>{
  const term=chinese?item.zh:item.en;
  if(lower.includes(term.toLowerCase()))return [];
  const query=base+' '+term;
  return query.length<=350?[{id,label:item.label,query,reason:'在原关键词后增加明确的检索意图，不改变原主体'}]:[];
 });
}
function choose(base,id,options={}){return suggestions(base,options).find(x=>x.id===id)?.query??null;}
return {suggestions,choose};
});
