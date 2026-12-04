'use strict';
const fs=require('node:fs'),path=require('node:path');
async function exercise(src){
 const results=[],test=async(name,fn)=>{try{await fn();results.push({name,pass:true})}catch(e){results.push({name,pass:false,error:String(e.message||e)})}},ok=(x,m)=>{if(!x)throw Error(m||"assertion failed")},eq=(a,b)=>ok(a===b,JSON.stringify([a,b]));
 const start=src.indexOf("   execute:async target=>{",src.indexOf("async function openSearches(")),end=src.indexOf("\n   }\n  });",start);ok(start>=0&&end>start);
 const callback=src.slice(start,end)+"\n   }";
 for(const mode of ["fallback-normal","fallback-stale-base","native-normal","native-stale-base","native-stale-rule","native-stale-execute"])await test(mode,async()=>{
  const native=mode.startsWith("native"),target={id:"a",targetRunId:"T-a",searchMode:native?"native":"google-site",url:"https://example.com/search"},row={...target},dispatch={searchTaskId:"T"},calls={open:0,formal:0,rule:0,sideEffect:0};let current=true;
  const env={isCurrent:()=>current,assertBase:async()=>{if(mode.includes("stale-base"))current=false},rows:[row],dispatch,query:"garden",recover:false,rules:{a:{}},collectRules:{a:{}},chrome:{storage:{local:{}},tabs:{create:async()=>{calls.open++;return {id:12}}}},ResourceAdaptive:{formalWorkflowForm:async()=>{calls.rule++;if(mode==="native-stale-rule")current=false;return {method:"GET"}}},runFormalSearch:async(_row,_q,_a,opts)=>{calls.formal++;if(mode==="native-stale-execute")current=false;if(opts.checkInputs)opts.checkInputs();calls.sideEffect++;return {id:12}}};
  const run=new Function(...Object.keys(env),"return ({"+callback+"}).execute;")(...Object.values(env));let err;try{await run(target)}catch(e){err=e}
  const stale=mode.includes("stale");eq(Boolean(err),stale);eq(calls.open,mode==="fallback-normal"?1:0);eq(calls.sideEffect,mode==="native-normal"?1:0);if(mode.includes("stale-base"))eq(calls.rule,0);if(mode==="native-stale-rule")eq(calls.formal,0);
 });
 const a=src.indexOf(" const verifyFresh=async()=>{",src.indexOf("async function runFormalSearch(")),b=src.indexOf("\n const execute=async()=>{",a);ok(a>=0&&b>a);
 for(const mode of ["normal","selection-changed","existing-tab"])await test("formal pre-open "+mode,async()=>{let current=true,failed=false;const row={url:"https://example.com/search"},env={row,check:async()=>true,checkInputs:()=>{if(!current)throw Error("stale")},chrome:{tabs:{query:async()=>{if(mode==="selection-changed")current=false;return mode==="existing-tab"?[{url:row.url}]:[]}}}};const run=new Function(...Object.keys(env),src.slice(a,b)+"\nreturn verifyFresh;")(...Object.values(env));try{await run()}catch{failed=true}eq(failed,mode!=="normal")});
 return results;
}
exercise(fs.readFileSync(path.join(__dirname,'..','resource/hub.js'),'utf8')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');if(rows.some(r=>!r.pass))process.exitCode=1}).catch(e=>{console.error(e);process.exitCode=1});
