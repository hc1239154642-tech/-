'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const Collector=require('../resource/collector');
const source=process.argv[2]?execFileSync('git',['show',process.argv[2]+':resource/hub.js'],{encoding:'utf8'}):fs.readFileSync(require.resolve('../resource/hub.js'),'utf8');
const url='https://example.org/?q=book',item={title:'Book',url:'https://example.org/book'};
let n=0;
async function run(mode,scrolling=false){
 let doc='doc',actions=0,probes=0,diagnoses=0;
 const chrome={tabs:{get:async()=>({id:1,url,status:'complete'})},scripting:{executeScript:async o=>{
  const probe=o.func!==Collector.extract&&o.func!==Collector.extractScrolling&&o.func!==Collector.diagnose;
  if(probe){probes++;const id=mode==='missing'?undefined:doc;if(mode==='replaced-before'&&probes===1)doc='replacement';return [{frameId:0,documentId:id,result:url}];}
  // Real host rejects injection into an obsolete document.
  if(o.target.documentIds&&o.target.documentIds[0]!==doc)throw Error('document no longer exists');
  if(o.func===Collector.diagnose){diagnoses++;return [{frameId:0,documentId:doc,result:{cards:0,excluded:0,status:'unknown-empty'}}];}
  actions++;if(mode==='replaced-after')doc='replacement';
  return [{frameId:0,documentId:mode==='missing'?undefined:'doc',result:mode==='empty'?[]:[item]}];
 }}};
 const start=source.indexOf('async function readResultTab('),end=source.indexOf('async function pageTab(',start);
 const f=vm.runInNewContext('('+source.slice(start,end)+')',{chrome,ResourceCollector:Collector,ResourceHub:{safeUrl:()=>true},URL});
 let result,error;try{result=await f({id:1},url,{},scrolling);}catch(e){error=e;}
 return {result,error,actions,probes,diagnoses};
}
(async()=>{const scenarios=[
 ['valid read',async()=>{const r=await run('ok');A.equal(r.result?.length,1);A.equal(r.actions,1);A.ok(r.probes>=2)}],
 ['missing document before scroll',async()=>{const r=await run('missing',true);A.ok(r.error);A.equal(r.actions,0)}],
 ['replacement before scroll',async()=>{const r=await run('replaced-before',true);A.ok(r.error);A.equal(r.actions,0)}],
 ['replacement after read',async()=>{const r=await run('replaced-after');A.ok(r.error);A.equal(r.actions,1)}],
 ['empty result diagnosis bound',async()=>{const r=await run('empty');A.match(r.error.message,/没有可验证资源/);A.equal(r.diagnoses,1);A.equal(r.error.ruleHealth.status,'unknown-empty')}],
 ];let fails=0;for(const [name,fn] of scenarios){try{await fn();n++;console.log('PASS',name)}catch(e){fails++;console.log('FAIL',name,e.message)}}console.log(`${n}/${scenarios.length} hub shared document execution`);process.exitCode=fails?1:0;})();
