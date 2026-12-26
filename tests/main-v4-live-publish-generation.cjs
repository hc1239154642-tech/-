'use strict';
const fs=require('node:fs');
async function exercise(src){
 const rows=[],eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify([a,b]))};
 const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);if(i<0||j<=i)throw Error(a);return src.slice(i,j)};
 const sanitizerStart=src.indexOf('function sanitizeGallerySourceProvenance('),sanitizerEnd=src.indexOf('\nfunction ',sanitizerStart+1),sanitizer=src.slice(sanitizerStart,sanitizerEnd);
 const code=[sanitizer,"function isGalleryRetryGeneration(value){\n return (typeof value===\"number\"&&Number.isSafeInteger(value))||\n  (typeof value===\"string\"&&value.trim()!==\"\"&&Number.isSafeInteger(Number(value)));\n}\nfunction galleryRetryGeneration(snapshot,requested){\n if(!snapshot?.taskId)throw Error(\"GALLERY_TASK_NOT_FOUND\");\n if(!isGalleryRetryGeneration(snapshot.createdAt))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n const generation=Number(snapshot.createdAt);\n if(requested!==null&&requested!==undefined){\n  if(!isGalleryRetryGeneration(requested))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n  if(Number(requested)!==generation)throw Error(\"SEARCH_TASK_CHANGED\");\n }\n return generation;\n}\nfunction galleryGenerationMatches(row,taskId,generation){\n return row?.taskId===taskId&&isGalleryRetryGeneration(row.createdAt)&&\n  isGalleryRetryGeneration(generation)&&Number(row.createdAt)===Number(generation);\n}","let livePublishQueue=Promise.resolve(),galleryWriteQueue=Promise.resolve();",cut("async function readGalleryTask(","let galleryWriteQueue"),cut("function writeGalleryTask(","function rollbackPendingGallery("),cut("async function publishLiveResults(","// Explicit recovery:"),"return {publishLiveResults,writeGalleryTask};"].join("\n");
 for(const mode of ["stable","legacy","changed-before-read","removed-before-read","closed-before-read","changed-in-lock","removed-in-lock","closed-in-lock","other-active"]) {
  try{
   const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
   const base={taskId:"T",createdAt:mode==="legacy"?undefined:1,engineTabs:{},images:[],engineStatuses:{}},key="galleryTask:T";
   const prior={...base,images:[{resultId:"a",engineId:"E",url:"old"}]};
   const data={[key]:clone(prior),extractedImages:clone(prior)},before=clone({[key]:clone(prior),extractedImages:clone(prior)}),galleryTabs=new Map([[7,"T"]]);let writes=0;
   const replace=()=>{data[key]={...prior,createdAt:2,images:[{resultId:"new",engineId:"F"}]};data.extractedImages=clone(data[key]);};
   const remove=()=>{delete data[key];delete data.extractedImages;};
   if(mode==="changed-before-read")replace();
   if(mode==="removed-before-read")remove();
   if(mode==="closed-before-read")galleryTabs.clear();
   if(mode==="other-active")data.extractedImages={taskId:"U",createdAt:2,images:[]};
   const env={galleryTabs,galleryStorageKey:id=>"galleryTask:"+id,navigator:{locks:{}},structuredClone:clone,
    chrome:{storage:{local:{get:async keys=>Object.fromEntries(keys.map(k=>[k,clone(data[k])])),set:async values=>{writes++;Object.assign(data,clone(values));}}}},
    JingSouGalleryQuality:{withGalleryStorage:async(_l,fn)=>{if(mode==="changed-in-lock")replace();if(mode==="removed-in-lock")remove();if(mode==="closed-in-lock")galleryTabs.clear();return fn();},preserveGalleryEvidence:x=>x,retainAudit:x=>x}};
   const api=new Function(...Object.keys(env),code)(...Object.values(env));
   const result=await api.publishLiveResults(base,new Map([["a",{resultId:"a",engineId:"E",url:"new"}]]),{E:{status:"done",count:1}},false);
   const ok=["stable","other-active"].includes(mode);
   eq(result,ok);eq(writes,ok?1:0);
   if(ok){eq(data[key].images[0].url,"new");eq(data[key].engineStatuses.E.count,1);if(mode==="other-active")eq(data.extractedImages.taskId,"U");}
   if(mode==="legacy")eq(data,before);
   if(mode.startsWith("changed"))eq(data[key].createdAt,2);
   if(mode.startsWith("removed"))eq(data[key],undefined);
   rows.push({name:mode,pass:true});
  }catch(e){rows.push({name:mode,pass:false,error:String(e.message||e)})}
 }
 return rows;
}
exercise(fs.readFileSync('background.js','utf8')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
