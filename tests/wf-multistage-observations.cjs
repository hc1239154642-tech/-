'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const R=require(process.env.WF_ADAPTIVE||'../resource/adaptive'),C=require('../resource/collector');
const at=Date.now()-2000,site='https://design.example',id=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
const node=(i,role,feature,from,transition)=>({id:id(i),at:at+i*100,revisionHash:String(i).repeat(64),role,features:[feature],nodeCount:10,truncated:false,from:from?id(from):null,transition,sameUrlAsPrevious:transition==='spa-state-observed',transitionEvidenceVersion:1});
const nodes=[node(1,'home','search',0,'start'),node(2,'search','results',1,'search-submit-observed'),node(3,'search','results',2,'spa-state-observed'),node(4,'detail','image',3,'detail-opened'),node(5,'home','search',0,'start')];
// The predecessor for detail-opened needs a detail/results marker.
nodes[2].features=['detail','results'];
const binds=nodes.slice(0,4).map((n,i)=>({node:n.id,feature:i===2?'results':n.features[0],selector:'body > main:nth-of-type(1)'}));
const snap=(i,offset=10,signals={})=>{const refs=binds.filter(b=>b.node===id(i)).map(({feature,selector})=>({feature,selector}));return {node:id(i),at:at+i*100+offset,refs,receipt:{modal:false,busy:false,alert:false,...signals,controls:refs.map(r=>({feature:r.feature,state:Object.values(signals).some(Boolean)?'manual-review':'structural-match'}))}}};
const edge=(i,verdict='expected',offset=10,signals={})=>({before:snap(i,offset),after:snap(i+1,offset,signals),verdict});
const evidence={format:'jingsou-page-chain-evidence',version:1,origin:site,exportedAt:at+1000,nodeCount:nodes.length,nodes};
const base={format:R.WORKFLOW_FORMAT,site,version:3,mode:'keyword',template:site+'/search?q={query}',rule:C.rule({card:'.card',title:'h2',link:'a'}),previousRule:null,evidence,terminal:id(4),notes:Object.fromEntries(R.WORKFLOW_STAGES.map(k=>[k,''])),bindings:binds,observations:[edge(1)]};
const pack=(version=3)=>({...base,version,...(version>=4?{formReplay:{entryUrl:site+'/',node:id(1),...(version===5?{method:'POST',actionUrl:site+'/query'}:{})}}:{})});
let pass=0,fail=0;function t(name,f){try{f();console.log('PASS',++pass,name)}catch(e){console.error('FAIL',++fail,name,e.message)}}
// Old baseline has no helper. Exercise identical expectations with its actual legacy algorithm.
const update=R.updateWorkflowObservation||((raw,e)=>R.workflowDraft({...raw,version:3,observations:[...(raw.observations||[]),e]}));
const revise=R.reviseWorkflowObservationVerdict||(()=>{throw Error('missing revision')});
const review=R.workflowEdgeReview||(()=>[]);
for(const v of [3,4,5])for(const verdict of ['expected','unexpected','uncertain'])for(const revision of [false,true]){
 t(`v${v} ${verdict} ${revision?'revise verdict':'append'}`,()=>{
  const raw=pack(v),e=edge(2,verdict,20,{modal:true});const next=revision?revise(raw,id(2),verdict):update(raw,e);
  assert.equal(next.pack.version,v);assert.deepEqual(next.pack.formReplay,raw.formReplay);assert.equal(next.pack.observations.length,revision?1:2);assert.deepEqual(next.pack.observations.at(-1),revision?{...raw.observations[0],verdict}:e);assert.equal(next.liveVerified,false);
  if(verdict!=='expected'){assert.equal(next.projection,null);assert.throws(()=>R.workflowProjection(JSON.stringify(next.pack)));if(v>=4)assert.throws(()=>R.workflowFormAction(next,'garden',site+'/search?q=garden'));}
 });
}
for(const v of [3,4,5]){
 t(`v${v} duplicate rejected`,()=>assert.throws(()=>update(pack(v),edge(1,'expected',20))));
 t(`v${v} new observation cannot falsify old timestamp`,()=>assert.throws(()=>update(pack(v),edge(2,'expected',120))));
 t(`v${v} invalid direct edge rejected`,()=>assert.throws(()=>update(pack(v),{before:snap(1),after:snap(3),verdict:'expected'})));
 t(`v${v} sequential evidence order preserved`,()=>{let x=update(pack(v),edge(3,'expected',30));x=update(x.pack,edge(2,'expected',20));assert.deepEqual(x.pack.observations.map(o=>o.after.node),[id(2),id(3),id(4)]);assert.deepEqual(review(x).map(o=>o.state),['expected','expected','expected']);});
 t(`v${v} unknown edge verdict rejected`,()=>assert.throws(()=>revise(pack(v),id(4),'expected')));
}
t('review identifies missing observation and modal signal without replay authorization',()=>{let r=R.workflowDraft(pack());assert.deepEqual(review(r).map(x=>x.state),['expected','unobserved','unobserved']);r=update(r.pack,edge(2,'uncertain',20,{modal:true}));assert.equal(review(r)[1].signals.modalOpened,true);assert.equal(r.projection,null);assert.equal(r.liveVerified,false);});
t('missing controls reported rather than fabricating observed edge',()=>{const r=R.workflowDraft({...base,bindings:binds.slice(0,2)});assert.deepEqual(review(r).map(x=>x.state),['expected','needs-controls','needs-controls']);});
t('cross branch not included in ordered edge review',()=>{assert.equal(review(R.workflowDraft(base)).length,3);assert.ok(!review(R.workflowDraft(base)).some(x=>x.to===id(5)));});
// Actual UI handler executed with deterministic mocked snapshots. No network or real DOM is claimed.
(async()=>{
 const mockEl=()=>({value:'',textContent:'',children:[],dataset:{},attrs:{},hidden:false,replaceChildren(){this.children=[];},append(...xs){this.children.push(...xs);},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,fn){this['on'+k]=fn;},querySelectorAll(selector){return this.children.filter(x=>x.dataset?.stage&&(selector==='[data-stage]'||selector==='button[data-stage]'));},click(){this.onclick?.();}});
 const els={},get=k=>els[k]||(els[k]=mockEl());let confirmResult=false;
 const ctx=vm.createContext({$:get,ResourceAdaptive:R,ResourceCollector:{...C,validateSelectors:r=>r},target:{origin:site},document:{createElement:mockEl},run:async f=>f(),say:()=>{},confirm:()=>confirmResult});
 const s=fs.readFileSync(process.env.WF_LEARNER||'resource/learner.js','utf8');Object.assign(ctx,{manualGrantContext:null,manualCandidateContext:null,manualCandidatePending:false});vm.runInContext(s.slice(s.indexOf('function assertManualCandidateAutomationAllowed('),s.indexOf('// Two distinct documents')),ctx);vm.runInContext(s.slice(s.indexOf('const workflowControlRefs='),s.indexOf("$('pagePredecessor').onchange=")),ctx);
 const ui=async(name,fn)=>{try{await fn();console.log('PASS',++pass,name)}catch(e){console.error('FAIL',++fail,name,e.message)}};
 ctx.before=snap(2,30);ctx.after=snap(3,30);get('workflowJson').value=JSON.stringify(pack(5));get('workflowVerdict').value='expected';
 vm.runInContext('workflowBefore={origin:target.origin,snapshot:before};snapshotWorkflowNode=async()=>({review:currentWorkflow(),snapshot:after})',ctx);
 await ui('actual V5 UI appends second stage and keeps form replay',async()=>{await get('captureWorkflowAfter').onclick();const x=JSON.parse(get('workflowJson').value);assert.equal(x.version,5);assert.equal(x.observations.length,2);assert.match(get('workflowStatus').textContent,/逐边观察/);});
 await ui('actual UI cancellation preserves prior verdict',async()=>{get('pagePredecessor').value=id(3);get('workflowVerdict').value='unexpected';const old=get('workflowJson').value;await get('reviseWorkflowVerdict').onclick();assert.equal(get('workflowJson').value,old);});
 await ui('actual UI explicit verdict revision preserves receipts and blocks failure',async()=>{confirmResult=true;const old=R.parseWorkflow(get('workflowJson').value).pack.observations[1];await get('reviseWorkflowVerdict').onclick();const r=R.parseWorkflow(get('workflowJson').value);assert.equal(r.pack.version,5);assert.equal(r.pack.observations.length,2);assert.equal(r.pack.observations[0].verdict,'expected');assert.deepEqual(r.pack.observations[1],{...old,verdict:'unexpected'});assert.equal(r.projection,null);assert.match(get('workflowStatus').textContent,/异常／失败/);assert.equal(vm.runInContext('workflowBefore',ctx),null);});
 await ui('persistent V5 verdict revision retains original evidence and fences older execution',async()=>{let db={};const storage={get:async()=>structuredClone(db),set:async v=>Object.assign(db,structuredClone(v))},locks={request:async(k,f)=>f()},raw=pack(5),first=await R.saveWorkflowRevision(storage,locks,JSON.stringify(raw),null,site);const next=revise(raw,id(2),'unexpected');const second=await R.saveWorkflowRevision(storage,locks,JSON.stringify(next.pack),first.token,site);const h=await R.workflowHistory(storage,site);assert.equal(h.rows.length,2);assert.equal(h.rows[1].parent,first.rev);assert.equal(h.rows[1].rev,second.rev);assert.deepEqual(h.rows[0].pack.observations[0],raw.observations[0]);assert.deepEqual(h.rows[1].pack.observations[0],{...raw.observations[0],verdict:'unexpected'});assert.equal(R.workflowDraft(h.rows[1].pack).projection,null);await assert.rejects(R.workflowExecutionFence(storage,JSON.stringify(raw),first.token));});
 console.log('TOTAL',pass,'PASS',fail,'FAIL');process.exitCode=fail?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
