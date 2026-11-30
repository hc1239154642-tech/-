'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'research/v4-visual-lab'),catalog=require(path.join(dir,'catalog.js')),a=require(path.join(dir,'adapter.js'));
let n=0;function t(name,fn){fn();console.log('PASS',++n,name)}
const base='92935ea8d31d54bc5960a56e609a8aa5c4e93814';
const old=cp.execFileSync('git',['show',base+':engines.js'],{cwd:root});const ctx={URL,globalThis:{}};vm.runInNewContext(old.toString(),ctx);const oldIds=ctx.globalThis.ENGINE_CATALOG.map(x=>x.id);
t('catalog parity',()=>assert.deepEqual(catalog,JSON.parse(fs.readFileSync(path.join(dir,'catalog.json')))));
t('old baseline 104 IDs',()=>assert.equal(oldIds.length,104));
t('no new ID collision',()=>assert.equal(new Set([...oldIds,...catalog.map(x=>x.id)]).size,104+catalog.length));
t('all candidates disabled and unverified',()=>assert.ok(catalog.every(x=>!x.enabled&&!x.hostVerified&&!x.collectionVerified)));
t('only Kagi explicit POST',()=>assert.deepEqual(catalog.filter(x=>x.mode==='explicit-post').map(x=>x.id),['v4-kagi']));
t('official desktop manual evidence',()=>assert.equal(catalog.filter(x=>x.evidence==='provider-doc'&&['manual','explicit-post'].includes(x.mode)).length,20));
t('Pond5 is manual-only visual similarity, not global reverse search',()=>{const x=catalog.find(x=>x.id==='v4-pond5');assert.equal(x.mode,'manual');assert.match(x.source,/pond5\.com\/help\/en\/articles\/10086049/);assert.match(x.note,/不是全网反搜/);});
t('Magnific uses current platform-wide visual-search documentation without claiming global reverse search',()=>{const x=catalog.find(x=>x.id==='v4-freepik');assert.equal(x.mode,'manual');assert.match(x.source,/magnific\.com\/ai\/docs\/troubleshooting/);assert.match(x.note,/不是全网反搜/);});
t('no automatic activation for research-only',()=>assert.ok(catalog.filter(x=>x.evidence!=='provider-doc').every(x=>x.mode==='research')));
for(const row of catalog)t('source and home URL '+row.id,()=>{for(const u of [row.source,row.home]){const url=new URL(u);assert.equal(url.protocol,'https:');assert.ok(!url.username&&!url.password)}});
t('fixed destination and field',()=>assert.deepEqual(a.requestFor('v4-kagi'),{id:'v4-kagi',action:'https://kagi.com/reverse/upload',method:'post',enctype:'multipart/form-data',field:'file'}));
for(const id of ['v4-copyseeker','kagi','v4-kagi-evil','__proto__',null,{}])t('reject unsupported adapter '+String(id),()=>assert.throws(()=>a.requestFor(id)));
const png=Uint8Array.from([137,80,78,71,13,10,26,10]),jpg=Uint8Array.from([255,216,255,224,0,16,74,70]);
for(const [label,file,head,expected] of [['png',{size:8,type:'image/png'},png,true],['jpeg',{size:8,type:'image/jpeg'},jpg,true],['size limit',{size:a.MAX,type:'image/png'},png,true],['empty',{size:0,type:'image/png'},png,false],['over limit',{size:a.MAX+1,type:'image/png'},png,false],['negative',{size:-1,type:'image/png'},png,false],['fraction',{size:8.1,type:'image/png'},png,false],['NaN',{size:NaN,type:'image/png'},png,false],['missing',null,png,false],['mismatch',{size:8,type:'image/jpeg'},png,false],['svg',{size:8,type:'image/svg+xml'},png,false],['unknown MIME',{size:8,type:''},jpg,false],['truncated',{size:8,type:'image/png'},png.slice(0,7),false],['fake png',{size:8,type:'image/png'},new Uint8Array(8),false],['wrong object',{size:8,type:'image/png'},Array.from(png),false]])t('header '+label,()=>assert.equal(a.checkHeader(file,head).ok,expected));
for(const selected of [0,1,2])for(const consent of [false,true])for(const valid of [false,true])for(const busy of [false,true])t(`submit gate ${selected}/${consent}/${valid}/${busy}`,()=>assert.equal(a.canSubmit({selected,consent,headerResult:{ok:valid},busy}),selected===1&&consent&&valid&&!busy));
const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');t('native form matches contract',()=>assert.ok(html.includes('action="https://kagi.com/reverse/upload" method="post" enctype="multipart/form-data"')&&html.includes('name="file"')));t('CSP restricted form',()=>assert.ok(html.includes('form-action https://kagi.com/reverse/upload;')));t('send default disabled',()=>assert.ok(html.includes('type="submit" disabled')));
t('research lab loads the shared candidate registry before its controller',()=>{const order=['catalog.js','expansion.js','../../visual-v4/candidates.js','lab.js'].map(x=>html.indexOf(x));assert.ok(order.every(x=>x>=0));assert.ok(order.every((x,i)=>i===0||order[i-1]<x));});
t('research lab displays the full registry catalog and uses it for handoff',()=>{const controller=fs.readFileSync(path.join(dir,'lab.js'),'utf8');assert.ok(controller.includes('V4CandidatesN.catalog(globalThis.V4VisualCandidates,globalThis.V4Expansion)'));assert.ok(controller.includes('ex.handoff(catalog,x.id)'));});
t('semantic prompts validate against the canonical registry',()=>{const expansion=fs.readFileSync(path.join(dir,'expansion.js'),'utf8');assert.ok(expansion.includes('root.V4CandidatesN.catalog(root.V4VisualCandidates,api)'));});
const js=fs.readFileSync(path.join(dir,'lab.js'),'utf8');t('no network API or persistence',()=>assert.ok(!/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|indexedDB)\b/.test(js)));t('no unsafe HTML insertion',()=>assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML/.test(js)));

function labHarness(){
 class Element{constructor(tag='div'){this.tagName=tag;this.children=[];this.value='';this.textContent='';this.disabled=false;this.handlers={};this.href='';this.files=[];this.checked=false;this.action='https://kagi.com/reverse/upload';this.method='post';this.enctype='multipart/form-data';this.name='file';}append(...xs){for(const x of xs){this.children.push(x);if(this.tagName==='select'&&this.children.length===1)this.value=x.value;}}replaceChildren(...xs){this.children=[...xs];if(this.tagName==='select'&&!xs.length)this.value='';else this.children=[...xs];}addEventListener(k,fn){this.handlers[k]=fn;}}
 const ids=['kind','evidence','count','rows','kagi','image','consent','send','status','handoff','handoffLink','handoffInfo','makePrompt','prompt','goal','stage','records','inputMode','stageRows','stageStatus','export'];
 const elements=new Map(ids.map(id=>[id,new Element(['kind','evidence','handoff','inputMode'].includes(id)?'select':id==='kagi'?'form':'div')]));
 elements.get('goal').value='景观建筑参考';
 const document={getElementById:id=>elements.get(id)||null,createElement:tag=>new Element(tag),createTextNode:text=>({textContent:text})};
 const sandbox={document,URL,Uint8Array,console};
 for(const file of ['catalog.js','adapter.js','expansion.js'])vm.runInNewContext(fs.readFileSync(path.join(dir,file),'utf8'),sandbox,{filename:file});
 vm.runInNewContext(fs.readFileSync(path.join(root,'visual-v4/candidates.js'),'utf8'),sandbox,{filename:'visual-v4/candidates.js'});
 vm.runInNewContext(fs.readFileSync(path.join(dir,'lab.js'),'utf8'),sandbox,{filename:'lab.js'});
 return {sandbox,elements};
}
t('lab DOM renders all 50 registry candidates and all manual/semantic handoff choices',()=>{const {sandbox,elements}=labHarness(),all=sandbox.V4CandidatesN.catalog(sandbox.V4VisualCandidates,sandbox.V4Expansion),manual=all.filter(x=>x.mode==='manual'),semantic=all.filter(x=>x.mode==='semantic');assert.equal(all.length,50);assert.equal(elements.get('rows').children.length,50);assert.equal(elements.get('count').textContent,'显示 50 / 50 项 · 全部未实站验收');assert.equal(manual.length,21);assert.equal(semantic.length,4);assert.equal(elements.get('handoff').children.length,25);for(const x of manual){elements.get('handoff').value=x.id;elements.get('handoff').handlers.change();assert.ok(elements.get('handoffInfo').textContent.length>10,x.id);assert.equal(elements.get('handoffLink').href,x.home);}for(const x of semantic){elements.get('handoff').value=x.id;elements.get('handoff').handlers.change();elements.get('makePrompt').handlers.click();assert.ok(elements.get('prompt').value.includes('景观建筑'),x.id);assert.ok(elements.get('prompt').value.includes('不编造'),x.id);}});

for(const filename of ['engines.js','background.js','gallery.js','search-engine-capabilities.js','adapters/upload-runtime.js'])t('M08 historical unchanged '+filename,()=>assert.deepEqual(cp.execFileSync('git',['show','b26060d:'+filename],{cwd:root}),cp.execFileSync('git',['show',base+':'+filename],{cwd:root})));
t('M01 baseline manifest unchanged at M08',()=>assert.deepEqual(cp.execFileSync('git',['show','b26060d:manifest.json'],{cwd:root}),cp.execFileSync('git',['show',base+':manifest.json'],{cwd:root})));
console.log('TOTAL',n,'PASS; protocol and static checks only, no real network or DOM');
