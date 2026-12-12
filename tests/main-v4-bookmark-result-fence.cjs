'use strict';
const A=require('node:assert/strict');
const Dispatch=require('../resource/bookmark-dispatch.js');
const Catalog=require('../resource/catalog.js');
const rows=[{id:'native-a',title:'A',url:'https://a.example/search?q=tree',status:'ready',searchMode:'native'},{id:'native-b',title:'B',url:'https://b.example/search?q=tree',status:'ready',searchMode:'native'}];
const plan=Dispatch.build(rows,'tree','selected-a-b','main-v4-bookmark-task-0001',1000);
const receipt=t=>({dispatchStatus:'verified',searchTaskId:plan.searchTaskId,targetRunId:t.targetRunId,searchMode:'native',sample:{id:11,url:t.url,documentId:'doc-'+t.id,searchTaskId:plan.searchTaskId,targetRunId:t.targetRunId,items:[{url:new URL('/one',t.url).href},{url:new URL('/two',t.url).href}]}});
async function run(change){return Dispatch.dispatch(plan,{admit:(_t,go)=>go(),execute:async t=>{const value=receipt(t);return t.id==='native-a'?change(value):value;}});}
(async()=>{
 const failures=[];
 for(const [name,patch] of [
  ['cross-site result',{url:'https://b.example/search?q=tree'}],
  ['same-site wrong path',{url:'https://a.example/other?q=tree'}],
  ['same-site wrong keyword',{url:'https://a.example/search?q=other'}],
  ['fragment mismatch',{url:'https://a.example/search?q=tree#other'}],
  ['duplicate result URL',{items:[{url:'https://a.example/one'},{url:'https://a.example/one'}]}],
  ['missing item URL',{items:[{url:'https://a.example/one'},{}]}],
  ['unsafe item URL',{items:[{url:'https://a.example/one'},{url:'javascript:alert(1)'}]}],
 ]){
  try{const out=await run(v=>({...v,sample:{...v.sample,...patch}}));A.equal(out.failed,1);A.equal(out.completed,1);A.equal(out.results[0].status,'failed');A.equal(out.results[1].status,'completed');A.equal(Object.hasOwn(out.results[0],'value'),false);console.log('PASS reject',name);}catch(e){failures.push(name);console.error('FAIL',name,e.message);}
 }
 const good=await run(v=>v);A.equal(good.completed,2);A.equal(good.failed,0);
 // The collection boundary also receives recovered/persisted receipts; it must
 // independently enforce the same safe distinct evidence as live dispatch.
 const t=plan.targets[0],row={...t,searchTaskId:plan.searchTaskId,pages:[t.url]},sample=receipt(t).sample;
 for(const [label,items] of [
  ['duplicate',[sample.items[0],sample.items[0]]],
  ['missing URL',[sample.items[0],{}]],
  ['private address',[sample.items[0],{url:'https://127.0.0.1/secret'}]],
  ['unsafe scheme',[sample.items[0],{url:'javascript:alert(1)'}]],
  ['sparse',Array(2)],
  ['noncanonical',[sample.items[0],{url:'https://a.example'}]]
 ]){try{A.throws(()=>Catalog.assertBookmarkSample(row,{...sample,items}),/身份或文档不匹配/);console.log('PASS collection rejects',label);}catch(e){failures.push('collection '+label);console.error('FAIL collection',label,e.message);}}

 for(const item of good.results){const target=plan.targets.find(t=>t.id===item.id);A.equal(Catalog.assertBookmarkSample({...target,searchTaskId:plan.searchTaskId,pages:[target.url]},item.value.sample),true);}
 console.log('PASS two valid independent targets enter collection with the same document URLs');
 A.equal(failures.length,0,failures.join('; '));
 console.log('PASS 14 bookmark result and isolation cases');
})().catch(e=>{console.error(e);process.exitCode=1;});
