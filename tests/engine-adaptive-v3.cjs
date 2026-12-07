const A=require('node:assert/strict'),S=require('../adaptive-search-scheduler.js'),fs=require('node:fs');const now=10000000000,ids=['a','b','c'],opts={now,browserFamily:'Chrome'};let n=0;function t(name,fn){fn();n++;console.log('PASS',name)}
const success={version:'m01-health-v1',outcome:'success',failure:'none',code:'',count:3},congest={...success,outcome:'failed',failure:'navigation',code:'NETWORK_ERROR',count:0},block={...success,outcome:'blocked',failure:'blocked',code:'LOGIN_REQUIRED',count:0},partial={...success,outcome:'partial',failure:'collection',code:'PAGE_COLLECTION_FAILED'};
function row(engineId,i,obs=success,extra={}){return {id:engineId+'-'+i,taskId:'task-'+i,engineId,createdAt:now-i,stage:'MERGED',status:obs.outcome==='success'?'success':obs.outcome==='partial'?'partial':'failed',count:obs.count,browserFamily:'Chrome',searchStrategy:'adaptive-direct',healthObservation:obs,...extra}}
const healthy=ids.flatMap(id=>Array.from({length:4},(_,i)=>row(id,i))),evaluate=logs=>S.verifiedEvidence(logs,ids,opts);
t('empty and legacy evidence stay conservative',()=>{A.equal(evaluate([]).directLimit,2);A.equal(evaluate(healthy.map(x=>({...x,healthObservation:undefined}))).directLimit,2)});
t('three engines four distinct successes each',()=>A.equal(evaluate(healthy).directLimit,3));
for(const [key,value] of Object.entries({browserFamily:'Edge',searchStrategy:'upload-serial',stage:'RETRY',status:'failed',count:1,taskId:'',createdAt:now+1}))t('mismatched '+key+' cannot raise concurrency',()=>A.equal(evaluate(healthy.map(x=>({...x,[key]:value}))).directLimit,2));
t('unknown browser never mixes cohorts',()=>A.equal(S.verifiedEvidence(healthy,ids,{...opts,browserFamily:'unknown'}).directLimit,2));
t('partial never gives success credit',()=>{const logs=healthy.map((x,i)=>i===0?row('a',0,partial):x);A.equal(evaluate(logs).directLimit,2);A.equal(evaluate(logs).reports[0].positive,3)});
t('same task replay cannot multiply evidence',()=>{const logs=healthy.flatMap(x=>[x,x,x]);A.equal(evaluate(logs).reports[0].positive,4)});
t('conflicting task terminal is excluded',()=>{const logs=[...healthy,row('a',0,partial,{id:'conflict'})];A.equal(evaluate(logs).directLimit,2);A.equal(evaluate(logs).reports[0].positive,3)});
t('two navigation failures reduce concurrency',()=>A.equal(evaluate([...healthy,row('a',4,congest),row('a',5,congest)]).directLimit,1));
t('one blocked observation prevents increase but never excludes engine',()=>{const r=evaluate([...healthy,row('a',4,block)]);A.equal(r.directLimit,2);A.equal(S.order(ids.map(id=>({id})),r.reports).length,3)});
t('partial and blocked cannot override strict upload handoff',()=>A.equal(evaluate([row('a',0,partial),row('b',1,block)]).uploadLimit,1));
t('actual background uses verified historical evidence and partial neutral',()=>{const src=fs.readFileSync('background.js','utf8');A.match(src,/JingSouAdaptiveSearch\.verifiedEvidence\(diagnosticLogs/);A.match(src,/added>0&&engineStatuses\[engine\.id\]\.status!=="partial"\?"positive":"neutral"/);A.match(src,/uploadHandoffLimit:1/)});
console.log(n+'/'+n+' engine adaptive checks PASS (pure logic/source contract)');
