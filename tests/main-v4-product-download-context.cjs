'use strict';
const fs=require('node:fs'),A=require('node:assert/strict');
async function exercise(source,assert){
 const generationHelper=source.slice(source.indexOf('function galleryGenerationValue('),source.indexOf('function captureGalleryGeneration('));
  const start=source.indexOf('async function downloadSelected() {'),end=source.indexOf('async function searchSelected()',start),helper=source.lastIndexOf('function captureDownloadContext(',start);
  const code=source.slice(helper<0?start:helper,end);
  const a={resultId:'a',url:'https://images.example/a.jpg',sourcePage:'https://site.example/a',title:'before'};
  const clone=x=>JSON.parse(JSON.stringify(x));
  function fixture(mode,mutate,afterSend){
    const state={taskId:'T',taskCreatedAt:7,images:[clone(a)],selected:new Set(['a'])};
    let disk={taskId:'T',createdAt:7,images:[clone(a)]};
    const sent=[],nodes={'#preferOriginal':{checked:true},'#downloadMethod':{value:mode},'#downloadFormat':{value:'original'},'#download':{},'#summary':{textContent:''}};
    const Q={comparisonCardIdentity:x=>JSON.stringify([x.resultId,x.url,x.originalUrl??null]),currentComparisonCard(rows,id,identity){if(!Array.isArray(rows))return null;const found=rows.filter(x=>x.resultId===id);return found.length===1&&this.comparisonCardIdentity(found[0])===identity?found[0]:null;},readGalleryDownloadEvidence:async(_storage,_locks,ctx)=>{mutate?.(state,disk,'get');return ctx.current()&&disk.taskId===ctx.taskId&&disk.createdAt===ctx.createdAt?{snapshot:disk,photoEvidence:[]}:null},photoEvidenceMatchesImage:()=>false};
    const chrome={storage:{local:{set:async()=>{if(mutate)mutate(state,disk,'set')},get:async()=>{if(mutate)mutate(state,disk,'get');return {'galleryTask:T':disk}}}},runtime:{sendMessage:async m=>{sent.push(m);if(afterSend)afterSend(state);return {ok:true,queued:1,total:1}}}};
    const run=new Function('state','$','resultSelectionId','chooseQualityDownload','getImageSourcePage','JingSouGalleryQuality','chrome','confirm','exportDownloadLinks','sendToFluxDown','navigator',generationHelper+'\n'+code+'\nreturn downloadSelected;')(state,id=>nodes[id],x=>x.resultId||x.url,x=>({url:x.originalUrl||x.url,quality:'preview-only',confirmed:false}),x=>x.sourcePage,Q,chrome,()=>true,d=>sent.push({type:'links',d}),d=>sent.push({type:'fluxdown',d}),{locks:{}});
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
 const generationHelper=source.slice(source.indexOf('function galleryGenerationValue('),source.indexOf('function captureGalleryGeneration('));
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
      const Q={comparisonCardIdentity:x=>JSON.stringify([x.resultId,x.url,x.originalUrl]),currentComparisonCard(rows,id,identity){const found=rows.filter(x=>x.resultId===id);return found.length===1&&this.comparisonCardIdentity(found[0])===identity?found[0]:null},readGalleryDownloadEvidence:async(_storage,_locks,ctx)=>{mutate?.(state,disk,'get');return ctx.current()&&disk.taskId===ctx.taskId&&disk.createdAt===ctx.createdAt?{snapshot:disk,photoEvidence:[]}:null},photoEvidenceMatchesImage:()=>false};
      const chrome={storage:{local:{get:async()=>{mutate?.(state,disk,'get');return {'galleryTask:T':disk}}}},runtime:{sendMessage:async m=>{sent.push(m);after?.(state);return {ok:true,queued:1}}}};
      const run=new Function('state','$','resultSelectionId','chooseQualityDownload','getImageSourcePage','JingSouGalleryQuality','chrome','navigator',generationHelper+'\n'+code+'\nreturn downloadSingleImage')(state,id=>id==='#summary'?summary:{checked:true},x=>x.resultId,x=>({url:x.url,quality:'preview-only',confirmed:false}),x=>x.sourcePage,Q,chrome,{locks:{}});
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

async function exerciseCardActions(source,assert){
 const generationHelper=source.slice(source.indexOf('function galleryGenerationValue('),source.indexOf('function captureGalleryGeneration('));
  const a=source.indexOf('function captureCardAction('),copy=source.indexOf('async function copyImageLink('),b=source.indexOf('\n// Do not treat a link',copy),c=source.indexOf('    event.preventDefault();event.stopPropagation();',source.indexOf('verifyButton.addEventListener("click", async event=>{')),d=source.indexOf('\n  });',c);
  assert(copy>=0&&b>copy&&c>=0&&d>c,'card action source missing');
  const maxUrlEnd=source.indexOf('function chooseQualityDownload(',copy);\n  assert(copy>=0&&maxUrlEnd>copy,'MaxURL source boundary missing');\n  const code=source.slice(a>=0?a:copy,maxUrlEnd)+'\nasync function verify(event){\n'+source.slice(c,d)+'\n}\nreturn {copyImageLink,searchImageMaxUrl,searchImageMaxUrlFor,verify}';
  const cases=[
    ['copy stable','copy',null,1,0,0],
    ['copy old generation','copy',(st,d,p)=>{if(p==='before')st.taskCreatedAt=8},0,0,0],
    ['copy disk changed','copy',(st,d,p)=>{if(p==='read')d.images[0].url='other'},0,0,0],
    ['copy duplicate','copy',(st,d,p)=>{if(p==='read')d.images.push({...d.images[0]})},0,0,0],
    ['copy late receipt','copy',(st,d,p)=>{if(p==='copy')st.taskId='other'},1,0,0],
    ['maxurl stable','maxurl',null,1,0,0],
    ['maxurl button requires a selected image','maxurl-no-selection',null,0,0,0],
    ['maxurl clipboard failure still opens','maxurl-copy-fail',null,1,0,0],
    ['maxurl source-page fallback','maxurl-source',null,0,0,0],
    ['maxurl no candidate and no source','maxurl-no-links',null,0,0,0],
    ['maxurl rejects unsafe candidate','maxurl-unsafe',null,0,0,0],
    ['verify stable','verify',null,0,1,1],
    ['verify permission in initial click turn','verify',(st,d,p)=>{if(p==='read')st.readStarted=true;if(p==='permission'&&st.readStarted)throw Error('permission after async storage read')},0,1,1],
    ['verify old generation','verify',(st,d,p)=>{if(p==='before')st.taskCreatedAt=8},0,0,0],
    ['verify duplicate','verify',(st,d,p)=>{if(p==='read')d.images.push({...d.images[0]})},0,0,0],
    ['verify disk changed','verify',(st,d,p)=>{if(p==='read')d.images[0].url='other'},0,0,0],
    ['verify permission race','verify',(st,d,p)=>{if(p==='permission')d.images[0].url='other'},0,0,0],
    ['verify probe race','verify',(st,d,p)=>{if(p==='measure')d.images[0].url='other'},0,1,0],
    ['verify metadata refresh','verify',(st,d,p)=>{if(p==='read')d.images[0].title='fresh'},0,1,1],
    ['verify switch during probe','verify',(st,d,p)=>{if(p==='measure')st.taskId='other'},0,1,0]
  ];
  let passed=0,failed=[];
  for(const [name,mode,mutate,writes,probes,commits] of cases){
    try{
      const image={resultId:'a',url:'https://example.org/a',originalUrl:'https://example.org/full',sourcePage:'https://source.example/page',engineId:'e'},state={taskId:'T',taskCreatedAt:7,images:[{...image}]},disk={taskId:'T',createdAt:7,images:[{...image}]},summary={textContent:''},originalSize={textContent:''},verifyButton={},counts={writes:0,probes:0,commits:0,lateProgress:0};
      const phase=p=>mutate?.(state,disk,p);
      const Q={comparisonCardIdentity:x=>JSON.stringify([x.resultId,x.url,x.originalUrl]),originalAuditIdentity:x=>JSON.stringify([x.resultId,x.url,x.originalUrl]),currentComparisonCard(rows,id,ident){const r=rows.filter(x=>x.resultId===id);return r.length===1&&this.comparisonCardIdentity(r[0])===ident?r[0]:null},readGalleryEvidence:async(_,__,ctx)=>{phase('read');return ctx.current()&&disk.taskId===ctx.taskId&&disk.createdAt===ctx.createdAt?disk:null},verifyCandidates:async(x,loader,opt)=>{if(opt.isCancelled())return{status:'cancelled'};try{await loader(x.originalUrl)}catch{}return {status:'unverified',attempted:1,failed:1}},guardedVerificationPatch:()=>({verified:false}),commitGalleryEvidence:async(_,__,ctx)=>{if(!ctx.current()||ctx.acceptSnapshot&&!ctx.acceptSnapshot(disk))return null;counts.commits++;return {images:ctx.transform(disk.images)}}};
      const env={console:{warn:()=>{}},alert:msg=>{counts.alert=msg;},getChosenMaxUrlImage:()=>mode==='maxurl-no-selection'?null:image,state,$:id=>id==='#summary'?summary:{},resultSelectionId:x=>x.resultId,JingSouGalleryQuality:Q,chrome:{storage:{local:{}},tabs:{create:async options=>{counts.tabs=(counts.tabs||0)+1;counts.opened=options.url;phase('open');}}},navigator:{locks:{},clipboard:{writeText:async()=>{counts.writes++;phase('copy');if(mode==='maxurl-copy-fail')throw Error('clipboard blocked');}}},getMaxUrlCandidates:x=>mode==='maxurl-unsafe'?[{url:'javascript:alert(1)',kind:'original'}]:['maxurl-no-links','maxurl-source'].includes(mode)?[]:[{url:x.originalUrl,kind:'original'}],isImageHttpUrl:x=>/^https?:\/\//i.test(String(x)),getImageSourcePage:x=>mode==='maxurl-source'?x.sourcePage:'',image,cardTaskId:'T',cardCreatedAt:7,verifyButton,originalSize,highResolutionVerificationRunning:false,highResolutionCardVerificationRunning:false,JingSouHDProgress:{update:()=>{if(state.taskId!=='T')counts.lateProgress++}},requestOriginalCandidateOrigins:async()=>phase('permission'),measureOriginalImage:async()=>{counts.probes++;phase('measure')},invalidatePixelEvidence:()=>{},clearSearchFeedback:()=>{},render:()=>{}};
      const run=new Function(...Object.keys(env),generationHelper+'\n'+code)(...Object.values(env));phase('before');
      if(mode==='copy')await run.copyImageLink(image,'T',7);else if(mode==='maxurl')await run.searchImageMaxUrl();else if(mode==='maxurl-no-selection')await run.searchImageMaxUrl();else if(mode.startsWith('maxurl'))await run.searchImageMaxUrlFor(image,'T',7);else await run.verify({preventDefault(){},stopPropagation(){}});
      assert(counts.writes===writes&&counts.probes===probes&&counts.commits===commits&&counts.lateProgress===0&&(counts.tabs||0)===(['maxurl','maxurl-copy-fail','maxurl-source'].includes(mode)?1:0),name+' incorrect side effects: '+JSON.stringify(counts));
      if(mode==='maxurl'||mode==='maxurl-copy-fail')assert(counts.opened==='https://qsniyg.github.io/maxurl/index.html#url='+encodeURIComponent(image.originalUrl),'MaxURL deep link incorrect');
      if(mode==='maxurl-source')assert(counts.opened===image.sourcePage,'source fallback incorrect');
      if(mode==='maxurl-no-selection')assert(String(counts.alert||'').includes('请只选中一张'),'no-selection guard missing');
      if(mode==='maxurl-no-links')assert(summary.textContent.includes('重新从来源网站抓取'),'no-candidate guidance missing');
      if(name==='copy late receipt')assert(!summary.textContent,'late clipboard receipt polluted new gallery');
      passed++;
    }catch(e){failed.push(name+': '+e.message)}
  }
  return {passed,total:cases.length,failed};
}

async function exerciseNavigation(source,assert){
 const generationHelper=source.slice(source.indexOf('function galleryGenerationValue('),source.indexOf('function captureGalleryGeneration('));
 const a=source.indexOf("function captureCardAction("),b=source.indexOf("async function copyImageLink(",a);
 assert(a>=0&&b>a,'card action source missing');
 const code=source.slice(a,b);
 const cases=[
 ["original stable","original",null,"https://cdn.example/full",1],
 ["source stable","source",null,"https://site.example/a",1],
 ["associated stable","associated",null,"https://site.example/b",1],
 ["old render generation","original","before","https://cdn.example/full",0],
 ["changed source","source","source","https://site.example/a",0],
 ["duplicate","original","duplicate","https://cdn.example/full",0],
 ["local non-HTTP","original",null,"javascript:alert(1)",0],
 ["HD stable","hd",null,"",1],
 ["HD changed on disk","hd","url","",0],
 ["HD old generation","hd","before","",0],
 ["HD metadata fresh","hd","metadata","",1]
 ];
 let passed=0,failed=[];
 for(const [name,kind,mut,expected,count] of cases){
  const image={resultId:"a",url:"https://cdn.example/p",originalUrl:"https://cdn.example/full",sourcePage:"https://site.example/a",sourcePages:["https://site.example/b"],title:"old"},state={taskId:"T",taskCreatedAt:7,images:[{...image}]},disk={taskId:"T",createdAt:7,images:[{...image}]},calls=[],nodes={},summary={};
  if(mut==="before")state.taskCreatedAt=8;
  const Q={comparisonCardIdentity:x=>JSON.stringify([x.resultId,x.url,x.originalUrl,x.sourcePage,x.sourcePages]),currentComparisonCard(rows,id,i){const r=rows.filter(x=>x.resultId===id);return r.length===1&&this.comparisonCardIdentity(r[0])===i?r[0]:null},readGalleryEvidence:async(_,__,ctx)=>{if(mut==="source")disk.images[0].sourcePage="https://site.example/changed";if(mut==="duplicate")disk.images.push({...disk.images[0]});if(mut==="url")disk.images[0].url="https://cdn.example/changed";if(mut==="metadata")disk.images[0].title="fresh";return ctx.current()?disk:null}};
  const env={state,$:()=>summary,JingSouGalleryQuality:Q,resultSelectionId:x=>x.resultId,chrome:{storage:{local:{}},tabs:{create:async x=>calls.push(x)},windows:{create:async x=>calls.push(x)}},navigator:{locks:{}},isImageHttpUrl:x=>String(x).startsWith("https://")||String(x).startsWith("http://"),getImageSourcePage:x=>x.sourcePage,showLocalHdRules:x=>calls.push(x)};
  try{
    const run=new Function(...Object.keys(env),generationHelper+'\n'+code+"\nreturn {bindCardNavigation,openCardHd}")(...Object.values(env));
    if(kind==="hd")await run.openCardHd(image,"T",7);
    else {run.bindCardNavigation({addEventListener:(k,v)=>nodes[k]=v},image,"T",7,kind,expected);await nodes.click({type:"click",button:0,preventDefault(){},stopPropagation(){}})}
    assert(calls.length===count&&(mut!=="metadata"||calls[0]?.title==="fresh"),name+" incorrect action "+JSON.stringify(calls));
    passed++;
  }catch(e){failed.push(name+": "+e.message)}
 }
 return {passed,total:cases.length,failed};
}
(async()=>{const source=fs.readFileSync(process.env.GALLERY_SOURCE||'gallery.js','utf8');const r=await exercise(source,A.ok),s=await exerciseSingle(source,A.ok),c=await exerciseCardActions(source,A.ok),n=await exerciseNavigation(source,A.ok);for(const f of [...r.failed,...s.failed,...c.failed,...n.failed])console.error(f);console.log('download context: '+r.passed+'/'+r.total+'; single: '+s.passed+'/'+s.total+'; card actions: '+c.passed+'/'+c.total+'; navigation: '+n.passed+'/'+n.total);A.equal(r.failed.length+s.failed.length+c.failed.length+n.failed.length,0);})().catch(e=>{console.error(e);process.exitCode=1});
