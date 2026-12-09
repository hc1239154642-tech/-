'use strict';
const fs=require('node:fs');
async function exercise(src){
 const rows=[],eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify([a,b]))};
 const start=src.indexOf("function removeSearchHistory("),end=src.indexOf("let diagnosticQueue",start);if(start<0||end<start)throw Error("source anchors");
 for(const mode of ["selected","date-style","all","none","undefined","corrupt","write-lost","sibling-lost","changed-survivor","reordered-keys","write-error","readback-error"]){
  try{
   const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
   let value=[{id:"a",createdAt:1,nested:{x:1,y:2}},{id:"b",createdAt:2,nested:{x:3,y:4}},{taskId:"c",createdAt:3}];
   if(mode==="undefined")value=undefined;
   if(mode==="corrupt")value={records:value};
   let writes=0,reads=0;
   const env={mutateSearchHistory:fn=>fn(),chrome:{storage:{local:{get:async()=>{reads++;if(mode==="readback-error"&&reads===2)throw Error("read failed");return {searchHistory:clone(value)};},set:async o=>{writes++;if(mode==="write-error")throw Error("write failed");if(mode==="write-lost")return;value=clone(o.searchHistory);if(mode==="sibling-lost")value.pop();if(mode==="changed-survivor")value[0].createdAt=9;if(mode==="reordered-keys")value=value.map(x=>Object.fromEntries(Object.entries(x).reverse()));}}}}};
   const fn=new Function(...Object.keys(env),src.slice(start,end)+"\nreturn removeSearchHistory;")(...Object.values(env));
   const ids=mode==="all"?["a","b","c"]:mode==="date-style"?["b","c"]:["none","undefined"].includes(mode)?["z"]:["a"];
   let result,error=false;try{result=await fn(ids);}catch(e){error=true;}
   const shouldFail=["corrupt","write-lost","sibling-lost","changed-survivor","write-error","readback-error"].includes(mode);
   eq(error,shouldFail);
   if(!error){eq(result,mode==="all"?3:mode==="date-style"?2:["none","undefined"].includes(mode)?0:1);if(Array.isArray(value))eq(value.map(x=>x.id||x.taskId),mode==="all"?[]:mode==="date-style"?["a"]:mode==="none"?["a","b","c"]:["b","c"]);}
   if(["none","undefined","corrupt"].includes(mode))eq(writes,0);
   rows.push({name:mode,pass:true});
  }catch(e){rows.push({name:mode,pass:false,error:String(e.message||e)})}
 }
 return rows;
}
exercise(fs.readFileSync('background.js','utf8')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});


function exercisePopupHistorySelection(src,S,A){
 const i=src.indexOf('function historySelectionChange('),j=src.indexOf('function applyHistorySelectionAction(',i);
 const change=new Function(src.slice(i,j)+'\nreturn historySelectionChange;')();
 const rows=['a','b','c','d'],old=new Set(['hidden']);
 const one=change(old,rows,null,'b',true,false,S);A.deepEqual([...one.selected],['hidden','b']);A.equal(one.anchorId,'b');
 const range=change(one.selected,rows,one.anchorId,'d',true,true,S);A.deepEqual([...range.selected],['hidden','b','c','d']);
 const filtered=change(range.selected,['a','d'],'b','a',true,true,S);A.equal(filtered.anchorId,'a');A.ok(filtered.selected.has('hidden')&&filtered.selected.has('c'));
 const unchecked=change(filtered.selected,['a','d'],'a','d',false,false,S);A.ok(!unchecked.selected.has('d')&&unchecked.selected.has('hidden'));
 const foreign=change(old,rows,null,'outside',true,true,S);A.deepEqual([...foreign.selected],['hidden']);A.deepEqual([...old],['hidden']);
 return 8;
}
console.log('PASS popup history shared stable selection',exercisePopupHistorySelection(fs.readFileSync('popup.js','utf8'),require('../gallery-selection.js'),require('node:assert/strict')));
