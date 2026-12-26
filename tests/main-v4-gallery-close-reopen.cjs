'use strict';
const fs=require('node:fs');
async function exercise(src){
 const rows=[],eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify([a,b]))};
 const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);if(i<0||j<=i)throw Error(a);return src.slice(i,j)};
 const sanitizerStart=src.indexOf("function sanitizeGallerySourceProvenance("),sanitizerEnd=src.indexOf("\nfunction ",sanitizerStart+1),sanitizer=src.slice(sanitizerStart,sanitizerEnd);
 const publisherStart=src.indexOf("function isActualPublisherPage("),publisherEnd=src.indexOf("\nfunction appendUnmergedResult(",publisherStart),publisherHelpers=src.slice(publisherStart,publisherEnd);
 const cancelStart=src.indexOf("function cancelGalleryRetryGroupsForTask("),cancelEnd=src.indexOf("\nif(chrome.tabs?.onRemoved)",cancelStart),cancel=src.slice(cancelStart,cancelEnd);
 const code=[sanitizer,publisherHelpers,cancel,"function isGalleryRetryGeneration(value){\n return (typeof value===\"number\"&&Number.isSafeInteger(value))||\n  (typeof value===\"string\"&&value.trim()!==\"\"&&Number.isSafeInteger(Number(value)));\n}\nfunction galleryRetryGeneration(snapshot,requested){\n if(!snapshot?.taskId)throw Error(\"GALLERY_TASK_NOT_FOUND\");\n if(!isGalleryRetryGeneration(snapshot.createdAt))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n const generation=Number(snapshot.createdAt);\n if(requested!==null&&requested!==undefined){\n  if(!isGalleryRetryGeneration(requested))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n  if(Number(requested)!==generation)throw Error(\"SEARCH_TASK_CHANGED\");\n }\n return generation;\n}\nfunction galleryGenerationMatches(row,taskId,generation){\n return row?.taskId===taskId&&isGalleryRetryGeneration(row.createdAt)&&\n  isGalleryRetryGeneration(generation)&&Number(row.createdAt)===Number(generation);\n}",cut("async function readGalleryTask(","let galleryWriteQueue"),"let galleryWriteQueue=Promise.resolve();",cut("function interruptedGallery(","async function reconcileInterruptedLiveSearch("),cut("if (chrome.tabs?.onRemoved) chrome.tabs.onRemoved.addListener(tabId => {","\n\nasync function publishLiveResults("),"let livePublishQueue=Promise.resolve();","return ()=>livePublishQueue;"].join("\n").replace("const galleryTabs = new Map();","const galleryTabs = galleryTabsFixture;");
 for(const mode of ["normal","completed","other-active","generation-alias","already-open","reopen-read","reopen-named-write","reopen-alias-remove","legacy","reopen-legacy-read","write-error","remove-error"]){
  try{
   const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x)),key="galleryTask:T";
   const row={taskId:"T",createdAt:1,running:mode!=="completed",initialSearchRunning:mode!=="completed",images:[{resultId:"a"}],engineStatuses:{E:{status:mode==="completed"?"done":"searching",count:1}}};
   const original=clone(row),data={[key]:clone(row),extractedImages:clone(row)},galleryTabs=new Map([[7,"T"]]);
   if(mode==="other-active")data.extractedImages={taskId:"U",createdAt:2,images:[]};
   if(mode==="generation-alias")data.extractedImages={...row,createdAt:2};
   if(mode==="already-open")galleryTabs.set(8,"T");
   if(mode.includes("legacy"))delete data[key];
   const before=clone(data);let handler,reads=0,sets=0,removes=0;
   const reopen=()=>galleryTabs.set(8,"T");
   const env={collectorTabOwners:new Map(),galleryTabs,galleryRetryManagerTasks:new Map(),cancelledGalleryRetryKeys:new Set(),pausedGalleryRetryGroups:new Set(),galleryRetryManagerGroups:new Map(),galleryRetryManagerGroupIds:new Map(),globalSearchManager:{cancel:()=>{},closeTaskGroup:()=>({})},galleryStorageKey:id=>"galleryTask:"+id,navigator:{locks:{}},JingSouGalleryQuality:{withGalleryStorage:async(_l,fn)=>fn()},chrome:{tabs:{onRemoved:{addListener:fn=>handler=fn}},storage:{local:{
    get:async keys=>{const out=Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,clone(data[k])]));reads++;if(reads===1&&["reopen-read","reopen-legacy-read"].includes(mode))reopen();return out;},
    set:async values=>{sets++;if(mode==="write-error")throw Error("write fault");Object.assign(data,clone(values));if(mode==="reopen-named-write"&&sets===1)reopen();},
    remove:async k=>{removes++;if(mode==="remove-error")throw Error("remove fault");delete data[k];if(mode==="reopen-alias-remove")reopen();}
   }}}};
   const done=new Function(...Object.keys(env),code)(...Object.values(env));handler(7);
   let error="";try{await done()}catch(e){error=String(e?.message||e)}
   const expectedError=["write-error","remove-error"].includes(mode);
   if(Boolean(error)!==expectedError)throw Error("unexpected gallery close/reopen error: "+(error||"none"));
   if(["reopen-named-write","reopen-alias-remove"].includes(mode)){const expected=clone(before);expected[key].galleryWriteRevision=2;if(expected.extractedImages?.taskId==="T")expected.extractedImages.galleryWriteRevision=2;eq(data,expected);}
   else if(["already-open","reopen-read","reopen-legacy-read","write-error"].includes(mode)){eq(data,before);}
   else if(mode==="legacy"){eq(data,{});}
   else if(mode==="completed"){eq(data[key],original);eq(data.extractedImages,undefined);}
   else {eq(data[key].running,false);eq(data[key].engineStatuses.E.status,"interrupted");eq(data[key].images,original.images);if(["other-active","generation-alias","remove-error"].includes(mode))eq(data.extractedImages,before.extractedImages);else eq(data.extractedImages,undefined);}
   if(["already-open","reopen-read","reopen-legacy-read"].includes(mode))eq([sets,removes],[0,0]);
   rows.push({name:mode,pass:true});
  }catch(e){rows.push({name:mode,pass:false,error:String(e.message||e)})}
 }
 return rows;
}
exercise(fs.readFileSync('background.js','utf8')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
