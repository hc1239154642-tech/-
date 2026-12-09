'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const H=require('../visual-v4/image-candidate-handoff.js');
function cut(source,start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a);
 A.ok(a>=0&&b>a,'production source seam must exist');
 return source.slice(a,b);
}
const collector=fs.readFileSync('resource/collector.js','utf8');
const learner=fs.readFileSync('resource/learner.js','utf8');
const branch=cut(collector,"  if(mode==='image-read'||mode==='image-relation-read')","  // A live, explicitly picked");
const handler=cut(learner,"$('handoffMarkedImage').onclick=","async function verifyGallerySource");
const inspect=new Function('mode','kind','e','expected','visible','document',branch);
const page='https://www.stocksy.com/search',image='https://images.stocksy.com/assets/photo-123.jpg',detail='https://www.stocksy.com/detail/42';
function fixture(opts={}){
 let reads=0;
 const e={complete:true,naturalWidth:640,naturalHeight:480,currentSrc:image,...opts.image};
 const body={localName:'body'},card={localName:'div',classList:['photo-card'],children:[{},{},{},{}],parentElement:body,
  matches:selector=>selector==='div.photo-card',contains:node=>node===anchor||node===e,
  querySelectorAll:selector=>selector==='img'?[e]:selector==='a[href]'?[anchor]:[]};
 const peer={localName:'div',classList:['photo-card']};
 const anchor={href:opts.href??detail,parentElement:card,querySelectorAll:()=>opts.multiple?[e,{}]:[e],
  hasAttribute:()=>!!opts.download,matches:selector=>selector==='a[href]'||!!opts.button};
 e.closest=()=>{reads++;return opts.noAnchor?null:anchor;};
 const document={body,querySelectorAll:selector=>selector==='div.photo-card'?[card,peer]:[]};
 return {e,document,visible:()=>opts.hidden!==true,get reads(){return reads;}};
}
function observe(opts={},mode='image-relation-read'){
 const f=fixture(opts);return inspect(mode,'image',f.e,page,f.visible,f.document);
}
const base=observe();
A.deepEqual(base,{status:'image-observed',url:image,width:640,height:480,detailCandidateUrl:detail,
 cardStructure:{schema:'jingsou-image-card-structure-1',candidates:[{selector:'div.photo-card',tag:'div',classes:['photo-card'],matchCount:2,childCount:4,imageCount:1,linkCount:1}]}});
const legacy=fixture();
A.equal(inspect('image-read','image',legacy.e,page,legacy.visible).detailCandidateUrl,undefined);
A.equal(legacy.reads,0);
console.log('PASS actual collector branch records only a unique picked-image link and leaves the legacy read contract unchanged');
for(const opts of [{multiple:true},{hidden:true},{download:true},{button:true},{noAnchor:true},
 {href:'https://other.example/detail/42'},{href:page},{href:'https://www.stocksy.com/'},
 {href:detail+'?session=secret'},{href:detail+'#id'},{href:'https://www.stocksy.com/%6Cogin'},
 {href:'https://u:p@www.stocksy.com/detail/42'}]){
 const r=observe(opts);A.equal(r.status,'image-observed');A.equal(r.detailCandidateUrl,undefined);
}
A.equal(observe({image:{complete:false}}).status,'unavailable');
A.equal(observe({image:{naturalWidth:0}}).status,'unavailable');
console.log('PASS ambiguous, hidden, sensitive, cross-origin and incomplete DOM observations cannot acquire a detail link');
function runFixture(opts={}){
 const button={};let calls=0,puts=0,tabs=0,saved;
 const ctx={target:{id:7,url:page},doc:'doc-1',gallerySource:null,manualGrantContext:null,assertManualCandidateAutomationAllowed:()=>{},
  $:id=>{A.equal(id,'handoffMarkedImage');return button;},run:fn=>fn(),
  liveMarker:async(kind,mode)=>{
   A.equal(kind,'image');A.equal(mode,'image-relation-read');calls++;
   if(calls===2&&opts.changedDoc)ctx.doc='doc-2';
   return {x:{...base,...(calls===2?opts.second:{}),...(calls===1?opts.first:{})}};
  },
  read:async()=>opts.changedUrl?detail:page,
  JingSouGalleryQuality:{publicHttpsUrl:x=>new URL(x).protocol==='https:'},
  JingSouImageCandidateHandoff:{make:H.make,put:async(_s,_l,row)=>{puts++;saved=row;return row.token;}},
  navigator:{locks:{request:()=>{}}},
  chrome:{storage:{session:{}},runtime:{getURL:x=>'chrome-extension://fixture/'+x},
   tabs:{create:async()=>{tabs++;return {id:8};}}},
  say:()=>{},encodeURIComponent,Number,Error
 };
 vm.runInNewContext(handler,ctx);
 return {call:()=>button.onclick(),get calls(){return calls;},get puts(){return puts;},get tabs(){return tabs;},get saved(){return saved;}};
}
(async()=>{
 let f=runFixture();await f.call();
 A.equal(f.calls,2);A.equal(f.puts,1);A.equal(f.tabs,1);
 A.equal(f.saved.detailCandidateUrl,detail);A.equal(f.saved.originalVerified,false);
 A.equal(f.saved.cardStructure.candidates[0].selector,'div.photo-card');
 A.equal(f.saved.sourceDocumentId,'doc-1');
 console.log('PASS actual learner handler hands two matching reads to the existing candidate ledger');
 for(const opts of [{second:{detailCandidateUrl:page}},{second:{width:800}},{second:{url:detail}},
 {second:{cardStructure:{schema:'jingsou-image-card-structure-1',candidates:[]}}},
 {changedDoc:true},{changedUrl:true},{first:{status:'unavailable'}}]){
  f=runFixture(opts);await A.rejects(f.call);A.equal(f.puts,0);A.equal(f.tabs,0);
 }
 console.log('PASS changing page, document, image, dimensions or relation aborts before handoff');
 const ui=fs.readFileSync('visual-v4/ui.js','utf8'),html=fs.readFileSync('visual-v4/index.html','utf8');
 A.ok(ui.includes('H.reject(')&&ui.includes('H.groupCandidates(')&&ui.includes('globalThis.history.replaceState(')&&ui.includes('row.detailCandidateUrl'));
 A.ok(html.includes('id="learnerCandidateReject"')&&html.includes('id="learnerCandidateSummary"'));
 console.log('PASS UI wiring contains rejection, grouping and separate detail evidence; static check only');
 console.log('TOTAL 5 PASS; isolated production seams and synthetic DOM, not Windows Chrome or provider acceptance');
})().catch(error=>{console.error(error);process.exitCode=1;});