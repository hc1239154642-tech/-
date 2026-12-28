const A=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
const background=fs.readFileSync('background.js','utf8'),gallery=fs.readFileSync('gallery.js','utf8'),second=fs.readFileSync('gallery-keyword-second-search.js','utf8');
let n=0;async function t(name,f){await f();n++;console.log('PASS',name)}
const extract=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
function env({known,groups={10:1,20:2},tabs={1:{id:1,groupId:10,windowId:1},2:{id:2,groupId:10,windowId:1}},failGroup=false,moveAfter=false,loseGroupDuringJoin=false}={}){
 const calls=[],c={taskId:'T',generation:1,collectorGroups:new Map(known===undefined?[]:[['T',known]]),collectorWindows:new Map(),collectorTabOwners:new Map(),ENGINE_CATALOG:[],URL,chrome:{windows:{getLastFocused:async()=>({id:1}),get:async id=>({id})},tabGroups:{get:async id=>{if(!(id in groups))throw Error('missing');return {windowId:groups[id]}},update:async()=>{}},tabs:{get:async id=>{if(!tabs[id])throw Error('missing');return {...tabs[id]}},create:async o=>{calls.push(['create',o]);tabs[99]={id:99,groupId:-1,windowId:o.windowId,url:o.url};return {...tabs[99]}},group:async o=>{calls.push(['group',o]);if(loseGroupDuringJoin&&o.groupId===10){delete groups[10];throw Error('group lost');}if(failGroup)throw Error('group lost');const id=o.groupId??30;groups[id]=tabs[99].windowId;tabs[99].groupId=moveAfter?20:id;return id},remove:async id=>{calls.push(['remove',id]);delete tabs[id]}}}};vm.createContext(c);vm.runInContext(extract(background,'async function recoverCollectorGroup','async function retryLiveEngine')+'\nthis.api={recoverCollectorGroup,createRetryCollectorTab};',c);return {c,calls,tabs,api:c.api};
}
(async()=>{
 await t('existing group recovered from saved task tabs',async()=>{let e=env();let r=await e.api.recoverCollectorGroup('T',{a:1,b:2},'a');A.equal(r.groupId,10);A.equal(r.windowId,1)});
 await t('cached group alone is not an ownership receipt',async()=>{
   const e=env({known:10,groups:{10:1},tabs:{}});
   const r=await e.api.recoverCollectorGroup('T',{},'a');
   A.equal(r.groupId,null);
   A.equal(e.c.collectorGroups.has('T'),false);
   await A.rejects(e.api.createRetryCollectorTab('https://example.org',r,'T'),/ORIGINAL_TASK_WINDOW_UNAVAILABLE/);
   A.equal(Object.keys(e.tabs).length,0);
   A.equal(e.calls.length,0);
 });
 await t('verified gallery window permits replacement group without adopting cached group',async()=>{
   const e=env({known:10,groups:{10:1},tabs:{}}),r=await e.api.recoverCollectorGroup('T',{},'a',1);
   A.equal(r.groupId,null);A.equal(r.windowId,1);
   const placed=await e.api.createRetryCollectorTab('https://example.org',r,'T');
   A.equal(placed.createdGroup,true);A.equal(placed.groupId,30);A.equal(placed.windowId,1);
   A.equal(e.tabs[99].groupId,30);A.equal(e.calls[1][1].tabIds.join(','),'99');
 });
 await t('cached group disagrees with stored task tabs: reject',async()=>{let e=env({known:20});await A.rejects(e.api.recoverCollectorGroup('T',{a:1,b:2},'a'),/AMBIGUOUS/);A.equal(e.calls.length,0)});
 await t('split groups reject even when cache agrees with one',async()=>{let e=env({known:10,tabs:{1:{id:1,groupId:10,windowId:1},2:{id:2,groupId:20,windowId:2}}});await A.rejects(e.api.recoverCollectorGroup('T',{a:1,b:2},'a'),/AMBIGUOUS/)});
 await t('ungrouped task tabs split across windows: reject',async()=>{let e=env({groups:{},tabs:{1:{id:1,groupId:-1,windowId:1},2:{id:2,groupId:-1,windowId:2}}});await A.rejects(e.api.recoverCollectorGroup('T',{a:1,b:2},'a'),/AMBIGUOUS/);A.equal(e.calls.length,0)});
 await t('grouped and ungrouped task tabs split across windows: reject',async()=>{let e=env({tabs:{1:{id:1,groupId:10,windowId:1},2:{id:2,groupId:-1,windowId:2}}});await A.rejects(e.api.recoverCollectorGroup('T',{a:1,b:2},'a'),/AMBIGUOUS/);A.equal(e.calls.length,0)});
 await t('closed original group creates replacement group in verified task window',async()=>{
   const e=env({known:10,groups:{}}),r=await e.api.recoverCollectorGroup('T',{a:1,b:2},'a');
   A.equal(r.groupId,null);A.equal(r.windowId,1);
   const placed=await e.api.createRetryCollectorTab('https://example.org',r,'T');
   A.equal(placed.createdGroup,true);A.equal(placed.groupId,30);A.equal(placed.windowId,1);
   A.equal(e.tabs[1].groupId,10);A.equal(e.tabs[2].groupId,10);
 });
 await t('valid group receives only the new retry tab',async()=>{
   const e=env(),r=await e.api.recoverCollectorGroup('T',{a:1,b:2},'a');
   const placed=await e.api.createRetryCollectorTab('https://example.org',r,'T');
   A.equal(placed.tab.groupId,10);A.equal(e.calls[1][1].tabIds.join(','),'99');
   A.equal(e.tabs[1].groupId,10);A.equal(e.tabs[2].groupId,10);
 });
 await t('missing original group without a verified task window fails closed',async()=>{
   const e=env({groups:{},tabs:{}}),r=await e.api.recoverCollectorGroup('T',{},'a');
   await A.rejects(e.api.createRetryCollectorTab('https://example.org',r,'T'),/ORIGINAL_TASK_WINDOW_UNAVAILABLE/);
   A.equal(e.calls.length,0);A.equal(Object.keys(e.tabs).length,0);
 });
 await t('group disappearing during join aborts retry and never creates a replacement group',async()=>{
   const e=env({loseGroupDuringJoin:true}),r=await e.api.recoverCollectorGroup('T',{a:1,b:2},'a');
   await A.rejects(e.api.createRetryCollectorTab('https://example.org',r,'T'),/group lost/);
   A.equal(e.calls.filter(x=>x[0]==='group').length,1);
   A.equal(e.tabs[99],undefined);
   A.equal(e.tabs[1].groupId,10);A.equal(e.tabs[2].groupId,10);
 });
 await t('grouping failure: remove only untouched newly created tab',async()=>{let e=env({failGroup:true});await A.rejects(e.api.createRetryCollectorTab('https://example.org',{groupId:10,windowId:1,tabIds:[]},'T'),/group lost/);A.equal(e.tabs[99],undefined);A.ok(e.tabs[1]&&e.tabs[2])});
 await t('moved retry tab not accepted or closed',async()=>{let e=env({moveAfter:true});await A.rejects(e.api.createRetryCollectorTab('https://example.org',{groupId:10,windowId:1,tabIds:[]},'T'),/RETRY_GROUP_BINDING_UNVERIFIED/);A.ok(e.tabs[99]);A.ok(!e.calls.some(x=>x[0]==='remove'))});
 const writeFence=extract(background,'  const writeRetry=async snapshot=>{','  const stillRunning=');
 const block=extract(background,'    const latest=await mutate(async()=>{\n      const current=await readGalleryTask(taskId);','    // Replacement is committed:');
 for(const [name,options,success] of [['replace only chosen engine',{},true],['group changed',{groupId:20},false],['tab reused by other engine',{shared:true},false],['partial preserves old results',{partial:true},false],['task changed',{stale:true},false],['generation changed inside writer',{lateGeneration:true},false],['lease lost inside writer',{lateLease:true},false]])await t('actual retry commit callback: '+name,async()=>{
   const old={taskId:'T',images:[{engineId:'a',url:'old-a'},{engineId:'b',url:'old-b'}],engineTabs:{a:1,b:options.shared?99:2},engineStatuses:{a:{status:'done'},b:{status:'done'}}};let written=null;
   const c={taskId:'T',generation:1,sameTask:task=>task?.taskId==='T'&&(Number(task.createdAt)||0)===(Number(old.createdAt)||0),mutate:fn=>fn(),readGalleryTask:async()=>old,lease:{current:()=>!options.stale},uploadSession:null,retryPageReceipt:null,tab:{id:99},originalGroupId:10,originalWindowId:1,chrome:{tabs:{get:async()=>({id:99,groupId:options.groupId??10,windowId:1})}},engine:{id:'a'},statuses:{a:{status:options.partial?'partial':'done'}},sourceOverrides:()=>({}),staged:new Map([['new',{engineId:'a',url:'new-a'}]]),stillRunning:()=>false,writeGalleryTask:async(x,activate,canWrite)=>{A.equal(activate,false);A.equal(typeof canWrite,'function');if(options.lateLease)c.lease.current=()=>false;if(!canWrite(options.lateGeneration?{...old,createdAt:2}:old))return false;written=x;},committed:false};
   const r=vm.runInNewContext('(async()=>{const taskId=\"T\";'+writeFence+block+'})()',c);if(success){await r;A.equal(written.taskId,'T');A.equal(written.images.map(x=>x.url).join(','),'old-b,new-a');A.equal(written.engineTabs.a,99);A.equal(written.engineTabs.b,2);A.equal(c.committed,true)}else{await A.rejects(r);A.equal(written,null);A.equal(c.committed,false)}
 });
 // Keep the production close block bounded before the explicit retry-tab diagnostic.
 const closeStart=background.indexOf("    // Replacement is committed:"),closeEnd=background.indexOf("    void recordBugTraceBatch([{taskId,engineId:engine.id,collectorTabId:tab?.id,stage:\"RETRY_REPLACED\"",closeStart);
 A.ok(closeStart>=0&&closeEnd>closeStart,'retry close block and owned-tab diagnostic anchors');
 const closePrior=background.slice(closeStart,closeEnd);
 await t('successful retry only replaces selected engine tab inside validated original group',async()=>{
   const e=env(),oldTabSnapshot={...e.tabs[1]},original=await e.api.recoverCollectorGroup('T',{a:1,b:2},'a');
   const {tab,groupId}=await e.api.createRetryCollectorTab('https://example.org',original,'T');
   A.equal(Object.keys(e.tabs).length,3,'new A may coexist with old A and B before commit');
   const latest={engineTabs:{a:1,b:2}},snapshot={engineTabs:{...latest.engineTabs,a:tab.id}};
   await vm.runInNewContext('(async()=>{'+closePrior+'})()',{
    tab,latest,generation:1,originalGroupId:groupId,oldTabId:1,oldTabSnapshot,chrome:e.c.chrome,
    engine:{id:'a'},data:{},confirmedGalleryTab:async()=>1,traceCollectorClose:()=>{}
   });
   A.equal(Boolean(e.tabs[1]),false);
   A.equal(snapshot.engineTabs.a,99);
   A.equal(snapshot.engineTabs.b,2);
   A.deepEqual(e.tabs[2],{id:2,groupId:10,windowId:1});
 });
 await t('lost original group retries in a replacement group without moving original task tabs',async()=>{
   const e=env({groups:{}}),original=await e.api.recoverCollectorGroup('T',{a:1,b:2},'a');
   A.equal(original.groupId,null);A.equal(original.windowId,1);
   const placed=await e.api.createRetryCollectorTab('https://example.org',original,'T');
   A.equal(placed.createdGroup,true);A.equal(placed.groupId,30);A.equal(placed.windowId,1);
   A.equal(e.tabs[1].groupId,10);A.equal(e.tabs[2].groupId,10);
   A.equal(e.calls.filter(x=>x[0]==='group').length,1);
 });
 const failedRetry=extract(background,'      // Keep old image records and their binding','    }\n    return latest;\n    });');
 for(const count of [0,1])await t('retry failure keeps the recovery tab and conditionally binds it: old results '+count,async()=>{
   const retained={id:99,url:'https://example.org',groupId:10,windowId:1};
   const old={engineTabs:{a:1,b:2},engineStatuses:{b:{status:'done'}},images:count?[{engineId:'a'},{engineId:'b'}]:[{engineId:'b'}]};
   let saved;
   await vm.runInNewContext('(async()=>{'+failedRetry+'})()',{
    latest:old,taskId:'T',generation:1,retained,tab:retained,retryEntryUrl:retained.url,originalGroupId:10,groupConfirmed:true,
    retainedRetryPage:true,lease:{current:()=>true},engine:{id:'a',name:'A'},count,
    statuses:{},error:Error('No results'),JingSouUploadConfirmation:{classify:()=> 'NO_RESULTS'},
    stillRunning:()=>false,writeRetry:async next=>{saved=next;}
   });
   A.equal(saved.engineTabs.a,count?1:99);
   A.equal(saved.engineTabs.b,2);
   A.equal(saved.images,old.images);
   A.equal(saved.engineStatuses.a.retryPageRetained,true);
 });
 const sortCode=extract(gallery,'  const sort = $("#resultSort").value;','  const diagnosis =');
 const quality=require('../gallery-quality.js');const images=[{id:'a',width:800,height:600},{id:'b',width:2000,height:2000},{id:'c',width:0,height:0},{id:'d',width:1000,height:1000},{id:'e',width:1000,height:1000}];
 for(const [mode,want] of [['resolution-desc','bdeac'],['resolution-asc','adebc'],['default','abcde']])await t('actual gallery sorting block '+mode,()=>{let state={visible:images.slice()};vm.runInNewContext(sortCode,{state,$:()=>({value:mode}),JingSouGalleryQuality:quality});A.equal(state.visible.map(x=>x.id).join(''),want);A.equal(images.map(x=>x.id).join(''),'abcde')});
 const strictStart=gallery.indexOf('function galleryFilterReason(');
 const strictEnd=gallery.indexOf('\nfunction filterGalleryImages',strictStart);
 A.ok(strictStart>=0&&strictEnd>strictStart,'strict large filter helper exists');
 const qualityFixture={effectiveBytes:image=>Number(image.bytes)||0,classify:image=>({status:image.verified===true&&Number(image.originalWidth)*Number(image.originalHeight)>=4000000?'verified-large':'unverified-candidate'}),effectiveDimensions:image=>({width:Number(image.originalWidth)||0,height:Number(image.originalHeight)||0}),keepLarge:image=>image.verified===true&&Number(image.originalWidth)>=1600&&Number(image.originalHeight)>=1200};
 const largeState={quickFilter:'large',selectedOnly:false,activeEngineId:'',engineCatalog:[],engineStatuses:{},selected:new Set()};
 const largeFilters={minWidth:0,maxWidth:Infinity,minHeight:0,maxHeight:Infinity,minPixels:0,minBytes:0,maxBytes:Infinity,orientation:'all',urlFilter:'',keyword:'',visualRanking:false,keywordAllTerms:true};
 const largeFilter=new Function('state','resultSelectionId','isResultDecoration','gallerySourceMatches','JingSouPageTextIndex','JingSouGalleryQuality',gallery.slice(strictStart,strictEnd)+'\nreturn galleryFilterReason;')(
   largeState,image=>image.id||'',()=>false,()=>true,{score:()=>({matched:true})},qualityFixture);
 await t('高清大图 excludes unverified 32px preview',()=>A.equal(largeFilter({id:'preview',width:32,height:32,originalWidth:0,originalHeight:0,verified:false},largeFilters,largeState),'large-quality'));
 await t('高清大图 excludes unverified large-looking candidate',()=>A.equal(largeFilter({id:'candidate',width:3200,height:2400,originalWidth:3200,originalHeight:2400,verified:false},largeFilters,largeState),'large-quality'));
 await t('高清大图 accepts verified qualifying original',()=>A.equal(largeFilter({id:'original',width:32,height:32,originalWidth:3200,originalHeight:2400,verified:true},largeFilters,largeState),''));
 const submitCode=extract(second,' async function submit(){',' chrome.storage.onChanged.addListener');
 for(const [name,override,expected,closed] of [['success',{},1,true],['missing receipt',{answer:{ok:true}},1,false],['reference still pending',{referencePending:true},0,false],['reference failed',{referenceFailed:true},0,false],['no selected engine',{selectedIds:new Set()},0,false],['no query',{query:''},0,false],['duplicate submission',{submitting:true},0,false]])await t('actual second-search handler: '+name,async()=>{let calls=[],didClose=false;let c={sourceCurrent:()=>true,opened:true,sitesReady:true,referencePending:false,referenceFailed:false,submitting:false,session:1,reference:'data:image/png;base64,AA==',engineCache:[{id:'a'},{id:'b'}],selectedIds:new Set(['a']),draftId:'D',cancelBox:null,syncSubmit(){},close(){didClose=true},query:'garden',answer:{ok:true,opened:true,taskId:'t',galleryTabId:42},...override};c.$=id=>({value:c.query,textContent:''});c.chrome={runtime:{sendMessage:async m=>{calls.push(m);return c.answer}}};vm.createContext(c);await vm.runInContext(submitCode+'\nsubmit()',c);A.equal(calls.length,expected);A.equal(didClose,closed);if(expected){A.equal(calls[0].engines.length,1);A.equal(calls[0].engines[0].id,'a');A.equal(calls[0].sourceImage,c.reference);A.equal(calls[0].requestId,'D')}});
 const sourceBlock=extract(gallery,'function galleryCardImageSources(','function makeCard');
 const sourceResolver=new Function('state','JingSouGalleryQuality',sourceBlock+'\nreturn galleryCardImageSources;');
 const sourceImage={url:'https://preview.example/32x32.jpg',originalUrl:'https://preview.example/32x32.jpg',verifiedOriginalUrl:'https://cdn.example/original-3200.jpg',verified:true};
 const sourceQuality={verifiedOriginalMatches:image=>image?.verified===true};
 const highSources=sourceResolver({quickFilter:'large'},sourceQuality)(sourceImage);
 await t('HD-only card prefers the byte-verified original over a 32px provider preview',()=>A.deepEqual(highSources,['https://cdn.example/original-3200.jpg','https://preview.example/32x32.jpg']));
 await t('ordinary gallery cards retain the lightweight provider preview',()=>A.deepEqual(sourceResolver({quickFilter:'all'},sourceQuality)(sourceImage),['https://preview.example/32x32.jpg']));
 await t('unverified large-looking candidates never become the displayed HD original',()=>A.deepEqual(sourceResolver({quickFilter:'large'},sourceQuality)({...sourceImage,verified:false}),['https://preview.example/32x32.jpg']));
 await t('verified original falls back to preview when the original URL is also the preview',()=>A.deepEqual(sourceResolver({quickFilter:'large'},sourceQuality)({...sourceImage,url:sourceImage.verifiedOriginalUrl,originalUrl:sourceImage.verifiedOriginalUrl}),['https://cdn.example/original-3200.jpg']));
 const cardStart=gallery.indexOf('function makeCard('),cardEnd=gallery.indexOf('function ',cardStart+12),cardSource=gallery.slice(cardStart,cardEnd);
 await t('actual gallery card tries verified original then falls back to preview on load error',()=>{A.match(cardSource,/const imageSources=galleryCardImageSources\(image\)/);A.match(cardSource,/imageSourceIndex\+1<imageSources\.length/);A.match(cardSource,/if\(imageSources\[0\]\)img\.src=imageSources\[0\]/);});
  const loadStart=gallery.indexOf('  img.addEventListener("load", () => {');
  const loadBodyStart=loadStart+'  img.addEventListener("load", () => {'.length;
  const loadEnd=gallery.indexOf('\n  });',loadStart);
  A.ok(loadStart>=0&&loadEnd>loadBodyStart,'actual gallery image load handler exists');
  const loadBody=gallery.slice(loadBodyStart,loadEnd);
  const runImageLoad=new Function(
    'state','cardTaskId','cardCreatedAt','img','card','reportFirstVisibleImageReady',
    'image','size','badge','resolutionLevel','JingSouGalleryQuality','dimensionsRenderTimer',
    'clearTimeout','setTimeout','render','imageSourceIndex','imageSources','resultSelectionId',
    loadBody
  );
  function imageLoadFixture({quickFilter,sourceIndex,loadedUrl,loadedWidth,loadedHeight,previewWidth=32,previewHeight=32,sameUrl=false}){
    const originalUrl='https://cdn.example/original-3200.jpg';
    const previewUrl=sameUrl?originalUrl:'https://preview.example/32x32.jpg';
    const raw={resultId:'same-card',url:previewUrl,originalUrl:previewUrl,width:previewWidth,height:previewHeight,
      originalVerified:true,verifiedOriginalUrl:originalUrl,originalWidth:3200,originalHeight:2400};
    const image={...raw},state={taskId:'T',taskCreatedAt:9,images:[raw],quickFilter};
    const img={naturalWidth:loadedWidth,naturalHeight:loadedHeight,isConnected:true};
    const card={classList:{remove(){}}},size={textContent:''},badge={textContent:'' };
    let renderCalls=0;
    const quality={
      verifiedOriginalMatches:row=>row?.originalVerified===true&&row?.verifiedOriginalUrl===originalUrl,
      effectiveDimensions:row=>row?.originalVerified
        ?{width:row.originalWidth,height:row.originalHeight,source:'verified-original'}
        :{width:row.width,height:row.height,source:'preview'}
    };
    const imageSources=quickFilter==='large'?[...new Set([originalUrl,previewUrl])]:[previewUrl];
    A.equal(imageSources[sourceIndex],loadedUrl,'fixture loaded source must match its source index');
    runImageLoad(state,'T',9,img,card,()=>{},image,size,badge,()=> '大图',quality,0,()=>{},
      ()=>{renderCalls++;return 1;},()=>{},sourceIndex,imageSources,row=>row.resultId);
    return {image,raw,size,badge,renderCalls,quality};
  }
  const originalLoaded=imageLoadFixture({quickFilter:'large',sourceIndex:0,
    loadedUrl:'https://cdn.example/original-3200.jpg',loadedWidth:3200,loadedHeight:2400});
  await t('verified original load preserves the provider preview pixel fields',()=>{
    A.equal(originalLoaded.image.width,32);A.equal(originalLoaded.image.height,32);
    A.equal(originalLoaded.raw.width,32);A.equal(originalLoaded.raw.height,32);
    A.match(originalLoaded.size.textContent,/原图/);A.equal(originalLoaded.renderCalls,0);
  });
  const fallbackPreview=imageLoadFixture({quickFilter:'large',sourceIndex:1,
    loadedUrl:'https://preview.example/32x32.jpg',loadedWidth:32,loadedHeight:32,previewWidth:0,previewHeight:0});
  await t('HD original failure fallback records only the preview natural dimensions',()=>{
    A.equal(fallbackPreview.image.width,32);A.equal(fallbackPreview.image.height,32);
    A.equal(fallbackPreview.raw.width,32);A.equal(fallbackPreview.raw.height,32);
    A.equal(fallbackPreview.size.textContent,"32 × 32 · 预览（原图加载失败）");
  });
  const ordinaryPreview=imageLoadFixture({quickFilter:'all',sourceIndex:0,
    loadedUrl:'https://preview.example/32x32.jpg',loadedWidth:32,loadedHeight:32,previewWidth:0,previewHeight:0});
  await t('ordinary view records preview pixels even when a verified original exists',()=>{
    A.equal(ordinaryPreview.image.width,32);A.equal(ordinaryPreview.image.height,32);
    A.equal(ordinaryPreview.raw.width,32);A.equal(ordinaryPreview.raw.height,32);
  });
  const sharedOriginalPreview=imageLoadFixture({quickFilter:'large',sourceIndex:0,
    loadedUrl:'https://cdn.example/original-3200.jpg',loadedWidth:3200,loadedHeight:2400,sameUrl:true});
  await t('same verified URL serves as original and preview and records the shared natural dimensions',()=>{
    A.equal(sharedOriginalPreview.image.width,3200);A.equal(sharedOriginalPreview.image.height,2400);
    A.equal(sharedOriginalPreview.raw.width,3200);A.equal(sharedOriginalPreview.raw.height,2400);
    A.equal(sharedOriginalPreview.renderCalls,1);
    sharedOriginalPreview.raw.originalVerified=false;
    A.deepEqual(sharedOriginalPreview.quality.effectiveDimensions(sharedOriginalPreview.raw),{width:3200,height:2400,source:'preview'});
  });
 console.log(`${n}/${n} actual-source VM checks PASS (mocked browser APIs; not native)`);
})().catch(e=>{console.error(e);process.exitCode=1});
