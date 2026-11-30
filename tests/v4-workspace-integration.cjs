'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const popup=read('popup.html'),css=read('popup.css'),options=read('options.html'),bg=read('background.js');
const hub=read('resource/hub.html'),lab=read('visual-v4/index.html');
let n=0;function t(name,fn){fn();console.log('PASS',++n,name);}
const tabs=[...popup.matchAll(/class="tab[^"]*" data-tab="([^"]+)"/g)].map(x=>x[1]);
t('four product panels remain peers in the work view',()=>A.deepEqual(tabs,['reverse','keyword','resource','lab']));
t('four panel tabs fit one row rather than wrapping to a second row',()=>A.ok(css.includes('grid-template-columns:repeat(4,minmax(0,1fr))')));
t('resource panel has its own product identity',()=>{A.match(hub,/<h1>镜搜 · 全球视觉资源工作台<\/h1>/);A.match(hub,/资源库、站点规则、学习器与历史资源联动/);});
t('visual lab is no longer mislabeled as the resource workbench',()=>{A.match(lab,/<h1>全球视觉搜索实验室<\/h1>/);A.doesNotMatch(lab,/原有104项引擎保持不变/);});
t('Kagi upload page is a sub-experiment, not a duplicate global lab',()=>{const upload=read('research/v4-visual-lab/index.html');A.ok(popup.includes('图片提交实验'));A.ok(upload.includes('<title>镜搜 · 图片提交实验</title>'));A.ok(upload.includes('<h1>图片提交实验（Kagi）</h1>'));});
t('resource and lab both expose the same registry status control',()=>{A.match(hub,/data-engine-registry-status/);A.match(lab,/data-engine-registry-status/);A.match(hub,/workspace-registry-status\.js/);A.match(lab,/workspace-registry-status\.js/);});
t('popup loads candidate catalogs before the canonical registry and status helper',()=>{const order=['research/v4-visual-lab/catalog.js','research/v4-visual-lab/expansion.js','visual-v4/candidates.js','engine-registry.js','workspace-registry-status.js','popup.js'].map(x=>popup.indexOf(x));A.ok(order.every(x=>x>=0));A.ok(order.every((x,i)=>i===0||order[i-1]<x));});
t('visual lab loads its three candidate sources before the shared registry',()=>{const order=['../research/v4-visual-lab/catalog.js','../research/v4-visual-lab/expansion.js','candidates.js','../engines.js','../engine-registry.js','../workspace-registry-status.js'].map(x=>lab.indexOf(x));A.ok(order.every(x=>x>=0));A.ok(order.every((x,i)=>i===0||order[i-1]<x));});
t('resource workbench loads the same candidate sources before its registry',()=>{const order=['../research/v4-visual-lab/catalog.js','../research/v4-visual-lab/expansion.js','../visual-v4/candidates.js','../engines.js','../engine-registry.js','../workspace-registry-status.js'].map(x=>hub.indexOf(x));A.ok(order.every(x=>x>=0));A.ok(order.every((x,i)=>i===0||order[i-1]<x));});
t('options manager loads the canonical registry before options logic',()=>A.ok(options.indexOf('engine-registry.js')<options.indexOf('options.js')));
t('MV3 worker loads the same canonical registry before task execution',()=>A.ok(bg.indexOf('engine-registry.js')<bg.indexOf('task-db.js')));
t('popup keeps the four panels and shared registry script',()=>A.match(popup,/engine-registry\.js/));
t('popup exposes the shared registry count and direct manager shortcut',()=>{A.match(popup,/data-engine-registry-status data-compact/);A.ok(popup.includes('workspace-registry-status.js'));A.ok(read('workspace-registry-status.js').includes("compact?'管理':'管理 144 条引擎记录'"));A.ok(read('workspace-registry-status.js').includes("options.html#builtinEngineManager"));});
t('direct manager link opens and scrolls to its section',()=>A.ok(read('options.js').includes('location.hash==="#builtinEngineManager"&&managerAnchor&&!managerAnchor.open')));
t('manager has responsive rows and candidate evidence styling',()=>{const css=read('options.css');A.ok(css.includes('#builtinManageList .reverse-order-item'));A.ok(css.includes('.builtin-manage-info small'));A.ok(css.includes('@media(max-width:760px)'));});
t('unified manager exposes category, region and lifecycle metadata per row',()=>{const p=read('options.js');A.ok(p.includes('row.dataset.category=e.category||"unknown"'));A.ok(p.includes('row.dataset.registryStatus=e.registryStatus||"formal"'));A.ok(p.includes('categoryLabels[e.category]||e.category||"未分类"'));A.ok(p.includes('e.region||""'));});
t('deleted candidates are removed from popup onboarding and storage restore refreshes it',()=>{const p=read('popup.js');A.ok(p.includes('JingSouEngineRegistry.isDeleted(row.id,state.hiddenEngineKeys)'));A.ok(p.includes('renderCandidatePicker();syncGroupMasters();'));A.ok(popup.includes('人工验证后加入搜索'));});
t('resource workspace browser title matches its visible product heading',()=>A.ok(hub.includes('<title>镜搜 · 全球视觉资源工作台</title>')));

const popupJs=read('popup.js');
t('workspace panel IDs map one-to-one to the four tab IDs',()=>{for(const id of tabs)A.equal([...popup.matchAll(new RegExp('id="'+id+'Panel"','g'))].length,1);});

t('resource workspace has three distinct lazy-loaded subviews',()=>{const a=popup.indexOf('<section id="resourcePanel"'),b=popup.indexOf('</section>',a)+10,section=popup.slice(a,b);const ids=[...section.matchAll(/<iframe id="([^"]+)"/g)].map(x=>x[1]);const src=[...section.matchAll(/data-src="([^"]+)"/g)].map(x=>x[1]);A.equal(ids.length,3);A.equal(new Set(ids).size,3);A.equal(new Set(src).size,3);A.ok([...section.matchAll(/<iframe[^>]*>/g)].every(x=>!x[0].includes(' src=')));});
t('visual lab has three distinct lazy-loaded subviews with Kagi separated',()=>{const a=popup.indexOf('<section id="labPanel"'),b=popup.indexOf('</section>',a)+10,section=popup.slice(a,b);const src=[...section.matchAll(/data-src="([^"]+)"/g)].map(x=>x[1]);A.equal(src.length,3);A.equal(new Set(src).size,3);A.ok(section.includes('图片提交实验（Kagi）'));A.ok(src.some(x=>x.includes('research/v4-visual-lab/index.html')));});
t('tab switch implementation only accepts four current workspaces',()=>{const a=popupJs.indexOf('function switchTab(tab)'),b=popupJs.indexOf('function showWorkspaceFrame(button)',a),fn=popupJs.slice(a,b);A.ok(fn.includes('if(!["reverse","keyword","resource","lab"].includes(tab))return;'));});
t('workspace tab switch hides search controls and lazily selects its active iframe',()=>{const a=popupJs.indexOf('function switchTab(tab)'),b=popupJs.indexOf('function showWorkspaceFrame(button)',a),fn=popupJs.slice(a,b);A.ok(fn.includes('$("#searchControls").hidden=workspace'));A.ok(fn.includes('showWorkspaceFrame(button)'));A.ok(fn.includes('document.body.classList.toggle("workspace-active"'));});
t('workspace frame switch loads only the selected iframe once',()=>{const a=popupJs.indexOf('function showWorkspaceFrame(button)'),b=popupJs.indexOf('let candidateEpoch',a),fn=popupJs.slice(a,b);A.ok(fn.includes('frame.hidden=frame.id!==button.dataset.frame'));A.ok(fn.includes("if(!frame.hidden&&!frame.hasAttribute('src'))frame.src=frame.dataset.src"));});
t('full workspace deep link preserves the selected subview',()=>{A.ok(popupJs.includes("workspace=full&tab='+tab+'&frame='+encodeURIComponent(frame)"));A.ok(popupJs.includes("get('frame')"));A.ok(popupJs.includes("if(button)showWorkspaceFrame(button)"));});
t('workspace status shortcut is separate from panel navigation',()=>{A.ok(popup.includes('data-engine-registry-status data-compact'));A.ok(read('workspace-registry-status.js').includes('chrome.tabs.create'));});
t('manual CI trigger and actual integration-base PR target are configured',()=>{const w=read('.github/workflows/jingsou-m144-regression.yml');A.ok(w.includes('workflow_dispatch:'));A.ok(w.includes('dev/m-download-verification-fence'));A.ok(!w.includes('      - dev\\n'));});

console.log('TOTAL',n,'PASS; static product-surface contracts');
