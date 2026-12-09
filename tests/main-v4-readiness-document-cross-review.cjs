'use strict';
const fs=require('node:fs'),path=require('node:path');
async function exercise(src){
 const results=[],test=async(n,f)=>{try{await f();results.push({name:n,pass:true})}catch(e){results.push({name:n,pass:false,error:String(e.message||e)})}},ok=(x,m)=>{if(!x)throw Error(m||"assertion")},eq=(a,b)=>ok(JSON.stringify(a)===JSON.stringify(b),JSON.stringify([a,b]));
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);ok(i>=0&&j>i);return s.slice(i,j)};
 const helper=cut(src,"async function readBoundReadinessImages(","async function waitForVisualSearchResults("),visual=cut(src,"async function waitForVisualSearchResults(","\nasync function "),route=cut(src,"async function waitForRecognizedResultRoute(","\nasync function ");
 for(const mode of ["sogou-stable","sogou-document-replaced","sogou-probe-empty","sogou-rejected","route-transient","route-context-changed","route-loading"])await test(mode,async()=>{
  let now=0,doc="d1",collect=0,probe=0;const url="https://example.com/result",engine={id:mode.startsWith("sogou")?"sogou-visual":"lenso",name:"engine"},tab={url,status:mode==="route-loading"?"loading":"complete"};
  const session={current:async()=>url,capture:async(u,expected)=>{if(expected&&expected!==doc)throw Error("RESULT_CONTEXT_CHANGED");return {url:u,documentId:doc}},accept:async x=>x,assertPublish:async()=>{}};
  const env={Date:{now:()=>now},setTimeout:f=>{now+=1200;f()},requireCollectorTab:async()=>tab,JingSouResultReadiness:{resultRoute:()=>true},executePageScript:async()=>{probe++;if(mode==="sogou-document-replaced")doc="d2";return [{result:mode==="sogou-probe-empty"?null:{sogouSiteError:mode==="sogou-rejected"}}]},executeReadAfterNavigation:async()=>[{result:{ready:true}}],inspectVisualSearchResults:()=>{},chrome:{scripting:{executeScript:async()=>[]}},collectImagesFromTab:async()=>{collect++;if(mode==="route-transient"&&collect===1)throw Error("temporary parser failure");if(mode==="route-context-changed")throw Error("RESULT_CONTEXT_CHANGED");return [{url:"https://example.com/image.jpg"}]},JingSouResultConfirmation:{validImage:()=>true,check:({images})=>({confirmed:images.length>0,count:images.length})}};
  const fn=new Function(...Object.keys(env),helper+visual+route+"\nreturn {waitForVisualSearchResults,waitForRecognizedResultRoute};")(...Object.values(env));let r,e;try{r=mode.startsWith("sogou")?await fn.waitForVisualSearchResults(1,engine,3600,"https://example.com",session):await fn.waitForRecognizedResultRoute(1,engine,3600,session)}catch(err){e=err}
  if(["sogou-stable","route-transient"].includes(mode)){ok(r?.images?.length===1);eq(collect,mode==="route-transient"?2:1)}else{ok(e,"must reject");if(mode!=="route-context-changed")eq(collect,0)}
 });
 return results;
}
exercise(fs.readFileSync(path.join(__dirname,'..','background.js'),'utf8')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');if(rows.some(r=>!r.pass))process.exitCode=1}).catch(e=>{console.error(e);process.exitCode=1});
