'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
async function exercise(s,html,css,A){
 const cut=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);if(i<0||j<i)throw Error('source anchor '+a);return s.slice(i,j)};
 const rows=[],test=async(name,fn)=>{try{await fn();rows.push({name,pass:true})}catch(e){rows.push({name,pass:false,error:String(e.message||e)})}};
 const normalizerStart=s.indexOf('function normalizeGalleryTaskCategory('),normalizerEnd=s.indexOf('\nfunction inferEngineCategory(',normalizerStart);
 A.ok(normalizerStart>=0&&normalizerEnd>normalizerStart,'gallery task category normalizer exists');
 const normalizeGalleryTaskCategory=new Function(s.slice(normalizerStart,normalizerEnd)+'\nreturn normalizeGalleryTaskCategory;')();
 const generationStart=s.indexOf("function captureGalleryGeneration("),generationEnd=s.indexOf("const state =",generationStart);
 A.ok(generationStart>=0&&generationEnd>generationStart,"retry generation token helpers are present");
 const generationState={taskId:"task-a",taskCreatedAt:10};
 const syncStart=s.indexOf("function syncPageCollectionResume("),syncEnd=s.indexOf("\nfunction ",syncStart+1),syncCode=s.slice(syncStart,syncEnd);A.ok(syncStart>=0&&syncEnd>syncStart,"page continuation resume helper is present");
 const generationApi=new Function("state","galleryGenerationValue",s.slice(generationStart,generationEnd)+";return {captureGalleryGeneration,galleryGenerationIsCurrent};")(generationState,v=>Number.isSafeInteger(Number(v))&&Number(v)>0?Number(v):null);
 const generationToken=generationApi.captureGalleryGeneration();
 A.equal(generationApi.galleryGenerationIsCurrent(generationToken),true);
 generationState.taskCreatedAt=11;
 A.equal(generationApi.galleryGenerationIsCurrent(generationToken),false,"a generation change during async retry invalidates the captured token");
 const batchRetry=s.slice(s.indexOf("retrySelected.addEventListener"),s.indexOf("toolbar.append(retrySelected)"));
 A.match(batchRetry,/captureGalleryGeneration\(\)/);A.match(batchRetry,/!galleryGenerationIsCurrent\(generation\)/);
 A.match(batchRetry,/taskCreatedAt:generation\.createdAt/,"batch retry submits the captured generation");
 const singleRetry=s.slice(s.indexOf("async function retryFailedImage"),s.indexOf("function handleStorageUpdate"));
 A.match(singleRetry,/captureGalleryGeneration\(\)/);A.match(singleRetry,/!galleryGenerationIsCurrent\(generation\)/);
 A.match(singleRetry,/taskCreatedAt:generation\.createdAt/,"single retry submits the captured generation");
 const sourceActionStart=s.indexOf('const topLeft = createCornerActions("corner-tl");');
 const sourceActionEnd=s.indexOf('const topRight = createCornerActions("corner-tr");',sourceActionStart);
 A.ok(sourceActionStart>=0&&sourceActionEnd>sourceActionStart,'top-left source action remains present');
 const sourceAction=s.slice(sourceActionStart,sourceActionEnd);
 A.ok(sourceAction.includes('createSourceLink(image,topLeftSource,"来源网址")')&&sourceAction.includes('bindCardNavigation(sourceLink,image,cardTaskId,cardCreatedAt,"source",topLeftSource)'),'来源网址 opens validated source page');
 A.equal(sourceAction.includes('copyImageLink'),false,'来源网址 does not copy image CDN');
 A.ok(sourceAction.includes('createUnavailableSourceBadge(image,"来源网址")'),'missing source stays explicitly unavailable');
 const ids=['newSearch','searchSelected','sendToKeyword','localHdRules','continueEngineResults','indexPublisherPages','calculateVisual','checkPixelDuplicates','resetPixelEvidence','verifyHighResolution','migrateSavedPhotoEvidence','download','learnSelectedGalleryImage','exportCurrentBugChain'];
 const scoped=new Set(['localHdRules','indexPublisherPages','calculateVisual','checkPixelDuplicates','resetPixelEvidence','verifyHighResolution']);
 const handlers={searchSelected:'searchSelected',sendToKeyword:'sendToKeywordSearch',download:'downloadSelected',exportCurrentBugChain:'exportCurrentBugChain'};
 function fixture(){
  const state={taskId:'T',taskCreatedAt:1,engineCategory:'keyword',images:[{resultId:'a',url:'https://a.example/a'},{resultId:'b',url:'https://b.example/b'}],visible:[{resultId:'a'}],selected:new Set(['b']),selectedOnly:true,activeEngineId:'bing',sourceImage:'old-image',searchValue:'old query',textConstraints:{manual:'old'},rotationDraft:{task:'T',generation:1},engineStatuses:{bing:{status:'done'}}};
  const nodes={},calls=[];const $=id=>nodes[id]??(nodes[id]={textContent:'',value:'',disabled:false,hidden:false,events:{},addEventListener(k,f){this.events[k]=f;}});
  const env={state,$,galleryGenerationValue:v=>Number.isSafeInteger(Number(v))&&Number(v)>0?Number(v):null,resultSelectionId:x=>x.resultId,document:{querySelector:()=>null},URLSearchParams:class{get(){return null}},location:{search:''},invalidatePixelEvidence:()=>{},sourceConsoleSignature:()=>'',visualRecords:new Map(),renderSourceConsole:()=>{},showDownloadAudit:()=>{},reconcileEngineStatuses:(_i,x)=>x,normalizeGalleryTaskCategory,inferEngineCategory:()=> 'keyword',refreshSearchFeedback:()=>{},renderReferencePreview:()=>{},applyEngineStatuses:()=>{},scheduleProgressiveRender:()=>{},clearSearchFeedback:()=>{},render:()=>calls.push(['render']),confirm:()=>true,alert:()=>{},navigator:{locks:{},clipboard:{writeText:async url=>calls.push(['clipboard',url])}},chrome:{action:{openPopup:async()=>calls.push(['newSearch'])},storage:{local:{get:async()=>({}),set:async()=>{}},session:{}},runtime:{sendMessage:async m=>{calls.push(['submit',m]);return {ok:true,opened:true,galleryTabId:8,taskId:'new'}},getURL:x=>x},tabs:{create:async options=>calls.push(['tab',options?.url||''])}},JingSouGalleryQuality:{migrateSavedPhotoEvidence:async()=>({matched:1,changed:0,upgraded:0,unresolved:0,conflicts:0})},crypto:{randomUUID:()=> 'request'},jingsouVisibleEngines:x=>x,JingSouKeywordEngineSelection:{prepareCatalog:x=>x,enabledForCatalog:()=>new Set(['bing'])},ENGINE_CATALOG:[{id:'bing'}],DEFAULT_ENABLED:{},getChosenMaxUrlImage:()=>({resultId:'b',url:'https://b.example/b',originalUrl:'https://b.example/original'})};
  for(const [k,v] of Object.entries(handlers))env[v]=()=>calls.push([k,state.taskId,[...state.selected]]);
  for(const [fn,id] of [['showLocalHdBatch','localHdRules'],['indexPublisherPages','indexPublisherPages'],['calculateVisualSimilarity','calculateVisual'],['checkPixelDuplicates','checkPixelDuplicates'],['verifyHighResolutionSelection','verifyHighResolution']])env[fn]=(...args)=>calls.push([id,args.flat().filter(x=>x?.resultId).map(x=>x.resultId)]);
  env.invalidatePixelEvidence=(x,opts)=>{if(!opts)calls.push(['resetPixelEvidence',x===null?'all':x.map(r=>r.resultId)]);};
  env.continueSelectedEngine=()=>calls.push(['continueEngineResults','selected']);env.continueTaskEngines=()=>calls.push(['continueEngineResults','all']);
  const lines=s.split('\n'),wiring=lines.filter(l=>ids.some(id=>id!=='learnSelectedGalleryImage'&&id!=='migrateSavedPhotoEvidence'&&(l.includes(`$("#${id}").addEventListener`)||l.includes(`bindGalleryScope("${id}"`)))).join('\n');
  const code='let galleryStorageEpoch=0,visualReferenceIdentity=state.sourceImage,galleryKeywordCurrentTask="",galleryKeywordOmitReference=false,selectionAnchorId="b",budgetPage=2,previousBudgetPage=2,previousGalleryScroll=100,virtualStamp="old",masonryPlan={},'+ 'unused=0;\n'+syncCode+'\n'+cut('function galleryActionImages(','async function init()')+cut('function handleStorageUpdate(','// A text-only task')+cut('function setupGalleryKeywordBar(','async function sendToKeywordSearch()')+'\n'+wiring+'\n'+cut('  $("#migrateSavedPhotoEvidence")?.addEventListener','  let keywordFilterTimer')+'\n'+cut('$("#learnSelectedGalleryImage").onclick=','// Imported evidence joins')+'\nreturn {update:handleStorageUpdate,setup:setupGalleryKeywordBar,submit:submitGalleryLiveKeyword,scope:galleryActionImages,inspect:()=>({selectionAnchorId,budgetPage,previousBudgetPage,previousGalleryScroll,virtualStamp,masonryPlan,galleryKeywordOmitReference}),omit:()=>{galleryKeywordOmitReference=true;}};';
  const api=new Function(...Object.keys(env),code)(...Object.values(env));api.setup('T','old query','keyword',1);
  const update=(patch={})=>api.update({extractedImages:{newValue:{taskId:'T',createdAt:1,images:state.images,engineCategory:'keyword',engineStatuses:state.engineStatuses,...patch}}},'local');
  return {state,$,calls,api,env,update,click:async(id,event='click')=>{const node=$('#'+id),f=node.events[event]||node.onclick;if(!f)throw Error('missing binding '+id);await f({currentTarget:node,preventDefault(){}});}};
 }
 const primary=html.match(/<div class="source-search-actions"[\s\S]*?<\/div>\s*<div class="source-actions"[\s\S]*?<\/div>/)?.[0]||'';
 A.equal((primary.match(/<button\b/g)||[]).length,8,'exactly eight primary sidebar actions remain visible');
 A.equal(html.includes('id="searchMaxUrl"'),false,'redundant toolbar link-to-MaxURL action is removed');
 A.match(s,/createImageAction\("找大图"/,'single-image card-level 找大图 action remains');
 const maintenanceStart=html.indexOf('<details id="galleryEvidenceMaintenance"'),maintenanceEnd=html.indexOf('</details>',maintenanceStart),integrityAt=html.indexOf('id="verifySavedFileAction"');
 A.ok(maintenanceStart>=0&&integrityAt>maintenanceStart&&integrityAt<maintenanceEnd,'image integrity check remains available under Validation Records');
 A.ok(s.includes('$("#verifySavedFileAction").addEventListener("click"'),'moved integrity control retains its production handler');
 for(const id of ids)await test('actual HTML and handler '+id,async()=>{A.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);const f=fixture(),node=f.$('#'+id);A.ok(typeof(node.events.click||node.onclick)==='function');if(scoped.has(id)){await f.click(id);const call=f.calls.find(x=>x[0]===id);A.equal(JSON.stringify(call?.[1]),JSON.stringify(['b']));f.calls.length=0;await f.click(id,'contextmenu');const all=f.calls.find(x=>x[0]===id);A.equal(JSON.stringify(all?.[1]),JSON.stringify(id==='resetPixelEvidence'?'all':['a','b']));}else if(id==='continueEngineResults'){await f.click(id);await f.click(id,'contextmenu');A.equal(f.calls.filter(x=>x[0]===id).length,2);}else if(id==='migrateSavedPhotoEvidence'){await f.click(id);A.ok(f.$('#highResolutionStatus').textContent.includes('匹配 1'));}else if(id==='learnSelectedGalleryImage'){await f.click(id);A.ok(f.$('#galleryLearningStatus').textContent.includes('选中一张'));}else{await f.click(id);A.ok(f.calls.some(x=>x[0]===id));}});
 await test('legacy design task maps to keyword without mutating task, generation or gallery identity',async()=>{const f=fixture(),images=f.state.images,selected=[...f.state.selected],rotation=f.state.rotationDraft;f.update({engineCategory:'design'});A.equal(f.state.engineCategory,'keyword');A.equal(f.state.taskId,'T');A.equal(f.state.taskCreatedAt,1);A.equal(f.state.images,images);A.deepEqual([...f.state.selected],selected);A.equal(f.state.sourceImage,'old-image');A.equal(f.state.searchValue,'old query');A.equal(f.state.rotationDraft,rotation);});
  for(const variant of ['new-task','new-generation','same-generation'])await test('shared state transition '+variant,async()=>{const f=fixture();f.$('#galleryLiveKeyword').value='typed draft';f.api.omit();f.update(variant==='new-task'?{taskId:'U',createdAt:1}:variant==='new-generation'?{createdAt:2}:{});const changed=variant!=='same-generation';A.equal(f.state.selected.size,changed?0:1);A.equal(f.state.selectedOnly,!changed);A.equal(f.state.activeEngineId,changed?'':'bing');A.equal(f.state.sourceImage,changed?'':'old-image');A.equal(f.state.searchValue,changed?'':'old query');A.equal(f.$('#galleryLiveKeyword').value,changed?'':'typed draft');A.equal(f.api.inspect().galleryKeywordOmitReference,!changed);if(changed){A.equal(f.api.inspect().selectionAnchorId,null);A.equal(f.api.inspect().budgetPage,0);A.equal(f.state.rotationDraft,null);}});
 await test('same-generation append retains offscreen selected item for all scope operations',async()=>{const f=fixture();f.update({images:[...f.state.images,{resultId:'c'}]});for(const id of scoped){f.calls.length=0;await f.click(id);A.equal(JSON.stringify(f.calls.find(x=>x[0]===id)?.[1]),'["b"]');}});
 await test('new generation cannot implicitly apply previous selection',async()=>{const f=fixture();f.update({createdAt:2,images:[{resultId:'b',url:'https://new.example/b'}]});for(const id of scoped){f.calls.length=0;await f.click(id);A.equal(f.calls.filter(x=>x[0]===id).length,0);}});
 await test('keyword draft reinitializes after reverse task',async()=>{const f=fixture();f.update({taskId:'U',engineCategory:'reverse',createdAt:2});A.equal(f.$('#galleryLiveKeywordBar').hidden,true);f.update({taskId:'T',engineCategory:'keyword',createdAt:3,searchValue:'fresh'});A.equal(f.$('#galleryLiveKeyword').value,'fresh');});

 // Selected IDs may be reused by a same-generation refresh. A real selection
 // must stay with the same unique preview/source/candidate, not the new card.
 for(const variant of ['unchanged','reorder','append','metadata','audit','preview','engine','source','source-membership','original','candidate','candidate-list','variant','removed','duplicate-before','duplicate-after','anchor-only'])await test('same generation selection '+variant,async()=>{
   const f=fixture(),old=f.state.images[1];
   Object.assign(old,{engineId:'bing',sourcePage:'https://source.example/a',sourcePages:['https://source.example/a'],originalUrl:'https://b.example/original',originalCandidateUrl:'https://b.example/large',originalCandidateUrls:['https://b.example/large'],variants:[{url:'https://b.example/variant',width:100}]});
   if(variant==='duplicate-before')f.state.images.push({...old});
   if(variant==='anchor-only')f.state.selected.clear();
   let fresh=f.state.images.map(x=>JSON.parse(JSON.stringify(x))),row=fresh[1];
   if(variant==='reorder')fresh.reverse();
   if(variant==='append')fresh.push({resultId:'c',url:'https://c.example/c'});
   if(variant==='metadata'){row.title='fresh';row.width=600;row.variants[0].width=900;}
   if(variant==='audit'){row.originalVerified=true;row.originalWidth=4000;row.photoEvidenceSyncStatus='synced';}
   if(variant==='preview'||variant==='anchor-only')row.url='https://b.example/replacement';
   if(variant==='engine')row.engineId='yandex';
   if(variant==='source')row.sourcePage='https://source.example/b';
   if(variant==='source-membership')row.sourcePages.push('https://source.example/b');
   if(variant==='original')row.originalUrl='https://b.example/other';
   if(variant==='candidate')row.originalCandidateUrl='https://b.example/other';
   if(variant==='candidate-list')row.originalCandidateUrls.push('https://b.example/other');
   if(variant==='variant')row.variants[0].url='https://b.example/other';
   if(variant==='removed')fresh=fresh.filter(x=>x.resultId!=='b');
   if(variant==='duplicate-before')fresh.pop();
   if(variant==='duplicate-after')fresh.push({...row});
   f.update({images:fresh});
   const retain=['unchanged','reorder','append','metadata','audit'].includes(variant);
   A.equal(f.state.selected.size,retain?1:0);A.equal(f.api.inspect().selectionAnchorId,retain?'b':null);
   for(const id of scoped){f.calls.length=0;await f.click(id);A.equal(f.calls.filter(x=>x[0]===id).length,retain?1:0);}
 });

 // Engine-tile pointer contract: no ambiguous Shift+right gesture remains.
 A.ok(s.includes("Ctrl+右击采集当前页"));A.ok(s.includes("Shift+左击续采"));A.ok(s.includes("Shift+右击保留浏览器菜单"));A.ok(!s.includes("Shift+右击采集当前页"));
 A.ok(html.includes("Ctrl+右击采集当前页"));A.ok(html.includes("Shift+右击保留浏览器菜单"));A.ok(!html.includes("Shift+右击采集当前页"));
 await test('engine tile gestures: click, double-click, retry and collection modifiers',async()=>{
  const gestureSource=cut('function bindEngineTileGestures(', '\nasync function renderSourceConsole()');
  const calls=[],handlers={},pending=new Map();let timerId=0;
  const env={state:{taskId:'T',taskCreatedAt:1},isCustomReverseEngine:()=>false,
   collectExistingEngineFromGallery:(_engine,more)=>calls.push(['collect',more]),
   filterEngine:()=>calls.push(['filter']),openEnginePage:()=>calls.push(['open']),retryEngine:()=>calls.push(['retry']),
   setTimeout:fn=>{const id=++timerId;pending.set(id,fn);return id;},clearTimeout:id=>pending.delete(id)};
  const bind=new Function(...Object.keys(env),'let engineClickTimer=null;\n'+gestureSource+'\nreturn bindEngineTileGestures;')(...Object.values(env));
  const button={isConnected:true,addEventListener:(name,fn)=>{handlers[name]=fn;}};
  bind(button,{id:'yandex-kz',category:'reverse',name:'Yandex KZ'});
  const event=(mods={})=>({detail:mods.detail??1,shiftKey:!!mods.shiftKey,ctrlKey:!!mods.ctrlKey,prevented:false,preventDefault(){this.prevented=true;}});
  handlers.click(event());for(const fn of pending.values())fn();pending.clear();A.deepEqual(calls,[['filter']]);calls.length=0;
  handlers.click(event());handlers.dblclick(event({detail:2}));for(const fn of pending.values())fn();pending.clear();A.deepEqual(calls,[['open']]);calls.length=0;
  let e=event({shiftKey:true});handlers.click(e);A.equal(e.prevented,true);A.deepEqual(calls,[['collect',true]]);calls.length=0;
  e=event({ctrlKey:true});handlers.contextmenu(e);A.equal(e.prevented,true);A.deepEqual(calls,[['collect',false]]);calls.length=0;
  e=event({shiftKey:true});handlers.contextmenu(e);A.equal(e.prevented,false);A.deepEqual(calls,[]);
  e=event({shiftKey:true,ctrlKey:true});handlers.contextmenu(e);A.equal(e.prevented,false);A.deepEqual(calls,[]);
  e=event();handlers.contextmenu(e);A.equal(e.prevented,true);A.deepEqual(calls,[['retry']]);calls.length=0;
  e=event({shiftKey:true,ctrlKey:true});handlers.click(e);A.equal(e.prevented,true);A.deepEqual(calls,[]);
  handlers.click(event());env.state.taskCreatedAt=2;for(const fn of pending.values())fn();pending.clear();A.deepEqual(calls,[]);
  const candidateHandlers={},candidateButton={isConnected:true,addEventListener:(name,fn)=>{candidateHandlers[name]=fn;}};
  bind(candidateButton,{id:'pending-design-site',category:'design',name:'Pending design',registryClass:'candidate',registryStatus:'pending-review',enabled:false,executable:false});
  e=event({ctrlKey:true});candidateHandlers.contextmenu(e);A.deepEqual(calls[],[], 'pending candidate must stay non-collectable');
  const legacyHandlers={},legacyButton={isConnected:true,addEventListener:(name,fn)=>{legacyHandlers[name]=fn;}};
  bind(legacyButton,{id:'legacy-design-query',category:'design',name:'Legacy design query',mode:'keyword'});
  e=event({ctrlKey:true});legacyHandlers.contextmenu(e);A.deepEqual(calls,[['collect',false]],'legacy formal design query remains collectable');
 });
 // Unified horizontal brand rail: preserve configured brand/region order
 // and reuse the exact existing engine tile gesture/status implementation.
 A.ok(html.includes('<option value="unified" selected>品牌横向统一栏</option>'));
 for(const mode of ['all','task','brand','flat'])A.ok(html.includes('value="'+mode+'"'),"existing engine display mode remains available: "+mode);
 A.ok(html.includes('id="engineStripCategory"')&&html.includes('id="engineStripSearch"'));
 A.ok(css.includes('.engine-unified-bar')&&/engine-unified-bar[^}]*overflow-x:auto/.test(css));
 A.ok(css.includes('.engine-unified-engine-list')&&css.includes('.engine-unified-region'));
 const unifiedStart=s.indexOf("  function unifiedBrands(items){");
 const unifiedEnd=s.indexOf("\n  function folder(",unifiedStart);
 A.ok(unifiedStart>=0&&unifiedEnd>unifiedStart,"unified brand renderer is scoped within the existing source console");
 const unifiedSource=s.slice(unifiedStart,unifiedEnd);
 A.match(unifiedSource,/for\(const engine of items\)/);
 A.match(unifiedSource,/jingsouEngineBrand\(engine\)/);
 A.match(unifiedSource,/galleryRegionIdentity\(engine\)/);
 A.match(unifiedSource,/makeTile\(engine\)/);
 A.match(unifiedSource,/tile\.classList\.add\("engine-unified-tile"\)/);
 A.ok(!/\.sort\(/.test(unifiedSource),"renderer must not override configured order");
 A.ok(s.includes("if(mode==='unified'){"));
 A.ok(s.includes('const grouped=mode==="all"||mode==="task"||mode==="unified"'));
 A.ok(s.includes('groupPanel.className="engine-unified-groups"'));
 A.ok(s.includes("function folder(name,key,items,open,showEngines=true)"));
 A.ok(s.includes("folder(name,'group:'+name,items,i===0,false)"));
 A.ok(s.includes("if(!showEngines){content.className='engine-folder-note'"));
 A.ok(s.includes('const grouped=mode==="all"||mode==="task"||mode==="unified"'));
 A.ok(s.includes("host.replaceChildren(unifiedBrands(visibleRows),groupPanel)"));
 class TestNode{
  constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.className="";this.textContent="";this.classList={add:name=>{this.className=(this.className+" "+name).trim();}};}
  append(...nodes){this.children.push(...nodes);}
  setAttribute(name,value){this.attributes[name]=value;}
 }
 const env={document:{createElement:tag=>new TestNode(tag)},jingsouEngineBrand:e=>e.brand,jingsouEngineIcon:()=>"",
  galleryRegionIdentity:e=>({region:e.region}),makeTile:e=>{const node=new TestNode("button");node.dataset.engineId=e.id;return node;}};
 const renderUnified=new Function(...Object.keys(env),unifiedSource+"\nreturn unifiedBrands;")(...Object.values(env));
 const rendered=renderUnified([
  {id:"google-hk",brand:"Google",region:"HK"},
  {id:"bing-us",brand:"Bing",region:"US"},
  {id:"google-jp",brand:"Google",region:"JP"},
  {id:"yandex-kz",brand:"Yandex",region:"KZ"},
  {id:"pinterest-lens",brand:"Pinterest",region:"INTL"},
  {id:"baidu-image",brand:"百度",region:"CN"}
 ]);
 A.deepEqual(rendered.children.map(group=>group.dataset.brandName),["Google","Bing","Yandex","Pinterest","百度"]);
 A.deepEqual(rendered.children[0].children[1].children.map(tile=>tile.dataset.engineId),["google-hk","google-jp"]);
 A.equal(rendered.children[0].children[1].children[0].children[0].textContent,"HK");
 A.ok(rendered.children[0].children[1].children[0].className.includes("engine-unified-tile"));
 A.ok(unifiedSource.includes('identity.region||"默认"'));
 return rows;
}
exercise(fs.readFileSync('gallery.js','utf8'),fs.readFileSync('gallery.html','utf8'),fs.readFileSync('gallery.css','utf8'),A).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
