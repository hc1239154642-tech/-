'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
async function exercise(P,B,A){
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);if(i<0||j<=i)throw Error('anchor '+a);return s.slice(i,j)};
 const compile=(s,n,env)=>new Function(...Object.keys(env),s+'\nreturn '+n+';')(...Object.values(env));
 const results=[];async function test(name,fn){try{await fn();results.push({name,pass:true})}catch(e){results.push({name,pass:false,error:String(e.message||e)})}}
 const defer=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
 const clone=x=>JSON.parse(JSON.stringify(x));
 for(const mode of ['normal','lost','wrong-kind','wrong-generation','wrong-engine','wrong-order','tab-no-id','tab-throw','empty'])await test('keyword batch '+mode,async()=>{
  let disk=null,tabs=0,runs=0,history=0;const E=[{id:'bing',category:'keyword'}];
  const env={recoveryStartup:Promise.resolve(),filterNewSearchEngines:async e=>e,crypto:{randomUUID:()=> 'batch'},saveBatchTask:async t=>{disk=clone(t);if(mode==='lost')disk.results[1].sourceImage='wrong';if(mode==='wrong-kind')disk.kind='image';if(mode==='wrong-generation')disk.createdAt++;if(mode==='wrong-engine')disk.engines=[];if(mode==='wrong-order')disk.results.reverse()},JingsouTaskDB:{get:async()=>disk},saveSearchHistory:async()=>{history++},chrome:{runtime:{getURL:p=>'extension://id/'+p},tabs:{create:async()=>{tabs++;if(mode==='tab-throw')throw Error('tab');return mode==='tab-no-id'?{}:{id:1}}}},mutateBatchTask:async(_id,f)=>f(disk),processBatchTask:async()=>{runs++},console:{error(){}}};
  const fn=compile(cut(B,'async function batchKeywordSearch(','// Serialize each read/modify/write'),'batchKeywordSearch',env);
  let r,err;try{r=await fn(E,mode==='empty'?[]:['oak','garden'])}catch(e){err=e;}
  if(mode==='normal'){A.equal(!!err,false);A.equal(r.keywords,2);A.equal(runs,1);A.equal(history,1);A.equal(disk.results[1].sourceImage,'garden');}
  else{A.ok(err);A.equal(runs,0);if(mode.startsWith('tab-')){A.equal(disk.status,'paused');A.equal(tabs,1)}else{A.equal(tabs,0);A.equal(history,0)}}
 });
 for(const mode of ['normal','stale-reply','stale-prepare','failed','error','busy'])await test('screenshot '+mode,async()=>{
  const state={imageInputRevision:0,loadingImage:false},button={disabled:mode==='busy'},calls=[],status={text:''},response=defer(),prepared=defer();let requests=0,prepares=0;
  const env={state,$:()=>button,setStatus:x=>status.text=x,chrome:{runtime:{sendMessage:()=>{requests++;return response.promise}}},prepareLocalUpload:()=>{prepares++;return prepared.promise},setPreview:(...args)=>{calls.push(args);state.imageInputRevision++;state.loadingImage=false;}};
  const fn=compile(cut(P,'async function captureVisible()','async function startAreaCapture('),'captureVisible',env);const run=fn();if(mode==='stale-reply'){state.imageInputRevision++;status.text='new';}
  if(mode==='error')response.reject(Error('capture'));else response.resolve({ok:mode!=='failed',dataUrl:'original',error:'capture failed'});
  await Promise.resolve();await Promise.resolve();
  if(mode==='stale-prepare'){state.imageInputRevision++;status.text='new';}
  prepared.resolve({dataUrl:'prepared'});await run;
  A.equal(requests,mode==='busy'?0:1);A.equal(prepares,['normal','stale-prepare'].includes(mode)?1:0);
  A.equal(calls.length,mode==='normal'?1:0);
  if(mode==='normal'){A.equal(calls[0][0],'prepared');A.equal(calls[0][2].originalDataUrl,'original');A.equal(state.loadingImage,false)}
  if(mode.startsWith('stale'))A.equal(status.text,'new');
  if(['failed','error'].includes(mode))A.equal(state.loadingImage,false);
 });
 for(const mode of ['stable','obsolete-file-read'])await test('file preprocessing '+mode,async()=>{
  const state={imageInputRevision:0,loadingImage:false,batchFiles:[]},status={text:''},nodes={},read=defer();let prep=0,preview=0;
  const $=id=>nodes[id]??(nodes[id]={disabled:false,replaceChildren(){}});
  class Reader{readAsDataURL(){read.promise.then(v=>{this.result=v;this.onload()})}}
  const env={state,$,setStatus:x=>status.text=x,FileReader:Reader,prepareLocalUpload:async()=>{prep++;return {dataUrl:'prepared'}},Option:class{},setPreview:()=>{preview++}};
  const fn=compile(cut(P,'async function loadFiles(','function selectRotationBatch('),'loadFiles',env);const run=fn([{size:123,name:'a.png'}]);
  if(mode==='obsolete-file-read'){state.imageInputRevision++;status.text='new';}
  read.resolve('data:image/png;base64,AA==');await run;
  A.equal(prep,mode==='stable'?1:0);A.equal(preview,mode==='stable'?1:0);if(mode==='obsolete-file-read')A.equal(status.text,'new');
 });
 return results;
}
exercise(fs.readFileSync('popup.js','utf8'),fs.readFileSync('background.js','utf8'),A).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
