'use strict';
const fs=require('node:fs'),A=require('node:assert/strict');
async function exercise(source,assert){
 const i=source.indexOf('async function searchSelected()'),j=source.indexOf('\nfunction isImageHttpUrl(',i),code=source.slice(i,j);
 const one={resultId:'a',engineId:'e',url:'data:image/png;base64,AA=='};
 const two={resultId:'b',engineId:'e',url:'data:image/png;base64,BB=='};
 const clone=x=>JSON.parse(JSON.stringify(x));
 function fixture({batch=false,mutation='',badReceipt=false,custom=false}={}){
  const state={taskId:'T',taskCreatedAt:7,images:clone(batch?[one,two]:[one]),selected:new Set(batch?['a','b']:['a']),engineCatalog:[{id:'e',category:'reverse',custom}],enabledReverse:['e']};
  const disk={taskId:'T',createdAt:7,images:clone(state.images)},sent=[],reads=[],nodes={'#searchSelected':{},'#preferOriginal':{checked:true},'#summary':{textContent:''}};
  const Q={comparisonCardIdentity:x=>JSON.stringify([x.resultId,x.engineId,x.url,x.originalUrl??null]),currentComparisonCard(rows,id,identity){const r=(rows||[]).filter(x=>x.resultId===id);return r.length===1&&this.comparisonCardIdentity(r[0])===identity?r[0]:null}};
  const chrome={permissions:{request:async()=>true},storage:{local:{get:async key=>{if(key==='openAllEngines'){if(mutation==='settings')state.images[0].url='data:image/png;base64,CC==';return {openAllEngines:false}}return {'galleryTask:T':disk}}}},runtime:{sendMessage:async m=>{sent.push(m);if(mutation==='late')state.taskId='Other';return badReceipt?{ok:true}:{ok:true,opened:true,taskId:'new'}}}};
  const read=async value=>{reads.push(value);if(mutation==='replace')state.images[0].url='data:image/png;base64,CC==';if(mutation==='persisted')disk.images[0].url='data:image/png;base64,CC==';if(mutation==='metadata'){state.images[0].title='fresh';disk.images[0].title='fresh'}if(mutation==='duplicate')disk.images.push(clone(disk.images[0]));if(mutation==='generation')state.taskCreatedAt++;return value};
  const run=new Function('state',','JingSouGalleryQuality','chrome','readGalleryImage','isCustomReverseEngine','customReverseSummary','alert','crypto','ENGINE_CATALOG','DEFAULT_ENABLED',code+'\nreturn searchSelected;') (state,id=>nodes[id],x=>x.resultId||x.url,v=>{const n=Number(v);return Number.isSafeInteger(n)&&n>=0?n:null},x=>({url:x.originalUrl||x.url,confirmed:false}),Q,chrome,read,x=>x.custom===true,()=> 'custom',()=>{},{randomUUID:()=> 'request'},[],{reverse:[]});
  return {run,state,disk,sent,reads,nodes};
 }
 const cases=[
 ['single actual preview',{},1],['batch actual two previews',{batch:true},1],['same-generation replacement during read',{mutation:'replace'},0],['persisted replacement during read',{mutation:'persisted'},0],['metadata refresh accepted',{mutation:'metadata'},1],['duplicate persisted identity',{mutation:'duplicate'},0],['generation change',{mutation:'generation'},0],['settings await card change',{mutation:'settings'},0],['late receipt not written on new task',{mutation:'late'},1],['incomplete batch acknowledgement',{batch:true,badReceipt:true},1],['incomplete single acknowledgement',{badReceipt:true},1],['custom single preserved',{custom:true},1],['custom batch rejected',{batch:true,custom:true},0]];
 let passed=0,failed=[];
 for(const [name,opt,count] of cases){try{const f=fixture(opt);await f.run();assert(f.sent.length===count,'sent '+f.sent.length+' expected '+count);if(opt.badReceipt)assert(/失败|未确认/.test(f.nodes['#summary'].textContent),'false success');if(opt.mutation==='late')assert(!f.nodes['#summary'].textContent,'late receipt overwrote new context');if(name==='single actual preview')assert(f.sent[0].sourceImage===one.url,'reference mismatch');if(name==='batch actual two previews')assert(f.sent[0].items.map(x=>x.dataUrl).join(',')===[one.url,two.url].join(','),'batch bytes mismatch');passed++}catch(e){failed.push(name+': '+e.message)}}
 return {passed,total:cases.length,failed};
}
(async()=>{const r=await exercise(fs.readFileSync('gallery.js','utf8'),A.ok);for(const f of r.failed)console.error(f);console.log('selected search context: '+r.passed+'/'+r.total);A.equal(r.failed.length,0);})().catch(e=>{console.error(e);process.exitCode=1});
,'resultSelectionId','galleryGenerationValue','chooseQualityDownload','JingSouGalleryQuality','chrome','readGalleryImage','isCustomReverseEngine','customReverseSummary','alert','crypto','ENGINE_CATALOG','DEFAULT_ENABLED',code+'\nreturn searchSelected;')(state,id=>nodes[id],x=>x.resultId||x.url,x=>({url:x.originalUrl||x.url,confirmed:false}),Q,chrome,read,x=>x.custom===true,()=> 'custom',()=>{},{randomUUID:()=> 'request'},[],{reverse:[]});
  return {run,state,disk,sent,reads,nodes};
 }
 const cases=[
 ['single actual preview',{},1],['batch actual two previews',{batch:true},1],['same-generation replacement during read',{mutation:'replace'},0],['persisted replacement during read',{mutation:'persisted'},0],['metadata refresh accepted',{mutation:'metadata'},1],['duplicate persisted identity',{mutation:'duplicate'},0],['generation change',{mutation:'generation'},0],['settings await card change',{mutation:'settings'},0],['late receipt not written on new task',{mutation:'late'},1],['incomplete batch acknowledgement',{batch:true,badReceipt:true},1],['incomplete single acknowledgement',{badReceipt:true},1],['custom single preserved',{custom:true},1],['custom batch rejected',{batch:true,custom:true},0]];
 let passed=0,failed=[];
 for(const [name,opt,count] of cases){try{const f=fixture(opt);await f.run();assert(f.sent.length===count,'sent '+f.sent.length+' expected '+count);if(opt.badReceipt)assert(/失败|未确认/.test(f.nodes['#summary'].textContent),'false success');if(opt.mutation==='late')assert(!f.nodes['#summary'].textContent,'late receipt overwrote new context');if(name==='single actual preview')assert(f.sent[0].sourceImage===one.url,'reference mismatch');if(name==='batch actual two previews')assert(f.sent[0].items.map(x=>x.dataUrl).join(',')===[one.url,two.url].join(','),'batch bytes mismatch');passed++}catch(e){failed.push(name+': '+e.message)}}
 return {passed,total:cases.length,failed};
}
(async()=>{const r=await exercise(fs.readFileSync('gallery.js','utf8'),A.ok);for(const f of r.failed)console.error(f);console.log('selected search context: '+r.passed+'/'+r.total);A.equal(r.failed.length,0);})().catch(e=>{console.error(e);process.exitCode=1});
