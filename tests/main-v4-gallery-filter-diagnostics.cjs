'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'gallery.js'),'utf8'),html=fs.readFileSync(path.join(root,'gallery.html'),'utf8');
const start=source.indexOf('const GALLERY_FILTER_REASON_LABELS'),end=source.indexOf('function render()',start);
A.ok(start>=0&&end>start);A.match(html,/id="filterDiagnostics"[^>]*role="status"/);
const context=vm.createContext({state:{activeEngineId:'',selectedOnly:false,selected:new Set(),quickFilter:'all',engineStatuses:{},engineCatalog:[]},
 resultSelectionId:image=>image.resultId||'',isResultDecoration:image=>image.decoration===true,
 gallerySourceMatches:(image,s)=>!s.activeEngineId||image.engineId===s.activeEngineId,
 JingSouPageTextIndex:{score:(image,q)=>({matched:String(image.text||'').toLowerCase().includes(q.toLowerCase())})},
 JingSouGalleryQuality:{effectiveBytes:image=>Number(image.bytes)||0,classify:image=>({status:image.quality||'unverified-candidate'}),effectiveDimensions:image=>({width:Number(image.width)||0,height:Number(image.height)||0})}});
vm.runInContext(source.slice(start,end),context);
const filters=o=>Object.assign({minWidth:100,maxWidth:Infinity,minHeight:100,maxHeight:Infinity,minPixels:0,minBytes:0,maxBytes:Infinity,orientation:'all',urlFilter:'',keyword:'',visualRanking:false,keywordAllTerms:true},o||{});
const state=()=>({activeEngineId:'',selectedOnly:false,selected:new Set(),quickFilter:'all',engineStatuses:{},engineCatalog:[]});
const reason=(image,o={},s=state())=>context.galleryFilterReason(image,filters(o),s);
async function run(){
 const images=[...Array.from({length:25},(_,i)=>({resultId:'y'+i,engineId:'yandex-tr',url:'https://img.example/y'+i,width:1200,height:800,bytes:50000})),...Array.from({length:84},(_,i)=>({resultId:'g'+i,engineId:'google-lens',url:'https://img.example/g'+i,width:1200,height:800,bytes:50000})),...Array.from({length:80},(_,i)=>({resultId:'b'+i,engineId:'bing-visual',url:'https://img.example/b'+i,width:1200,height:800,bytes:50000}))];
 const before=JSON.stringify(images),active=state();active.activeEngineId='pinterest-lens-de';active.engineStatuses={'pinterest-lens-de':{name:'Pinterest DE',count:0}};
 const result=context.filterGalleryImages(images,filters(),active),message=context.formatGalleryFilterDiagnostics(active,result.diagnostics);
 A.equal(result.visible.length,0);A.equal(result.exclusions.length,189);A.equal(result.diagnostics.reasons.engine,189);A.equal(result.diagnostics.total,189);A.equal(result.diagnostics.visible,0);
 A.match(message,/Pinterest DE/);A.match(message,/图库 0 张/);A.match(message,/任务原始 189 张/);A.match(message,/引擎筛选 189/);A.match(message,/其他引擎结果仍保留/);A.equal(JSON.stringify(images),before);
 console.log('PASS 189-image fixture: Pinterest DE filter explains zero visible; 25 Yandex + 84 Google + 80 Bing are preserved');
 A.equal(reason({resultId:'unknown',url:'https://img.example/a',width:0,height:0}),'');
 A.equal(reason({resultId:'unknown',url:'https://img.example/a',width:0,height:0},{minWidth:200}),'unknown-dimensions');
 A.equal(reason({resultId:'unknown',url:'https://img.example/a',width:0,height:0},{minHeight:200}),'unknown-dimensions');
 A.equal(reason({resultId:'large',url:'https://img.example/a',width:1200,height:800,quality:'unverified-candidate'},{},Object.assign(state(),{quickFilter:'large'})),'large-quality');
 A.equal(reason({resultId:'size',url:'https://img.example/a',width:150,height:800},{minWidth:200}),'dimensions');
 A.equal(reason({resultId:'size',url:'https://img.example/a',width:1200,height:800},{minWidth:1300}),'dimensions');
 A.equal(reason({resultId:'portrait',url:'https://img.example/a',width:1200,height:800},{orientation:'portrait'}),'orientation');
 A.equal(reason({resultId:'portrait',url:'https://img.example/a',width:1200,height:800},{},Object.assign(state(),{quickFilter:'portrait'})),'quick-filter');
 A.equal(reason({resultId:'url',url:'https://img.example/a',width:1200,height:800},{urlFilter:'pinterest.com'}),'url');
 A.equal(reason({resultId:'keyword',url:'https://img.example/a',width:1200,height:800,text:'garden'},{keyword:'water'}),'keyword');
 A.equal(reason({resultId:'bytes',url:'https://img.example/a',width:1200,height:800,bytes:0},{minBytes:100}),'bytes');
 A.equal(reason({resultId:'logo',url:'https://img.example/a',width:1200,height:800,decoration:true}),'decoration');
 const selected=state();selected.selectedOnly=true;selected.selected=new Set(['yes']);A.equal(reason({resultId:'yes',url:'https://img.example/a'}, {},selected),'');A.equal(reason({resultId:'no',url:'https://img.example/a'}, {},selected),'not-selected');
 A.equal(context.formatGalleryFilterDiagnostics(selected,{excluded:1,total:1,visible:0,reasons:{'not-selected':1}}),'');
 console.log('PASS per-item reasons for dimensions, quality, orientation, quick, URL, text, bytes, decoration and selected-only');
 console.log('TOTAL 2 PASS');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
