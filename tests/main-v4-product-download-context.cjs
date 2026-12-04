'use strict';
const fs=require('node:fs'),A=require('node:assert/strict');
async function exercise(source,assert){
  const start=source.indexOf('async function downloadSelected() {'),end=source.indexOf('async function searchSelected()',start),helper=source.lastIndexOf('function captureDownloadContext(',start);
  const code=source.slice(helper<0?start:helper,end);
  const a={resultId:'a',url:'https://images.example/a.jpg',sourcePage:'https://site.example/a',title:'before'};
  const clone=x=>JSON.parse(JSON.stringify(x));
  function fixture(mode,mutate,afterSend){
    const state={taskId:'T',taskCreatedAt:7,images:[clone(a)],selected:new Set(['a'])};
    let disk={taskId:'T',createdAt:7,images:[clone(a)]};
    const sent=[],nodes={'#preferOriginal':{checked:true},'#downloadMethod':{value:mode},'#downloadFormat':{value:'original'},'#download':{},'#summary':{textContent:''}};
    const Q={comparisonCardIdentity:x=>JSON.stringify([x.resultId,x.url,x.originalUrl??null]),currentComparisonCard(rows,id,identity){if(!Array.isArray(rows))return null;const found=rows.filter(x=>x.resultId===id);return found.length===1&&this.comparisonCardIdentity(found[0])===identity?found[0]:null;}};
    const chrome={storage:{local:{set:async()=>{if(mutate)mutate(state,disk,'set')},get:async()=>{if(mutate)mutate(state,disk,'get');return {'galleryTask:T':disk}}}},runtime:{sendMessage:async m=>{sent.push(m);if(afterSend)afterSend(state);return {ok:true,queued:1,total:1}}}};
    const run=new Function('state','$','resultSelectionId','chooseQualityDownload','getImageSourcePage','JingSouGalleryQuality','chrome','confirm','exportDownloadLinks','sendToFluxDown',code+'\nreturn downloadSelected;')(state,id=>nodes[id],x=>x.resultId||x.url,x=>({url:x.originalUrl||x.url,quality:'preview-only',confirmed:false}),x=>x.sourcePage,Q,chrome,()=>true,d=>sent.push({type:'links',d}),d=>sent.push({type:'fluxdown',d}));
    return {run,state,disk,sent,nodes};
  }
  const cases=[
    ['stable browser submission','browser',null,null,1],
    ['task changed during storage preference write','browser',(s,d,phase)=>{if(phase==='set')s.taskId='Other'},null,0],
    ['same-id generation changed during write','browser',(s,d,phase)=>{if(phase==='set')s.taskCreatedAt=8},null,0],
    ['persisted card changed before dispatch','browser',(s,d,phase)=>{if(phase==='get')d.images[0].url='https://images.example/b.jpg'},null,0],
    ['persisted source page changed','browser',(s,d,phase)=>{if(phase==='get')d.images[0].sourcePage='https://site.example/b'},null,0],
    ['duplicate persisted card identity','browser',(s,d,phase)=>{if(phase==='get')d.images.push(clone(d.images[0]))},null,0],
    ['metadata refresh preserves intended card','browser',(s,d,phase)=>{if(phase==='get')d.images[0].title='fresh'},null,1],
    ['FluxDown batch stale generation','fluxdown-batch',(s,d,phase)=>{if(phase==='get')d.createdAt=8},null,0],
    ['FluxDown batch stable','fluxdown-batch',null,null,1],
    ['explicit link export preserved','links',null,null,1],
    ['explicit single FluxDown preserved','fluxdown',null,null,1],
    ['link export rejects changed persisted image','links',(s,d,p)=>{if(p==='get')d.images[0].url='https://images.example/b.jpg'},null,0],
    ['direct FluxDown rejects changed persisted generation','fluxdown',(s,d,p)=>{if(p==='get')d.createdAt=8},null,0],
    ['link export rejects duplicate persisted card','links',(s,d,p)=>{if(p==='get')d.images.push(clone(d.images[0]))},null,0],
    ['direct FluxDown rejects changed source','fluxdown',(s,d,p)=>{if(p==='get')d.images[0].sourcePage='https://site.example/b'},null,0],
    ['link export storage rejection','links',(s,d,p)=>{if(p==='get')throw Error('disk error')},null,0],
    ['late browser rejection does not overwrite new task summary','browser',null,s=>{s.taskId='Other';throw Error('late')},1],
    ['late FluxDown rejection does not overwrite new task summary','fluxdown-batch',null,s=>{s.taskId='Other';throw Error('late')},1],
    ['late browser receipt does not overwrite new task summary','browser',null,s=>{s.taskId='Other'},1]
  ];
  let passed=0,failed=[];
  for(const [name,mode,mutate,afterSend,count] of cases){try{const f=fixture(mode,mutate,afterSend);await f.run();assert(f.sent.length===count,name+' sent '+f.sent.length+' expected '+count);if(name==='metadata refresh preserves intended card')assert(f.sent[0].images[0].title==='fresh','fresh metadata missing');if(name==='stable browser submission')assert(f.sent[0].images[0].taskId==='T','task ownership lost');if(afterSend)assert(!f.nodes['#summary'].textContent,'late receipt overwrote new context');passed++;}catch(e){failed.push(name+': '+e.message)}}
  return {passed,total:cases.length,failed};
}

async function exerciseSingle(source,assert){
  const a=source.indexOf('async function downloadSingleImage('),b=source.indexOf('\nfunction makeLink',a),c=source.indexOf('function captureDownloadContext('),d=source.indexOf('\nasync function downloadSelected',c);
  assert(a>=0&&b>a&&c>=0&&d>c,'single download source missing');
  const code=source.slice(a,b)+'\n'+source.slice(c,d);
  const cases=[
    ['stable',null,null,1,true],
    ['old card generation',(s,d,p)=>{if(p==='before')s.taskCreatedAt=8},null,0,false],
    ['persisted URL changed',(s,d,p)=>{if(p==='get')d.images[0].url='https://example.org/b'},null,0,false],
    ['persisted generation changed',(s,d,p)=>{if(p==='get')d.createdAt=8},null,0,false],
    ['duplicate identity',(s,d,p)=>{if(p==='get')d.images.push({...d.images[0]})},null,0,false],
    ['metadata refresh',(s,d,p)=>{if(p==='get')d.images[0].title='fresh'},null,1,true],
    ['late receipt',null,s=>{s.taskId='other'},1,false],
    ['storage failure',(s,d,p)=>{if(p==='get')throw Error('disk')},null,0,false]
  ];
  let passed=0,failed=[];
  for(const [name,mutate,after,count,ok] of cases){
    try{
      const image={resultId:'a',url:'https://example.org/a',sourcePage:'https://example.org/p',title:'old'},state={taskId:'T',taskCreatedAt:7,images:[{...image}]},disk={taskId:'T',createdAt:7,images:[{...image}]},sent=[],summary={textContent:''};
      const Q={comparisonCardIdentity:x=>JSON.stringify([x.resultId,x.url,x.originalUrl]),currentComparisonCard(rows,id,identity){const found=rows.filter(x=>x.resultId===id);return found.length===1&&this.comparisonCardIdentity(found[0])===identity?found[0]:null}};
      const chrome={storage:{local:{get:async()=>{mutate?.(state,disk,'get');return {'galleryTask:T':disk}}}},runtime:{sendMessage:async m=>{sent.push(m);after?.(state);return {ok:true,queued:1}}}};
      const run=new Function('state','$','resultSelectionId','chooseQualityDownload','getImageSourcePage','JingSouGalleryQuality','chrome',code+'\nreturn downloadSingleImage')(state,id=>id==='#summary'?summary:{checked:true},x=>x.resultId,x=>({url:x.url,quality:'preview-only',confirmed:false}),x=>x.sourcePage,Q,chrome);
      mutate?.(state,disk,'before');
      const result=await run(image,'T',7);
      assert(sent.length===count&&result===ok,name+' wrong dispatch or receipt');
      if(name==='metadata refresh')assert(sent[0].images[0].title==='fresh','stale metadata');
      if(name==='late receipt')assert(!summary.textContent,'late receipt polluted new gallery');
      passed++;
    }catch(e){failed.push(name+': '+e.message)}
  }
  return {passed,total:cases.length,failed};
}
(async()=>{const source=fs.readFileSync(process.env.GALLERY_SOURCE||'gallery.js','utf8');const r=await exercise(source,A.ok),s=await exerciseSingle(source,A.ok);for(const f of [...r.failed,...s.failed])console.error(f);console.log('download context: '+r.passed+'/'+r.total+'; single: '+s.passed+'/'+s.total);A.equal(r.failed.length+s.failed.length,0);})().catch(e=>{console.error(e);process.exitCode=1});
