'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const popup=read('popup.html'),css=read('popup.css'),options=read('options.html'),group=read('group-management.html'),bg=read('background.js');
const hub=read('resource/hub.html'),lab=read('visual-v4/index.html'),researchLab=read('research/v4-visual-lab/index.html'),researchLabJs=read('research/v4-visual-lab/lab.js');
const gallery=read('gallery.html'),gallerySidebarCss=read('gallery-sidebar-layout.css'),bugchainSource=read('diagnostic-bugchain.js');
let n=0;function t(name,fn){fn();console.log('PASS',++n,name);}
const tabs=[...popup.matchAll(/class="tab[^"]*" data-tab="([^"]+)"/g)].map(x=>x[1]);
t('four product panels remain peers in the work view',()=>A.deepEqual(tabs,['reverse','keyword','resource','lab']));
t('four panel tabs fit one row rather than wrapping to a second row',()=>A.ok(css.includes('grid-template-columns:repeat(4,minmax(0,1fr))')));
t('resource panel has its own product identity and five separated work areas',()=>{
 A.match(hub,/<header class="resource-workspace-header">/);A.match(hub,/JINGSOU \/ RESOURCE WORKSPACE/);A.match(hub,/resource-workspace-nav/);
 for(const id of ['bookmarkPanel','resourceSearch','rules','collectRules','historyArchivePanel','resources','photoEvidencePanel'])A.ok(hub.includes('id="'+id+'"'));
 for(const tab of ['search','library','history','sites','advanced'])A.ok(hub.includes('data-workspace-tab="'+tab+'"'));
 const panelOf=id=>{const i=hub.indexOf('id="'+id+'"');const before=hub.slice(0,i);const panels=[...before.matchAll(/<section[^>]*id="([^"]+)"[^>]*data-workspace-panel="([^"]+)"/g)];return panels.at(-1)?.[1]||null;};
 A.equal(panelOf('rules'),'workspaceSitesPanel');A.equal(panelOf('collectRules'),'workspaceAdvancedPanel');A.equal(panelOf('historyArchivePanel'),'workspaceHistoryPanel');A.equal(panelOf('resources'),'workspaceLibraryPanel');A.equal(panelOf('photoEvidencePanel'),'workspaceEvidencePanel');
 A.ok(hub.includes('id="toggleAdvancedMode"'));A.ok(hub.includes('id="workspaceSearchPanel"'));A.ok(hub.includes('id="workspaceLibraryPanel"'));
});
t('visual lab is no longer mislabeled as the resource workbench',()=>{A.match(lab,/<h1>全球视觉搜索实验室<\/h1>/);A.doesNotMatch(lab,/原有104项引擎保持不变/);});
t('research lab loads the canonical 50-entry candidate registry before its controller',()=>{const order=['catalog.js','expansion.js','../../visual-v4/candidates.js','lab.js'].map(x=>researchLab.indexOf(x));A.ok(order.every(x=>x>=0));A.ok(order.every((x,i)=>i===0||order[i-1]<x));A.ok(researchLabJs.includes('V4CandidatesN.catalog(globalThis.V4VisualCandidates,globalThis.V4Expansion)'));});
t('research lab uses the full catalogue for manual handoff and semantic prompt',()=>{A.ok(researchLabJs.includes('ex.handoff(catalog,x.id)'));A.ok(researchLabJs.includes('ex.prompt($(\'handoff\').value,$(\'goal\').value,catalog)'));});
t('Kagi upload page is a sub-experiment, not a duplicate global lab',()=>{const upload=read('research/v4-visual-lab/index.html');A.ok(popup.includes('图片提交实验'));A.ok(upload.includes('<title>镜搜 · 图片提交实验</title>'));A.ok(upload.includes('<h1>图片提交实验（Kagi）</h1>'));});
t('resource and lab both expose the same registry status control',()=>{A.match(hub,/data-engine-registry-status/);A.match(lab,/data-engine-registry-status/);A.match(hub,/workspace-registry-status\.js/);A.match(lab,/workspace-registry-status\.js/);});
t('popup loads candidate catalogs before the canonical registry and status helper',()=>{const order=['research/v4-visual-lab/catalog.js','research/v4-visual-lab/expansion.js','visual-v4/candidates.js','engine-registry.js','workspace-registry-status.js','popup.js'].map(x=>popup.indexOf(x));A.ok(order.every(x=>x>=0));A.ok(order.every((x,i)=>i===0||order[i-1]<x));});
t('visual lab loads its three candidate sources before the shared registry',()=>{const order=['../research/v4-visual-lab/catalog.js','../research/v4-visual-lab/expansion.js','candidates.js','../engines.js','../engine-registry.js','../workspace-registry-status.js'].map(x=>lab.indexOf(x));A.ok(order.every(x=>x>=0));A.ok(order.every((x,i)=>i===0||order[i-1]<x));});
t('resource workbench loads the same candidate sources before its registry',()=>{const order=['../research/v4-visual-lab/catalog.js','../research/v4-visual-lab/expansion.js','../visual-v4/candidates.js','../engines.js','../engine-registry.js','../workspace-registry-status.js'].map(x=>hub.indexOf(x));A.ok(order.every(x=>x>=0));A.ok(order.every((x,i)=>i===0||order[i-1]<x));});
t('options manager loads the canonical registry before options logic',()=>A.ok(options.indexOf('engine-registry.js')<options.indexOf('options.js')));
t('research lab manual handoff uses the shared registry contract and MV3 worker',()=>{const order=['../../engines.js','../../engine-registry.js','../../visual-v4/manual-handoff.js','lab.js'].map(x=>researchLab.indexOf(x));A.ok(order.every(x=>x>=0));A.ok(order.every((x,i)=>i===0||order[i-1]<x));A.ok(researchLabJs.includes("JingSouLabBridge.manualRequest"));A.ok(researchLabJs.includes("type:'labRunFormalSearch',mode:'manual',action:'open-official-page'"));A.ok(researchLabJs.includes("JingSouManualHandoff.readReceipt"));});
t('manual handoff contract loads after registry in settings and before manager interaction',()=>{A.ok(options.indexOf('engine-registry.js')<options.indexOf('manual-handoff.js'));A.ok(options.indexOf('manual-handoff.js')<options.indexOf('options.js'));A.ok(read('options.js').includes('openManagedManualHandoff'));});
t('visual research lab loads shared registry and handoff before its UI controller',()=>{const order=['../engine-registry.js','manual-handoff.js','ui.js'].map(x=>lab.indexOf(x));A.ok(order.every(x=>x>=0));A.ok(order[0]<order[1]&&order[1]<order[2]);const u=read('visual-v4/ui.js');A.ok(u.includes('JingSouLabBridge.manualRequest'));A.ok(u.includes("type:'labRunFormalSearch',mode:'manual',action:'open-official-page'"));A.ok(u.includes('JingSouManualHandoff.readReceipt'));});
t('background validates manual handoff identity and records only official-page opening',()=>{A.ok(bg.includes('JingSouManualHandoff.senderAllowed'));A.ok(bg.includes('JingSouManualHandoff.create'));A.ok(bg.includes('openManualVisualHandoff'));A.ok(bg.includes('OFFICIAL_PAGE_OPENED'));A.ok(bg.includes('automatedUpload:false'));});
t('manager, visual lab and Kagi sub-experiment consume the same versioned worker receipt',()=>{const o=read('options.js'),u=read('visual-v4/ui.js'),r=read('research/v4-visual-lab/lab.js');for(const source of [o,u,r]){A.ok(source.includes('JingSouManualHandoff.readReceipt'));A.ok(source.includes('JingSouManualHandoff.formatLimits'));}A.ok(bg.includes('automatedCollection:false,handoff'));A.ok(read('visual-v4/manual-handoff.js').includes("jingsou-manual-handoff-2"));});

t('MV3 worker loads the same canonical registry before task execution',()=>A.ok(bg.indexOf('engine-registry.js')<bg.indexOf('task-db.js')));
t('popup keeps the four panels and shared registry script',()=>A.match(popup,/engine-registry\.js/));
t('popup exposes the shared registry count and direct manager shortcut',()=>{A.match(popup,/data-engine-registry-status data-compact/);A.ok(popup.includes('workspace-registry-status.js'));A.match(read('workspace-registry-status.js'),/button\.textContent=compact\?'管理':`管理 \$\{s\.total\} 条引擎记录`;/);A.ok(read('workspace-registry-status.js').includes("options.html#builtinEngineManager"));});
t('both settings pages use live registry counts instead of stale 104/144 copy',()=>{for(const page of [options,group]){A.doesNotMatch(page,/104 正式目录 \+ 40 待核验|统一管理 144 条引擎记录|104 条正式目录记录/);A.match(page,/<span id="builtinManageCount"><\/span>/);}});
t('workspace registry manager button uses the live total and retains the valid options deep link',()=>{const opened=[];const button={addEventListener(type,handler){this.handlers??={};this.handlers[type]=handler;}};const target={textContent:'',children:[],hasAttribute:()=>false,append(...items){this.children.push(...items);}};const context={document:{querySelector:()=>target,createElement:()=>button},JingSouEngineRegistry:{summary:{total:145,formal:105,pending:40,researchOnly:10}},chrome:{runtime:{getURL:path=>'chrome-extension://fixture/'+path},tabs:{create:options=>opened.push(options)}}};vm.runInNewContext(read('workspace-registry-status.js'),context);A.equal(button.textContent,'管理 145 条引擎记录');A.equal(target.children[1],button);button.handlers.click();A.equal(opened[0].url,'chrome-extension://fixture/options.html#builtinEngineManager');});
t('direct manager link opens and scrolls to its section',()=>A.ok(read('options.js').includes('location.hash==="#builtinEngineManager"&&managerAnchor&&!managerAnchor.open')));
t('manager has responsive rows and candidate evidence styling',()=>{const css=read('options.css');A.ok(css.includes('#builtinManageList .reverse-order-item'));A.ok(css.includes('.builtin-manage-info small'));A.ok(css.includes('@media(max-width:760px)'));});
t('unified manager exposes category, region and lifecycle metadata per row',()=>{const p=read('options.js');A.ok(p.includes('row.dataset.category=e.category||"unknown"'));A.ok(p.includes('row.dataset.registryStatus=e.registryStatus||"formal"'));A.ok(p.includes('const categoryLabels={reverse:"以图搜图",keyword:"关键词 / 商品搜索"}'));A.ok(p.includes('JingSouResourceCategoryMigration.canonicalCategory(e.category)'));A.ok(p.includes('e.region||""'));});
t('deleted candidates are removed from popup onboarding and storage restore refreshes it',()=>{const p=read('popup.js');A.ok(p.includes('JingSouEngineRegistry.isDeleted(row.id,state.hiddenEngineKeys)'));A.ok(p.includes('renderCandidatePicker();syncGroupMasters();'));A.ok(p.includes('仅打开官网人工核验；不启用、不批量搜索、不计入成功统计'));A.ok(p.includes('不会进入正式搜索'));});
t('resource workspace browser title and refreshed product heading identify the same workspace',()=>{const heading=hub.match(/<h1>([^<]+)<\/h1>/)?.[1];A.match(heading??'',/资源工作台/);A.equal(hub.match(/<title>([^<]+)<\/title>/)?.[1],`镜搜 · ${heading}`);});

const popupJs=read('popup.js');
t('workspace panel IDs map one-to-one to the four tab IDs',()=>{for(const id of tabs)A.equal([...popup.matchAll(new RegExp('id="'+id+'Panel"','g'))].length,1);});

t('resource workspace has four distinct lazy-loaded subviews including a dedicated learner',()=>{const a=popup.indexOf('<section id="resourcePanel"'),b=popup.indexOf('</section>',a)+10,section=popup.slice(a,b);const ids=[...section.matchAll(/<iframe id="([^"]+)"/g)].map(x=>x[1]);const src=[...section.matchAll(/data-src="([^"]+)"/g)].map(x=>x[1]);A.equal(ids.length,4);A.equal(new Set(ids).size,4);A.equal(new Set(src).size,4);A.ok(ids.includes('resourceLearnerFrame'));A.ok(src.some(x=>x.includes('resource/learner.html?embed=learner')));A.ok([...section.matchAll(/<iframe[^>]*>/g)].every(x=>!x[0].includes(' src=')));});
t('visual lab has three distinct lazy-loaded subviews with Kagi separated',()=>{const a=popup.indexOf('<section id="labPanel"'),b=popup.indexOf('</section>',a)+10,section=popup.slice(a,b);const src=[...section.matchAll(/data-src="([^"]+)"/g)].map(x=>x[1]);A.equal(src.length,3);A.equal(new Set(src).size,3);A.ok(section.includes('图片提交实验（Kagi）'));A.ok(src.some(x=>x.includes('research/v4-visual-lab/index.html')));});
t('tab switch implementation only accepts four current workspaces',()=>{const a=popupJs.indexOf('function switchTab(tab)'),b=popupJs.indexOf('function showWorkspaceFrame(button)',a),fn=popupJs.slice(a,b);A.ok(fn.includes('if(!["reverse","keyword","resource","lab"].includes(tab))return;'));});
t('workspace tab switch hides search controls and lazily selects its active iframe',()=>{const a=popupJs.indexOf('function switchTab(tab)'),b=popupJs.indexOf('function showWorkspaceFrame(button)',a),fn=popupJs.slice(a,b);A.ok(fn.includes('$("#searchControls").hidden=workspace'));A.ok(fn.includes('showWorkspaceFrame(button)'));A.ok(fn.includes('document.body.classList.toggle("workspace-active"'));});
t('workspace frame switch loads only the selected iframe once',()=>{const a=popupJs.indexOf('function showWorkspaceFrame(button)'),b=popupJs.indexOf('let candidateEpoch',a),fn=popupJs.slice(a,b);A.ok(fn.includes('frame.hidden=frame.id!==button.dataset.frame'));A.ok(fn.includes("if(!frame.hidden&&!frame.hasAttribute('src'))frame.src=frame.dataset.src"));});
t('full workspace deep link preserves the selected subview',()=>{A.ok(popupJs.includes("workspace=full&tab='+tab+'&frame='+encodeURIComponent(frame)"));A.ok(popupJs.includes("get('frame')"));A.ok(popupJs.includes("if(button)showWorkspaceFrame(button)"));});
t('workspace status shortcut is separate from panel navigation',()=>{A.ok(popup.includes('data-engine-registry-status data-compact'));A.ok(read('workspace-registry-status.js').includes('chrome.tabs.create'));});
t('M144 workflow keeps one push trigger and manual dispatch without duplicate PR runs',()=>{const w=read('.github/workflows/jingsou-m144-regression.yml');const m=w.match(/^on:\s*\n([\s\S]*?)(?=^permissions:)/m);A.ok(m);A.ok(m[1].includes('workflow_dispatch:'));A.ok(/^  push:/m.test(m[1]));A.ok(m[1].includes('fix/144-unified-registry-ui-batch'));A.ok(!/^  pull_request:/m.test(m[1]));});

t('gallery sidebar keeps all eight primary actions aligned in one 4x2 grid',()=>{
 const start=gallery.indexOf('<div class="source-primary-actions"'),end=gallery.indexOf('<details id="galleryEvidenceMaintenance"',start);
 A.ok(start>=0&&end>start,'primary action wrapper must surround both action groups');
 const primary=gallery.slice(start,end);
 A.equal((primary.match(/<button\b/g)||[]).length,8,'exactly eight primary buttons remain in the aligned group');
 A.ok(primary.indexOf('class="source-search-actions"')<primary.indexOf('class="source-actions"'));
 A.ok(gallerySidebarCss.includes('.source-card .source-primary-actions{'));
 A.ok(gallerySidebarCss.includes('grid-template-columns:repeat(2,minmax(0,1fr))'));
 A.ok(gallerySidebarCss.includes('grid-template-rows:repeat(4,44px)'));
 A.ok(gallerySidebarCss.includes('display:contents;'));
});

t('bug-chain diagnostics preserve the specific retry checkpoint readback failure',()=>{
 const m={exports:{}};new Function('module',bugchainSource)(m);
 A.equal(m.exports.code('RETRY_CHECKPOINT_READBACK_MISMATCH'),'RETRY_CHECKPOINT_READBACK_MISMATCH');
});

console.log('TOTAL',n,'PASS; static product-surface contracts');
