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
const modeStart=galleryHtml.indexOf('<select id="engineStripMode"');
const modeEnd=galleryHtml.indexOf('</select>',modeStart);
const modeMarkup=galleryHtml.slice(modeStart,modeEnd);
A.ok(modeStart>=0&&modeEnd>modeStart,'gallery engine mode selector exists');
A.ok(modeMarkup.indexOf('<option value="all">')>=0&&modeMarkup.indexOf('<option value="all">')<modeMarkup.indexOf('<option value="task">'),'gallery defaults to all engines, including those not selected for the first search');
A.match(consoleSource,/mode!=='task'\|\|/,'all mode must include engines outside the original task');
A.match(gallery,/void retryEngine\(engine\)/,'all visible engine tiles retain the explicit re-search action');
const consoleSource=gallery.slice(start,end);
A.match(consoleSource,/JingSouKeywordEngineSelection\.prepareCatalog\(\s*ENGINE_CATALOG,\s*settings\.customEngines,\s*\[\s*"reverse"\s*,\s*"keyword"\s*,\s*"design"\s*\]\s*\)/,
 'gallery source console must include all three formal engine categories');
const custom=[
 {id:'custom-reverse-proof',name:'Custom reverse',category:'reverse'},
 {id:'custom-keyword-proof',name:'Custom keyword',category:'keyword'},
 {id:'custom-design-proof',name:'Custom design',category:'design'},
 {id:'ignored-proof',name:'Ignored',category:'other'},
 {...ENGINE_CATALOG.find(e=>e.category==='reverse'),name:'duplicate must not replace builtin'}
];
const catalog=Selection.prepareCatalog(ENGINE_CATALOG,custom,['reverse','keyword','design']);
const counts=catalog.reduce((out,e)=>(out[e.category]=(out[e.category]||0)+1,out),{});
A.deepEqual(counts,{reverse:46,keyword:55,design:7});
A.equal(new Set(catalog.map(e=>e.id)).size,catalog.length);
A.equal(catalog.find(e=>e.id===custom[4].id).name,ENGINE_CATALOG.find(e=>e.id===custom[4].id).name);
console.log('PASS gallery source console includes built-in reverse, keyword and design engines with custom entries');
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
