'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
async function exercise(S,B,A,URL,URLSearchParams){
 const rows=[];const test=async(name,fn)=>{try{await fn();rows.push({name,pass:true})}catch(e){rows.push({name,pass:false,error:String(e.message||e)})}};
 const clone=x=>JSON.parse(JSON.stringify(x));const image=(id)=>({resultId:id,engineId:'bing',url:'https://img.test/'+id+'.jpg',originalUrl:'https://img.test/'+id+'.jpg'});
 const seed=()=>({taskId:'T',createdAt:1,total:1,title:'T',kind:'image',status:'paused',results:[{index:0,fileName:'a.png',sourceImage:'data:image/png;base64,AA==',status:'done',images:[image('a'),image('b')],engineStatuses:{}}]});
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);if(i<0||j<=i)throw Error('anchor '+a);return s.slice(i,j)};
 function fixture(){
  const nodes={},messages=[];const $=id=>nodes[id]??(nodes[id]={textContent:'',disabled:false,replaceChildren(){},classList:{toggle(){}}});
  const prefix=S.slice(0,S.indexOf('const $ = (selector)'));
  const src=prefix+cut(S,'async function refreshTask()','function renderItem(')+cut(S,'function allResults()','function bindBoxSelection()');
  const disk={get:async()=>seed()};
  const env={$,URLSearchParams,location:{search:'?task=T'},JingsouTaskDB:disk,renderItem:()=>({}),document:{querySelectorAll:()=>[]},chrome:{runtime:{sendMessage:async m=>{messages.push(m);return {ok:true,count:m.images?.length||0}}}}};
  const api=new Function(...Object.keys(env),src+'\nreturn {updateTask,refreshTask,control,allResults,downloadSelected,selected,get:()=>task};')(...Object.values(env));
  return {api,$,disk,messages};
 }
 for(const mode of ['same','append','replaced','reordered','removed','new-generation','missing','original-changed','source-changed'])await test('selection '+mode,async()=>{
  const f=fixture(),a=seed();f.api.updateTask(a);f.api.selected.add('0:0');const next=clone(a);
  if(mode==='append')next.results[0].images.push(image('c'));
  if(mode==='replaced')next.results[0].images[0]=image('z');
  if(mode==='reordered')next.results[0].images.reverse();
  if(mode==='removed')next.results[0].images.shift();
  if(mode==='new-generation')next.createdAt=2;
  if(mode==='original-changed')next.results[0].images[0].originalUrl='https://img.test/changed';
  if(mode==='source-changed')next.results[0].images[0].sourcePage='https://p.test/';
  f.api.updateTask(mode==='missing'?null:next);
  const keep=['same','append'].includes(mode);A.equal(f.api.selected.size,keep?1:0);await f.api.downloadSelected();A.equal(f.messages.length,keep?1:0);
  if(keep)A.equal(f.messages[0].images[0].resultId,'a');
  if(mode==='missing')A.equal(f.api.get(),null);
 });
 await test('refresh older response cannot overwrite newer task',async()=>{const f=fixture(),a=seed(),b=clone(a);b.results[0].images=[image('new')];let resolve;const pending=new Promise(r=>resolve=r);let n=0;f.disk.get=()=>++n===1?pending:Promise.resolve(b);const first=f.api.refreshTask();await f.api.refreshTask();resolve(a);await first;A.equal(f.api.get().results[0].images[0].resultId,'new')});
 for(const kind of ['image','keyword','design','invalid-keyword','wrong-generation','wrong-sender'])await test('snapshot '+kind,async()=>{
  const task=seed(),row=task.results[0];if(['keyword','design','invalid-keyword'].includes(kind)){task.kind='keyword';row.sourceImage='garden';row.fileName=kind==='invalid-keyword'?'different':'garden';task.engines=[{category:kind==='design'?'design':'keyword'}]}
  let snapshot=null;
  const env={URL,structuredClone:clone,crypto:{randomUUID:()=> 'new'},chrome:{runtime:{id:'id',getURL:p=>'chrome-extension://id/'+p}},JingsouTaskDB:{get:async()=>task},publishLegacyGallery:async x=>snapshot=x};
  const fn=new Function(...Object.keys(env),cut(B,'async function openBatchItemGallery(','async function batchSearch(')+'\nreturn openBatchItemGallery;')(...Object.values(env));
  let err;try{await fn({taskId:'T',createdAt:kind==='wrong-generation'?2:1,index:0},{id:'id',url:'chrome-extension://id/'+(kind==='wrong-sender'?'gallery':'batch')+'.html?task=T'})}catch(e){err=e}
  if(['invalid-keyword','wrong-generation','wrong-sender'].includes(kind)){A.ok(err);A.equal(snapshot,null)}else{A.equal(!!err,false);A.equal(snapshot.engineCategory,kind==='image'?'reverse':kind==='design'?'keyword':kind);A.equal(snapshot.searchValue,row.sourceImage);A.equal(snapshot.sourceImage,kind==='image'?row.sourceImage:'');A.equal(snapshot.images.length,2)}
 });
 for(const mode of ['match','legacy','mismatch'])await test('control generation '+mode,async()=>{
  const task=seed();let writes=0;
  const env={recoveryStartup:Promise.resolve(),withBatchState:async(_id,f)=>f(),JingsouTaskDB:{get:async()=>task},activeBatchTasks:new Set(),saveBatchTask:async()=>writes++,processBatchTask:async()=>{}};
  const helper=cut(B,'function isBatchTaskGeneration(value){','async function mutateBatchTask(');
  const fn=new Function(...Object.keys(env),helper+cut(B,'async function controlBatchTask(','async function resumePendingBatchTasks()')+'\nreturn controlBatchTask;')(...Object.values(env));let err;try{await fn({type:'cancelBatch',taskId:'T',...(mode==='legacy'?{}:{createdAt:mode==='mismatch'?2:1})})}catch(e){err=e}
  A.equal(!!err,mode!=='match');A.equal(writes,mode==='match'?1:0);A.equal(task.status,mode==='match'?'cancelled':'paused');if(mode==='legacy')A.match(String(err?.message||err),/BATCH_TASK_GENERATION_REQUIRED/);
 });
 return rows;
}
async function exportChecks(S,A){
 const rows=[];const t=async(name,fn)=>{try{await fn();rows.push({name,pass:true})}catch(e){rows.push({name,pass:false,error:String(e.message||e)})}};
 const seed=(kind='keyword',id='a')=>({taskId:'T',createdAt:1,kind,title:'Report',results:[{index:0,fileName:kind==='keyword'?'garden':'a.png',sourceImage:kind==='keyword'?'garden':'data:image/png;base64,AA==',images:[{url:'https://img.test/'+id+'.png'}]}]});
 const a=S.indexOf('async function exportHtml()'),b=S.indexOf('async function fetchAsDataUrl(',a);if(a<0||b<=a)throw Error('export source');
 const prefix=S.slice(0,S.indexOf('const $ = (selector)'));
 for(const mode of ['keyword','image','same-task-append','new-generation','download-failure','permission-denied'])await t('export '+mode,async()=>{
  let task=seed(mode==='image'?'image':'keyword'),html='',downloads=0,revoked=0;
  const nodes={},$=id=>nodes[id]??(nodes[id]={disabled:false,textContent:''});
  let release;const permission=new Promise(r=>release=r);
  const env={$,chrome:{permissions:{request:()=>permission},downloads:{download:async()=>{downloads++;if(mode==='download-failure')throw Error('denied')}}},fetchAsDataUrl:async()=> 'data:image/png;base64,AA==',Blob:class{constructor(parts){html=parts.join('')}},URL:{createObjectURL:()=> 'blob:report',revokeObjectURL:()=>revoked++},setTimeout:fn=>fn()};
  const api=new Function(...Object.keys(env),prefix+S.slice(a,b)+'\nreturn {set:x=>task=x,run:exportHtml};')(...Object.values(env));
  api.set(task);const promise=api.run();
  if(mode==='new-generation')api.set({...seed(),createdAt:2});
  if(mode==='same-task-append')api.set(seed('keyword','new'));
  release(mode!=='permission-denied');let err;try{await promise}catch(e){err=e}
  A.equal(!!err,false);A.equal(downloads,mode==='new-generation'?0:1);A.equal($('#exportHtml').disabled,false);
  if(mode==='keyword')A.equal(html.includes('src="garden"'),false);
  if(mode==='image')A.equal(html.includes('class="source" src="data:image/png'),true);
  if(mode==='same-task-append')A.equal(html.includes('https://img.test/new.png'),false);
  if(mode==='download-failure'){A.equal(revoked,1);A.ok($('#summary').textContent.includes('导出失败'));}
  if(mode==='permission-denied')A.ok(html.includes('联网缩略图模式'));
 });
 return rows;
}
function batchBoxChecks(S,logic){
 const rows=[],a=S.indexOf('function bindBoxSelection()'),z=S.indexOf('async function exportHtml()',a);
 if(a<0||z<=a)throw Error('box selection boundary');
 const prefix=S.slice(0,S.indexOf('const $ = (selector)'));
 const makeCard=(key,x)=>{const flags=new Set();return {dataset:{key},classList:{toggle:(k,v)=>v?flags.add(k):flags.delete(k),remove:k=>flags.delete(k),contains:k=>flags.has(k)},getBoundingClientRect:()=>({left:x,right:x+10,top:10,bottom:20})}};
 for(const mode of ['stable','reverse','short','cancel','blur','wrong-pointer','wrong-pointer-up','replaced-task','replaced-DOM','control','non-primary','second-drag']){
  try{
   const handlers={},box={style:{display:'none'}},task={taskId:'T',createdAt:1,results:[{index:0,images:[{resultId:'a'},{resultId:'b'}]}]};
   let cards=[makeCard('0:0',10),makeCard('0:1',30)],updates=0;
   const original=[...cards],query=q=>q.includes('box-hit')?cards.filter(n=>n.classList.contains('box-hit')):cards;
   const list={querySelectorAll:query,contains:n=>cards.includes(n),addEventListener:(k,f)=>handlers['list:'+k]=f};
   const env={$:q=>q==='#taskList'?list:box,document:{querySelectorAll:query,addEventListener:(k,f)=>handlers[k]=f},window:{addEventListener:(k,f)=>handlers[k]=f},JingSouGallerySelection:logic,allResults:()=>[{key:'0:0'},{key:'0:1'}],updateSelection:()=>updates++};
   const api=new Function(...Object.keys(env),prefix+S.slice(a,z)+'\nreturn {bindBoxSelection,selected,set:x=>task=x};')(...Object.values(env));
   api.set(task);api.bindBoxSelection();
   const ev=(x,y,more={})=>({pointerId:1,button:0,isPrimary:true,clientX:x,clientY:y,target:{closest:()=>null},preventDefault(){},...more});
   const fire=(k,e)=>handlers[k]?.(e);
   fire('list:pointerdown',mode==='reverse'?ev(50,30):mode==='short'?ev(10,10):ev(0,0,mode==='control'?{target:{closest:q=>q.includes('button')?{}:null}}:mode==='non-primary'?{isPrimary:false}:{}));
   fire('pointermove',mode==='reverse'?ev(0,0):mode==='short'?ev(13,13):ev(50,30,mode==='wrong-pointer'?{pointerId:2}:{}));
   if(mode==='cancel')fire('pointercancel',ev(50,30));
   if(mode==='blur')fire('blur');
   if(mode==='wrong-pointer-up'){fire('pointerup',ev(50,30,{pointerId:2}));if(api.selected.size)throw Error('foreign pointer committed');}
   if(mode==='replaced-task'||mode==='replaced-DOM'){if(mode==='replaced-task')api.set({...task,createdAt:2});cards=[makeCard('0:0',10),makeCard('0:1',30)];fire('pointermove',ev(50,30));}
   fire('pointerup',ev(50,30));
   if(mode==='second-drag'){api.selected.clear();fire('list:pointerdown',ev(0,0));fire('pointermove',ev(25,30));fire('pointerup',ev(25,30));}
   const want=['stable','reverse','wrong-pointer-up'].includes(mode)?['0:0','0:1']:mode==='second-drag'?['0:0']:[];
   if(JSON.stringify([...api.selected].sort())!==JSON.stringify(want))throw Error('selection mismatch '+JSON.stringify([...api.selected]));
   if(box.style.display!=='none'||[...original,...cards].some(n=>n.classList.contains('box-hit')))throw Error('stale drag highlights');
   rows.push({name:'batch box '+mode,pass:true});
  }catch(e){rows.push({name:'batch box '+mode,pass:false,error:String(e.message||e)})}
 }
 return rows;
}
function batchRangeChecks(S,logic){
 const rows=[],prefix=S.slice(0,S.indexOf('const $ = (selector)')),a=S.indexOf('function allResults()'),z=S.indexOf('async function downloadSelected()',a);
 if(a<0||z<=a)throw Error('range source boundary');
 for(const mode of ['single','toggle','shift','reverse','hidden','stale-scope','changed-image','invalid-anchor','duplicate-index','hidden-target']){
  try{
   const image=id=>({resultId:id,url:'https://img.test/'+id}),task={taskId:'T',createdAt:1,results:[{index:0,images:['a','b','c','d'].map(image)}]};
   if(mode==='duplicate-index')task.results.push({index:0,images:[image('z')]});
   const nodes=['0:0','0:1','0:2'].map(key=>({dataset:{key},classList:{toggle(){}}})),count={},env={document:{querySelectorAll:()=>nodes},$:()=>count,JingSouGallerySelection:logic};
   const api=new Function(...Object.keys(env),prefix+S.slice(a,z)+'\nreturn {set:x=>task=x,selected,select:selectBatchCard,scope:batchScope,identity:batchResultIdentity};')(...Object.values(env));
   api.set(task);
   const click=(i,shift=false,scope=api.scope(task),identity=api.identity(task.results[0].images[i]))=>api.select(scope,'0:'+i,identity,shift);
   if(mode==='single')click(1);
   if(mode==='toggle'){click(1);click(1);}
   if(mode==='shift'){click(0);click(2,true);}
   if(mode==='reverse'){click(2);click(0,true);}
   if(mode==='hidden'){api.selected.add('0:3');click(0);click(2,true);}
   if(mode==='stale-scope')click(0,false,'old');
   if(mode==='changed-image')click(0,false,api.scope(task),'wrong');
   if(mode==='invalid-anchor'){click(0);task.results[0].images[0]=image('z');api.selected.clear();click(2,true);}
   if(mode==='duplicate-index')click(0);
   if(mode==='hidden-target')click(3);
   const expected={single:['0:1'],toggle:[],shift:['0:0','0:1','0:2'],reverse:['0:0','0:1','0:2'],hidden:['0:0','0:1','0:2','0:3'],'stale-scope':[],'changed-image':[],'invalid-anchor':['0:2'],'duplicate-index':[],'hidden-target':[]}[mode];
   if(JSON.stringify([...api.selected].sort())!==JSON.stringify(expected))throw Error('range mismatch '+JSON.stringify([...api.selected]));
   if(mode==='hidden'&&!count.textContent.includes('未展示 1 张'))throw Error('hidden count missing');
   rows.push({name:'batch range '+mode,pass:true});
  }catch(e){rows.push({name:'batch range '+mode,pass:false,error:String(e.message||e)})}
 }
 return rows;
}
async function batchDownloadChecks(S){
 const rows=[],prefix=S.slice(0,S.indexOf('const $ = (selector)')),a=S.indexOf('function allResults()'),z=S.indexOf('function bindBoxSelection()',a);
 for(const mode of ['normal','duplicate-click','removed-disk','changed-url','changed-download-url','changed-selection','new-task','late-selection','late-task','rejected','missing-response','duplicate-receipt','read-error']){
  try{
   const task={taskId:'T',createdAt:1,results:[{index:0,images:[{resultId:'a',url:'https://img.test/a'},{resultId:'b',url:'https://img.test/b'}]}]};
   const clone=x=>JSON.parse(JSON.stringify(x));let fresh=clone(task),release,reply,requests=[],reads=0;
   const pending=new Promise(r=>release=r),response=new Promise(r=>reply=r),nodes={},$=id=>nodes[id]??(nodes[id]={textContent:'',disabled:false});
   const env={$,document:{querySelectorAll:()=>[]},JingsouTaskDB:{get:async()=>{reads++;if(mode==='read-error')throw Error('disk');return pending;}},chrome:{runtime:{sendMessage:async m=>{requests.push(m);if(mode==='rejected')throw Error('offline');return response;}}}};
   const api=new Function(...Object.keys(env),prefix+S.slice(a,z)+'\nreturn {set:x=>task=x,selected,run:downloadSelected};')(...Object.values(env));
   api.set(task);api.selected.add('0:0');
   const run=api.run();if(mode==='duplicate-click')await api.run();
   if(mode==='removed-disk')fresh=null;
   if(mode==='changed-url')fresh.results[0].images[0].url='https://img.test/replaced';
   if(mode==='changed-download-url')fresh.results[0].images[0].downloadUrl='https://img.test/other';
   if(mode==='changed-selection'){api.selected.clear();api.selected.add('0:1');}
   if(mode==='new-task'){api.set({...task,createdAt:2});api.selected.clear();$('#batchDownloadStatus').textContent='new';}
   release(fresh);for(let k=0;k<5;k++)await Promise.resolve();
   if(mode==='late-selection'){api.selected.clear();api.selected.add('0:1');}
   if(mode==='late-task'){api.set({...task,createdAt:2});api.selected.clear();$('#batchDownloadStatus').textContent='new';}
   reply(mode==='missing-response'?undefined:mode==='duplicate-receipt'?{ok:true,queued:0,skippedDuplicates:1}:{ok:true,queued:1});
   await run;
   const noSend=['removed-disk','changed-url','changed-download-url','changed-selection','new-task','read-error'].includes(mode);
   if(requests.length!==(noSend?0:1)||reads!==1)throw Error('dispatch/read count '+requests.length+'/'+reads);
   if(requests.length&&requests[0].images[0].resultId!=='a')throw Error('wrong selected image');
   if($('#downloadSelected').disabled!==!api.selected.size)throw Error('busy state leaked');
   const msg=$('#batchDownloadStatus').textContent;
   if(['new-task','late-task'].includes(mode)&&msg!=='new')throw Error('stale task receipt');
   if(['removed-disk','changed-url','changed-download-url','changed-selection'].includes(mode)&&!msg.includes('未提交'))throw Error('missing blocked receipt');
   if(mode==='duplicate-receipt'&&!msg.includes('跳过重复 1'))throw Error('duplicate receipt');
   if(mode==='missing-response'&&!msg.includes('未确认'))throw Error('missing response');
   if(['rejected','read-error'].includes(mode)&&!msg.includes('失败'))throw Error('missing failure');
   if(mode==='late-selection'&&!$('#selectedCount').textContent.includes('已选 1 张'))throw Error('selection count overwritten');
   rows.push({name:'batch download '+mode,pass:true});
  }catch(e){rows.push({name:'batch download '+mode,pass:false,error:String(e.message||e)});}
 }
 return rows;
}
async function batchExportJointChecks(S){
 const rows=[],prefix=S.slice(0,S.indexOf('const $ = (selector)')),a=S.indexOf('async function exportHtml()'),z=S.indexOf('async function fetchAsDataUrl(',a);
 for(const mode of ['duplicate-source','duplicate-click','partial-offline','new-task-during-fetch','empty-row']){
  try{
   const image=n=>({url:'https://img.test/'+n+'.png'});
   const images=mode==='duplicate-source'?[image('a'),image('a'),image('a'),image('b')]:mode==='new-task-during-fetch'?Array.from({length:10},(_,i)=>image(i)):[image('a'),image('b')];
   const task={taskId:'T',createdAt:1,kind:'keyword',title:'T',results:[{fileName:'a',images}]};
   if(mode==='empty-row')task.results.push({fileName:'empty'});
   let release,fetches=[],downloads=0,permissions=0,html='',nodes={};
   const pending=new Promise(r=>release=r),$=id=>nodes[id]??(nodes[id]={disabled:false,textContent:''});
   const env={$,chrome:{permissions:{request:async()=>{permissions++;return true}},downloads:{download:async()=>{downloads++}}},fetchAsDataUrl:async url=>{fetches.push(url);await pending;return mode==='partial-offline'&&url.endsWith('b.png')?url:'data:image/png;base64,AA=='},Blob:class{constructor(parts){html=parts.join('')}},URL:{createObjectURL:()=> 'blob:report',revokeObjectURL(){}},setTimeout:f=>f()};
   const api=new Function(...Object.keys(env),prefix+S.slice(a,z)+'\nreturn {set:x=>task=x,run:exportHtml};')(...Object.values(env));api.set(task);
   const one=api.run(),two=mode==='duplicate-click'?api.run():Promise.resolve();
   for(let k=0;k<5;k++)await Promise.resolve();
   if(mode==='new-task-during-fetch')api.set({...task,createdAt:2});
   release();await Promise.all([one,two]);
   if(mode==='duplicate-source'&&(fetches.length!==2||!html.includes('已内嵌 4/4')))throw Error('duplicate network or incorrect card count '+fetches.length);
   if(mode==='duplicate-click'&&(permissions!==1||downloads!==1))throw Error('duplicate export '+permissions+'/'+downloads);
   if(mode==='partial-offline'&&!html.includes('已内嵌 1/2 张缩略图，其余需联网或不可用'))throw Error('partial report mislabeled');
   if(mode==='new-task-during-fetch'&&(fetches.length>4||downloads!==0))throw Error('stale task continued network '+fetches.length);
   if(mode==='empty-row'&&(downloads!==1||!html.includes('empty · 0 张')))throw Error('missing image array broke export');
   if($('#exportHtml').disabled)throw Error('export button stuck');
   rows.push({name:'batch export joint '+mode,pass:true});
  }catch(e){rows.push({name:'batch export joint '+mode,pass:false,error:String(e.message||e)});}
 }
 return rows;
}
async function batchReportSafety(S){
 const rows=[],prefix=S.slice(0,S.indexOf('const $ = (selector)')),a=S.indexOf('async function exportHtml()'),z=S.indexOf('async function fetchAsDataUrl(',a);
 for(const mode of ['unsafe-schemes','metadata-markup','valid-web','valid-raster','unsafe-fetch-result']){
  try{
   const task={taskId:'T',createdAt:1,kind:'image',title:'<title>bad</title>',results:[{fileName:'<b>name</b>',sourceImage:'data:image/svg+xml;base64,AAAA',images:[]}]};
   const image={url:'https://img.test/a.png',originalUrl:'https://img.test/full.png',width:20,height:30,sourceEngine:'test'};
   if(mode==='unsafe-schemes')Object.assign(image,{url:'javascript:alert(1)',originalUrl:'data:text/html;base64,AAAA'});
   if(mode==='metadata-markup')Object.assign(image,{width:'<svg onload=alert(1)>',height:'<script>alert(1)</script>',sourceEngine:'<script>x</script>'});
   if(mode==='valid-raster')Object.assign(image,{url:'data:image/png;base64,AA==',originalUrl:''});
   task.results[0].images=[image];let html='',requests=[],downloaded=0;
   const nodes={},$=id=>nodes[id]??(nodes[id]={disabled:false,textContent:''});
   const env={$,chrome:{permissions:{request:async()=>true},downloads:{download:async()=>downloaded++}},fetchAsDataUrl:async url=>{requests.push(url);return mode==='unsafe-fetch-result'?'data:text/html;base64,AAAA':url;},Blob:class{constructor(parts){html=parts.join('')}},URL:{createObjectURL:()=> 'blob:report',revokeObjectURL(){}},setTimeout:f=>f()};
   const api=new Function(...Object.keys(env),prefix+S.slice(a,z)+'\nreturn {set:x=>task=x,run:exportHtml};')(...Object.values(env));api.set(task);await api.run();
   if(downloaded!==1)throw Error('report not exported');
   if(mode==='unsafe-schemes'&&(requests.length||html.includes('javascript:')||html.includes('data:text/html')||!html.includes('图片地址不可用')))throw Error('unsafe URL reached report or fetch');
   if(mode==='metadata-markup'&&(html.includes('<svg onload')||html.includes('<script>')||!html.includes('?×?')))throw Error('unsafe metadata reached report');
   if(mode==='valid-web'&&(!html.includes('href="https://img.test/full.png"')||!html.includes('20×30')||!html.includes('rel="noopener noreferrer"')))throw Error('valid URL or dimensions lost');
   if(mode==='valid-raster'&&(!html.includes('src="data:image/png;base64,AA=="')||!html.includes('已内嵌 1/1')))throw Error('valid raster lost');
   if(mode==='unsafe-fetch-result'&&(html.includes('data:text/html')||!html.includes('src="https://img.test/a.png"')))throw Error('unsafe fetched payload');
   if(!html.includes('Content-Security-Policy')||html.includes('data:image/svg+xml')||html.includes('<title>bad</title>'))throw Error('report defense missing');
   rows.push({name:'batch report safety '+mode,pass:true});
  }catch(e){rows.push({name:'batch report safety '+mode,pass:false,error:String(e.message||e)});}
 }
 return rows;
}
Promise.all([exercise(fs.readFileSync('batch.js','utf8'),fs.readFileSync('background.js','utf8'),A,URL,URLSearchParams),exportChecks(fs.readFileSync('batch.js','utf8'),A),Promise.resolve(batchBoxChecks(fs.readFileSync('batch.js','utf8'),require('../gallery-selection.js'))),Promise.resolve(batchRangeChecks(fs.readFileSync('batch.js','utf8'),require('../gallery-selection.js'))),batchDownloadChecks(fs.readFileSync('batch.js','utf8')),batchExportJointChecks(fs.readFileSync('batch.js','utf8')),batchReportSafety(fs.readFileSync('batch.js','utf8'))] ).then(parts=>parts.flat()).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
