'use strict';
const fs=require('node:fs');
const A=require('node:assert/strict');
const Selection=require('../gallery-keyword-engine-selection.js');
const Budget=require('../gallery-render-budget.js');
const Grid=require('../gallery-grid-reconcile.js');
const engineSource=fs.readFileSync('engines.js','utf8');
const ENGINE_CATALOG=new Function(engineSource+'\nreturn ENGINE_CATALOG;')();
const gallery=fs.readFileSync('gallery.js','utf8');
const galleryHtml=fs.readFileSync('gallery.html','utf8');
const start=gallery.indexOf('async function renderSourceConsole()');
const end=gallery.indexOf('\nfunction ',start+1);
A.ok(start>=0&&end>start,'renderSourceConsole source boundary');
const consoleSource=gallery.slice(start,end);
const modeStart=galleryHtml.indexOf('<select id="engineStripMode"');
const modeEnd=galleryHtml.indexOf('</select>',modeStart);
const modeMarkup=galleryHtml.slice(modeStart,modeEnd);
A.ok(modeStart>=0&&modeEnd>modeStart,'gallery engine mode selector exists');
A.ok(modeMarkup.indexOf('<option value="all">')>=0&&modeMarkup.indexOf('<option value="all">')<modeMarkup.indexOf('<option value="task">'),'gallery defaults to all engines, including those not selected for the first search');
A.match(consoleSource,/mode!=='task'\|\|/,'all mode must include engines outside the original task');
A.match(gallery,/void retryEngine\(engine\)/,'all visible engine tiles retain the explicit re-search action');
A.match(consoleSource,/JingSouKeywordEngineSelection\.prepareCatalog\(\s*ENGINE_CATALOG,\s*settings\.customEngines,\s*\[\s*"reverse"\s*,\s*"keyword"\s*\]\s*\)/,
 'gallery source console reads exactly the two formal engine domains');
const custom=[
 {id:'custom-reverse-proof',name:'Custom reverse',category:'reverse'},
 {id:'custom-keyword-proof',name:'Custom keyword',category:'keyword'},
 {id:'custom-design-proof',name:'Legacy design custom',category:'design'},
 {id:'ignored-proof',name:'Ignored',category:'other'},
 {id:'candidate-class-proof',name:'Pending class',category:'keyword',registryClass:'candidate'},
 {id:'candidate-status-proof',name:'Pending status',category:'keyword',registryStatus:'pending-review'},
 {...ENGINE_CATALOG.find(e=>e.category==='reverse'),name:'duplicate must not replace builtin'}
];
const catalog=Selection.prepareCatalog(ENGINE_CATALOG,custom,['reverse','keyword']);
const counts=catalog.reduce((out,e)=>(out[e.category]=(out[e.category]||0)+1,out),{});
A.deepEqual(counts,{reverse:46,keyword:62});
A.ok(catalog.every(e=>['reverse','keyword'].includes(e.category)),'gallery catalog exposes only two normalized domains');
A.equal(catalog.find(e=>e.id==='custom-design-proof').category,'keyword','legacy design custom sites are normalized into keyword');
A.equal(catalog.some(e=>e.id==='candidate-class-proof'||e.id==='candidate-status-proof'),false,'pending candidates remain outside the executable gallery catalog');
const savedEnabled=Selection.enabledForCatalog(catalog,{keyword:['custom-keyword-proof'],design:['custom-design-proof']},{keyword:[],design:[]});
A.deepEqual([...savedEnabled],['custom-keyword-proof'],'canonical keyword enabled IDs win over stale legacy design flags');
A.deepEqual([...Selection.enabledForCatalog(catalog,{design:['custom-design-proof']},{keyword:[],design:[]})],['custom-design-proof'],'legacy design is read only when canonical keyword flags are absent');
A.deepEqual([...Selection.enabledForCatalog(catalog,{keyword:[],design:['custom-design-proof']},{keyword:['default-keyword'],design:['default-design']})],[],'explicit empty canonical selection cannot be re-enabled by stale legacy flags or defaults');
A.deepEqual([...Selection.enabledForCatalog(catalog,{}, {keyword:[],design:['default-design']})],[],'empty canonical defaults suppress stale design defaults');
A.match(gallery,/Array\.isArray\(settings\.enabled\?\.keyword\)\?settings\.enabled\.keyword:/,'gallery renderer gives canonical settings precedence');
A.equal(new Set(catalog.map(e=>e.id)).size,catalog.length);
const duplicateBuiltin=custom[custom.length-1];
A.equal(catalog.find(e=>e.id===duplicateBuiltin.id).name,ENGINE_CATALOG.find(e=>e.id===duplicateBuiltin.id).name,'duplicate builtin ID keeps the canonical built-in row');
console.log('PASS gallery source console includes only reverse and keyword engines, normalizes legacy design entries, and excludes pending candidates');
const all=Array.from({length:125},(_,i)=>({id:'image-'+i,url:'https://example.test/'+i+'.jpg'}));
const page=Budget.page(all,true,1);
A.equal(page.start,120);
A.equal(page.items.length,5);
const grid={children:[],insertBefore(node,reference){
 const old=this.children.indexOf(node);if(old>=0)this.children.splice(old,1);
 const at=reference?this.children.indexOf(reference):this.children.length;
 this.children.splice(at<0?this.children.length:at,0,node);
}};
const cardCalls=[],fetchIndexes=[];
const result=Grid.render(grid,page.items,(image,pageIndex)=>{
 const globalIndex=page.start+pageIndex,fetchIndex=pageIndex;
 cardCalls.push({id:image.id,globalIndex});fetchIndexes.push(fetchIndex);
 return {dataset:{},querySelector:()=>null,classList:{toggle(){}}};
},image=>image.id,new Set(),{scope:'page-2',indexAt:index=>page.start+index});
A.deepEqual(cardCalls.map(x=>x.globalIndex),[120,121,122,123,124]);
A.deepEqual(fetchIndexes,[0,1,2,3,4]);
A.equal(result.created,5);
A.equal(JSON.parse(Grid.signature(all[120],120)).at(-1),120);
console.log('PASS second-page card labels use global indices while image fetch priority stays page-local');
A.match(gallery,/\(image,index\)=>makeCard\(image,budget\.start\+index,index\)/);
A.match(gallery,/galleryCardRenderContext\(index=>budget\.start\+index\)/);
console.log('PASS production render and reuse context both receive the page offset');
