'use strict';
const A=require('node:assert/strict');
async function exercise(U,A){
 const url='https://example.test/result',engine={id:'demo'},img=n=>({url:'https://img.test/'+n+'.jpg',engineId:engine.id});
 function fixture({baseline=[],engineId=engine.id}={}){
  let doc='d1',page=url,live=true,pending=null,reads=0,tabPending=null,tabReads=0;
  const s=U.make({taskId:'t',engineId,tabId:7,entryUrl:url,baseline,identity:x=>x.url,validImage:x=>!!x?.url,resultRoute:(_e,u)=>u.startsWith(url),isCurrent:async()=>live,readTab:async()=>{tabReads++;if(tabPending){const p=tabPending;tabPending=null;await p;}return {id:7,url:page,status:'complete'};},readDocument:async(_t,u,expected)=>{reads++;if(pending){const p=pending;pending=null;await p;}if(u!==page||expected&&expected!==doc)throw Error('RESULT_CONTEXT_CHANGED');return doc;}});
  s.observe({status:'input-set',evidence:{handoffAttempted:true}});
  return {s,reads:()=>reads,tabReads:()=>tabReads,holdTab:p=>{tabPending=p},hold:p=>{pending=p},navigate:(u,d)=>{page=u;doc=d},cancel:()=>{live=false}};
 }
 const rows=[];async function test(name,fn){try{await fn();rows.push({name,pass:true})}catch(e){rows.push({name,pass:false,error:String(e.message||e)})}}
 const wrap=(f,collect)=>U.wrap({collect},f.s);
 const context=(fn=()=>{})=>({expectedUrl:url,documentId:'d1',onIntermediate:fn});
 async function reject(fn){let failed=false;try{await fn()}catch{failed=true}A.equal(failed,true)}
 await test('valid intermediate and final result preserve unique count',async()=>{const f=fixture(),seen=[];const api=wrap(f,async(_t,_e,c)=>{await c.onIntermediate([img(1)]);return [img(1),img(2)]});const r=await api.collect(7,engine,context(x=>seen.push(...x)));A.equal(seen.length,1);A.equal(r.length,2);A.equal(f.s.snapshot().validUniqueImages,2)});
 await test('stale expected URL rejected before collector',async()=>{const f=fixture();let calls=0;const api=wrap(f,async()=>{calls++;return [img(1)]});await reject(()=>api.collect(7,engine,{...context(),expectedUrl:url+'?page=2'}));A.equal(calls,0);A.equal(f.s.snapshot().validUniqueImages,0)});
 await test('stale expected URL rejected even when same document remains',async()=>{const f=fixture();f.navigate(url+'?page=2','d1');let calls=0;await reject(()=>wrap(f,async()=>{calls++;return [img(1)]}).collect(7,engine,context()));A.equal(calls,0)});
 await test('callback after successful collection ignored',async()=>{const f=fixture();let late,seen=0;await wrap(f,async(_t,_e,c)=>{late=c.onIntermediate;return [img(1)]}).collect(7,engine,context(()=>seen++));await late([img(2)]);A.equal(seen,0);A.equal(f.s.snapshot().validUniqueImages,1)});
 await test('callback after failed collection ignored',async()=>{const f=fixture();let late,seen=0;await reject(()=>wrap(f,async(_t,_e,c)=>{late=c.onIntermediate;throw Error('read failed')}).collect(7,engine,context(()=>seen++)));await late([img(1)]);A.equal(seen,0);A.equal(f.s.snapshot().validUniqueImages,0)});
 for(const fail of [false,true])await test('in-flight callback settles after producer '+(fail?'failure':'success'),async()=>{const f=fixture();let finish,late,seen=0;const pause=new Promise(r=>finish=r);const api=wrap(f,async(_t,_e,c)=>{f.hold(pause);late=c.onIntermediate([img(2)]);while(f.reads()<2)await Promise.resolve();if(fail)throw Error('failed');return [img(1)]});if(fail)await reject(()=>api.collect(7,engine,context(()=>seen++)));else await api.collect(7,engine,context(()=>seen++));finish();await late;A.equal(seen,0);A.equal(f.s.snapshot().validUniqueImages,fail?0:1)});
 await test('previously accepted intermediate survives later read failure',async()=>{const f=fixture();let seen=0;await reject(()=>wrap(f,async(_t,_e,c)=>{await c.onIntermediate([img(1)]);throw Error('read failed')}).collect(7,engine,context(()=>seen++)));A.equal(seen,1);A.equal(f.s.snapshot().validUniqueImages,1)});
 await test('old baseline and other engine cards remain excluded',async()=>{const f=fixture({baseline:[img(1)]});const r=await wrap(f,async()=>[img(1),img(2),{...img(3),engineId:'other'},img(2)]).collect(7,engine,context());A.equal(r.length,1);A.equal(r[0].url,img(2).url);A.equal(f.s.snapshot().validUniqueImages,1)});
 await test('same URL document replacement rejects final result',async()=>{const f=fixture();await reject(()=>wrap(f,async()=>{f.navigate(url,'d2');return [img(1)]}).collect(7,engine,context()));A.equal(f.s.snapshot().validUniqueImages,0)});
 await test('cancelled task rejects final result',async()=>{const f=fixture();await reject(()=>wrap(f,async()=>{f.cancel();return [img(1)]}).collect(7,engine,context()));A.equal(f.s.snapshot().validUniqueImages,0)});
 await test('valid next page with exact new document remains accepted',async()=>{const f=fixture();await wrap(f,async()=>[img(1)]).collect(7,engine,context());const next=url+'?page=2';f.navigate(next,'d2');const r=await wrap(f,async()=>[img(2)]).collect(7,engine,{expectedUrl:next,documentId:'d2'});A.equal(r.length,1);A.equal(f.s.snapshot().validUniqueImages,2)});

 // A producer must not replace evidence while the document fence is pending.
 for(const mode of ['array','object','nested'])await test('accept invocation snapshot '+mode,async()=>{
  const f=fixture(),first={...img(1),sourcePages:['https://publisher.test/original']},batch=[first];
  let release;f.hold(new Promise(r=>release=r));
  const p=f.s.accept(batch,url,{url,documentId:'d1'});
  while(f.reads()<1)await Promise.resolve();
  if(mode==='array')batch.splice(0,1,img(2));
  if(mode==='object')first.url=img(2).url;
  if(mode==='nested')first.sourcePages.push('https://publisher.test/replaced');
  release();const accepted=await p;
  A.equal(accepted.length,1);A.equal(accepted[0].url,img(1).url);
  A.deepEqual(accepted[0].sourcePages,['https://publisher.test/original']);
  A.equal(f.s.snapshot().validUniqueImages,1);
 });
 // An already queued publication cannot inherit a later page's acceptance.
 for(const changed of [false,true])await test('publication page snapshot changed='+changed,async()=>{
  const f=fixture();await f.s.accept([img(1)],url,{url,documentId:'d1'});
  let release;const before=f.tabReads();f.holdTab(new Promise(r=>release=r));
  const p=f.s.assertPublish();while(f.tabReads()===before)await Promise.resolve();
  if(changed){const next=url+'?page=2';f.navigate(next,'d2');await f.s.accept([img(2)],next,{url:next,documentId:'d2'});}
  release();if(changed)await reject(()=>p);else await p;
  A.equal(f.s.snapshot().validUniqueImages,changed?2:1);
 });
 await test('TR empty first probe does not pin hydration document',async()=>{const f=fixture({engineId:'yandex-tr'});const old=await f.s.capture(url);A.equal((await f.s.accept([],url,old)).length,0);A.equal(f.s.snapshot().resultRouteObserved,true);await reject(()=>f.s.assertPublish());f.navigate(url,'d2');await reject(()=>f.s.accept([{...img(1),engineId:'yandex-tr'}],url,old));const fresh=await f.s.capture(url);A.equal(fresh.documentId,'d2');A.equal((await f.s.accept([{...img(1),engineId:'yandex-tr'}],url,fresh)).length,1);await f.s.assertPublish();f.navigate(url,'d3');await reject(()=>f.s.capture(url));await reject(()=>f.s.assertPublish());A.equal(f.s.snapshot().validUniqueImages,1)});
 await test('non-TR empty document fence stays unchanged',async()=>{const f=fixture();await f.s.accept([],url,await f.s.capture(url));f.navigate(url,'d2');await reject(()=>f.s.capture(url));});
 return rows;
}
exercise(require(process.env.UPLOAD_SESSION||'../adapters/upload-result-session.js'),A).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
