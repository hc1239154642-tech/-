'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
async function exercise(p,A,URL){
 const a=p.indexOf('async function submitSearch('),b=p.indexOf('function localUploadEngine(',a);if(a<0||b<=a)throw Error('source anchor');
 const rows=[],t=async(name,fn)=>{try{await fn();rows.push({name,pass:true})}catch(e){rows.push({name,pass:false,error:String(e.message||e)})}};
 const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
 for(const mode of ['stable-keyword','stable-reverse','stable-url','switch-tab','edit-query','change-engine','change-reference','change-guide','edit-url','permission-change','remote-read-change','local-prepare-change','clipboard-change'])await t(mode,async()=>{
  const reverse=['stable-reverse','stable-url','edit-url','permission-change','remote-read-change','local-prepare-change','clipboard-change'].includes(mode),url=['stable-url','edit-url','permission-change','remote-read-change'].includes(mode);
  const state={tab:reverse?'reverse':'keyword',imageInputRevision:1,keywordRecognitionVersion:0,keywordReferenceSource:'',keywordSiteCategory:'all',guideSignature:'',guidePlan:null,dataUrl:'data:image/png;base64,AA==',batchFiles:[]};
  const nodes={'#imageUrl':{value:url?'https://img.test/a.png':''},'#keyword':{value:'garden'},'#dualAiKeywords':{value:''},'#dualRequireBoth':{checked:false},'#preview':{}},messages=[],status=[];
  let engines=[{id:'bing',category:reverse?'reverse':'keyword',mode:reverse?'assist':'keyword'}];
  const settings=deferred(),permission=deferred(),remote=deferred(),prepare=deferred(),clipboard=deferred(),$=k=>nodes[k];
  const env={state,$,URL,currentSearchEngines:()=>engines,setStatus:s=>status.push(s),isCustomReverseEngine:()=>false,localUploadEngine:x=>x,prepareLocalUpload:()=>prepare.promise,copyImageToClipboard:()=>clipboard.promise,JingSouDualSearch:{splitManual:q=>[q]},chrome:{permissions:{request:()=>permission.promise},storage:{local:{get:()=>settings.promise}},runtime:{sendMessage:async m=>{messages.push(m);if(m.type==='prepareSelectedImageForUpload')return remote.promise;return {ok:true,engines:1,count:2};}}}};
  const run=new Function(...Object.keys(env),p.slice(a,b)+'\nreturn submitSearch;')(...Object.values(env));
  const change=()=>{
    if(mode==='switch-tab')state.tab='reverse';
    if(mode==='edit-query')nodes['#keyword'].value='new';
    if(mode==='change-engine')engines=[{id:'other',category:'keyword'}];
    if(mode==='change-reference'){state.keywordReferenceSource='new';state.keywordRecognitionVersion++;}
    if(mode==='change-guide')state.guideSignature='new';
    if(mode==='edit-url'||mode==='permission-change'||mode==='remote-read-change')nodes['#imageUrl'].value='https://img.test/b.png';
    if(mode==='local-prepare-change'||mode==='clipboard-change')state.imageInputRevision++;
  };
  const active=run();let error;active.catch(e=>error=e);
  if(mode==='permission-change')change();permission.resolve(true);for(let i=0;i<4;i++)await Promise.resolve();
  if(mode==='remote-read-change')change();remote.resolve({ok:true,dataUrl:'data:image/png;base64,AA=='});for(let i=0;i<4;i++)await Promise.resolve();
  if(mode==='local-prepare-change')change();prepare.resolve({dataUrl:'data:image/png;base64,AA=='});for(let i=0;i<4;i++)await Promise.resolve();
  if(mode==='clipboard-change')change();clipboard.resolve();for(let i=0;i<4;i++)await Promise.resolve();
  if(!['permission-change','remote-read-change','local-prepare-change','clipboard-change'].includes(mode))change();settings.resolve({});try{await active}catch(e){error=e}
  const stable=mode.startsWith('stable-');A.equal(messages.filter(m=>m.type==='liveCollectSearches').length,stable?1:0);A.equal(Boolean(error),!stable);
  if(stable)A.equal(messages.at(-1).value,mode==='stable-keyword'?'garden':mode==='stable-url'?'https://img.test/a.png':'data:image/png;base64,AA==');
 });
 return rows;
}
exercise(fs.readFileSync('popup.js','utf8'),A,URL).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
