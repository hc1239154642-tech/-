'use strict';
const fs=require('node:fs');
async function exercise(src){
 const rows=[],eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify([a,b]))};
 const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);if(i<0||j<=i)throw Error(a);return src.slice(i,j)};
 const handler=cut("  } catch(error){\n    terminalFailure=true;","  } finally {").replace("rollbackPendingGallery(taskId,previousActive,searchGeneration).catch(()=>{});","rollbackPendingGallery(taskId,previousActive,searchGeneration).catch(error=>{rollbackErrors.push(String(error?.message||error));});");
 const sanitizerStart=src.indexOf("function sanitizeGallerySourceProvenance("),sanitizerEnd=src.indexOf("\nfunction ",sanitizerStart+1),sanitizer=src.slice(sanitizerStart,sanitizerEnd);
 const publisherStart=src.indexOf("function isActualPublisherPage("),publisherEnd=src.indexOf("\nfunction appendUnmergedResult(",publisherStart),publisherHelpers=src.slice(publisherStart,publisherEnd);
 const code=[sanitizer,publisherHelpers,"function isGalleryRetryGeneration(value){\n return (typeof value===\"number\"&&Number.isSafeInteger(value))||\n  (typeof value===\"string\"&&value.trim()!==\"\"&&Number.isSafeInteger(Number(value)));\n}\nfunction galleryRetryGeneration(snapshot,requested){\n if(!snapshot?.taskId)throw Error(\"GALLERY_TASK_NOT_FOUND\");\n if(!isGalleryRetryGeneration(snapshot.createdAt))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n const generation=Number(snapshot.createdAt);\n if(requested!==null&&requested!==undefined){\n  if(!isGalleryRetryGeneration(requested))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n  if(Number(requested)!==generation)throw Error(\"SEARCH_TASK_CHANGED\");\n }\n return generation;\n}\nfunction galleryGenerationMatches(row,taskId,generation){\n return row?.taskId===taskId&&isGalleryRetryGeneration(row.createdAt)&&\n  isGalleryRetryGeneration(generation)&&Number(row.createdAt)===Number(generation);\n}","let livePublishQueue=Promise.resolve(),galleryWriteQueue=Promise.resolve(),terminalFailure=false;",cut("async function readGalleryTask(","let galleryWriteQueue"),cut("function writeGalleryTask(","function rollbackPendingGallery("),cut("function rollbackPendingGallery(","if(chrome.tabs?.onUpdated)"),"async function runFailure(){try{throw Error('fixture failure');"+handler+"}}","return runFailure;"].join("\n");
 for(const mode of ["opened-stable","opened-replaced","opened-removed","opened-closed","opened-replace-lock","opened-close-lock","opened-other-alias","pending-stable","pending-replaced","pending-alias-replaced","pending-other-alias","pending-missing","pending-previous","pending-previous-missing"]){
  try{
   const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x)),taskId="T",key="galleryTask:T",searchGeneration=1,openedGallery=mode.startsWith("opened")?7:null;const rollbackErrors=[];
   const row={taskId,createdAt:1,running:true,initialSearchRunning:true,images:[{resultId:"a"}],engineStatuses:{E:{status:"searching",count:1}}};
   const data={[key]:clone(row),extractedImages:clone(row)},galleryTabs=new Map(openedGallery===null?[]:[[7,"T"]]);
   const replace=()=>{data[key]={...row,createdAt:2,images:[{resultId:"replacement"}]};data.extractedImages=clone(data[key]);};
   const remove=()=>{delete data[key];delete data.extractedImages;};
   const previousActive=mode.startsWith("pending-previous")?{taskId:"P",createdAt:5}:null;
   if(mode==="pending-previous")data["galleryTask:P"]={...previousActive,images:[{resultId:"previous"}]};
   if(mode==="opened-replaced"||mode==="pending-replaced")replace();
   if(mode==="opened-removed"||mode==="pending-missing")remove();
   if(mode==="opened-closed")galleryTabs.clear();
   if(mode==="pending-alias-replaced")data.extractedImages={...row,createdAt:2};
   if(mode.endsWith("other-alias"))data.extractedImages={taskId:"U",createdAt:3,images:[]};
   const before=clone(data);let writes=0;
   const env={taskId,openedGallery,searchGeneration,generation:1,previousActive,galleryTabs,rollbackErrors,galleryStorageKey:id=>"galleryTask:"+id,navigator:{locks:{}},
    chrome:{storage:{local:{get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>Object.prototype.hasOwnProperty.call(data,k)).map(k=>[k,clone(data[k])])),set:async v=>{writes++;Object.assign(data,clone(v));},remove:async k=>{writes++;for(const name of Array.isArray(k)?k:[k])delete data[name];}}}},
    JingSouGalleryQuality:{withGalleryStorage:async(_l,fn)=>{if(mode==="opened-replace-lock")replace();if(mode==="opened-close-lock")galleryTabs.clear();return fn();},preserveGalleryEvidence:x=>x}};
   const run=new Function(...Object.keys(env),code)(...Object.values(env));
   let err;try{await run()}catch(e){err=e.message}if(mode.startsWith("pending"))console.log("PENDING_ROLLBACK_DEBUG",mode,JSON.stringify({named:data[key]??null,alias:data.extractedImages??null,previous:data["galleryTask:P"]??null,writes,rollbackErrors}));eq(err,"fixture failure");if(rollbackErrors.length)throw Error("rollback error: "+rollbackErrors.join("|"));
   if(["opened-replaced","opened-removed","opened-closed","pending-replaced","pending-missing","opened-close-lock"].includes(mode)){eq(data,before);if(mode!=="pending-missing")eq(writes,0);}
   else if(mode==="opened-replace-lock"){eq(data[key].createdAt,2);eq(data[key].images[0].resultId,"replacement");eq(writes,0);}
   else if(mode.startsWith("opened")){eq(data[key].taskFailure,"LIVE_SEARCH_INTERRUPTED");eq(data[key].engineStatuses.E.status,"partial");eq(data[key].running,false);eq(data[key].images,row.images);if(mode==="opened-other-alias")eq(data.extractedImages,before.extractedImages);}
   else {eq(data[key],undefined);if(mode==="pending-alias-replaced"||mode==="pending-other-alias")eq(data.extractedImages,before.extractedImages);else if(mode==="pending-previous")eq(data.extractedImages,data["galleryTask:P"]);else eq(data.extractedImages,undefined);}
   rows.push({name:mode,pass:true});
  }catch(e){rows.push({name:mode,pass:false,error:String(e.message||e)})}
 }
 return rows;
}
exercise(fs.readFileSync('background.js','utf8')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
