'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
async function exercise(s,A){
 const cut=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);if(i<0||j<i)throw Error('source anchor '+a);return s.slice(i,j)};
 const rows=[];const t=async(name,fn)=>{try{await fn();rows.push({name,pass:true})}catch(e){rows.push({name,pass:false,error:String(e.message||e)})}};
 const defer=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
  const normalizerStart=s.indexOf('function normalizeGalleryTaskCategory('),normalizerEnd=s.indexOf('\nfunction inferEngineCategory(',normalizerStart);
  const normalizeGalleryTaskCategory=new Function(s.slice(normalizerStart,normalizerEnd)+'\nreturn normalizeGalleryTaskCategory;')();
 for(const v of ['stable','generation','task','reference','omit','draft','late-success','late-failure'])await t('live keyword '+v,async()=>{
  const state={taskId:'T',taskCreatedAt:1,engineCategory:'keyword',sourceImage:'ref',engineStatuses:{a:{}}},nodes={},sent=[],read=defer(),reply=defer();
  const $=k=>nodes[k]??(nodes[k]={value:'query',textContent:'',disabled:false});const env={state,$,crypto:{randomUUID:()=> 'r'},chrome:{storage:{local:{get:()=>read.promise}},runtime:{sendMessage:m=>{sent.push(m);return reply.promise}}},jingsouVisibleEngines:x=>x,JingSouKeywordEngineSelection:{prepareCatalog:x=>x,enabledForCatalog:()=>new Set(['a'])},ENGINE_CATALOG:[{id:'a'}],DEFAULT_ENABLED:{},normalizeGalleryTaskCategory};
  const api=new Function(...Object.keys(env),'let galleryKeywordOmitReference=false;\n'+cut('async function submitGalleryLiveKeyword(','async function sendToKeywordSearch()')+'\nreturn {run:submitGalleryLiveKeyword,omit:()=>galleryKeywordOmitReference=true};')(...Object.values(env));
  const running=api.run();
  if(v==='generation')state.taskCreatedAt=2;if(v==='task')state.taskId='U';if(v==='reference')state.sourceImage='new';if(v==='omit')api.omit();if(v==='draft')$('#galleryLiveKeyword').value='new';
  if(['generation','task','reference','omit','draft'].includes(v))$('#galleryLiveKeywordStatus').textContent='new state';
  read.resolve({});await Promise.resolve();await Promise.resolve();
  if(v.startsWith('late-')){state.taskCreatedAt=2;$('#galleryLiveKeywordStatus').textContent='new state';}
  if(v==='late-failure')reply.reject(Error('failed'));else reply.resolve({ok:true,opened:true,galleryTabId:7,taskId:'new'});
  await running;
  const dispatched=['stable','late-success','late-failure'].includes(v);A.equal(sent.length,dispatched?1:0);A.equal($('#galleryLiveSubmit').disabled,false);
  if(v!=='stable')A.equal($('#galleryLiveKeywordStatus').textContent,'new state');else A.ok($('#galleryLiveKeywordStatus').textContent.includes('已创建'));
 });
 for(const v of ['stable','disabled','late-success','late-error'])await t('learner selection '+v,async()=>{
  const state={taskId:'T',taskCreatedAt:1,selected:new Set(['a'])},image={resultId:'a'},node={disabled:v==='disabled'},out={textContent:'old'},reply=defer();let opened=0;
  const env={state,$:k=>k==='#learnSelectedGalleryImage'?node:out,getChosenMaxUrlImage:()=>image,JingSouImageCandidateHandoff:{gallerySelection:()=>({sourceUrl:'https://p.example/a',imageUrl:'https://i.example/a'}),matchesGallerySelection:()=>true,storeGallerySelection:async()=> 'token'},JingSouGalleryQuality:{publicHttpsUrl:()=>true,readGalleryEvidence:async()=>({})},chrome:{storage:{local:{},session:{}},runtime:{getURL:x=>x},tabs:{create:()=>{opened++;return reply.promise}}},navigator:{locks:{}}};
  const run=new Function(...Object.keys(env),cut('$("#learnSelectedGalleryImage").onclick=','// Imported evidence joins')+'\nreturn $("#learnSelectedGalleryImage").onclick;')(...Object.values(env));
  const promise=run({currentTarget:node});for(let i=0;i<5;i++)await Promise.resolve();
  if(v.startsWith('late-')){state.taskCreatedAt=2;out.textContent='new state';}
  if(v==='late-error')reply.reject(Error('old failure'));else reply.resolve({});
  await promise;A.equal(opened,v==='disabled'?0:1);
  A.equal(out.textContent,v==='stable'?'已打开学习台':v==='disabled'?'old':'new state');
 });
 return rows;
}
exercise(fs.readFileSync('gallery.js','utf8'),A).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');console.log('TOTAL',rows.filter(r=>r.pass).length+'/'+rows.length,'PASS');if(rows.some(r=>!r.pass))process.exitCode=1;},e=>{console.error(e);process.exitCode=1;});
