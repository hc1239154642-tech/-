'use strict';
const fs=require('node:fs');
async function exercise(src,coreSrc){
 const rows=[],eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify([a,b]))};
 const module={exports:{}};new Function("module","globalThis",coreSrc)(module,{});const core=module.exports;core.sha256Bytes=async()=>"a".repeat(64);
 const i=src.indexOf("async function commitFallbackVerification("),j=src.indexOf("function refreshDurableAudit()",i);if(i<0||j<=i)throw Error("source anchors");
 for(const mode of ["stable","stale-render-hash","stale-render-size","stale-render-task","deleted","keys-reordered","changed-during-read","legacy-stable","legacy-changed-during-read","cancel","raw-dimension-fallback"]){
  let statusNodes=[];
  try{
   const initial={id:11,taskId:"T",resultId:"R",status:"completed",fileExists:true,diskCheckedAt:1,bytesReceived:512,totalBytes:512,reportedMime:"image/png",verifiedOriginalWidth:2000,verifiedOriginalHeight:1000,previewWidth:400,previewHeight:200,quality:"verified-original",verifiedOriginalSha256:"a".repeat(64),photoEvidenceId:"photo-a"};
   if(mode==="raw-dimension-fallback"){initial.verifiedOriginalWidth=0;initial.verifiedOriginalHeight=0;initial.expectedWidth=3000;initial.expectedHeight=2000;}
   let audit={11:{...initial}},stored={...initial},checks={},writes=[],decoded=0,closed=0,files=[];
   const canonical=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==="object"&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
   const nodes={},make=(tag,text,cls)=>{const x={tag,textContent:text??"",children:[],value:"",append(...a){this.children.push(...a);if(tag==="select"&&!this.value)this.value=a[0]?.value;},replaceChildren(){this.children=[];},addEventListener(k,fn){this[k]=fn;}};if(tag==="input")files.push(x);if(tag==="span")statusNodes.push(x);return x;};
   const root={};const ledger={withLock:async f=>f(),putCheck:async(check,expected)=>{if(canonical(stored)!==canonical(expected))throw Error("stale");writes.push(check);}};
   if(!mode.startsWith("legacy"))root.JingSouDownloadLedger=ledger;
   const env={core,audit,checks,filter:"all",page:0,PAGE_SIZE:40,durableReady:true,navigator:{locks:{request:async(_name,fn)=>fn()}},globalThis:root,JingSouDownloadLedger:ledger,$:id=>nodes[id]??(nodes[id]=make("div")),el:make,refreshDurableAudit:async()=>true,
    createImageBitmap:async()=>{decoded++;if(mode.includes("changed-during-read"))stored={...stored,photoEvidenceId:"photo-b"};return {width:2000,height:1000,close(){closed++;}};},
    confirm:()=>mode!=="cancel",chrome:{downloads:{search:async({id})=>[{id,state:"complete",exists:true,filename:"/downloads/image.png",bytesReceived:512,totalBytes:512}]},storage:{local:{get:async()=>({downloadAudit:{11:stored}}),set:async v=>writes.push(v.downloadQualityChecks[11])}}}};
   const render=new Function(...Object.keys(env),src.slice(i,j)+"\nreturn render;")(...Object.values(env));render();const input=files[0];if(!input)throw Error("missing file picker");
   if(mode==="stale-render-hash")audit[11]=stored={...initial,verifiedOriginalSha256:"b".repeat(64)};
   if(mode==="stale-render-size")audit[11]=stored={...initial,bytesReceived:513,totalBytes:513};
   if(mode==="stale-render-task")audit[11]=stored={...initial,taskId:"U",resultId:"other"};
   if(mode==="deleted"){delete audit[11];stored=null;}
   if(mode==="keys-reordered")audit[11]=stored=Object.fromEntries(Object.entries(initial).reverse());
   input.files=[{name:"image.png",type:"image/png",size:512,slice:()=>({arrayBuffer:async()=>Uint8Array.of(137,80,78,71,13,10,26,10).buffer}),arrayBuffer:async()=>new Uint8Array(512).buffer}];
   await input.change();
   const success=["stable","keys-reordered","legacy-stable","raw-dimension-fallback"].includes(mode);
   eq(writes.length,success?1:0);
   if(success)eq(writes[0].status,mode==="raw-dimension-fallback"?"verification-inconclusive":"verified-pass");
   if(mode.startsWith("stale-render")||mode==="deleted")eq(decoded,0);
   eq(closed,decoded);
   rows.push({name:mode,pass:true});
  }catch(e){rows.push({name:mode,pass:false,error:String(e.message||e)+(mode==="legacy-stable"?" | "+(statusNodes[0]?.textContent||""):"")})}
 }
 return rows;
}
exercise(fs.readFileSync('quality-manager.js','utf8'),fs.readFileSync('quality-core.js','utf8')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
