'use strict';
const fs=require('node:fs'),path=require('node:path');
async function exercise(src){
 const results=[],test=async(name,fn)=>{try{await fn();results.push({name,pass:true})}catch(e){results.push({name,pass:false,error:String(e.message||e)})}},ok=(x,m)=>{if(!x)throw Error(m||"assertion failed")},eq=(a,b)=>ok(a===b,JSON.stringify([a,b]));
 const start=src.indexOf("   execute:async target=>{",src.indexOf("async function openSearches(")),end=src.indexOf("\n   }\n  });",start);ok(start>=0&&end>start);
 const callback=src.slice(start,end)+"\n   }";
 for(const mode of ["fallback-normal","fallback-stale-base","native-normal","native-stale-base","native-stale-rule","native-stale-execute"])await test(mode,async()=>{
  const native=mode.startsWith("native"),target={id:"a",targetRunId:"T-a",searchMode:native?"native":"google-site",url:"https://example.com/search"},row={...target},dispatch={searchTaskId:"T"},calls={open:0,formal:0,rule:0,sideEffect:0};let current=true;
  const env={isCurrent:()=>current,assertBase:async()=>{if(mode.includes("stale-base"))current=false},rows:[row],dispatch,query:"garden",recover:false,aggregate:false,rules:{a:{}},collectRules:{a:{}},chrome:{storage:{local:{}},tabs:{create:async()=>{calls.open++;return {id:12}}}},ResourceAdaptive:{formalWorkflowForm:async()=>{calls.rule++;if(mode==="native-stale-rule")current=false;return {method:"GET"}}},runFormalSearch:async(_row,_q,_a,opts)=>{calls.formal++;if(mode==="native-stale-execute")current=false;if(opts.checkInputs)opts.checkInputs();calls.sideEffect++;return {id:12}}};
  const run=new Function(...Object.keys(env),"return ({"+callback+"}).execute;")(...Object.values(env));let err;try{await run(target)}catch(e){err=e}
  const stale=mode.includes("stale");eq(Boolean(err),stale);eq(calls.open,mode==="fallback-normal"?1:0);eq(calls.sideEffect,mode==="native-normal"?1:0);if(mode.includes("stale-base"))eq(calls.rule,0);if(mode==="native-stale-rule")eq(calls.formal,0);
 });
 const a=src.indexOf(" const verifyFresh=async()=>{",src.indexOf("async function runFormalSearch(")),b=src.indexOf("\n const execute=async()=>{",a);ok(a>=0&&b>a);
 for(const mode of ["normal","selection-changed","existing-tab"])await test("formal pre-open "+mode,async()=>{let current=true,failed=false;const row={url:"https://example.com/search"},env={row,check:async()=>true,checkInputs:()=>{if(!current)throw Error("stale")},chrome:{tabs:{query:async()=>{if(mode==="selection-changed")current=false;return mode==="existing-tab"?[{url:row.url}]:[]}}}};const run=new Function(...Object.keys(env),src.slice(a,b)+"\nreturn verifyFresh;")(...Object.values(env));try{await run()}catch{failed=true}eq(failed,mode!=="normal")});

 // Exercise the ordinary collection entry and real queued/locked start.
 const collectStart=src.indexOf('async function collectResources('),collectEnd=src.indexOf("$('resumeTask').onclick",collectStart);
 const taskStart=src.indexOf('async function executeTask('),taskEnd=src.indexOf('function confirmPages(',taskStart);
 ok(collectStart>=0&&collectEnd>collectStart&&taskStart>=0&&taskEnd>taskStart);
 for(const boundary of ['permission','fifo','lock'])for(const change of ['none','query','selection','scroll'])await test('collection '+boundary+' '+change,async()=>{
  const controls={keyword:{value:'garden'},scrollCollect:{checked:false}},selected=new Set(['a']),site={id:'a',url:'https://example.com/search',pages:['https://example.com/search'],rule:{}};
  const mutate=()=>{if(change==='query')controls.keyword.value='other';if(change==='selection'){selected.clear();selected.add('b')}if(change==='scroll')controls.scrollCollect.checked=true;};
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  let writes=0,network=0,locks=0,lastStatus='';
  const env={$:id=>controls[id],selected,busy:false,loaded:true,pendingTask:null,collection:null,activeBookmarkSearch:null,BOOKMARK_RECEIPT:'receipt',KEY:'hub',snapshot:null,snapshotKnown:true,same,canonical:JSON.stringify,URL,
    status:s=>{lastStatus=s;},confirm:()=>true,confirmPages:()=>true,drainBookmarkCollectionReceipt:async()=>({status:'delivered'}),
    chrome:{runtime:{sendMessage:async()=>{}},storage:{local:{get:async()=>({})}},permissions:{request:async()=>{if(boundary==='permission')mutate();return true;}}},
    navigator:{locks:{request:async(_k,fn)=>{locks++;if(boundary==='lock')mutate();return fn();}}},
    JingSouNetworkAdmission:{run:async(_s,_l,_name,fn)=>{network++;if(boundary==='fifo')mutate();return fn();}},
    collectionPlan:async()=>({rows:[site],fullPlan:[{id:'a'}],searchTaskId:null}),
    newTask:()=>({base:'null',plan:[{id:'a'}],mode:'new',query:'garden',completed:[]}),
    writePending:async()=>{writes++;throw Error('fixture stopped at first durable checkpoint');}
  };
  const run=new Function(...Object.keys(env),src.slice(taskStart,taskEnd)+'\n'+src.slice(collectStart,collectEnd)+'\nreturn collectResources;')(...Object.values(env));
  await run();
  eq(writes,change==='none'?1:0);
  eq(network,boundary==='permission'&&change!=='none'?0:1);
  eq(locks,boundary==='permission'&&change!=='none'?0:1);
  if(change!=='none')ok(lastStatus.includes('采集参数已变化'));
 });
 return results;
}
exercise(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');if(rows.some(r=>!r.pass))process.exitCode=1}).catch(e=>{console.error(e);process.exitCode=1});


function exerciseCollectionHandoff(src,Dispatch){
 const a=src.indexOf('function bookmarkCollectionHandoff('),b=src.indexOf('\nasync function startBookmarkSearchHistory',a);
 if(a<0||b<a)throw Error('missing production handoff');
 const handoff=new Function('ResourceBookmarkDispatch',src.slice(a,b)+'\nreturn bookmarkCollectionHandoff')(Dispatch);
 const plan=Dispatch.build([{id:'a',title:'A',url:'https://a.example.com/search',searchMode:'native',status:'ready'}],'tree','selection','main-v4-bookmark-task-0001',1000),target=plan.targets[0];
 const result={requestId:plan.requestId,searchTaskId:plan.searchTaskId,results:[{id:target.id,targetRunId:target.targetRunId,status:'completed',value:{dispatchStatus:'verified',searchMode:'native',searchTaskId:plan.searchTaskId,targetRunId:target.targetRunId,sample:{id:11,documentId:'doc',url:target.url,searchTaskId:plan.searchTaskId,targetRunId:target.targetRunId,items:[{url:'https://a.example.com/one'},{url:'https://a.example.com/two'}]}}}]};
 const cases=[
 ['valid handoff',()=>{},true],
 ['foreign task',(_p,r)=>r.searchTaskId='other',false],
 ['foreign request',(_p,r)=>r.requestId='other',false],
 ['fallback target',(p,r)=>{p.targets[0].searchMode='google-site';p.targets[0].status='fallback'},false],
 ['fallback receipt',(_p,r)=>r.results[0].value.searchMode='google-site',false],
 ['wrong result URL',(_p,r)=>r.results[0].value.sample.url='https://a.example.com/other',false],
 ['duplicate image URL',(_p,r)=>r.results[0].value.sample.items[1]=r.results[0].value.sample.items[0],false],
 ['sparse sample',(_p,r)=>delete r.results[0].value.sample.items[1],false],
 ['unsafe sample',(_p,r)=>r.results[0].value.sample.items[1].url='javascript:alert(1)',false],
 ['history acknowledgement absent',()=>{},false,false],
 ];
 return cases.map(([name,change,want,ack=true])=>{const p=JSON.parse(JSON.stringify(plan)),r=JSON.parse(JSON.stringify(result));change(p,r);try{const h=handoff(p,r,p.query,true,ack),ok=h.context.targets.length===(want?1:0)&&Boolean(h.samples)===want;return {name,pass:ok}}catch(e){return {name,pass:false,error:String(e.message||e)}}});
}

const handoffCases=exerciseCollectionHandoff(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8'),require('../resource/bookmark-dispatch.js'));for(const row of handoffCases)console.log(row.pass?'PASS':'FAIL',row.name,row.error||'');if(handoffCases.some(r=>!r.pass))process.exitCode=1;


// Host-independent execution of the actual preview fence, not synthetic successes.
async function exerciseAggregatePreview(src){
 const A=require('node:assert/strict'),Dispatch=require('../resource/bookmark-dispatch.js');
 const begin=src.indexOf('function aggregateSiteRoute('),end=src.indexOf('function aggregateTypeMatches(',begin);
 A.ok(begin>=0&&end>begin);
 const expected='https://www.google.com/search?q=site%3Aexample.com+garden',origin='https://example.com';
 const item=(url,title)=>({url,title,type:'other',identifier:'',cover:null});
 const good=item(origin+'/a','A'),foreign=item('https://other.com/b','B'),changed=item(origin+'/a','Changed');
 for(const mode of ['stable','explicit-empty','one-empty','changed-content','wrong-origin','wrong-document','permission','wrong-query','pending','cancelled','late-media','never-media','late-document-changed']){
  let reads=0,permission=true,current=true;
  const chrome={tabs:{get:async id=>({id,url:mode==='wrong-query'?expected+'x':expected,status:'complete',...(mode==='pending'?{pendingUrl:'https://example.com/'}:{})})},permissions:{contains:async()=>permission}};
  if(mode==='permission')permission=false;if(mode==='cancelled')current=false;
  const ResourceCollector={executeBound:async(_chrome,_id,_url,_fn,_args,opts)=>{
   await opts.beforeAction();reads++;
   const result=mode==='explicit-empty'||(mode==='one-empty'&&reads===1)?{explicitNoResults:true}:mode==='never-media'||['late-media','late-document-changed'].includes(mode)&&reads<=2?{pending:true}:mode==='wrong-origin'?[foreign]:mode==='changed-content'&&reads===2?[changed]:[good,foreign];
   return {documentId:mode==='wrong-document'&&reads===2||mode==='late-document-changed'&&reads===3?'doc2':'doc1',result};
  }};
  const env={URL,chrome,ResourceCollector,ResourceBookmarkDispatch:Dispatch,assertBase:async()=>{}};
  const api=new Function(...Object.keys(env),src.slice(begin,end)+'\nreturn {readGoogleSitePreview,aggregateSiteRoute};')(...Object.values(env));
  const run=()=>api.readGoogleSitePreview(7,{url:expected},{url:origin+'/',disabled:false},()=>{if(!current)throw Error('stale')},{wait:async()=>{}});
  if(mode==='stable'){A.deepEqual(await run(),[good]);A.equal(reads,2);}else if(mode==='explicit-empty'){A.deepEqual(await run(),[]);A.equal(reads,2);}
  else if(mode==='late-media'){A.deepEqual(await run(),[good]);A.equal(reads,4);}else {await A.rejects(run);if(mode==='never-media')A.equal(reads,16);}
  console.log('PASS aggregate preview',mode);
 }
 const a=src.indexOf('function favoriteData('),b=src.indexOf('async function loadFavorites(',a);
 const validate=new Function('ResourceBookmarkDispatch','ResourceCatalog',src.slice(a,b)+'\nreturn favoriteData;')(Dispatch,require('../resource/catalog.js'));
 const sample={url:origin+'/a',title:'A',site:'Site',folder:'未分类',savedAt:1,type:'other'};
 A.deepEqual(validate([sample]),[sample]);for(const invalid of [[sample,sample],[{...sample,url:'javascript:alert(1)'}],[{...sample,folder:'__all__'}],[{...sample,type:'fake'}]])A.throws(()=>validate(invalid));
 console.log('PASS aggregate favorite storage schema rejects duplicate, unsafe and invalid records');
}
exerciseAggregatePreview(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8')).catch(e=>{console.error(e);process.exitCode=1});

function exerciseHistoryTaskProjection(src){
 const A=require('node:assert/strict'),ResourceCatalog=require('../resource/catalog.js');
 const a=src.indexOf('function historyTaskProjection('),b=src.indexOf('function historyMatchesType(',a);
 A.ok(a>=0&&b>a);
 const api=new Function('ResourceCatalog',src.slice(a,b)+'\nreturn {historyTaskProjection,historyTaskFilter};')(ResourceCatalog);
 const snapshot={query:'garden',createdAt:'2026-12-01T00:00:00Z',requested:1,batches:[{siteId:'a',site:'Example',items:[{url:'https://example.com/a',title:'A',type:'image',identifier:'',cover:null}]}],errors:[]};
 const row={id:'archive-a',query:snapshot.query,createdAt:snapshot.createdAt,count:1,snapshot};
 const rows=api.historyTaskProjection([row]);A.equal(rows.length,1);
 for(const bad of [[row,row],[{...row,count:2}],[{...row,query:'other'}],[{...row,id:'<bad>'}],[{...row,snapshot:{...snapshot,batches:[]}}]])A.throws(()=>api.historyTaskProjection(bad));
 const now=Date.parse('2026-12-07T00:00:00Z');
 A.equal(api.historyTaskFilter(rows,'example','7',now).length,1);A.equal(api.historyTaskFilter(rows,'missing','all',now).length,0);A.equal(api.historyTaskFilter(rows,'garden','7',now+86400000*2).length,0);A.throws(()=>api.historyTaskFilter(rows,'','invalid',now));
 console.log('PASS history task projection: stable snapshot, five rejects, keyword and date filters');
}
exerciseHistoryTaskProjection(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8'));


function exerciseFavoriteBatch(src){
 const A=require('node:assert/strict'),D=require('../resource/bookmark-dispatch.js'),C=require('../resource/catalog.js');
 const a=src.indexOf('function favoriteData('),b=src.indexOf('function favoriteStatus(',a);
 A.ok(a>=0&&b>a);
 const api=new Function('ResourceBookmarkDispatch','ResourceCatalog','same',src.slice(a,b)+'\nreturn {favoriteData,favoriteBatchChange,favoriteTypeMatches,favoriteFromResource};')(D,C,(x,y)=>JSON.stringify(x)===JSON.stringify(y));
 const x={url:'https://example.com/a.pdf',title:'A',site:'Site',folder:'未分类',savedAt:1,type:'other'};
 const y={...x,url:'https://example.com/b',title:'B',type:'image'};
 const prior=[x,y];
 A.deepEqual(api.favoriteBatchChange(prior,[x],'move','项目'),[{...x,folder:'项目'},y]);
 A.deepEqual(api.favoriteBatchChange(prior,[x],'remove'),[y]);A.deepEqual(prior,[x,y]);
 for(const expected of [[{...x,folder:'changed'}],[{...x,url:'https://example.com/missing'}],[x,x],[]])A.throws(()=>api.favoriteBatchChange(prior,expected,'remove'));
 for(const folder of ['', '__all__','x'.repeat(81),' padded '])A.throws(()=>api.favoriteBatchChange(prior,[x],'move',folder));
 A.equal(api.favoriteTypeMatches(x,'pdf'),true);A.equal(api.favoriteTypeMatches(x,'article'),false);A.equal(api.favoriteTypeMatches(y,'image'),true);
 const saved=api.favoriteFromResource({title:'PDF',type:'other',cover:'https://example.com/cover.png'},{url:x.url,site:'Site',metadata:{format:'PDF'}});
 A.equal(saved.cover,'https://example.com/cover.png');A.equal(saved.format,'PDF');
 A.throws(()=>api.favoriteData([{...x,cover:'https://other.example/cover.png'}]));
 A.equal(api.favoriteFromResource({title:'PDF',type:'other',cover:'https://other.example/cover.png'},{url:x.url,site:'Site'}).cover,undefined);
 console.log('PASS favorite batch selection identity, preservation, type filters and same-origin cover metadata');
}
exerciseFavoriteBatch(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8'));


async function exerciseResourceImageHandoff(){
 const A=require('node:assert/strict'),hub=fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8'),popup=fs.readFileSync(path.join(__dirname,'..','popup.js'),'utf8');
 const send=new Function('same',hub.slice(hub.indexOf('async function handoffResourceReference('),hub.indexOf('async function openResourceReference('))+'\nreturn handoffResourceReference;')((x,y)=>JSON.stringify(x)===JSON.stringify(y));
 const receive=new Function(popup.slice(popup.indexOf('async function consumeResourceReference('),popup.indexOf('async function loadResourceReference('))+'\nreturn consumeResourceReference;')();
 const token='11111111-1111-4111-8111-111111111111',key='resourceReference:'+token,params=new URLSearchParams({resourceReference:token}),file={size:5,type:'image/png',name:'test.png'},data='data:image/png;base64,AAAA';
 function fixture(mode='ok'){
  let disk={},opened=0;const session={get:async k=>({[k]:disk[k]}),set:async o=>{if(mode!=='lost')Object.assign(disk,structuredClone(o));},remove:async k=>{if(mode!=='no-remove')delete disk[k];}},locks={request:async(k,fn)=>fn()};
  const options={session,locks,uuid:()=>token,read:async()=>data,open:async(t,m)=>{opened++;A.equal(t,token);return mode==='tabfail'?{}:{id:7};},now:1000};return {session,locks,options,disk,opened:()=>opened};
 }
 let f=fixture();A.equal(await send(file,'keyword','garden',f.options),token);A.equal(f.opened(),1);A.equal((await receive(params,f.session,f.locks,1001)).query,'garden');A.equal(f.disk[key],undefined);await A.rejects(receive(params,f.session,f.locks,1001),/已使用/);
 for(const mode of ['lost','tabfail']){f=fixture(mode);await A.rejects(send(file,'reverse','',f.options));A.equal(f.disk[key],undefined);A.equal(f.opened(),mode==='lost'?0:1);}
 f=fixture();await send(file,'reverse','',f.options);await A.rejects(receive(params,f.session,f.locks,121001),/过期/);A.equal(f.disk[key],undefined);
 f=fixture('no-remove');await send(file,'reverse','',f.options);await A.rejects(receive(params,f.session,f.locks,1001),/清除/);
 f=fixture();await A.rejects(send({...file,size:6*1024*1024},'reverse','',f.options));A.equal(f.opened(),0);
 await A.rejects(send(file,'invalid','',f.options));await A.rejects(send(file,'keyword','x'.repeat(513),f.options));
 A.equal(await receive(new URLSearchParams(),f.session,f.locks,1001),null);
 const candidate=new Function('ResourceBookmarkDispatch',hub.slice(hub.indexOf('function resourceImageDownloadCandidate('),hub.indexOf('async function submitResourceImageDownload('))+'\nreturn resourceImageDownloadCandidate;')(require('../resource/bookmark-dispatch.js'));
 const row={type:'other',cover:'https://example.org/a.png',sources:[{url:'https://example.org/page',site:'A'}]};
 A.equal(candidate(row).url,row.cover);A.equal(candidate({...row,cover:'https://other.example/a.png'}),null);
 A.equal(candidate({...row,sources:[{url:'invalid'}]}),null);
 A.equal(candidate({type:'other',url:'https://example.org/a.pdf'}),null);
 A.equal(candidate({type:'image',url:'https://example.org/a.jpg'}).url,'https://example.org/a.jpg');
 A.equal(candidate({type:'image',url:'http://example.org/a.jpg'}),null);
 A.equal(candidate({type:'image',url:'https://localhost/a.jpg'}),null);
 console.log('PASS scoped one-time reference handoff, stale/failed/oversized isolation and image-only download capability');
}
exerciseResourceImageHandoff().catch(e=>{console.error(e);process.exitCode=1});


function exerciseDiagnosticRecoveryIdentity(src){
 const A=require('node:assert/strict'),a=src.indexOf('function diagnosticRecoveryAction('),b=src.indexOf('function renderDiagnosticDashboard(',a);
 A.ok(a>=0&&b>a);const action=new Function(src.slice(a,b)+'\nreturn diagnosticRecoveryAction;')();
 const run={taskId:'task-a',query:'garden'},pending={searchTaskId:'task-a',query:'garden'},saved={...pending,errors:[{siteId:'a'}]},ctx={...pending,samples:{a:{documentId:'doc'}}};
 const cases=[
  [run,pending,saved,ctx,'resumeTask'],
  [run,{...pending,searchTaskId:'task-b'},saved,ctx,null],
  [run,{...pending,query:'other'},saved,ctx,null],
  [run,null,saved,ctx,'retryFailed'],
  [run,null,saved,{...ctx,searchTaskId:'task-b'},null],
  [run,null,saved,{...ctx,samples:null},null],
  [run,null,{...saved,query:'other'},ctx,null],
  [run,null,{...saved,errors:[]},ctx,null],
  [{...run,taskId:'archive:task-a'},pending,saved,ctx,null],
  [{...run,taskId:'preview-history:task-a'},pending,saved,ctx,null],
  [null,pending,saved,ctx,null]
 ];
 for(const [r,p,s,c,want] of cases)A.equal(action(r,p,s,c),want);
 console.log('PASS diagnostic recovery identity: '+cases.length+' cases; history and unrelated pending tasks cannot recover');
}
exerciseDiagnosticRecoveryIdentity(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8'));


function exerciseHistoryReplayPlan(src){
 const A=require('node:assert/strict'),a=src.indexOf('function historyReplayTargets('),b=src.indexOf('async function prepareHistoryReplay(',a);
 A.ok(a>=0&&b>a);
 const {historyReplayTargets,validateHistoryReplayRows}=new Function(src.slice(a,b)+'\nreturn {historyReplayTargets,validateHistoryReplayRows};')();
 const archive={id:'archive-a',snapshot:{query:'garden',searchTaskId:'task-a',plan:[{id:'a',url:'https://a.example/search?q=garden'}]}};
 const preview={id:'task-a',query:'garden',snapshot:{targets:[{id:'b',sourceOrigin:'https://b.example'}]}};
 const rows=[{id:'a',url:'https://a.example/search?q=garden',status:'ready',searchMode:'native'},{id:'b',url:'https://www.google.com/search?q=site:b.example+garden',sourceOrigin:'https://b.example',status:'fallback',searchMode:'google-site'}];
 const replay=historyReplayTargets(archive,preview);A.equal(replay.query,'garden');A.equal(replay.targets.size,2);A.equal(validateHistoryReplayRows(replay,rows),rows);
 A.equal(historyReplayTargets(null,preview).targets.size,1);A.equal(historyReplayTargets(archive,null).targets.size,1);
 A.throws(()=>historyReplayTargets({snapshot:{query:'garden'}},null),/缺少站点计划/);
 A.throws(()=>historyReplayTargets(archive,{...preview,id:'task-b'}),/身份不一致/);
 A.throws(()=>historyReplayTargets(archive,{...preview,snapshot:{targets:[{id:'a',sourceOrigin:'https://b.example'}]}}),/重复/);
 for(const invalid of [rows.slice(0,1),[rows[0],rows[0]],[{...rows[0],url:'https://evil.example/search?q=garden'},rows[1]],[rows[0],{...rows[1],sourceOrigin:'https://evil.example'}],[{...rows[0],searchMode:'google-site'},rows[1]]])A.throws(()=>validateHistoryReplayRows(replay,invalid));
 console.log('PASS history replay plan: 13 assertions, exact scope, immutable old task, changed/missing origins refused');
}
exerciseHistoryReplayPlan(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8'));


async function exerciseSiteRuleEvidence(src){
 const A=require('node:assert/strict'),start=src.indexOf('async function siteRuleEvidence('),end=src.indexOf('function renderSiteRuleList(',start);
 const read=new Function('URL',src.slice(start,end)+'\nreturn siteRuleEvidence;')(URL);
 const site={id:'0',url:'https://a.example/'},template='https://a.example/?q={query}',rule={card:'.result'},entry={id:'0',site:'https://a.example',template,rev:2,action:'upgrade',previousRule:{card:'.old'}};
 const storage={get:async()=>({journal:{entries:[entry]}})};
 const adapter={JOURNAL_KEY:'journal',journal:r=>r,workflowHistory:async()=>({heads:{keyword:{rev:4},image:{rev:5}}}),formalWorkflowExport:async()=>({formReplay:true}),rollbackPack:()=>({})};
 let info=await read(site,template,rule,storage,adapter);A.equal(info.revision,2);A.equal(info.keywordRevision,4);A.equal(info.imageRevision,5);A.equal(info.rollback,true);A.match(info.formal,/一致/);
 info=await read(site,template,rule,storage,{...adapter,formalWorkflowExport:async()=>{throw Error('来源变化')},rollbackPack:()=>{throw Error('stale')}});A.match(info.formal,/待重新核验/);A.equal(info.rollback,false);
 info=await read({...site,id:'1'},template,rule,storage,{...adapter,formalWorkflowExport:async()=>null});A.equal(info.revision,null);A.equal(info.rollback,false);A.match(info.formal,/无正式/);
 await A.rejects(read(site,template,rule,storage,{...adapter,journal:()=>{throw Error('损坏')}}),/损坏/);
 console.log('PASS site rule evidence: 11 assertions, exact site/revision, stale deployment and rollback refusal');
}
exerciseSiteRuleEvidence(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8')).catch(e=>{console.error(e);process.exitCode=1});


function exercisePreviewRemoval(src,A){
 const start=src.indexOf('function planPreviewRemoval('),end=src.indexOf('function removeBookmarkPreviewHistory(',start);
 const plan=new Function(src.slice(start,end)+'\nreturn planPreviewRemoval;')();
 const snap={searchTaskId:'task-a',query:'garden',targets:[{id:'a',items:[{url:'https://a.example/a'}]}]};
 const row={id:'task-a',taskId:'task-a',searchTaskId:'task-a',bookmarkSearch:true,bookmarkPreview:snap,bookmarkTargets:[{native:true}],collectionStatus:'collected'},other={id:'other'};
 const validate=r=>r.bookmarkPreview;
 const next=plan([row,other],[snap],validate);
 A.equal(next[0].bookmarkPreview,undefined);A.equal(next[0].bookmarkPreviewRemoved,true);A.equal(next[0].collectionStatus,'collected');A.equal(next[0].bookmarkTargets,row.bookmarkTargets);A.equal(next[1],other);A.equal(row.bookmarkPreview,snap);
 for(const [rows,expected] of [[[row],[{...snap,query:'changed'}]],[[row,row],[snap]],[[row],[snap,snap]],[[other],[snap]],[[next[0]],[snap]]])A.throws(()=>plan(rows,expected,validate));
 A.throws(()=>plan([row],[snap],()=>({...snap,query:'corrupt'})));
 console.log('PASS 12 preview-only deletion identity, preservation and stale selection checks');
}
exercisePreviewRemoval(fs.readFileSync(path.join(__dirname,'..','background.js'),'utf8'),require('node:assert/strict'));


async function exercisePdfDownload(src,hub){
 const A=require('node:assert/strict'),D=require('../resource/bookmark-dispatch.js'),a=src.indexOf('function directResourceUrl('),b=src.indexOf('let fluxDownBatchActive',a),hs=src.indexOf('async function persistQueuedDownloadAudit('),he=src.indexOf('\nfunction downloadFailureCategory',hs);
 A.ok(a>=0&&b>a&&hs>=0&&he>hs,'production download and durable audit helpers must be present');
 const code=src.slice(a,b),auditCode=src.slice(hs,he),url='https://example.com/design.pdf',bytes=new Uint8Array([37,80,68,70,45,49,46,55,10,37,69,79,70]);
 function fixture(mode='ok'){
  const calls=[],audit=[],cancelled=[];let permission=true,attempts=0,reconciliationSchedules=0;
  const chrome={permissions:{contains:async()=>permission},downloads:{download:async args=>{calls.push(args);return 17;},search:async()=>[{id:17,state:'complete',bytesReceived:bytes.length,totalBytes:bytes.length,mime:'application/pdf'}],cancel:async id=>{cancelled.push(id);}}};
  const fetch=async()=>{if(mode==='revoked')permission=false;let reads=0;return {ok:true,status:mode==='partial'?206:200,url:mode==='redirect'?'https://else.example/design.pdf':url,headers:{get:k=>k==='content-type'?(mode==='html'?'text/html':'application/pdf'):mode==='large'?String(9*1024*1024):null},body:{getReader:()=>({read:async()=>reads++?{done:true}:{done:false,value:mode==='bad-header'?new Uint8Array([1,2,3]):bytes},cancel:async()=>{}})}}};
  const updateDownloadAudit=async(id,patch)=>{attempts++;if(mode==='audit-failure')throw Error('audit');audit.push({id,...patch});};
  const reconcileDownloadAuditItem=async id=>{await updateDownloadAudit(id,{status:'completed',reconciliationPending:false,bytesReceived:bytes.length});return true;};
  const scheduleDownloadAuditReconciliation=async()=>{reconciliationSchedules++;};
  const api=new Function('ResourceBookmarkDispatch','URL','chrome','fetch','updateDownloadAudit','reconcileDownloadAuditItem','scheduleDownloadAuditReconciliation','btoa','setTimeout',auditCode+'\n'+code+'\nreturn {directPdfUrl,validPdfHeader,downloadResourcePdf};')(D,URL,chrome,fetch,updateDownloadAudit,reconcileDownloadAuditItem,scheduleDownloadAuditReconciliation,x=>Buffer.from(x,'latin1').toString('base64'),()=>0);
  return {api,calls,audit,cancelled,attempts:()=>attempts,reconciliationSchedules:()=>reconciliationSchedules};
 }
 let f=fixture();A.equal(f.api.directPdfUrl(url).href,url);A.equal(f.api.directPdfUrl('https://example.com/view'),null);A.equal(f.api.directPdfUrl('http://example.com/design.pdf'),null);A.equal(f.api.directPdfUrl('https://example.com/design.pdf#page=1'),null);
 A.equal(f.api.validPdfHeader(bytes),true);A.equal(f.api.validPdfHeader(bytes.slice(0,7)),false);
 const result=await f.api.downloadResourcePdf(url);A.equal(result.queued,1);A.equal(result.auditConfirmed,true);A.equal(f.calls[0].filename,'镜搜资源/design.pdf');A.ok(f.calls[0].url.startsWith('data:application/pdf;base64,'));A.equal(f.audit[0].status,'queued');A.equal(f.audit[0].reconciliationPending,true);A.equal(f.audit.at(-1).status,'completed');A.equal(f.audit.at(-1).reconciliationPending,false);
 for(const mode of ['html','bad-header','redirect','large','revoked','partial']){f=fixture(mode);await A.rejects(f.api.downloadResourcePdf(url));A.equal(f.calls.length,0);}
 f=fixture('audit-failure');await A.rejects(f.api.downloadResourcePdf(url),/DOWNLOAD_AUDIT_PERSIST_FAILED/);A.equal(f.calls.length,1);A.equal(f.attempts(),3);A.deepEqual(f.cancelled,[17]);
 const candidate=new Function('ResourceBookmarkDispatch',hub.slice(hub.indexOf('function resourceFileDownloadCandidates('),hub.indexOf('async function submitResourcePdfDownload('))+'\nreturn item=>resourceFileDownloadCandidates(item).find(x=>x.ext===\'pdf\')?.url||null;')(D);
 A.equal(candidate({sources:[{url}],cover:'https://example.com/a.jpg'}),url);A.equal(candidate({sources:[{url:'https://example.com/view'}],cover:url}),null);
 console.log('PASS bounded PDF submission: URL, header, MIME, size, redirect, revocation, durable audit retries/cancel and non-cover source');
}
exercisePdfDownload(fs.readFileSync(path.join(__dirname,'..','background.js'),'utf8'),fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8')).catch(e=>{console.error(e);process.exitCode=1});

function exerciseResourceContainers(src){
 const A=require('node:assert/strict'),D=require('../resource/bookmark-dispatch.js'),a=src.indexOf('function directResourceUrl('),b=src.indexOf('const activeResourcePdf=',a);
 const api=new Function('ResourceBookmarkDispatch','URL',src.slice(a,b)+'\nreturn {directResourceUrl,validPptxContainer,validMp4Container};')(D,URL);
 function zip(names){
  const local=[],central=[];let off=0;
  for(const name of names){
   const n=Buffer.from(name),body=Buffer.from('x'),l=Buffer.alloc(30),c=Buffer.alloc(46);
   l.writeUInt32LE(0x04034b50);l.writeUInt16LE(20,4);l.writeUInt32LE(1,18);l.writeUInt32LE(1,22);l.writeUInt16LE(n.length,26);
   c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt32LE(1,20);c.writeUInt32LE(1,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(off,42);
   local.push(l,n,body);central.push(c,n);off+=l.length+n.length+body.length;
  }
  const cd=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(names.length,8);end.writeUInt16LE(names.length,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(off,16);return Buffer.concat([...local,cd,end]);
 }
 function box(kind,body){const h=Buffer.alloc(8);h.writeUInt32BE(8+body.length);h.write(kind,4);return Buffer.concat([h,body]);}
 const names=['[Content_Types].xml','_rels/.rels','ppt/presentation.xml'];
 const ppt=zip(names),mp4=Buffer.concat([box('ftyp',Buffer.from('isom0000')),box('moov',Buffer.from('x')),box('mdat',Buffer.from('x'))]);
 A.equal(api.validPptxContainer(ppt),true);A.equal(api.validPptxContainer(zip(names.slice(0,2))),false);A.equal(api.validPptxContainer(zip([...names,'../evil'])),false);A.equal(api.validPptxContainer(zip([...names,'ppt/vbaProject.bin'])),false);A.equal(api.validPptxContainer(ppt.subarray(0,ppt.length-1)),false);
 A.equal(api.validMp4Container(mp4),true);A.equal(api.validMp4Container(mp4.subarray(0,mp4.length-1)),false);A.equal(api.validMp4Container(box('ftyp',Buffer.from('isom0000'))),false);
 A.equal(api.directResourceUrl('https://example.com/demo.pptx').ext,'pptx');A.equal(api.directResourceUrl('https://example.com/demo.mp4').ext,'mp4');for(const ext of ['ppt','pptm','m3u8','html','exe'])A.equal(api.directResourceUrl('https://example.com/demo.'+ext),null);
 console.log('PASS resource container evidence: PPTX directory/MP4 boxes, invalid/macro/truncated rejection; not full parsing');
}
exerciseResourceContainers(fs.readFileSync(path.join(__dirname,'..','background.js'),'utf8'));


async function exercisePublisherDownload(src,html){
 const A=require('node:assert/strict'),Q=require('../gallery-quality.js'),start=src.indexOf('function verifiedPublisherDownloadCandidate('),end=src.indexOf('function appendPublisherDownload(',start);
 const api=new Function(src.slice(start,end)+'\nreturn {verifiedPublisherDownloadCandidate,readVerifiedPublisherDownload};')();
 const page='https://example.com/project',url='https://example.com/design.png',sha256='a'.repeat(64);
 const evidence={sourcePage:page,url,state:'publisher-declaration-byte-matched',authorityVerified:false,originalVerified:false,reads:2,width:2000,height:2000,sha256},source={url:page,publisherImage:evidence};
 const blob={size:42},fresh={finalUrl:url,width:2000,height:2000,sha256,blob,byteLength:42,mimeType:'image/png'};
 const deps={quality:Q,load:async(u,opts)=>{A.equal(u,url);A.deepEqual(opts,{digest:true,retainBlob:true});return fresh;},current:async()=>true,permitted:async()=>true};
 A.equal(api.verifiedPublisherDownloadCandidate(source,Q),evidence);
 A.equal((await api.readVerifiedPublisherDownload(source,deps)).blob,blob);
 for(const patch of [{originalVerified:true},{authorityVerified:true},{reads:1},{url:'https://other.example/design.png'},{sourcePage:'https://example.com/another'}])A.equal(api.verifiedPublisherDownloadCandidate({...source,publisherImage:{...evidence,...patch}},Q),null);
 for(const patch of [{width:1999},{sha256:'b'.repeat(64)},{finalUrl:'https://example.com/other.png'},{byteLength:1},{mimeType:'text/html'}])await A.rejects(api.readVerifiedPublisherDownload(source,{...deps,load:async()=>({...fresh,...patch})}));
 let n=0;await A.rejects(api.readVerifiedPublisherDownload(source,{...deps,current:async()=>++n===1}));
 await A.rejects(api.readVerifiedPublisherDownload(source,{...deps,permitted:async()=>false,load:async()=>{throw Error('must not load');}}));
 A.ok(html.indexOf('src="../gallery-pixels-v3.js"')>=0&&html.indexOf('src="../gallery-pixels-v3.js"')<html.indexOf('src="../gallery-hd-background.js"'));
 console.log('PASS publisher download exact digest/dimensions/source context and hub raster dependency');
}
exercisePublisherDownload(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8'),fs.readFileSync(path.join(__dirname,'..','resource/hub.html'),'utf8')).catch(e=>{console.error(e);process.exitCode=1});


async function exerciseMultiSourceDownload(src,D,A){
 const image=new Function('ResourceBookmarkDispatch',src.slice(src.indexOf('function resourceImageDownloadCandidate('),src.indexOf('async function submitResourceImageDownload('))+'\nreturn resourceImageDownloadCandidate;')(D);
 const start=src.indexOf('function resourceFileDownloadCandidates('),end=src.indexOf('function appendResourceFileDownloads(',start);
 let allowed=true,sent=[];
 const api=new Function('ResourceBookmarkDispatch','chrome','status',src.slice(start,end)+'\nreturn {resourceFileDownloadCandidates,resourceDownloadCurrent,submitResourcePdfDownload};')(D,{
  permissions:{request:async()=>true,contains:async()=>allowed},runtime:{sendMessage:async msg=>{sent.push(msg);return {ok:true,queued:1,auditConfirmed:true};}}
 },()=>{});
 const pdf='https://example.org/a.pdf',ppt='https://example.net/b.pptx',mp4='https://example.org/c.mp4';
 const item={type:'paper',cover:'https://example.net/cover.png',sources:[{url:'https://example.org/article',site:'A'},{url:pdf,site:'A'},{url:ppt,site:'B'},{url:pdf,site:'A duplicate'},{url:mp4,site:'A'},{url:'https://localhost/x.pdf'},{url:'http://example.org/a.pdf'},{url:'https://example.org/a.pdf#page=2'}]};
 A.deepEqual(api.resourceFileDownloadCandidates(item).map(x=>x.url),[pdf,ppt,mp4]);
 A.equal(api.resourceFileDownloadCandidates(item).find(x=>x.ext==='pdf')?.url,pdf);
 A.equal(image(item),null);
 A.equal(image({...item,cover:'https://example.org/cover.png'}).source,item.sources[0].url);
 A.equal(image({type:'image',cover:'https://other.example/cover.png',sources:[{url:'https://example.org/first'},{url:'https://example.org/direct.jpg'}]}).url,'https://example.org/direct.jpg');
 A.equal(image({type:'image',cover:'broken',url:'https://example.org/direct.jpg'}).url,'https://example.org/direct.jpg');
 const button={isConnected:true,disabled:false,textContent:''};
 await api.submitResourcePdfDownload(item,button,async()=>true,{url:ppt,ext:'pptx'});
 A.deepEqual(sent,[{type:'downloadResourceFile',url:ppt}]);A.equal(button.disabled,false);
 await api.submitResourcePdfDownload(item,button,async()=>true,{url:'https://example.org/not-listed.pdf',ext:'pdf'});A.equal(sent.length,1);
 allowed=false;await api.submitResourcePdfDownload(item,button,async()=>true,{url:pdf,ext:'pdf'});A.equal(sent.length,1);allowed=true;
 let n=0;await api.submitResourcePdfDownload(item,button,async()=>++n===1,{url:pdf,ext:'pdf'});A.equal(sent.length,1);
 A.equal(await api.resourceDownloadCurrent({isConnected:false},()=>{throw Error('detached');},async()=>true),false);
 A.equal(await api.resourceDownloadCurrent(button,async()=>false,()=>{throw Error('stale');}),false);
 A.equal(await api.resourceDownloadCurrent(button,async()=>true,async()=>true),true);
 console.log('PASS multi-source direct files, exact first-cover provenance, selected URL and stale permission/context fences');
}

exerciseMultiSourceDownload(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8'),require('../resource/bookmark-dispatch.js'),require('node:assert/strict')).catch(e=>{console.error(e);process.exitCode=1});


async function exerciseFavoritePublisherEvidence(src,D,C,A){
 const a=src.indexOf('function favoriteData('),b=src.indexOf('function favoriteStatus(',a);
 const api=new Function('ResourceBookmarkDispatch','ResourceCatalog','same',src.slice(a,b)+'\nreturn {favoriteData,favoriteBatchChange,favoriteFromResource,saveFavoriteResource,favoriteRecordCurrent};')(D,C,(x,y)=>JSON.stringify(x)===JSON.stringify(y));
 const page='https://example.org/project',url='https://example.org/image.png',evidence={sourcePage:page,url,claims:['image-src'],state:'publisher-declaration-byte-matched',authorityVerified:false,originalVerified:false,reads:2,width:2000,height:1000,sha256:'a'.repeat(64),checkedAt:'2026-12-07T00:00:00Z'};
 const source={url:page,site:'A',publisherImage:evidence},item={title:'Project',type:'image',cover:'https://example.org/cover.png',sources:[source]};
 const saved=api.favoriteFromResource(item,source);
 A.deepEqual(saved.publisherImage,C.publisherImage(evidence,page));
 A.deepEqual(api.favoriteData([saved]),[saved]);
 const moved=api.favoriteBatchChange([saved],[saved],'move','案例')[0];A.deepEqual(moved.publisherImage,saved.publisherImage);
 const {publisherImage,...legacy}=moved;A.deepEqual(api.favoriteData([legacy]),[legacy]);
 const upgraded=api.saveFavoriteResource([legacy],item,source)[0];A.deepEqual(upgraded,moved);
 const changed={...source,publisherImage:{...evidence,sha256:'b'.repeat(64)}};
 const updated=api.saveFavoriteResource([moved],item,changed)[0];A.equal(updated.publisherImage.sha256,'b'.repeat(64));A.equal(updated.savedAt,moved.savedAt);A.equal(updated.folder,'案例');
 A.deepEqual(api.saveFavoriteResource([updated],item,{...source,publisherImage:undefined}),[updated]);
 A.equal(api.favoriteFromResource(item,{...source,publisherImage:{...evidence,originalVerified:true}}).publisherImage,undefined);
 A.equal(api.favoriteFromResource({...item,sources:[{url:'https://example.org/other'},source]},source).cover,undefined);
 for(const bad of [{...evidence,sourcePage:'https://example.org/other'},{...evidence,authorityVerified:true},{...evidence,claims:[]},{...evidence,url:'https://other.example/image.png'}])A.throws(()=>api.favoriteData([{...saved,publisherImage:bad}]));
 A.equal(await api.favoriteRecordCurrent(moved,async()=>[moved]),true);
 A.equal(await api.favoriteRecordCurrent(moved,async()=>[updated]),false);
 A.equal(await api.favoriteRecordCurrent(moved,async()=>[]),false);
 A.equal(await api.favoriteRecordCurrent(moved,async()=>{throw Error('storage');}),false);
 console.log('PASS favorite exact publisher evidence roundtrip, refresh, move, stale storage and invalid receipt rejection');
}

exerciseFavoritePublisherEvidence(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8'),require('../resource/bookmark-dispatch.js'),require('../resource/catalog.js'),require('node:assert/strict')).catch(e=>{console.error(e);process.exitCode=1});


function exerciseUiStateSemantics(hub,learner,A){
 const pick=(src,start,end,name)=>{const a=src.indexOf(start),b=src.indexOf(end,a);A.ok(a>=0&&b>a);return new Function(src.slice(a,b)+'\nreturn '+name+';')();};
 const verdict=pick(learner,'function workflowVerdictLabel(','function renderWorkflowStageControls(','workflowVerdictLabel');
 for(const [manualVerdict,label] of [['unreviewed','未判定'],['uncertain','待确认'],['confirmed','人工确认'],['not-applicable','不适用'],['rejected','不符合'],['missing','缺失证据'],['unknown','待确认']])A.equal(verdict({manualVerdict,missingEvidence:false}),label);
 A.equal(verdict({manualVerdict:'confirmed',missingEvidence:true}),'人工确认 · 证据不足');
 A.equal(verdict({manualVerdict:'missing',missingEvidence:true}),'缺失证据');
 const recovery=pick(hub,'function diagnosticRecoveryAvailability(','function currentDiagnosticRecovery(','diagnosticRecoveryAvailability');
 const good={busy:false,starting:false,loaded:true,control:{disabled:false}};
 A.equal(recovery('resumeTask',good).enabled,true);
 for(const change of [{busy:true},{starting:true},{loaded:false},{control:null},{control:{disabled:true}}]){const r=recovery('resumeTask',{...good,...change});A.equal(r.enabled,false);A.ok(r.reason);}
 A.equal(recovery(null,good).enabled,false);
 console.log('PASS UI evidence labels and recovery availability (production functions, fixed fixtures)');
}

exerciseUiStateSemantics(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8'),fs.readFileSync(path.join(__dirname,'..','resource/learner.js'),'utf8'),require('node:assert/strict'));


function exerciseDiagnosticExport(src,A){
 const start=src.indexOf('const DIAGNOSTIC_STATES='),end=src.indexOf('function renderDiagnosticDashboard(',start);A.ok(start>=0&&end>start);
 const {appendDiagnosticTransition,diagnosticSnapshot}=new Function(src.slice(start,end)+'\nreturn {appendDiagnosticTransition,diagnosticSnapshot};')();
 const site={id:'a',title:'private title',searchMode:'native',state:'failed',count:0,message:'https://private.example/?secret=1'};
 appendDiagnosticTransition(site,'waiting',0,1);appendDiagnosticTransition(site,'waiting',0,2);appendDiagnosticTransition(site,'searching',0,3);appendDiagnosticTransition(site,'failed',0,4);
 A.equal(site.diagnosticTrace.length,3);A.equal(site.diagnosticTrace[2].state,'failed');
 const run={taskId:'task-123',query:'private search',targets:[site],batches:new Map([['a',{items:['secret image']} ]])};
 const out=diagnosticSnapshot(run,'4.0.0.28',100);A.equal(out.scope,'current-session');A.equal(out.traceComplete,false);A.equal(out.targets[0].hasDiagnosticMessage,true);A.equal(out.targets[0].transitions.length,3);
 const raw=JSON.stringify(out);for(const secret of ['private','secret','https://','query','batches'])A.ok(!raw.includes(secret));
 const historical=diagnosticSnapshot({...run,taskId:'archive:old'},'4.0.0.28',100);A.equal(historical.scope,'historical-readonly');A.equal(historical.targets[0].transitions.length,0);
 for(let i=0;i<30;i++)appendDiagnosticTransition(site,i%2?'searching':'waiting',0,10+i);
 A.equal(site.diagnosticTrace.length,24);A.equal(site.diagnosticTraceDropped,9);
 appendDiagnosticTransition(site,'bogus',0,123);A.equal(site.diagnosticTrace.length,24);
 A.throws(()=>diagnosticSnapshot(null,'v',100));A.throws(()=>diagnosticSnapshot({...run,targets:[{...site,state:'bogus'}]},'v',100));
 console.log('PASS diagnostic bounded observed stage export, historical isolation and private payload omission');
}

exerciseDiagnosticExport(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8'),require('node:assert/strict'));


function exerciseScopedSiteLearning(hub,learner,A,URL,URLSearchParams){
 const pick=(src,start,end,ret,args,vals)=>{const a=src.indexOf(start),b=src.indexOf(end,a);A.ok(a>=0&&b>a);return new Function(...args,src.slice(a,b)+'\nreturn '+ret+';')(...vals);};
 const origin=pick(hub,'function resourceLearningOrigin(','async function openSiteLearning(','resourceLearningOrigin',['URL'],[URL]);
 const {readResourceSiteScope,resourceSiteCandidates}=pick(learner,'function readResourceSiteScope(','const resourceSiteScope=','{readResourceSiteScope,resourceSiteCandidates}',['URL'],[URL]);
 const p=s=>new URLSearchParams(s),scope=readResourceSiteScope(p('resourceSiteOrigin=https%3A%2F%2Fa.example'));
 A.deepEqual(scope,{origin:'https://a.example'});
 A.equal(origin('https://a.example/search?q=x'),'https://a.example');A.equal(origin('https://user@a.example/'),null);A.equal(origin('javascript:alert(1)'),null);
 A.equal(readResourceSiteScope(p('tab=3')),null);
 for(const q of ['resourceSiteOrigin=https%3A%2F%2Fa.example%2Fpath','resourceSiteOrigin=https%3A%2F%2Fa.example&resourceSiteOrigin=https%3A%2F%2Fb.example','resourceSiteOrigin=https%3A%2F%2Fa.example&manualGrant=token','resourceSiteOrigin=https%3A%2F%2Fa.example&tab=4','resourceSiteOrigin=javascript%3Aalert(1)'])A.equal(readResourceSiteScope(p(q)).invalid,true);
 const tabs=[{id:1,origin:'https://a.example'},{id:2,origin:'https://b.example'},{id:3,origin:'https://a.example'}];A.deepEqual(resourceSiteCandidates(scope,tabs).map(x=>x.id),[1,3]);A.deepEqual(resourceSiteCandidates({invalid:true},tabs),[]);A.deepEqual(resourceSiteCandidates(null,tabs),tabs);
 console.log('PASS scoped site-learning origin, conflict rejection and matching tabs');
}

exerciseScopedSiteLearning(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8'),fs.readFileSync(path.join(__dirname,'..','resource/learner.js'),'utf8'),require('node:assert/strict'),URL,URLSearchParams);


function exerciseR2TerminalAndPage(src,A){
 const a=src.indexOf('function finishAggregate('),b=src.indexOf('function favoriteData(',a);
 const run={taskId:'r2',targets:[{state:'waiting',count:0},{state:'searching',count:2},{state:'preview',count:4}]};
 const events=[];let renders=0;
 const finish=new Function('aggregateRun','appendDiagnosticTransition','renderAggregate',src.slice(a,b)+'\nreturn finishAggregate;')(run,(t,s,c)=>events.push([s,c]),()=>renders++);
 finish('other','no',{terminal:true});A.equal(renders,0);
 finish('r2','progress');A.equal(run.targets[0].state,'waiting');
 finish('r2','failed',{terminal:true});A.deepEqual(run.targets.map(t=>t.state),['failed','failed','preview']);A.equal(run.targets[1].count,2);A.deepEqual(events,[['failed',0],['failed',2]]);
 const i=src.indexOf('function siteRulePageWindow('),j=src.indexOf('function renderSiteRuleList(',i);
 const page=new Function(src.slice(i,j)+'\nreturn siteRulePageWindow;')();
 A.deepEqual(page(13896,69),{pages:70,index:69,start:13800,end:13896});
 A.deepEqual(page(3,69),{pages:1,index:0,start:0,end:3});A.deepEqual(page(0,5),{pages:1,index:0,start:0,end:0});
 console.log('PASS R2 terminal history failure and bounded full rule paging');
}

exerciseR2TerminalAndPage(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8'),require('node:assert/strict'));


async function exerciseAggregateStop(src,A){
 const start=src.indexOf("function updateAggregate("),end=src.indexOf("function favoriteData(",start);A.ok(start>=0&&end>start);
 let renders=0;const run={taskId:'task',dispatching:true,batches:new Map([['a',{items:[1]}]]),targets:[{id:'a',state:'preview',count:1},{id:'b',state:'searching',count:0},{id:'c',state:'waiting',count:0}]};
 const env={aggregateRun:run,appendDiagnosticTransition:()=>{},renderAggregate:()=>renders++};
 const api=new Function(...Object.keys(env),src.slice(start,end)+'\nreturn {stopAggregateDispatch,updateAggregate,finishAggregate,checkAggregateCollection};')(...Object.values(env));
 A.equal(api.stopAggregateDispatch({...run}),false);A.equal(api.stopAggregateDispatch(run),true);A.equal(run.targets[0].state,'preview');A.equal(run.targets[1].state,'cancelled');A.equal(run.targets[2].state,'cancelled');
 A.equal(run.batches.size,1);api.updateAggregate('task','b','preview',[2]);A.equal(run.targets[1].state,'cancelled');A.equal(run.batches.size,1);
 const msg=run.message;api.finishAggregate('task','late',{terminal:true});A.equal(run.message,msg);A.equal(api.stopAggregateDispatch(run),false);A.equal(renders,1);
 run.cancelRequested=false;run.dispatching=false;run.collecting=true;
 api.checkAggregateCollection(run,'task');A.throws(()=>api.checkAggregateCollection(run,'other'));A.equal(api.stopAggregateDispatch(run),true);A.throws(()=>api.checkAggregateCollection(run,'task'));A.equal(run.targets[0].state,'preview');A.equal(run.batches.size,1);
 return 17;
}

exerciseAggregateStop(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8'),require('node:assert/strict')).then(n=>console.log('PASS aggregate stop',n)).catch(e=>{console.error(e);process.exitCode=1});


function exerciseResourceSelection(src,Selection,A){
 const i=src.indexOf('const resourceSelectionAnchors='),j=src.indexOf('function filteredBookmarkTree(',i);A.ok(i>=0&&j>i);
 const api=new Function('JingSouGallerySelection','same',src.slice(i,j)+'\nreturn {resourceRange,resourceRecordRange,reconcileResourceSelection,resourceSelectVisible,resourceHiddenCount};')(Selection,(x,y)=>JSON.stringify(x)===JSON.stringify(y));
 const rows=Array.from({length:13896},(_,i)=>({id:'s'+i,v:i})),map=new Map([['s13895',rows[13895]]]);
 api.resourceRecordRange('history',map,rows.slice(0,200),'id','s0',false);api.resourceRecordRange('history',map,rows.slice(0,200),'id','s199',true);
 A.equal(map.size,201);A.equal(api.resourceHiddenCount(map,rows.slice(0,200),'id'),1);
 api.resourceSelectVisible(map,rows.slice(0,200),'id',true);A.equal(map.size,1);A.ok(map.has('s13895'));
 api.resourceSelectVisible(map,rows.slice(200,400),'id');A.equal(map.size,201);
 api.reconcileResourceSelection(map,rows.map(x=>x.id==='s13895'?{...x,v:-1}:x),'id');A.equal(map.size,200);A.ok(!map.has('s13895'));
 const a=api.resourceRange('bookmark',new Set(['hidden']),['x','y','z'],'x',false);
 const b=api.resourceRange('bookmark',a,['y','z'],'z',true);A.equal(b.size,3);A.ok(b.has('hidden')&&b.has('x')&&b.has('z')&&!b.has('y'));
 const c=api.resourceRange('search-plan',new Set(),['x','y','z'],'z',true);A.equal(c.size,1);
 return 10;
}

console.log('PASS shared resource selection 13896 fixture',exerciseResourceSelection(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8'),require('../gallery-selection.js'),require('node:assert/strict')));


function exercisePreviewLinkKinds(src,A,URLClass=URL){
 const i=src.indexOf('function previewLinkKind('),j=src.indexOf('function makeResourceCard(',i);A.ok(i>=0&&j>i);
 const kind=new Function('URL',src.slice(i,j)+'\nreturn previewLinkKind;')(URLClass);
 A.equal(kind('https://example.com/'),'网站入口链接');A.equal(kind('https://example.com/search?q=book'),'搜索入口链接');
 A.equal(kind('https://example.com/book.pdf'),'文件格式链接（未核验内容）');A.equal(kind('https://example.com/book/123'),'网页链接（未核验详情）');
 A.equal(kind('javascript:alert(1)'),'未核验链接');return 5;
}

console.log('PASS preview link type labels',exercisePreviewLinkKinds(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8'),require('node:assert/strict')));


function exerciseRetryHistory(bg,Dispatch,Identity,A,URLClass=URL){
 const i=bg.indexOf('function planBookmarkTargetRetry('),j=bg.indexOf('async function commitBookmarkTargetRetry(',i);
 const normalize=(id,rows)=>rows.map(t=>({bookmarkId:t.id,targetRunId:Identity.bookmarkTargetRunId(id,t.id),host:new URLClass(t.url).hostname,searchMode:t.searchMode,sourceOrigin:t.sourceOrigin}));
 const plan=new Function('normalizeBookmarkHistoryTargets','ResourceBookmarkDispatch',bg.slice(i,j)+'\nreturn planBookmarkTargetRetry;')(normalize,Dispatch);
 const id='bookmark-search-task-12345',target={id:'a',targetRunId:Identity.bookmarkTargetRunId(id,'a'),url:'https://www.google.com/search?q=site%3Aexample.com+tree',sourceOrigin:'https://example.com',searchMode:'google-site'};
 const native={id:'b',targetRunId:Identity.bookmarkTargetRunId(id,'b'),url:'https://example.org/search?q=tree',searchMode:'native'};
 const record={id,taskId:id,searchTaskId:id,bookmarkSearch:true,value:'tree',status:'partial',completedAt:10,bookmarkTargets:[{...normalize(id,[target])[0],status:'opened'},{...normalize(id,[native])[0],status:'failed'}]};
 const item={url:'https://example.com/a',title:'A'};
 const next=plan(record,id,target,'opened',[item],20);A.equal(next.bookmarkPreview.targets[0].items[0].url,item.url);A.equal(next.bookmarkTargets[0].retryCount,1);A.equal(next.bookmarkTargets[1],record.bookmarkTargets[1]);
 const recovered=plan(next,id,native,'completed',[],21);A.equal(recovered.count,1);A.equal(recovered.bookmarkPreview,next.bookmarkPreview);
 A.throws(()=>plan(next,id,target,'opened',[item],22));A.throws(()=>plan(record,'foreign',target,'opened',[item],22));
 A.throws(()=>plan(record,id,{...target,sourceOrigin:'https://other.com'},'opened',[item],22));A.throws(()=>plan(record,id,target,'completed',[],22));
 A.throws(()=>plan(record,id,target,'opened',[{...item,url:'https://other.com/a'}],22));
 const deleted=plan({...record,bookmarkPreviewRemoved:true},id,target,'opened',[item],23);A.equal(deleted.bookmarkPreview,undefined);A.equal(deleted.bookmarkPreviewRemoved,true);
 return 10;
}
function exerciseRetryReason(src,A){
 const i=src.indexOf('function aggregateTargetRetryReason('),j=src.indexOf('async function reloadAggregateGoogle(',i);
 const reason=new Function(src.slice(i,j)+'\nreturn aggregateTargetRetryReason;')();
 const t={id:'a',state:'failed',searchMode:'native'},run={plan:{targets:[{id:'a'}]},targets:[t],bindings:new Map([['a',{tabId:7,documentId:'d',searchMode:'native'}]])};
 A.equal(reason(run,t), '');A.ok(reason(run,{...t}));A.ok(reason(run,t,{pending:{}}));A.ok(reason(run,t,{busy:true}));A.ok(reason({...run,historyStarted:true},t));A.ok(reason({...run,bindings:new Map()},t));t.state='saved';A.ok(reason(run,t));return 7;
}

console.log('PASS explicit retry fences',exerciseRetryHistory(fs.readFileSync('background.js','utf8'),require('../resource/bookmark-dispatch.js'),require('../resource/identity.js'),require('node:assert/strict')),exerciseRetryReason(fs.readFileSync('resource/hub.js','utf8'),require('node:assert/strict')));

function exercisePreviewDetailFence(src,A,URLClass=URL){
 const i=src.indexOf('function previewLinkKind('),j=src.indexOf('async function verifyPreviewDetail(',i);
 const candidate=new Function('URL',src.slice(i,j)+'\nreturn previewDetailCandidate;')(URLClass);
 const source={siteId:'a',url:'https://example.com/book/123',title:'Book'},site={id:'a',url:'https://example.com/'},rule={publisherImageLimit:1},item={url:source.url,title:source.title},batch={siteId:'a',items:[item]},run={plan:{targets:[{id:'a',searchMode:'google-site',sourceOrigin:'https://example.com'}]},targets:[{id:'a',searchMode:'google-site',state:'preview',learningOrigin:'https://example.com'}],batches:new Map([['a',batch]])};
 A.equal(candidate(run,source,site,rule).item,item);
 A.equal(candidate({...run,plan:null},source,site,rule),null);A.equal(candidate(run,source,{...site,url:'https://foreign.example/'},rule),null);
 A.equal(candidate(run,source,site,{}),null);A.equal(candidate(run,{...source,title:'changed'},site,rule),null);
 for(const url of ['https://example.com/','https://example.com/search','https://example.com/book.pdf','https://example.com/book?q=x','http://example.com/book','https://example.com/book#x'])A.equal(candidate(run,{...source,url},site,rule),null);
 batch.items.push({url:'https://example.com/book/2',title:'Other',publisherImage:{}});A.equal(candidate(run,source,site,rule),null);A.equal(candidate(run,source,site,{publisherImageLimit:2}).item,item);
 return 13;
}
console.log('PASS exact preview detail eligibility',exercisePreviewDetailFence(fs.readFileSync('resource/hub.js','utf8'),require('node:assert/strict')));


function exerciseAggregateReadback(src,C,D,I,A,URLClass=URL){
 const i=src.indexOf('function planAggregateRefresh('),j=src.indexOf('async function refreshAggregateEvidence(',i);
 const project=new Function(src.slice(i,j)+'\nreturn planAggregateRefresh;')();
 const query='tree',plan=D.build([{id:'a',title:'A',url:'https://example.com/search?q=tree',searchMode:'native',status:'ready'},{id:'b',title:'B',url:'https://www.google.com/search?q=site%3Aexample.org+tree',sourceOrigin:'https://example.org',searchMode:'google-site',status:'fallback'}],query,'selection','refresh-fixture-123456789',1000);
 const [a,b]=plan.targets,task=plan.searchTaskId,run={plan,taskId:task,query,historyStarted:true,targets:[{id:'a',searchMode:'native',state:'verified'},{id:'b',searchMode:'google-site',state:'opened'}],batches:new Map()};
 const record={id:task,taskId:task,searchTaskId:task,bookmarkSearch:true,value:query,status:'partial',completedAt:1000,bookmarkTargets:[{bookmarkId:'a',targetRunId:a.targetRunId,host:'example.com',searchMode:'native',status:'completed',collectionStatus:'collected',collectedCount:1},{bookmarkId:'b',targetRunId:b.targetRunId,host:'www.google.com',searchMode:'google-site',sourceOrigin:b.sourceOrigin,status:'opened'}]};
 record.bookmarkPreview=D.previewSnapshot(record,[{id:'b',targetRunId:b.targetRunId,sourceOrigin:b.sourceOrigin,items:[{title:'B',url:'https://example.org/b'}]}]);
 const row={id:'a',targetRunId:a.targetRunId,url:a.url,ruleKey:'{"rule":{},"scrolling":false}'},batch={siteId:'a',site:'A',searchTaskId:task,targetRunId:a.targetRunId,items:[{title:'A',url:'https://example.com/a',type:'other',identifier:'',cover:null}]},collection={query,searchTaskId:task,requested:1,createdAt:new Date(1000).toISOString(),batches:[batch],errors:[],plan:[row]};
 const stored={library:{collection},searchHistory:[record],pending:null,baseKey:'base'};
 const opts={catalog:C,dispatch:D,equal:(x,y)=>JSON.stringify(x)===JSON.stringify(y),URLClass};
 const read=(data=stored,r=run)=>project(r,data,opts);
 let out=read();A.equal(out.saved,1);A.equal(out.preview,1);A.equal(out.updates.length,2);A.equal(out.receiptPending,0);A.equal(run.batches.size,0);
 A.equal(read({...stored,library:{collection:{...collection,searchTaskId:'foreign'}}}).saved,0);
 A.throws(()=>read({...stored,searchHistory:[]}));A.throws(()=>read({...stored,searchHistory:[record,record]}));A.throws(()=>read({...stored,library:{collection:{...collection,query:'wrong'}}}));
 A.throws(()=>read({...stored,library:{collection:{...collection,plan:[{...row,url:'https://example.com/search?q=other'}]}}}));
 A.throws(()=>read({...stored,searchHistory:[{...record,bookmarkTargets:[{...record.bookmarkTargets[0],collectedCount:2},record.bookmarkTargets[1]]}]}));
 const pending={version:2,mode:'new',base:'base',query,searchTaskId:task,startedAt:new Date(1000).toISOString(),plan:[row],completed:[{id:'a',batch}]};
 out=read({...stored,pending});A.equal(out.pending,1);A.throws(()=>read({...stored,pending:{...pending,base:'wrong'}}));
 const old=record.bookmarkPreview.targets[0];run.batches.set('b',{siteId:'b',site:'B',items:old.items.map(x=>({...x,publisherImage:{retained:true}}))});out=read();A.equal(out.updates.length,1);A.equal(run.batches.get('b').items[0].publisherImage.retained,true);
 run.batches.get('b').items[0].title='changed';A.throws(()=>read());
 A.throws(()=>read(stored,{...run,taskId:'other'}));
 return 17;
}
console.log('PASS exact task durable aggregate readback',exerciseAggregateReadback(fs.readFileSync('resource/hub.js','utf8'),require('../resource/catalog.js'),require('../resource/bookmark-dispatch.js'),require('../resource/identity.js'),require('node:assert/strict')));

function exerciseCollectionFailureProjection(src,A){
 const a=src.indexOf('function planAggregateRefresh('),b=src.indexOf('async function refreshAggregateEvidence(',a);
 const api=new Function(src.slice(a,b)+'\nreturn {planAggregateRefresh,applyAggregateReadback};')();
 const plan={searchTaskId:'task',query:'q',targets:[{id:'a',searchMode:'native',targetRunId:'a-run',url:'https://example.com/search'}]};
 const row={bookmarkId:'a',targetRunId:'a-run',host:'example.com',searchMode:'native',status:'completed',collectionStatus:'failed',collectedCount:0};
 const record={id:'task',taskId:'task',searchTaskId:'task',bookmarkSearch:true,value:'q',status:'completed',bookmarkTargets:[row]};
 const run={taskId:'task',query:'q',plan,historyStarted:true,historyUpdated:true,targets:[{id:'a',searchMode:'native',state:'verified',count:2}],batches:new Map([['a',{items:[1,2]}]])};
 const stored={library:null,pending:null,searchHistory:[record]},opts={catalog:{},dispatch:{validPlan:()=>true},equal:(x,y)=>JSON.stringify(x)===JSON.stringify(y),URLClass:class{constructor(){this.hostname='example.com'}}};
 const read=()=>api.planAggregateRefresh(run,stored,opts);
 const out=read();A.equal(out.collectionFailed,1);A.equal(out.updates.length,1);A.equal(out.updates[0].collectionFailed,true);
 const apply=new Function('appendDiagnosticTransition',src.slice(src.indexOf('function applyAggregateReadback('),b)+'\nreturn applyAggregateReadback;')(()=>{});
 apply(run,out);A.equal(run.targets[0].collectionFailed,true);A.equal(run.targets[0].state,'verified');A.equal(run.targets[0].count,2);A.equal(run.batches.get('a').items.length,2);
 const recovery=new Function(src.slice(src.indexOf('function diagnosticRecoveryAction('),src.indexOf('function diagnosticRecoveryAvailability('))+'\nreturn diagnosticRecoveryAction;')();
 const ctx={searchTaskId:'task',query:'q',samples:{a:{documentId:'d'}}};
 A.equal(recovery(run,null,null,ctx),'collect');A.equal(recovery(run,null,null,{...ctx,searchTaskId:'other'}),null);
 apply(run,{updates:[{id:'a',state:'saved',batch:{items:[3]}}]});A.equal(run.targets[0].collectionFailed,false);A.equal(run.targets[0].state,'saved');
 row.collectedCount=1;A.throws(read);row.collectedCount=0;row.status='opened';A.throws(read);
 const u=src.indexOf('function updateAggregate('),v=src.indexOf('function finishAggregate(',u);
 const update=new Function('aggregateRun','appendDiagnosticTransition','renderAggregate',src.slice(u,v)+'\nreturn updateAggregate;')(run,()=>{},()=>{});
 update('task','a','empty',[]);A.equal(run.batches.has('a'),false);A.equal(run.targets[0].count,0);
 return 15;
}
console.log('PASS durable collection failure projection and recovery',exerciseCollectionFailureProjection(fs.readFileSync('resource/hub.js','utf8'),require('node:assert/strict')));

async function exerciseBookmarkPlanAppend(src,catalog,I,A,URLClass,cryptoProvider,Encoder){
 const task='bookmark-search-task-12345',q='tree',mk=id=>({id,url:'https://example.com/'+id,ruleKey:'{}',targetRunId:I.bookmarkTargetRunId(task,id)}),a=mk('a'),b=mk('b'),c=mk('c');
 const start=catalog.indexOf('function retryPlan('),end=catalog.indexOf('// Resumable, data-only checkpoint.',start);
 const retry=new Function('Identity',catalog.slice(start,end)+'\nreturn retryPlan;')(I);
 const old={searchTaskId:task,query:q,plan:[a,b],errors:['b failed'],batches:[{siteId:'a'}]},extended=[a,b,c],opt={extendSearchTaskId:task};
 A.deepEqual(retry(old,q,[a,b]),[b]);A.deepEqual(retry(old,q,extended,opt),[b,c]);
 A.deepEqual(retry({...old,plan:[a],errors:[]},q,[a,c],opt),[c]);
 A.throws(()=>retry(old,q,extended));A.throws(()=>retry(old,'other',extended,opt));A.throws(()=>retry(old,q,[b,a,c],opt));
 A.throws(()=>retry(old,q,[a,{...b,ruleKey:'changed'},c],opt));A.throws(()=>retry(old,q,[a,b,b],opt));A.throws(()=>retry(old,q,[a,b,{...c,targetRunId:'forged'}],opt));
 const x=catalog.indexOf('async function bookmarkGalleryPlanCompatible('),y=catalog.indexOf('function sameGalleryData(',x);
 const compatible=new Function('TextEncoder','URL',catalog.slice(x,y)+'\nreturn bookmarkGalleryPlanCompatible;')(Encoder,URLClass);
 const digest=async value=>Array.from(new Uint8Array(await cryptoProvider.subtle.digest('SHA-256',new Encoder().encode(JSON.stringify(value)))),v=>v.toString(16).padStart(2,'0')).join('');
 const marker={planFingerprint:await digest([q,[a,b]])},collection={searchTaskId:task,query:q,plan:extended},target={bookmarkId:'c',targetRunId:c.targetRunId,searchMode:'native',status:'completed',host:'example.com',collectionStatus:'collected',collectedCount:2},record={id:task,searchTaskId:task,bookmarkTargets:[target]};
 A.equal(await compatible(marker,collection,[record],cryptoProvider),true);
 A.equal(await compatible(marker,{...collection,plan:[b,a,c]},[record],cryptoProvider),false);
 A.equal(await compatible(marker,collection,[{...record,bookmarkTargets:[]}],cryptoProvider),false);
 A.equal(await compatible(marker,collection,[{...record,bookmarkTargets:[{...target,searchMode:'google-site'}]}],cryptoProvider),false);
 A.equal(await compatible(marker,collection,[{...record,bookmarkTargets:[{...target,collectionStatus:'failed',collectedCount:0}]}],cryptoProvider),true);
 A.equal(await compatible(marker,collection,[{...record,bookmarkTargets:[{...target,targetRunId:'forged'}]}],cryptoProvider),false);
 const i=src.indexOf('function diagnosticRecoveryAction('),j=src.indexOf('function diagnosticRecoveryAvailability(',i),recover=new Function(src.slice(i,j)+'\nreturn diagnosticRecoveryAction;')();
 const run={taskId:task,query:q},context={searchTaskId:task,query:q,targets:[{id:'c'}],samples:{c:{documentId:'d'}}};
 A.equal(recover(run,null,{...old,errors:[]},context),'retryFailed');A.equal(recover(run,null,{...old,errors:[]},{...context,samples:{}}),null);
 return 17;
}
exerciseBookmarkPlanAppend(fs.readFileSync('resource/hub.js','utf8'),fs.readFileSync('resource/catalog.js','utf8'),require('../resource/identity.js'),require('node:assert/strict'),URL,require('node:crypto').webcrypto,TextEncoder).then(n=>console.log('PASS explicit append and exact gallery plan prefix',n)).catch(e=>{console.error(e);process.exitCode=1});


async function exerciseBookmarkAppendEntry(src,C,I,A,URLClass){
 const task='bookmark-search-task-12345',query='tree',mk=id=>({id,url:'https://example.com/'+id,ruleKey:'{"rule":{},"scrolling":false}',targetRunId:I.bookmarkTargetRunId(task,id)}),a=mk('a'),b=mk('b'),c=mk('c');
 const start=src.indexOf('async function collectResources('),end=src.indexOf("$('resumeTask').onclick",start),cases=['append','cancel','query','missing-sample','changed-rule','permission-change','other-task','duplicate'];
 for(const mode of cases){
  const prior={searchTaskId:task,query,plan:[a],errors:[],batches:[{siteId:'a',items:[{title:'A'}]}]};
  const plan=mode==='changed-rule'?[{...a,ruleKey:'changed'},b]:mode==='duplicate'?[a,b,b]:[b,a];
  const controls={keyword:{value:mode==='query'?'other':query},scrollCollect:{checked:false}},selected=new Set(['b']);
  const sample={searchTaskId:task,targetRunId:b.targetRunId,id:7,documentId:'d',url:b.url,items:[{url:'https://example.com/one'},{url:'https://example.com/two'}]};
  const context={searchTaskId:mode==='other-task'?'foreign':task,query,targets:[{id:'b',targetRunId:b.targetRunId}],samples:mode==='missing-sample'?{}:{b:sample}};
  let writes=0,requests=0,confirms=0,networkIds=[],message='',seenPlan=null;
  const env={$:id=>controls[id],selected,busy:false,loaded:true,pendingTask:null,collection:prior,activeBookmarkSearch:context,BOOKMARK_RECEIPT:'receipt',same:(x,y)=>JSON.stringify(x)===JSON.stringify(y),URL:URLClass,ResourceCatalog:C,
   status:s=>{message=s},confirm:()=>{confirms++;return mode!=='cancel'},confirmPages:()=>true,drainBookmarkCollectionReceipt:async()=>({status:'delivered'}),
   chrome:{runtime:{sendMessage:async()=>{}},storage:{local:{}},permissions:{request:async()=>{requests++;if(mode==='permission-change')controls.keyword.value='changed';return true;}}},
   navigator:{locks:{}},
   collectionPlan:async(_q,selection)=>{const fullPlan=plan.filter(p=>selection.has(p.id));return {rows:fullPlan.map(p=>({...p,searchTaskId:task,pages:[p.url]})),fullPlan,searchTaskId:task}},
   newTask:(m,q,p,old,id)=>{A.equal(m,'retry');A.equal(id,task);A.equal(old,prior);return {plan:p,completed:old.batches};},
   executeTask:async(checkpoint,rows,_scroll,_resume,_formal,samples,check)=>{check();writes++;networkIds=rows.map(r=>r.id);seenPlan=checkpoint.plan;A.equal(samples.b,sample);A.equal(checkpoint.completed,prior.batches);}
  };
  const run=new Function(...Object.keys(env),src.slice(start,end)+'\nreturn collectResources;')(...Object.values(env));
  await run(true);A.equal(writes,mode==='append'?1:0);
  if(mode==='append'){A.deepEqual(networkIds,['b']);A.deepEqual(seenPlan,[a,b]);A.equal(requests,1);A.equal(confirms,1);}
  if(mode==='cancel'){A.equal(requests,0);A.equal(confirms,1);}
  if(mode==='permission-change')A.equal(requests,1);
  if(['query','missing-sample','changed-rule','other-task','duplicate'].includes(mode))A.equal(requests,0);
  A.deepEqual(prior.plan,[a]);A.equal(prior.batches.length,1);
 }
 return cases.length;
}
exerciseBookmarkAppendEntry(fs.readFileSync('resource/hub.js','utf8'),require('../resource/catalog.js'),require('../resource/identity.js'),require('node:assert/strict'),URL).then(n=>console.log('PASS production append entry integration',n)).catch(e=>{console.error(e);process.exitCode=1});


async function exerciseAppendGalleryPublication(C,I,Q,A,cryptoProvider,clone=structuredClone){
 const task='bookmark-task-1234567890123456',key='resourceHubAlphaV1',named='galleryTask:'+task,q='tree';
 const plan=id=>({id,url:'https://example.com/search/'+id,ruleKey:'{}',targetRunId:I.bookmarkTargetRunId(task,id)}),a=plan('a'),b=plan('b');
 const batch=p=>({siteId:p.id,site:p.id,searchTaskId:task,targetRunId:p.targetRunId,items:[{title:p.id,url:'https://example.com/'+p.id,cover:'https://example.com/cover-'+p.id+'.png',type:'image',identifier:''}]});
 const receipt=p=>({bookmarkId:p.id,targetRunId:p.targetRunId,host:'example.com',searchMode:'native',status:'completed',collectionStatus:'collected',collectedCount:1});
 const original={query:q,searchTaskId:task,requested:1,createdAt:'2026-12-04T00:00:00.000Z',plan:[a],batches:[batch(a)],errors:[]};
 const history={id:task,taskId:task,searchTaskId:task,bookmarkSearch:true,value:q,status:'completed',bookmarkTargets:[receipt(a)]};
 for(const mode of ['append','old-rule-changed','old-batch-changed','foreign-receipt','pending-receipt','removed-card']){
  const data={[key]:{collection:clone(original)},searchHistory:[clone(history)]};let writes=0;
  const storage={get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>Object.hasOwn(data,k)).map(k=>[k,clone(data[k])])),set:async values=>{writes++;Object.assign(data,clone(values));}};
  const locks={request:async(_k,fn)=>fn()},publish=expected=>C.publishBookmarkGallery({storage,locks,quality:Q,expected,cryptoProvider});
  await publish(original);const oldId=data[named].images[0].galleryItemId;
  data[named].images[0].originalVerified=true;
  if(mode==='removed-card')data[named].images=[];
  const next={...clone(original),requested:2,plan:[a,b],batches:[batch(a),batch(b)]};
  if(mode==='old-rule-changed')next.plan[0]={...a,ruleKey:'changed'};
  if(mode==='old-batch-changed')next.batches[0].items[0].title='changed';
  data[key].collection=next;data.searchHistory[0].bookmarkTargets.push(mode==='foreign-receipt'?{...receipt(b),targetRunId:'wrong'}:receipt(b));
  if(mode==='pending-receipt')data[key+'BookmarkCollectionReceiptPending']={};
  const before=clone(data[named]),allow=['append','removed-card'].includes(mode);
  if(allow){const result=await publish(next);A.equal(result.taskId,task);A.equal(data[named].images.length,mode==='removed-card'?1:2);A.equal(data[named].images.at(-1).bookmarkTargetRunId,b.targetRunId);if(mode==='append'){A.equal(data[named].images[0].galleryItemId,oldId);A.equal(data[named].images[0].originalVerified,true);}A.equal(writes,2);}
  else{await A.rejects(()=>publish(next));A.deepEqual(data[named],before);A.equal(writes,1);}
 }
 return 6;
}
exerciseAppendGalleryPublication(require('../resource/catalog.js'),require('../resource/identity.js'),require('../gallery-quality.js'),require('node:assert/strict'),require('node:crypto').webcrypto).then(n=>console.log('PASS actual gallery append publication and identity preservation',n)).catch(e=>{console.error(e);process.exitCode=1});


function exerciseMixedPreviewPrimary(src,C,A){
 const i=src.indexOf('function aggregateSourceRows('),j=src.indexOf('function renderAggregate(',i);
 A.ok(i>=0&&j>i);const rows=new Function(src.slice(i,j)+'\nreturn aggregateSourceRows;')();
 const url='https://example.com/book',p={siteId:'p',site:'Google preview',items:[{url,title:'Unverified preview',type:'other',cover:null}]},n={siteId:'n',site:'Native',items:[{url,title:'Verified book',type:'book',cover:'https://example.com/cover.png'}]};
 const targets=[{id:'p',searchMode:'google-site'},{id:'n',searchMode:'native'}],run={targets,batches:new Map([['p',p],['n',n]])};
 let out=rows(run,'all',C);A.equal(out.length,1);A.equal(out[0].item.title,'Verified book');A.equal(out[0].item.type,'book');A.equal(out[0].item.cover,'https://example.com/cover.png');A.equal(out[0].item.sources[0].siteId,'n');A.equal(out[0].previewOnly,false);A.equal(out[0].previewSourceCount,1);
 out=rows(run,'p',C);A.equal(out[0].item.title,'Unverified preview');A.equal(out[0].previewOnly,true);A.equal(out[0].previewSourceCount,1);
 out=rows(run,'n',C);A.equal(out[0].previewSourceCount,0);A.equal(out[0].previewOnly,false);A.equal(run.batches.get('p'),p);
 return 14;
}
console.log('PASS mixed source primary evidence and preview isolation',exerciseMixedPreviewPrimary(fs.readFileSync('resource/hub.js','utf8'),require('../resource/catalog.js'),require('node:assert/strict')));

function exerciseGoogleEmptyChallenge(src,A){
 const i=src.indexOf('function extractGoogleSiteLinks('),j=src.indexOf('async function readGoogleSitePreview(',i);
 const expected='https://www.google.com/search?q=tree';
 const cases=[['No results found for tree',false],['Our systems have detected unusual traffic from your computer network. No results found for tree',true],['Verify that you are human. No results found for tree',true],['检测到来自您的计算机网络的异常流量。没有找到与树相关的结果',true],['请验证您是人类。没有找到与树相关的结果',true]];
 for(const [body,blocked] of cases){
  const doc={body:{innerText:body},querySelector:()=>null,querySelectorAll:()=>[{innerText:body}]};
  const read=new Function('document','location',src.slice(i,j)+'\nreturn extractGoogleSiteLinks;')(doc,{href:expected});
  if(blocked)A.throws(()=>read(expected,'https://example.com'));else A.equal(read(expected,'https://example.com').explicitNoResults,true);
 }
 return cases.length;
}
console.log('PASS challenge cannot authorize explicit empty',exerciseGoogleEmptyChallenge(fs.readFileSync('resource/hub.js','utf8'),require('node:assert/strict')));


async function exerciseConfirmedEmptyClose(src,A,URLClass=URL){
 const a=src.indexOf('async function closeConfirmedEmptyGoogle('),b=src.indexOf('function aggregateTypeMatches(',a);
 const close=new Function('extractGoogleSiteLinks','URL',src.slice(a,b)+'\nreturn closeConfirmedEmptyGoogle;')(()=>{},URLClass);
 const tab={id:17,windowId:2},receipt={tabId:17,documentId:'doc',url:'https://www.google.com/search?q=tree'},site={url:'https://example.com/'};
 const cases=['valid','disabled','wrong-tab','activated','active','pinned','audible','discarded','pending','wrong-url','wrong-window','wrong-document','not-empty','challenge','cancelled','late-activated','late-navigation','remove-failed'];
 for(const mode of cases){
  let reads=0,removes=0,activated=mode==='activated';
  const live={...tab,url:receipt.url,status:'complete',active:false,pinned:false,audible:false,discarded:false};
  const chromeApi={tabs:{get:async()=>{reads++;return {...live,...(mode==='active'?{active:true}:mode==='pinned'?{pinned:true}:mode==='audible'?{audible:true}:mode==='discarded'?{discarded:true}:mode==='pending'?{pendingUrl:receipt.url}:mode==='wrong-url'||mode==='late-navigation'&&reads>1?{url:'https://example.com/'}:mode==='wrong-window'?{windowId:3}:{})}},remove:async()=>{removes++;if(mode==='remove-failed')throw Error('gone')}}};
  const collector={executeBound:async(_c,_id,_u,_f,_args,opt)=>{await opt.beforeAction();if(mode==='challenge')throw Error('challenge');if(mode==='late-activated')activated=true;return {documentId:mode==='wrong-document'?'new':'doc',result:mode==='not-empty'?[]:{explicitNoResults:true}}}};
  const out=await close({tab,receipt:mode==='wrong-tab'?{...receipt,tabId:18}:receipt,site,enabled:mode!=='disabled',wasActivated:()=>activated,checkCurrent:()=>{if(mode==='cancelled')throw Error('cancelled')},chromeApi,collector});
  A.equal(out,mode==='valid');A.equal(removes,['valid','remove-failed'].includes(mode)?1:0);
 }
 return cases.length;
}
exerciseConfirmedEmptyClose(fs.readFileSync('resource/hub.js','utf8'),require('node:assert/strict')).then(n=>console.log('PASS opt-in owned confirmed-empty cleanup',n)).catch(e=>{console.error(e);process.exitCode=1});


async function exerciseRetryDurableFence(src,A,URLClass=URL){
 const start=src.indexOf('function aggregateRetryHistoryRecord('),end=src.indexOf('// Read-only projection of durable evidence',start);
 const taskId='bookmark-search-task-fence',query='tree',original={id:'a',targetRunId:'target-a',url:'https://example.com/search?q=tree',searchMode:'native'};
 const target={id:'a',state:'failed',count:0,searchMode:'native'};
 const record={id:taskId,taskId,searchTaskId:taskId,bookmarkSearch:true,value:query,status:'failed',bookmarkTargets:[{bookmarkId:'a',targetRunId:'target-a',host:'example.com',searchMode:'native',status:'failed'}]};
 const initial={searchHistory:[record],historyEnabled:true,resourceBookmarkSearchContext:{searchTaskId:taskId,query,targets:[]}};
 const modes=['valid','duplicate','alias','wrong-mode','foreign-target','permission-race','queue-race','rule-race','context-race','history-deleted','history-disabled','post-ack-unconfirmed'];
 for(const mode of modes){
  let stored=JSON.parse(JSON.stringify(initial)),network=0,requests=0,acks=0,notices=[];
  const run={taskId,query,plan:{searchTaskId:taskId,query,requestId:'request-a',targets:[original]},targets:[{...target}],bindings:new Map([['a',{action:{method:'GET'}}]]),outcomes:new Map(),historyStarted:true,historyUpdated:true};
  const changed=()=>{stored.searchHistory[0].bookmarkTargets[0].status='completed';};
  if(mode==='duplicate')stored.searchHistory.push(JSON.parse(JSON.stringify(record)));
  if(mode==='alias')stored.searchHistory.push({id:'other',taskId});
  if(mode==='wrong-mode')stored.searchHistory[0].bookmarkTargets[0].searchMode='google-site';
  if(mode==='foreign-target')stored.searchHistory[0].bookmarkTargets[0].targetRunId='foreign';
  const chrome={storage:{local:{get:async()=>JSON.parse(JSON.stringify(stored))}},permissions:{request:async()=>{requests++;if(mode==='permission-race')changed();return true}},runtime:{sendMessage:async()=>{acks++;stored.searchHistory[0].status='completed';if(mode!=='post-ack-unconfirmed')changed();if(mode==='context-race')stored.resourceBookmarkSearchContext={searchTaskId:'other',query,targets:[]};if(mode==='history-deleted')stored.searchHistory=[];if(mode==='history-disabled')stored.historyEnabled=false;return {updated:true}}}};
  const env={URL:URLClass,busy:false,aggregateStarting:false,pendingTask:null,loaded:true,aggregateRun:run,activeBookmarkSearch:{searchTaskId:'prior'},tree:[],rules:{a:{}},collectRules:{a:{}},collection:{searchTaskId:taskId},aggregateTargetRetryReason:()=>'',ResourceHub:{flatten:()=>[{id:'a',url:'https://example.com/'}]},makePlanForSelection:()=>[original],$:()=>({value:query}),crypto:{randomUUID:()=> 'attempt'},assertBase:async()=>{},chrome,updateAggregate:(_t,_id,state)=>{run.targets[0].state=state},JingSouNetworkAdmission:{run:async(_s,_l,_k,fn)=>{if(mode==='queue-race')changed();return fn()}},navigator:{locks:{}},ResourceAdaptive:{formalWorkflowForm:async()=>{if(mode==='rule-race')changed();return {method:'GET'}}},same:(a,b)=>JSON.stringify(a)===JSON.stringify(b),runFormalSearch:async()=>{network++;return {items:[{url:'https://example.com/a'},{url:'https://example.com/b'}]}},bookmarkCollectionHandoff:()=>({context:{searchTaskId:taskId,query},samples:{a:{id:7}}}),appendDiagnosticTransition:()=>{},renderAggregate:()=>{},status:s=>notices.push(s)};
  const api=new Function(...Object.keys(env),src.slice(start,end)+'\nreturn {retryAggregateTarget,active:()=>activeBookmarkSearch};')(...Object.values(env));
  await api.retryAggregateTarget(run,run.targets[0]);
  const blocked=['duplicate','alias','wrong-mode','foreign-target','permission-race','queue-race','rule-race'].includes(mode);
  A.equal(network,blocked?0:1);A.equal(acks,blocked?0:1);
  A.equal(api.active().searchTaskId,mode==='valid'?taskId:'prior');
  A.equal(run.targets[0].state,blocked?'failed':'verified');
 }
 return modes.length;
}
exerciseRetryDurableFence(fs.readFileSync('resource/hub.js','utf8'),require('node:assert/strict')).then(n=>console.log('PASS original retry durable admission and post-ack handoff',n)).catch(e=>{console.error(e);process.exitCode=1});


async function exercisePreviewTerminalState(src,A,URLClass=URL){
 const a=src.indexOf('async function readGoogleSitePreview('),b=src.indexOf('async function closeConfirmedEmptyGoogle(',a);
 const queryUrl='https://www.google.com/search?q=tree',site={url:'https://example.com/'};
 for(const mode of ['loading','unhydrated','unknown-empty','changed','denied','challenge','confirmed-empty','stable']){
  let reads=0;
  const env={URL:URLClass,ResourceBookmarkDispatch:{safeTargetUrl:x=>x},aggregateSiteRoute:(x,y)=>x===y,assertBase:async()=>{},extractGoogleSiteLinks:()=>{},chrome:{permissions:{contains:async()=>mode!=='denied'},tabs:{get:async()=>({id:7,url:mode==='changed'?'https://other.example/':queryUrl,status:mode==='loading'?'loading':'complete'})}},ResourceCollector:{executeBound:async()=>{reads++;if(mode==='challenge')throw Error('human verification');return {documentId:'doc',result:mode==='unhydrated'?{pending:true}:mode==='unknown-empty'?[]:mode==='confirmed-empty'?{explicitNoResults:true}:[{url:'https://example.com/a',title:'A'}]}}}};
  const api=new Function(...Object.keys(env),src.slice(a,b)+'\nreturn {readGoogleSitePreview,aggregatePreviewState};')(...Object.values(env));
  let p;try{p={items:await api.readGoogleSitePreview(7,{url:queryUrl},site,()=>{},{wait:async()=>{}})}}catch(e){p={error:e.message,errorCode:e.code}}
  A.equal(api.aggregatePreviewState(p),['loading','unhydrated','unknown-empty'].includes(mode)?'timeout':mode==='confirmed-empty'?'empty':mode==='stable'?'preview':'opened');
  if(['unhydrated','unknown-empty'].includes(mode))A.equal(reads,16);
 }
 const i=src.indexOf('function updateAggregate('),j=src.indexOf('function finishAggregate(',i),target={id:'a',state:'preview',count:1},run={taskId:'task',targets:[target],batches:new Map([['a',{items:[{}]}]])};
 const update=new Function('aggregateRun','appendDiagnosticTransition','renderAggregate',src.slice(i,j)+'\nreturn updateAggregate;')(run,()=>{},()=>{});
 update('task','a','timeout',null,'timeout');A.equal(target.state,'timeout');A.equal(target.count,0);A.equal(run.batches.size,0);
 return 13;
}
exercisePreviewTerminalState(fs.readFileSync('resource/hub.js','utf8'),require('node:assert/strict')).then(n=>console.log('PASS distinct directed preview terminal outcomes',n)).catch(e=>{console.error(e);process.exitCode=1});

// M151 historical finalization: execute current actual aggregate/search controllers together.
(()=>{
'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),D=require('../resource/bookmark-dispatch.js'),S=require('../resource/search-scope.js');
const hub=fs.readFileSync('resource/hub.js','utf8');
const cut=(a,b)=>{let i=hub.indexOf(a),j=hub.indexOf(b,i+1);A.ok(i>=0&&j>i,a);return hub.slice(i,j);};
const code=[cut('function bookmarkCollectionHandoff(','// A distinct, current-task result view.'),cut('async function openSearches(','$(\'open\').onclick'),cut('async function startAggregateSearch(','if($(\'startAggregateSearch\'))')].join('\n');
async function exercise(mode){
 const query='tree',task='bookmark-finalization-test-0001',selection='tree-selection';
 const rows=['a','b'].map(id=>({id,title:id,url:'https://'+id+'.example.com/search?q=tree',status:'ready',searchMode:'native'}));
 const searchTargets=new Set(rows.map(x=>x.id));let calls=[],messages=[],writes=[],lastStatus='',state={},savedContext;
 const chrome={permissions:{request:async()=>true},runtime:{sendMessage:async m=>{calls.push(m);if(m.type==='bookmarkSearchHistoryStart'){if(mode==='start-failed')return {ok:false,error:'failed'};if(mode==='start-unconfirmed')return null;if(mode==='history-disabled')return {ok:true,historyDisabled:true};return {ok:true,recorded:true};}if(m.type==='bookmarkSearchHistoryUpdate')return mode==='ack-missing'?null:{ok:true,updated:true};throw Error('Unexpected message '+m.type);}},storage:{local:{set:async v=>{writes.push(structuredClone(v));savedContext=structuredClone(v.resourceBookmarkSearchContext);},get:async()=>({resourceBookmarkSearchContext:mode==='context-readback-failed'?null:savedContext})}}};
 const env={same:(a,b)=>JSON.stringify(a)===JSON.stringify(b),chrome,ResourceBookmarkDispatch:D,ResourceSearchScope:S,URL,structuredClone,searchPlan:rows,searchTargets,searchPlanQuery:query,searchPlanSelection:selection,searchSelectionKey:()=>selection,crypto:{randomUUID:()=>task},confirm:()=>true,$:id=>id==='status'?{textContent:lastStatus}:{value:query,checked:false},status:m=>{messages.push(m);lastStatus=m;},navigator:{locks:{}},JingSouNetworkAdmission:{run:async(_s,_l,_name,run)=>{calls.push({type:'network'});return run();}},assertBase:async()=>{},ResourceAdaptive:{formalWorkflowForm:async()=>({method:'GET'})},rules:{a:{},b:{}},collectRules:{a:{},b:{}},runFormalSearch:async(row,_q,_action,opts)=>{calls.push({type:'formal',id:row.id,task:opts.searchTaskId,target:opts.targetRunId});if(mode==='partial'&&row.id==='b')throw Error('fixture failure');return {id:10,documentId:'document-'+row.id,url:row.url,searchTaskId:opts.searchTaskId,targetRunId:opts.targetRunId,items:[{url:'https://'+row.id+'.example.com/one'},{url:'https://'+row.id+'.example.com/two'}]};},syncDiagnosticRecovery:()=>{},renderAggregate:()=>{},aggregatePreviewState:()=>{throw Error('Unexpected fallback');},capture:(x)=>{state=x;},calls,messages,task,mode};
 const wrapper=`let busy=false,loaded=true,aggregateStarting=false,aggregateRun=null,activeBookmarkSearch=null,collection=null,pendingTask=null;
 function beginAggregate(plan){aggregateRun={taskId:plan.searchTaskId,plan,targets:plan.targets.map(t=>({...t,state:'pending'})),bindings:new Map(),batches:new Map(),cancelRequested:false};}
 function updateAggregate(id,target,state,items){const row=aggregateRun.targets.find(x=>x.id===target);row.state=state;if(items)aggregateRun.batches.set(target,{siteId:target,items});}
 function finishAggregate(id,message){messages.push(message);aggregateRun.message=message;}
 async function collectResources(_retry,options){calls.push({type:'collection',task:options.expectedTaskId});if(mode==='collection-save-failed')return;collection={searchTaskId:options.expectedTaskId,batches:[...aggregateRun.batches.values()]};}
 async function refreshAggregateEvidence(){calls.push({type:'readback'});}
 ${code}
 return async()=>{await startAggregateSearch();capture({activeBookmarkSearch,aggregateRun,collection,busy,aggregateStarting});};`;
 await new Function(...Object.keys(env),wrapper)(...Object.values(env))();
 return {calls,messages,writes,state};
}
(async()=>{for(const mode of ['complete','partial','ack-missing','history-disabled','start-failed','start-unconfirmed','context-readback-failed','collection-save-failed']){const x=await exercise(mode);const count=t=>x.calls.filter(y=>y.type===t).length;const formal=x.calls.filter(y=>y.type==='formal');const refuses=mode.startsWith('start-'),canCollect=['complete','partial','collection-save-failed'].includes(mode);A.equal(count('bookmarkSearchHistoryStart'),1,mode);A.equal(count('network'),refuses?0:2,mode);A.equal(count('formal'),refuses?0:2,mode);A.equal(count('bookmarkSearchHistoryUpdate'),refuses||mode==='history-disabled'?0:1,mode);A.equal(count('collection'),canCollect?1:0,mode);A.equal(Boolean(x.state.activeBookmarkSearch),canCollect,mode);A.equal(Boolean(x.state.collection),['complete','partial'].includes(mode),mode);A.equal(x.state.busy,false);A.equal(x.state.aggregateStarting,false);if(formal.length)A.ok(formal.every(y=>y.task==='bookmark-finalization-test-0001'&&y.target===JSON.stringify([y.task,'bookmark-target',y.id])));if(mode==='partial'){A.equal(x.calls.find(y=>y.type==='bookmarkSearchHistoryUpdate').status,'partial');A.equal(x.state.activeBookmarkSearch.targets.length,1);}if(mode==='history-disabled')A.deepEqual(x.writes[0].resourceBookmarkSearchContext,{searchTaskId:'bookmark-finalization-test-0001',targets:[],historyDisabled:true});if(mode==='collection-save-failed')A.ok(x.messages.some(m=>m.includes('正式采集尚未确认保存')));if(!canCollect)A.ok(!x.messages.some(m=>m.includes('正式采集已保存')));console.log('PASS',mode);}})().catch(e=>{console.error(e);process.exitCode=1;});
})();
