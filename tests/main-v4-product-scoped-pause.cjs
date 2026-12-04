'use strict';
const fs=require('node:fs'),A=require('node:assert/strict');
async function exercise(scope,collector,assert,URLImpl){
 const module={exports:{}};new Function('module','URL',scope)(module,URLImpl);const S=module.exports;
 const event=(kind,selector=null,signals={modal:false,busy:false,alert:false})=>({kind,selector,signals});
 const origin='https://example.test',url=origin+'/search',sender={tab:{id:1},frameId:0,documentId:'d1',url},msg=(kind,seq,e,token='token')=>({type:'jingsouScopedAction',token,kind,seq,event:e});
 const f=()=>{const m=S.createModel([origin],1,100);assert(m.attach(1,0,'d1',url,'token'),'initial attachment failed');return m;};
 const tests=[
 ['existing event path',()=>{const m=f();assert(m.receive(msg('event',1,event('scroll')),sender,101),'normal event rejected');}],
 ['paused event suppressed',()=>{const m=f();m.setPaused(true);assert(!m.receive(msg('event',1,event('scroll')),sender,102),'paused event accepted');}],
 ['gap explicit and false signals only',()=>{const m=f();m.setPaused(true);assert(m.receive(msg('event',1,event('pause-gap')),sender,102),'gap rejected');assert(!m.receive(msg('event',2,event('pause-gap',null,{modal:true,busy:false,alert:false})),sender,103),'gap leaked state');}],
 ['paused new child rejected',()=>{const m=f();m.setPaused(true);assert(!m.admit(2,1,0,url),'unobserved child admitted');}],
 ['paused navigation remains incomplete',()=>{const m=f();m.setPaused(true);assert(m.attach(1,0,'d2',url,'other'),'existing tab navigation not attached');m.setPaused(false);const row=m.snapshot().documents[1];assert(row.pauseInterrupted&&!row.complete,'paused document misclassified');}],
 ['resume accepts new events without causal completion',()=>{const m=f();m.setPaused(true);m.receive(msg('event',1,event('pause-gap')),sender,102);m.setPaused(false);assert(m.receive(msg('event',2,event('scroll')),sender,103),'resume failed');m.receive(msg('stopped',2,null),sender,104);assert(!m.snapshot().documents[0].complete,'pause gap became complete');}],
 ['pause blocks network',()=>{const m=f();m.setPaused(true);assert(!m.observeNetwork('start',{url,initiator:url,requestId:'r',documentId:'d1',tabId:1,frameId:0,method:'POST',type:'xmlhttprequest'},102),'network accepted while paused');}],
 ['compiler refuses forged complete with explicit gap',()=>{const row={tab:1,frame:'top',site:origin,order:1,complete:true,end:'stopped',events:[{kind:'open-trigger',selector:'body > button:nth-of-type(1)',signals:{modal:false,busy:false,alert:false},control:{tag:'button',type:'button',role:null},receivedOrder:2},{...event('pause-gap'),receivedOrder:3},{...event('modal-opened',null,{modal:true,busy:false,alert:false}),receivedOrder:4}]};const plan=S.compileScopedPlan({documents:[row]});assert(!plan.documents[0].complete&&!plan.documents[0].steps[0].disclosureTrial,'causal trial crossed gap');}],
 ['collector routes scoped pause to exact scoped state',()=>{assert(collector.includes("'pause-scoped','resume-scoped'")&&collector.includes('Boolean(old.scoped)!==scoped')&&collector.includes('paused:chain&&initialPaused===true'),'scoped collector controls absent');}]
 ];
 function bus(){const h=new Set();return {addListener:f=>h.add(f),removeListener:f=>h.delete(f),emit:(...a)=>{for(const f of h)f(...a)}}}
 async function session(bad=false){
  const frames={1:[{frameId:0,documentId:'d1',url}],2:[{frameId:0,documentId:'d2',url}]},calls=[],storage={};
  const chrome={permissions:{contains:async()=>true,onRemoved:bus()},tabs:{get:async id=>({id,url}),onUpdated:bus(),onRemoved:bus()},webNavigation:{getAllFrames:async({tabId})=>frames[tabId],onCompleted:bus(),onCreatedNavigationTarget:bus()},runtime:{onMessage:bus()},storage:{local:{get:async key=>({[key]:storage[key]}),set:async o=>Object.assign(storage,o)}},scripting:{executeScript:async({target,args})=>{const mode=args[2];calls.push({tab:target.tabId,mode,args});return [{documentId:target.documentIds[0],frameId:0,result:mode==='stop-scoped'?{state:'stopped',events:[]}:{state:'recording',paused:mode==='pause-scoped'?!bad||target.tabId!==2:mode==='start-scoped'?args[5]===true:false}}]}}};
  let n=0;const o=await S.start(chrome,{observeActionTrace(){}},{tab:1,allowed:[origin],locks:{request:async(k,fn)=>fn()},id:'session',clock:()=>100,uuid:()=>String(++n),setTimer:()=>0,clearTimer(){}});
  chrome.webNavigation.onCreatedNavigationTarget.emit({tabId:2,sourceTabId:1,sourceFrameId:0,url});
  await Promise.resolve();return {o,calls,chrome};
 }
 tests.push(['all current tab acknowledgements required',async()=>{const {o,calls}=await session();const r=await o.setPaused(true);assert(r.paused&&calls.filter(x=>x.mode==='pause-scoped').length===2,'not all scoped documents paused');await o.setPaused(false);assert(calls.filter(x=>x.mode==='resume-scoped').length===2,'not all scoped documents resumed');await o.stop();}]);
 tests.push(['failed tab acknowledgement terminates scope',async()=>{const {o}=await session(true);let failed=false;try{await o.setPaused(true)}catch{failed=true}assert(failed,'partial acknowledgement accepted');const r=await o.stop();assert(r.trace.state==='pause-unconfirmed','uncertain pause not stopped');}]);
 let passed=0,failed=[];for(const [name,fn] of tests){try{await fn();passed++}catch(e){failed.push(name+': '+e.message)}}return {passed,total:tests.length,failed};
}
async function exerciseCompletion(scope,learner,assert,URLImpl){
 const module={exports:{}};new Function('module','URL',scope)(module,URLImpl);const S=module.exports;
 const origin='https://example.test',url=origin+'/search';
 const bus=()=>{const h=new Set();return {addListener:f=>h.add(f),removeListener:f=>h.delete(f),emit:(...args)=>{for(const f of h)f(...args)}}};
 async function session(bad=false){
  const storage={},frames={1:[{frameId:0,documentId:'d1',url}]};
  const chrome={permissions:{contains:async()=>true,onRemoved:bus()},tabs:{get:async id=>({id,url}),onUpdated:bus(),onRemoved:bus()},webNavigation:{getAllFrames:async({tabId})=>frames[tabId],onCompleted:bus(),onCreatedNavigationTarget:bus()},runtime:{onMessage:bus()},storage:{local:{get:async key=>({[key]:storage[key]}),set:async o=>Object.assign(storage,o)}},scripting:{executeScript:async({target,args})=>[{documentId:target.documentIds[0],frameId:0,result:args[2]==='stop-scoped'?{state:'stopped',events:[]}:{state:'recording',paused:args[2]==='pause-scoped'&&!bad}}]}};
  let expire;const o=await S.start(chrome,{observeActionTrace(){}},{tab:1,allowed:[origin],locks:{request:async(k,fn)=>fn()},id:'session',clock:()=>100,uuid:()=> 'token',setTimer:fn=>{expire=fn;return 0},clearTimer(){}});
  return {o,chrome,expire};
 }
 const cases=[
 ['expiry receipt',async()=>{const {o,expire}=await session();if(!o.completion){await o.stop();throw Error('completion missing')}expire();const r=await o.completion;assert(r.trace.state==='expired'&&(await o.stop())===r,'expiry receipt not shared')}],
 ['permission removal receipt',async()=>{const {o,chrome}=await session();if(!o.completion){await o.stop();throw Error('completion missing')}chrome.permissions.onRemoved.emit({});const r=await o.completion;assert(r.trace.state==='permission-changed','revocation receipt missing')}],
 ['pause failure receipt',async()=>{const {o}=await session(true);if(!o.completion){await o.stop();throw Error('completion missing')}try{await o.setPaused(true)}catch{}const r=await o.completion;assert(r.trace.state==='pause-unconfirmed','pause failure receipt missing')}],
 ['UI rejects stale completion and releases current session',async()=>{
  const a=learner.indexOf(' const syncScopedPause='),b=learner.indexOf(' if(scopedPause)scopedPause.onclick',a);assert(a>=0&&b>a&&learner.includes('const watchScoped=session=>'),'learner completion binding missing');
  const code=learner.slice(a,b),nodes={scopedLearningStatus:{textContent:''}},pause={};let redraws=0;
  const run=new Function('$','scopedPause','controls',"let scopedLearning=null,scopedTrace=null,scopedHistory=[],scopedReview=null;"+code+"\nreturn {watchScoped,finishScoped,get:()=>({scopedLearning,scopedTrace,scopedHistory})};")(id=>nodes[id],pause,()=>redraws++);
  let finishA,finishB;const sa={snapshot:()=>({state:'recording'}),completion:new Promise(r=>finishA=r)},sb={snapshot:()=>({state:'recording'}),completion:new Promise(r=>finishB=r)};
  run.watchScoped(sa);run.watchScoped(sb);finishA({trace:{state:'expired'},history:[1]});await Promise.resolve();
  assert(run.get().scopedLearning===sb&&!run.get().scopedTrace,'old completion overwrote new session');
  finishB({trace:{state:'permission-changed'},history:[2]});await Promise.resolve();
  assert(run.get().scopedLearning===null&&run.get().scopedTrace.state==='permission-changed'&&pause.disabled&&redraws===1,'completed session not released');
 }]
 ];
 let passed=0,failed=[];for(const [name,fn] of cases){try{await fn();passed++}catch(e){failed.push(name+': '+e.message)}}return {passed,total:cases.length,failed};
}
async function exerciseToolbar(scope,collector,assert,URLImpl){
 const module={exports:{}};new Function('module','URL',scope)(module,URLImpl);const S=module.exports;
 const origin='https://example.test',url=origin+'/search';
 function bus(){const h=new Set();return {addListener:f=>h.add(f),removeListener:f=>h.delete(f),emit:(...args)=>[...h].map(f=>f(...args))}}
 async function fixture(){
  const storage={},frames={1:[{frameId:0,documentId:'d1',url},{frameId:2,documentId:'f1',url}],2:[{frameId:0,documentId:'d2',url}]},calls=[],notifications=[];
  const chrome={permissions:{contains:async()=>true,onRemoved:bus()},tabs:{get:async id=>({id,url}),onUpdated:bus(),onRemoved:bus()},webNavigation:{getAllFrames:async({tabId})=>frames[tabId],onCompleted:bus(),onCreatedNavigationTarget:bus()},runtime:{onMessage:bus()},storage:{local:{get:async key=>({[key]:storage[key]}),set:async o=>Object.assign(storage,o)}},scripting:{executeScript:async({target,args})=>{const f=frames[target.tabId].find(x=>x.documentId===target.documentIds[0]);calls.push({tab:target.tabId,doc:f.documentId,frame:f.frameId,mode:args[2],args});return [{documentId:f.documentId,frameId:f.frameId,result:args[2]==='stop-scoped'?{state:'stopped',events:[]}:{state:'recording',paused:args[2]==='pause-scoped'||args[2]==='start-scoped'&&args[5]}}]}}};
  let n=0;const o=await S.start(chrome,{observeActionTrace(){}},{tab:1,allowed:[origin],locks:{request:async(k,fn)=>fn()},id:'session',clock:()=>100,uuid:()=>String(++n),setTimer:()=>0,clearTimer(){},notify:x=>notifications.push(x)});
  const send=(kind,over={},token='1')=>{let resolve;const p=new Promise(r=>resolve=r);const result=chrome.runtime.onMessage.emit({type:'jingsouScopedActionControl',kind,token},{tab:{id:1},frameId:0,documentId:'d1',url,...over},resolve);return result.includes(true)?p:Promise.resolve(null)};
  return {o,calls,chrome,frames,notifications,send};
 }
 const cases=[
 ['top toolbar only',async()=>{const f=await fixture();try{assert(f.calls.find(x=>x.doc==='d1').args[4]===true&&f.calls.find(x=>x.doc==='f1').args[4]===false,'wrong toolbar scope')}finally{await f.o.stop()}}],
 ['trusted pause resume and stop',async()=>{const f=await fixture();try{const p=await f.send('pause');assert(p?.ok&&p.paused&&f.o.snapshot().paused,'pause failed');assert(f.calls.filter(x=>x.mode==='pause-scoped').length===2,'not all documents paused');const r=await f.send('resume');assert(r?.ok&&!r.paused&&!f.o.snapshot().paused&&f.notifications.length===2,'resume failed');const s=await f.send('stop');assert(s?.ok&&s.state==='stopped'&&(await f.o.completion).trace.state==='stopped','stop failed')}finally{await f.o.stop()}}],
 ['wrong token no action',async()=>{const f=await fixture();try{assert(await f.send('pause',{},'fake')===null&&!f.o.snapshot().paused,'wrong token accepted')}finally{await f.o.stop()}}],
 ['iframe cannot control',async()=>{const f=await fixture();try{assert(await f.send('pause',{frameId:2,documentId:'f1'},'2')===null&&!f.o.snapshot().paused,'iframe command accepted')}finally{await f.o.stop()}}],
 ['wrong tab no action',async()=>{const f=await fixture();try{assert(await f.send('stop',{tab:{id:2}})===null&&f.o.snapshot().state==='recording','wrong tab accepted')}finally{await f.o.stop()}}],
 ['stale document no action',async()=>{const f=await fixture();try{f.frames[1]=[{frameId:0,documentId:'replacement',url}];const r=await f.send('pause');assert(!r?.ok&&!f.o.snapshot().paused,'stale document accepted')}finally{await f.o.stop()}}],
 ['executable command never accepted',async()=>{const f=await fixture();try{assert(await f.send('executeUpload')===null,'unapproved command accepted')}finally{await f.o.stop()}}],
 ['collector toolbar message and external state update',()=>{assert(collector.includes("type:scoped?'jingsouScopedActionControl':'jingsouActionChainControl'")&&collector.includes("scoped&&state.paused&&kind!=='pause'&&kind!=='stop'")&&collector.includes('if(updateToolbar)updateToolbar();else if(scoped)'),'toolbar wiring missing')}]
 ];
 let passed=0,failed=[];for(const [name,fn] of cases){try{await fn();passed++}catch(e){failed.push(name+': '+e.message)}}return {passed,total:cases.length,failed};
}
async function exerciseMarkers(scope,assert,URLImpl){
 const module={exports:{}};new Function('module','URL',scope)(module,URLImpl);const S=module.exports;
 const origin='https://example.test',url=origin+'/search',sel='body > input:nth-of-type(1)',other='body > input:nth-of-type(2)';
 const bus=()=>{const h=new Set();return {addListener:f=>h.add(f),removeListener:f=>h.delete(f),emit:(...args)=>[...h].map(f=>f(...args))}};
 async function fixture(mode='stable'){
  const storage={},frames={1:[{frameId:0,documentId:'d1',url}]},calls=[];let n=0,choice=sel,o;
  const chrome={permissions:{contains:async()=>true,onRemoved:bus()},tabs:{get:async id=>({id,url}),onUpdated:bus(),onRemoved:bus()},webNavigation:{getAllFrames:async({tabId})=>frames[tabId],onCompleted:bus(),onCreatedNavigationTarget:bus()},runtime:{onMessage:bus()},storage:{local:{get:async key=>({[key]:storage[key]}),set:async x=>Object.assign(storage,x)}},scripting:{executeScript:async({target,args})=>[{documentId:target.documentIds[0],frameId:0,result:args[2]==='stop-scoped'?{state:'stopped',events:[]}:{state:'recording',paused:args[2]==='pause-scoped'}}]}};
  const collector={observeActionTrace(){},markPageFeature(){},executeBound:async(_chrome,tab,expected,fn,args,opts)=>{
   calls.push({tab,expected,args,doc:opts.documentId});if(!await opts.beforeAction())throw Error('stale');
   const pick=args[3]==='pick';
   if(mode==='pause'&&pick)await o.setPaused(true);
   if(mode==='stale'&&!pick)frames[1]=[{frameId:0,documentId:'replacement',url}];
   if(mode==='stale'&&!pick)throw Error('document replaced');
   return {documentId:opts.documentId,result:{status:pick?(mode==='cancel'?'cancelled':'selected'):'current',selector:!pick&&mode==='mismatch'?other:choice,triggerSelector:null,token:'not persisted',url:'not persisted'}};
  }};
  o=await S.start(chrome,collector,{tab:1,allowed:[origin],locks:{request:async(k,fn)=>fn()},id:'session',clock:()=>100,uuid:()=>String(++n),setTimer:()=>0,clearTimer(){}});
  const send=(kind='search')=>{let resolve;const p=new Promise(r=>resolve=r),result=chrome.runtime.onMessage.emit({type:'jingsouScopedActionControl',kind,token:'1'},{tab:{id:1},frameId:0,documentId:'d1',url},resolve);return result.includes(true)?p:Promise.resolve(null)};
  return {o,send,calls,storage,change:()=>{choice=other}};
 }
 const cases=[
 ['read-only marker saved with exact doc and verification',async()=>{const f=await fixture();try{const r=await f.send();const row=f.o.snapshot().documents[0].markerReview?.[0];assert(r?.ok&&r.reviewOnly&&row?.selector===sel&&row.reviewOnly&&f.calls.length===2&&f.calls.every(x=>x.doc==='d1'),'missing marker');assert(!JSON.stringify(f.o.snapshot()).includes('not persisted')&&!JSON.stringify(f.o.snapshot()).includes(url),'sensitive marker data persisted')}finally{await f.o.stop()}}],
 ['same kind revised without duplicate',async()=>{const f=await fixture();try{assert((await f.send())?.ok,'initial marker missing');f.change();assert((await f.send())?.ok,'revision missing');const rows=f.o.snapshot().documents[0].markerReview;assert(rows.length===1&&rows[0].selector===other,'duplicate or stale revision')}finally{await f.o.stop()}}],
 ['cancel does not save',async()=>{const f=await fixture('cancel');try{assert(!(await f.send())?.ok&&!f.o.snapshot().documents[0].markerReview,'cancel accepted')}finally{await f.o.stop()}}],
 ['mismatched verification rejected',async()=>{const f=await fixture('mismatch');try{assert(!(await f.send())?.ok&&!f.o.snapshot().documents[0].markerReview,'mismatch accepted')}finally{await f.o.stop()}}],
 ['pause during marker rejects result',async()=>{const f=await fixture('pause');try{assert(!(await f.send())?.ok&&!f.o.snapshot().documents[0].markerReview,'pause crossed')}finally{await f.o.stop()}}],
 ['stale document during verification rejected',async()=>{const f=await fixture('stale');try{assert(!(await f.send())?.ok&&!f.o.snapshot().documents[0].markerReview,'stale accepted')}finally{await f.o.stop()}}],
 ['model rejects iframe and unsafe paths',()=>{const m=S.createModel([origin],1,100);m.attach(1,0,'d',url,'a');m.attach(1,2,'f',url,'b');assert(typeof m.recordMarker==='function','marker model missing');assert(!m.recordMarker('f','image',{status:'current',selector:sel},101)&&!m.recordMarker('d','search',{status:'current',selector:'body > input[value=secret]'},101),'unsafe marker accepted')}],
 ['advisory marker cannot compile executable flow',()=>{const m=S.createModel([origin],1,100);m.attach(1,0,'d',url,'a');assert(typeof m.recordMarker==='function'&&m.recordMarker('d','upload',{status:'current',selector:sel},101),'marker not stored');const plan=S.compileScopedPlan(m.snapshot());assert(plan.documents[0].steps.length===0&&plan.documents[0].collection.length===0,'marker granted execution')}]
 ];
 let passed=0,failed=[];for(const [name,fn] of cases){try{await fn();passed++}catch(e){failed.push(name+': '+e.message)}}return {passed,total:cases.length,failed};
}
async function exerciseRevision(scope,assert,URLImpl){
 const module={exports:{}};new Function('module','URL',scope)(module,URLImpl);const S=module.exports;
 const url='https://example.test/search',origin='https://example.test',selector='body > input:nth-of-type(1)',other='body > input:nth-of-type(2)';
 const bus=()=>{const h=new Set();return {addListener:f=>h.add(f),removeListener:f=>h.delete(f)}};
 async function fixture(){
  const storage={},calls=[];let choice=selector,auth=true,visibleDoc='d1',current=true;
  const chrome={permissions:{contains:async()=>auth,onRemoved:bus()},tabs:{get:async id=>({id,url}),onUpdated:bus(),onRemoved:bus()},webNavigation:{getAllFrames:async()=>[{frameId:0,documentId:visibleDoc,url}],onCompleted:bus(),onCreatedNavigationTarget:bus()},runtime:{onMessage:bus()},storage:{local:{get:async key=>({[key]:storage[key]}),set:async x=>Object.assign(storage,x)}},scripting:{executeScript:async({target,args})=>[{documentId:target.documentIds[0],frameId:0,result:args[2]==='stop-scoped'?{state:'stopped',events:[]}:{state:'recording',paused:false}}]}};
  const collector={observeActionTrace(){},markPageFeature(){},executeBound:async(_c,tab,expected,fn,args,opts)=>{calls.push(args[3]);if(!await opts.beforeAction()||opts.documentId!==visibleDoc)throw Error('stale document');return {documentId:visibleDoc,result:{status:'current',selector:choice,triggerSelector:null,token:'private-token',url}}}};
  const o=await S.start(chrome,collector,{tab:1,allowed:[origin],locks:{request:async(k,fn)=>fn()},id:'session',clock:()=>100,uuid:()=> 'token',setTimer:()=>0,clearTimer(){}});
  const stopped=await o.stop();
  const req={tabId:1,documentId:'d1',url,kind:'search',marker:{doc:'d1',token:'private-token',selector},current:()=>current};
  return {o,req,storage,calls,stopped,change:()=>{choice=other},revoke:()=>{auth=false},replace:()=>{visibleDoc='d2'},switch:()=>{current=false}};
 }
 const rejected=async(f)=>{try{await f();return false}catch{return true}};
 const cases=[
 ['revise stopped same document',async()=>{const f=await fixture();assert(typeof f.o.reviseMarker==='function','revision missing');const r=await f.o.reviseMarker(f.req),d=r.trace.documents[0];assert(r.reviewOnly&&d.markerReview[0].selector===selector&&d.markerReview[0].revisedAfterStop&&d.complete===f.stopped.trace.documents[0].complete&&d.events.length===0,'wrong revision');assert(!JSON.stringify(f.storage).includes('private-token')&&!JSON.stringify(f.storage).includes(url),'private value persisted');assert(f.calls.join(',')==='verify','unexpected page action')}],
 ['revision replaces same kind',async()=>{const f=await fixture();assert(typeof f.o.reviseMarker==='function','revision missing');await f.o.reviseMarker(f.req);f.change();f.req.marker.selector=other;const r=await f.o.reviseMarker(f.req);assert(r.trace.documents[0].markerReview.length===1&&r.trace.documents[0].markerReview[0].selector===other,'wrong replacement')}],
 ['different tab rejected',async()=>{const f=await fixture();assert(typeof f.o.reviseMarker==='function','revision missing');assert(await rejected(()=>f.o.reviseMarker({...f.req,tabId:2}))&&f.calls.length===0,'wrong tab accepted')}],
 ['different URL rejected',async()=>{const f=await fixture();assert(typeof f.o.reviseMarker==='function','revision missing');assert(await rejected(()=>f.o.reviseMarker({...f.req,url:url+'?new=1'}))&&f.calls.length===0,'wrong URL accepted')}],
 ['document changed rejected',async()=>{const f=await fixture();assert(typeof f.o.reviseMarker==='function','revision missing');f.replace();assert(await rejected(()=>f.o.reviseMarker(f.req))&&!f.storage[S.KEY].trace.documents[0].markerReview,'stale document accepted')}],
 ['permission removed rejected',async()=>{const f=await fixture();assert(typeof f.o.reviseMarker==='function','revision missing');f.revoke();assert(await rejected(()=>f.o.reviseMarker(f.req))&&f.calls.length===0,'revoked accepted')}],
 ['other checkpoint rejected',async()=>{const f=await fixture();assert(typeof f.o.reviseMarker==='function','revision missing');f.storage[S.KEY].id='new';assert(await rejected(()=>f.o.reviseMarker(f.req))&&f.calls.length===0,'overwrote new session')}],
 ['changed selection rejected',async()=>{const f=await fixture();assert(typeof f.o.reviseMarker==='function','revision missing');f.switch();assert(await rejected(()=>f.o.reviseMarker(f.req))&&f.calls.length===0,'stale UI accepted')}],
 ['mismatched marker rejected',async()=>{const f=await fixture();assert(typeof f.o.reviseMarker==='function','revision missing');f.change();assert(await rejected(()=>f.o.reviseMarker(f.req))&&!f.storage[S.KEY].trace.documents[0].markerReview,'mismatch accepted')}],
 ['review not compiled into action',async()=>{const f=await fixture();assert(typeof f.o.reviseMarker==='function','revision missing');const r=await f.o.reviseMarker(f.req),p=S.compileScopedPlan(r.trace);assert(p.documents[0].steps.length===0&&p.documents[0].collection.length===0&&!r.trace.deployable,'revision granted execution')}]
 ];
 let passed=0,failed=[];for(const [name,fn] of cases){try{await fn();passed++}catch(e){failed.push(name+': '+e.message)}}return {passed,total:cases.length,failed};
}
async function exerciseReviewSelection(scope,learner,assert,URLImpl){
 const module={exports:{}};new Function('module','URL',scope)(module,URLImpl);const S=module.exports;
 const origin='https://example.test',s1='body > input:nth-of-type(1)',s2='body > input:nth-of-type(2)',s3='body > button:nth-of-type(1)';
 const ev=selector=>({kind:'field',selector,signals:{modal:false,busy:false,alert:false},control:{tag:'input',type:'search',role:null}});
 const row=(order,selector,frame='top')=>({order,site:origin,frame,events:[ev(selector)]});
 const fixture=()=>({documents:[row(1,s1),{...row(4,s2),markerReview:[{kind:'trigger',selector:s3,triggerSelector:null,reviewOnly:true,order:7}]},row(9,s1,'iframe')]});
 const pick=(...args)=>{assert(typeof S.scopedReviewCandidates==='function','review candidate API missing');return S.scopedReviewCandidates(...args)};
 const reject=fn=>{try{fn();return false}catch{return true}};
 const cases=[
 ['only selected historical document',()=>{const x=pick(fixture(),4,origin);assert(x.length===2&&x[0].selector===s2&&x[0].number===1&&x[0].documentOrder===4,'cross-document index leak')}],
 ['manual marker separately numbered and advisory',()=>{const x=pick(fixture(),4,origin)[1];assert(x.source==='marker'&&x.number===2&&x.selector===s3&&x.control===null&&x.reviewOnly,'marker missing or treated as action')}],
 ['duplicate document order rejected',()=>{assert(typeof S.scopedReviewCandidates==='function','missing API');const f=fixture();f.documents.push(row(4,s1));assert(reject(()=>pick(f,4,origin)),'ambiguous order accepted')}],
 ['wrong site and iframe rejected',()=>{assert(typeof S.scopedReviewCandidates==='function','missing API');assert(reject(()=>pick(fixture(),4,'https://other.test'))&&reject(()=>pick(fixture(),9,origin)),'wrong document scope accepted')}],
 ['invalid marker prevents wrong index',()=>{assert(typeof S.scopedReviewCandidates==='function','missing API');const f=fixture();f.documents[1].markerReview[0].selector='input[value=secret]';assert(reject(()=>pick(f,4,origin)),'unsafe marker accepted')}],
 ['duplicate marker type rejected',()=>{assert(typeof S.scopedReviewCandidates==='function','missing API');const f=fixture();f.documents[1].markerReview.push({...f.documents[1].markerReview[0]});assert(reject(()=>pick(f,4,origin)),'duplicate marker accepted')}],
 ['UI binds order and refuses delayed changed selection',async()=>{
  const a=learner.indexOf(' const reviewControls=()=>'),b=learner.indexOf("\n if($('resumeScopedLearning'))",a);assert(a>=0&&b>a,'review UI missing');
  const nodes={scopedDocumentOrder:{value:'4'},scopedEventNumber:{value:'1'},repairScopedControl:{},listScopedReviewControls:{},scopedLearningStatus:{textContent:''}};
  let calls=[];
  new Function('$','JingSouScopedLearning','run','read','say','trace','origin',"let target={id:1,origin,url:origin+'/search'},doc='live',scopedTrace=trace;"+learner.slice(a,b))(id=>nodes[id],S,fn=>fn(),async(fn,args)=>{calls.push(args);nodes.scopedDocumentOrder.value='1';return {state:'unique-visible'}},()=>{},fixture(),origin);
  let failed=false;try{await nodes.repairScopedControl.onclick()}catch{failed=true}
  assert(failed&&calls.length===1&&calls[0][1]===s2&&calls[0][3]===true&&!nodes.scopedLearningStatus.textContent,'delayed result or wrong selector accepted');
 }]
 ];
 let passed=0,failed=[];for(const [name,fn] of cases){try{await fn();passed++}catch(e){failed.push(name+': '+e.message)}}return {passed,total:cases.length,failed};
}
(async()=>{const scope=fs.readFileSync('resource/scoped-learning.js','utf8'),collector=fs.readFileSync('resource/collector.js','utf8'),learner=fs.readFileSync('resource/learner.js','utf8');const groups=[await exercise(scope,collector,A.ok,URL),await exerciseCompletion(scope,learner,A.ok,URL),await exerciseToolbar(scope,collector,A.ok,URL),await exerciseMarkers(scope,A.ok,URL),await exerciseRevision(scope,A.ok,URL),await exerciseReviewSelection(scope,learner,A.ok,URL)];for(const g of groups){for(const f of g.failed)console.error(f);console.log('scoped group: '+g.passed+'/'+g.total);}A.equal(groups.reduce((n,g)=>n+g.failed.length,0),0);})().catch(e=>{console.error(e);process.exitCode=1});
