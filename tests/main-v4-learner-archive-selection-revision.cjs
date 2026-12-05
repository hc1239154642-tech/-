'use strict';
const fs=require('node:fs');
async function exercise(src){
 const rows=[],eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify([a,b]))};
 const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);if(i<0||j<=i)throw Error(a);return src.slice(i,j)};
 const code=cut(" const archiveRows="," $('useActionChainDraft').onclick=")+"\nreturn {archiveList,selectedArchives,getResult:()=>actionChainResult};";
 for(const mode of ["stable-delete","selection-during-read","revision-before-delete","missing-before-delete","stable-restore","revision-during-permission","selection-during-permission","target-during-permission","navigation-during-permission","permission-revoked","cancel-confirm","inference-failure","stable-join","revision-before-join"]){
  try{
   const site="https://example.test",initial={id:7,url:site+"/results",origin:site},clone=x=>JSON.parse(JSON.stringify(x));
   let saved=[{id:"a",revision:1,at:1,trace:{site,state:"stopped"},markerReview:[],sourceReference:{resultId:"a"}},{id:"b",revision:1,at:2,trace:{site,state:"stopped"},markerReview:[],sourceReference:{resultId:"b"}}],live={...initial},reads=0,perms=0,deleted=[],shown=0,joined=0,status="";
   const nodes={},list={options:[],selectedOptions:[],replaceChildren(){this.options=[];this.selectedOptions=[];},append(o){this.options.push(o);}},$=id=>id==="actionArchiveList"?list:nodes[id]??(nodes[id]={});
   const select=(...ids)=>{list.selectedOptions=list.options.filter(o=>ids.includes(o.value));};
   const changeRevision=()=>{saved[0]={...saved[0],revision:2,sourceReference:{resultId:"replacement"}};};
   const env={$,
    document:{createElement:()=>({dataset:{},click(){}})},URL:{createObjectURL:()=>"blob:test",revokeObjectURL(){}},Blob:class{},setTimeout(){},JingSouExportNames:{filename:()=>"review.json"},
    chrome:{storage:{local:{get:async k=>{reads++;if(reads===2&&mode==="selection-during-read")select("b");return {[k]:clone(saved)};}}},permissions:{contains:async()=>{perms++;if(perms===1){if(mode==="revision-during-permission")changeRevision();if(mode==="selection-during-permission")select("b");if(mode==="target-during-permission")live={...initial,id:8,url:site+"/other"};if(mode==="navigation-during-permission")live={...initial,url:site+"/other"};}return !(mode==="permission-revoked"&&perms>=2);}},tabs:{get:async()=>live},runtime:{getManifest:()=>({version:"1"})}},
    ResourceAdaptive:{ACTION_ARCHIVE_KEY:"archive",actionArchiveRows:x=>x,deleteActionArchive:async(_s,_l,id,revision)=>{deleted.push([id,revision]);saved=saved.filter(x=>x.id!==id);},restoreActionArchive:r=>({...r.trace,state:"recovered",deployable:false,liveVerified:false}),inferActionChain:()=>{if(mode==="inference-failure")throw Error("invalid inference");return {deployable:false};},joinActionArchives:rs=>{joined++;return {ids:rs.map(r=>r.id)};}},
    navigator:{locks:{}},safe:t=>t,confirm:()=>mode!=="cancel-confirm",run:async fn=>{try{await fn()}catch(e){status=e.message;}},showChain:()=>shown++,renderActionChainReview(){},assertManualCandidateAutomationAllowed(){}};
   const api=new Function(...Object.keys(env),"let target="+JSON.stringify(initial)+",stoppedContext={},actionChainResult={old:true};\n"+code)(...Object.values(env));
   await api.archiveList();select(...(mode.endsWith("join")?["a","b"]:["a"]));
   if(mode==="revision-before-delete"||mode==="revision-before-join")changeRevision();
   if(mode==="missing-before-delete")saved.shift();
   if(mode.endsWith("join"))await nodes.joinActionArchives.onclick();
   else if(mode.endsWith("delete")||mode==="selection-during-read")await nodes.deleteActionArchive.onclick();
   else await nodes.restoreActionArchive.onclick();
   const okDelete=mode==="stable-delete",okRestore=mode==="stable-restore",okJoin=mode==="stable-join";
   eq(deleted,okDelete?[["a",1]]:[]);eq(shown,okRestore?1:0);eq(joined,okJoin?1:0);
   if(okRestore){eq(api.getResult().sourceReference.resultId,"a");eq(api.getResult().trace.deployable,false);}
   else eq(api.getResult(),{old:true});
   rows.push({name:mode,pass:true});
  }catch(e){rows.push({name:mode,pass:false,error:String(e.message||e)})}
 }
 return rows;
}
exercise(fs.readFileSync('resource/learner.js','utf8')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
