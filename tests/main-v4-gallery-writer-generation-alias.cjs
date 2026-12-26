'use strict';
const fs=require('node:fs');
async function exercise(src){
 const rows=[],eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify([a,b]))};
 const i=src.indexOf("function writeGalleryTask("),j=src.indexOf("function rollbackPendingGallery(",i);if(i<0||j<=i)throw Error("source anchors");
 for(const mode of ["named-current","other-active","alias-new-generation","named-new-generation","alias-only-same","alias-only-new","activate-other","activate-conflict","legacy","predicate-false","identity-mismatch"]){
  try{
   const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x)),key="galleryTask:T";
   const original={taskId:"T",createdAt:mode==="legacy"?undefined:1,images:[{resultId:"a",url:"old",proof:"retained"}]};
   const next={...original,images:[{resultId:"a",url:"old",title:"updated"}]};
   const data={[key]:clone(original),extractedImages:clone(original)};
   if(mode==="other-active"||mode==="activate-other")data.extractedImages={taskId:"U",createdAt:9,images:[]};
   if(["alias-new-generation","alias-only-new","activate-conflict"].includes(mode))data.extractedImages={...original,createdAt:2};
   if(mode==="named-new-generation")data[key]={...original,createdAt:2};
   if(mode.startsWith("alias-only"))delete data[key];
   if(mode==="identity-mismatch")data[key]={...original,taskId:"other"};
   const before=clone(data);let writes=0;
   const env={galleryStorageKey:id=>"galleryTask:"+id,navigator:{locks:{}},chrome:{storage:{local:{get:async keys=>Object.fromEntries(keys.map(k=>[k,clone(data[k])])),set:async values=>{writes++;Object.assign(data,clone(values));}}}},
    JingSouGalleryQuality:{withGalleryStorage:async(_l,fn)=>fn(),preserveGalleryEvidence:(snapshot,old)=>({...snapshot,images:snapshot.images.map(x=>({...x,...(old?.images?.[0]?.proof?{proof:old.images[0].proof}:{})}))})}};
   const sanitizerStart=src.indexOf("function sanitizeGallerySourceProvenance("),sanitizerEnd=src.indexOf("\nfunction ",sanitizerStart+1),sanitizer=src.slice(sanitizerStart,sanitizerEnd);
   const publisherStart=src.indexOf("function isActualPublisherPage("),publisherEnd=src.indexOf("\nfunction appendUnmergedResult(",publisherStart),publisherHelpers=src.slice(publisherStart,publisherEnd);
   const run=new Function(...Object.keys(env),sanitizer+"\n"+publisherHelpers+"\n"+"let galleryWriteQueue=Promise.resolve();\n"+"function isGalleryRetryGeneration(value){\n return (typeof value===\"number\"&&Number.isSafeInteger(value))||\n  (typeof value===\"string\"&&value.trim()!==\"\"&&Number.isSafeInteger(Number(value)));\n}\nfunction galleryRetryGeneration(snapshot,requested){\n if(!snapshot?.taskId)throw Error(\"GALLERY_TASK_NOT_FOUND\");\n if(!isGalleryRetryGeneration(snapshot.createdAt))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n const generation=Number(snapshot.createdAt);\n if(requested!==null&&requested!==undefined){\n  if(!isGalleryRetryGeneration(requested))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n  if(Number(requested)!==generation)throw Error(\"SEARCH_TASK_CHANGED\");\n }\n return generation;\n}\nfunction galleryGenerationMatches(row,taskId,generation){\n return row?.taskId===taskId&&isGalleryRetryGeneration(row.createdAt)&&\n  isGalleryRetryGeneration(generation)&&Number(row.createdAt)===Number(generation);\n}"+"\n"+src.slice(i,j)+"\nreturn writeGalleryTask;")(...Object.values(env));
   let result,error;try{result=await run(next,mode.startsWith("activate"),()=>mode!=="predicate-false");}catch(e){error=e.message;}
   const conflict=["named-new-generation","alias-only-new","activate-conflict","identity-mismatch"].includes(mode),invalid=mode==="legacy";
   eq(error,conflict?(mode==="identity-mismatch"?"GALLERY_TASK_ID_MISMATCH":"GALLERY_TASK_GENERATION_MISMATCH"):invalid?"GALLERY_TASK_GENERATION_INVALID":undefined);
   if(conflict||invalid||mode==="predicate-false"){eq(data,before);eq(writes,0);if(mode==="predicate-false")eq(result,false);}
   else {eq(writes,1);eq(data[key].images[0].title,"updated");eq(data[key].images[0].proof,"retained");if(["other-active","alias-new-generation"].includes(mode))eq(data.extractedImages,before.extractedImages);else eq(data.extractedImages,data[key]);}
   rows.push({name:mode,pass:true});
  }catch(e){rows.push({name:mode,pass:false,error:String(e.message||e)})}
 }
 return rows;
}
exercise(fs.readFileSync('background.js','utf8')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
