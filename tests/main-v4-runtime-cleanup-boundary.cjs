'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const retired=['createTrustedUploadFile','escapeHtml','siteIconPath','galleryEngineIcon','collectorDelay','isTrustedUploadEngine','handoffTrustedUpload','waitForDownload','openVisualUploadPicker','setTrustedFileInput','normalizedImageUrl','imageFeatureKey','imageQualityScore','mergeImageIntoMap','searchLocalHdSelected','updateSummary','resourcePdfDownloadCandidate'];
const files=cp.execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(p=>/\.(?:js|html)$/.test(p)&&!/^(?:docs|tests|tools|vendor|\.github)\//.test(p));
A.ok(files.includes('background.js')&&files.includes('popup.js')&&files.includes('options.js')&&files.includes('gallery.js'));
for(const p of files)for(const name of retired)A.doesNotMatch(read(p),new RegExp('\\b'+name+'\\b'),p+' retains retired helper '+name);
const bg=read('background.js'),gallery=read('gallery.js'),options=read('options.js');
A.match(bg,/async function uploadSearchImage\(/);
const uploadStart=bg.indexOf('async function uploadSearchImage('),uploadEnd=bg.indexOf('\nfunction classifyBingVisualRoute(',uploadStart);
A.ok(uploadStart>=0&&uploadEnd>uploadStart,'upload implementation boundary missing');
const uploadBody=bg.slice(uploadStart,uploadEnd);
A.match(uploadBody,/JingSouUploadRuntime/);
A.doesNotMatch(uploadBody,/\b(?:chrome\.downloads|createTrustedUploadFile|setTrustedFileInput)\b/,'search must not download input');
A.doesNotMatch(bg,/AUTO_DOWNLOAD_DISABLED/,'obsolete throw-only stub remains');
A.match(bg,/injectUploadAdapter\(tabId,entryUrl,isCurrent,documentId\)/);
for(const p of files) A.doesNotMatch(read(p),/chrome\.debugger\b|DOM\.setFileInputFiles/,p+' contains retired CDP path');
const manifest=JSON.parse(read('manifest.json'));
A.ok(![...manifest.permissions,...(manifest.optional_permissions||[])].includes('debugger'),'retired permission remains');
A.match(bg,/function executePageScript\(/);
A.match(bg,/function appendUnmergedResult\(/);
A.match(bg,/function applyContinuationProvenance\(/);
A.match(gallery,/function showLocalHdBatch\(/);
A.match(read('resource/hub.js'),/function resourceFileDownloadCandidates\(/);
A.match(bg,/waitForProviderReadiness/);
A.match(gallery,/function refreshGalleryTextFilterState\(/);
A.match(options,/function makeSiteIcon\(/);
A.match(options,/jingsouEngineIcon\(engine\)/);
console.log('PASS seventeen unused helpers retired; all tracked product JS/HTML references and supported successors checked');

// Archived reports are immutable ancestor files, not deleted Git history.
const archiveBase='fbc965ad19035f0da3fbe9c0285ec309e5fbde54';
const retiredReports=[["docs/MAIN-V4-BATCH1-GUARD-TEST-PIN-REPAIR-2026-12-05.md","5342e73aac82bc4c6ae1eb09953350bc77398480"],["docs/MAIN-V4-BATCH1-CI-REGRESSION-REPAIR-2026-12-05.md","17bd7e470c89de48882a72003a5619ef1cfe2cae"],["docs/MAIN-V4-BATCH1-IDENTITY-MIGRATION-UTF8-LIMIT-2026-12-05.md","9e5f9ada2c4fa9eae3d6886f2e29fca5e98cc79a"],["docs/MAIN-V4-BATCH1-READINESS-DOCUMENT-CROSS-REVIEW-2026-12-05.md","dafa0760fcc80d0148ab0fe7f8ee6bd7355368d3"],["docs/MAIN-V4-BATCH1-READINESS-FIRST-IMAGES-2026-12-05.md","f8ac87b98faabad276881045d944f9299e513671"],["docs/MAIN-V4-BATCH1-DOWNLOAD-SECRET-REDACTION-2026-12-05.md","61505b0a09cd4fbbc7b8d206c8fc4a649d2141e1"],["docs/MAIN-V4-BATCH1-DOWNLOAD-PATH-REDACTION-2026-12-05.md","fc69faee5b5db4bf37c68b307903da01dc73f5ba"],["docs/MAIN-V4-BATCH1-DOWNLOAD-VERIFICATION-ATOMIC-2026-12-05.md","534422098a0413ab75088d56ded4afda50ce19c8"]];
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
git('merge-base','--is-ancestor',archiveBase,'HEAD');
for(const [p,sha] of retiredReports){
 A.equal(git('rev-parse',archiveBase+':'+p),sha,'incorrect archived report identity');
 A.ok(!fs.existsSync(path.join(root,p)),p+' still in active tree');
}
const duplicate="docs/legacy/branch-assets-b01/75b19c85faa6058e730c8b1a95bf97de46534056/docs/PR48-CONSOLIDATED-REVIEW-2026-12-03.md",canonical="docs/PR48-CONSOLIDATED-REVIEW-2026-12-03.md";
A.ok(!fs.existsSync(path.join(root,duplicate)),'duplicate archive copy remains');
A.equal(git('rev-parse','HEAD:'+canonical),'75b19c85faa6058e730c8b1a95bf97de46534056');
A.equal(git('rev-parse',archiveBase+':'+duplicate),'75b19c85faa6058e730c8b1a95bf97de46534056');
const historical=JSON.parse(read('docs/source-audit/V4-HISTORICAL-PROBE-INHERITANCE-2026-12-04.json'));
A.ok(historical.archive.some(x=>x.path===canonical&&x.dest===canonical&&x.sha==='75b19c85faa6058e730c8b1a95bf97de46534056'));
const active=git('ls-files','-z').split('\0').filter(p=>/\.(?:js|cjs|py|html|css|json|ya?ml)$/.test(p)&&!p.startsWith('docs/')&&!p.startsWith('vendor/')&&p!=='tests/main-v4-runtime-cleanup-boundary.cjs');
for(const p of active){const src=read(p);for(const [retired] of retiredReports) A.ok(!src.includes(path.basename(retired)),p+' references a retired report '+retired);}
console.log('PASS eight immutable report archives, one exact document duplicate removed, current probe reference and executable reference fence');

// Later completed Batch1 process reports are recoverable from the exact tested ancestor.
const additionalBase='b6fc7fb0ddb4a3087e2eb9a77a53f4cad2a208ef';
const additionalReports=[["docs/MAIN-V4-BATCH1-API-REVIEW-FORMAL-JOINT-2026-12-04.md","241db9ec0dbe768531553eb80aa1da81ebee1353"],["docs/MAIN-V4-BATCH1-API-TERMINAL-AUDIT-2026-12-04.md","6d1c5425cd33ac8aaeb46c2d1fbe60b25485eb03"],["docs/MAIN-V4-BATCH1-BATCH-GALLERY-IDENTITY-AND-EXPORT-2026-12-04.md","338df4f6ef66113d28f8ab6221b40c3f44ecb0c5"],["docs/MAIN-V4-BATCH1-BOOKMARK-DISPATCH-CURRENT-2026-12-05.md","df4576c51d33bd4a740f7138ef247d7176b7314a"],["docs/MAIN-V4-BATCH1-BOOKMARK-PLAN-INTEGRITY-2026-12-04.md","41a918ba51f7bc231060e108573d7bd89d3955f6"],["docs/MAIN-V4-BATCH1-CANDIDATE-GALLERY-RECEIPT-2026-12-05.md","8559f411822bd2410811c0ef7cb413de00f2dd96"],["docs/MAIN-V4-BATCH1-COLLECTION-GALLERY-JOINT-2026-12-04.md","799e19ec96c86ad3b890fbdf3dcf54529ac0bcb0"],["docs/MAIN-V4-BATCH1-CUSTOM-DISPATCH-LIFECYCLE-2026-12-05.md","f7235156ef55e9d6071080ba0f42008198146a50"],["docs/MAIN-V4-BATCH1-DOWNLOAD-CLEANUP-EVIDENCE-2026-12-05.md","a2f82115d9958aa9460e2593da7c437ab4ae05a3"],["docs/MAIN-V4-BATCH1-FOUR-PANEL-LEARNING-PRODUCT-REVIEW.md","b77094334e67b46be4bc2d64d2e85e8a1aa2ac5e"],["docs/MAIN-V4-BATCH1-GALLERY-GENERATION-JOINT-2026-12-04.md","10f9321545a6cb8a4f1601068cc8a654b93f74ec"],["docs/MAIN-V4-BATCH1-GESTURE-CORRECTION-AND-OPEN-PUBLISHER-JOINT-2026-12-04.md","e67753851e64af7fe664ee59c71e710548160a2c"],["docs/MAIN-V4-BATCH1-HISTORICAL-PROBE-GESTURE-CI-RECOVERY-2026-12-04.md","5dd9370f4c020ff910e68f28c7e7db9818192a77"],["docs/MAIN-V4-BATCH1-IDENTITY-KEY-BOUNDARY-2026-12-05.md","2d611da13222a4f8e5abb83bf0b28a9752885c2a"],["docs/MAIN-V4-BATCH1-INPUT-AND-BATCH-ADMISSION-JOINT-2026-12-04.md","75ca068ec461038f4bd3d6aff56e45bc79ec1a20"],["docs/MAIN-V4-BATCH1-LEARNER-TOOLBAR-REVIEW.md","42ce357e3efab772306218b1d0180583c2d27416"],["docs/MAIN-V4-BATCH1-M151-ASSET-IDENTITY-CANONICALIZATION-2026-12-05.md","02c63751bfb8963d92e453544b34159927ff18aa"],["docs/MAIN-V4-BATCH1-M151-RECORD-ISOLATION-2026-12-05.md","9a16ed17cead81389fd131a076d098db637c3b4a"],["docs/MAIN-V4-BATCH1-M151-RECORD-ISOLATION-EVIDENCE-2026-12-05.md","552a7227ab117b781f9c7ca028d9be4c94622fbe"],["docs/MAIN-V4-BATCH1-MANUAL-GRANT-INTEGRITY-2026-12-04.md","c3fc52b5e75639281ae809bad1fa423821cc4703"],["docs/MAIN-V4-BATCH1-MARKER-INFERENCE-AND-PUBLISHER-REVIEW.md","c95ed6b3e582232d1f16e5f2cdc4c725935d9424"],["docs/MAIN-V4-BATCH1-PR94-CANDIDATE-INHERITANCE-2026-12-05.md","827a5ef0a458b46ef491cfcb14cb00aace4599af"],["docs/MAIN-V4-BATCH1-PRODUCT-GROUP-AND-EVIDENCE-REVIEW.md","e7be277256c28f9f76a710ba0bea4c135d39af57"],["docs/MAIN-V4-BATCH1-PRODUCT-JOINT-AND-CI-RECOVERY-2026-12-04.md","509d00512016fb6601211a00bc7e1a8f250c0809"],["docs/MAIN-V4-BATCH1-RECORDING-AND-GALLERY-CONTEXT-REVIEW.md","d5b4a33b6da936a84381c961935444ce8416fb1e"]];
git('merge-base','--is-ancestor',additionalBase,'HEAD');
const archiveIndex=read('docs/legacy/README.md');
for(const [p,sha] of additionalReports){
 A.equal(git('rev-parse',additionalBase+':'+p),sha,'incorrect historical report identity');
 A.ok(!fs.existsSync(path.join(root,p)),p+' remains in active tree');
 A.ok(archiveIndex.includes('/blob/'+additionalBase+'/'+p)&&archiveIndex.includes(sha),'missing archive recovery link '+p);
}
for(const p of active){const src=read(p);for(const [retired] of additionalReports) A.ok(!src.includes(path.basename(retired)),p+' references archived process report '+retired);}
for(const p of ['AGENTS.md','CURRENT-BASELINE.md','docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md','docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json']){
 const src=read(p);for(const [retired] of additionalReports) A.ok(!src.includes(path.basename(retired)),p+' retains stale active report reference '+retired);
}
console.log('PASS 25 additional process reports recoverable by exact ancestor and blob; active reference fences retained');

// Selected old baseline reports and the inactive upload adapter are intentionally retired.
const versionArchive='26d617c48259d4020496318cfb6c3e10960552e1';
const versionReports=[["docs/AUDIT-1.10.0.md","5bd7c5315633dbe798b6d1c77b048a136a44ea19"],["docs/AUDIT-1.11.0.md","ea6d61b109d22eeabdbae5e518a655abfe542634"],["docs/AUDIT-1.12.0.md","720e0c91f3c5433981ec22858ea098308ba7a184"],["docs/AUDIT-1.13.0.md","23f671193379df99f345b84b90f83796cfa15a01"],["docs/AUDIT-1.14.0.md","8363fe098bcde71f71988f2e7eca8da93d2af940"],["docs/AUDIT-1.6.1.md","69f2443ee1fa882638ed392faf11bcf9848cb3af"],["docs/AUDIT-1.7.0.md","12c6b9153172b50a8e047111e5740ac94c2297fc"],["docs/AUDIT-1.8.0.md","c68b817eec0c67558e4290f55b5da45b06ebc42c"],["docs/AUDIT-1.9.0.md","ea15437d0926f52de00645361fd823a60ea761cf"],["docs/V3-ALPHA1-DEV.md","a78d75aa826cb5cf83da320e0a77542636c92e03"],["docs/V3-ALPHA2-ALPHA3-DEV.md","8eb470bbd7c3bb5c818948842620d53de1ecedfa"],["docs/V3-ALPHA4-ALPHA6-DEV.md","9e833e3737f3784ca1eed1e03fe66d3ad763c540"],["docs/V3-ALPHA7-ALPHA9-DEV.md","3c1749f9d548fdc8ed11b176d63156dce1b4fcc5"],["docs/V3-BETA1-BETA3-DEV.md","ae8f16cb78057ae05914b19ea4f7238c724aa46a"],["docs/V3-RC1-RC3-DEV.md","e0aeae010aab29f8e2960f89a46d4a611d4b4446"],["upload-adapter.js","b7b08a28556c321de4dd2bc6608b1762992d5f8a"]];
versionReports.push(...[["docs/AUDIT-R3.10.md","4cb961285f779bc652defb5b1befa181d9a56d26"],["docs/AUDIT-R3.11.md","c9a9e89c3baaa6fa7dbd103d3a6b5e434b070b9b"],["docs/AUDIT-R3.12.md","c4c99291e740aedf2c31794583d8ee4a57eae86c"],["docs/V4-LOCAL-HD-REPLACEMENT.md","976d5dd6e98eb72cffcda342bd898c0829148eb7"],["docs/v2-alpha3-three-round-audit.md","109c45ba247625146901707780d50408f6691349"]]);
versionReports.push(...[["docs/V2-M06-M07-DEV-CHECKPOINT.md","08f27c893e5b027ad6afb9b98a1aee15671af667"],["docs/V2-PATCH6-MAINTENANCE.md","da77f3e2708cd2e62bf20c34db5dc96710ff3467"],["docs/V3-RC3-GATE-REMEDIATION.md","eb405fd870e17eebbd39c8c4be86d800c5edf523"],["docs/V3-RC3-INTEGRATED-AUDIT.md","0cc4237a5cd86e4814e05f9f760ed7f83e0d9382"],["docs/V4-ABCD-R7.md","cd9df2536c4feccba300cb573aa94c6d5d4168de"],["docs/V4-ABCD-R8.md","21b9c07a6c1e1bc670bebf08241bb9b0313be906"],["docs/V4-ABCD-R9.md","40fdeddf29bb2827dd3afb58c4e9ea59df771ddb"],["docs/V4-ABCD-R10.md","842d439e0ae5fe14cc5c54dc2b4214b2ed911f3a"],["docs/V4-ABCD-R11.md","c411fe8fadf69d94990c1565af79069f8ca32e1f"],["docs/V4-ABCD-R13.md","de59424b610abca7d6e623fca0a7a88c7f508904"]]);
versionReports.push(...[["docs/AUDIT-1.19.28-ROUND4.md","232d7195266e8fbf3745afd1e8a6d2ca5e336f4c"],["docs/V2-ALPHA9-PATCH2-GATE.md","caa0b826bb820118c5c366d6096ddaa08cd8f6f1"],["docs/V2-ALPHA9-PATCH3-REPAIR.md","b0f83fc6fc5667983be70eae3c4163646eed4af1"],["docs/V2-ALPHA9-PATCH4-OUTBOX.md","89aab5e52d82f004a81d657d133c7f5ce6c93147"],["docs/V2-ALPHA9-PATCH5-RECOVERY.md","590886f8b09d79067693981d4ed4990c9986901b"],["docs/V2.0-ALPHA2-SIX-INVENTORIES.md","6feff09163ed659e8b805cd69dff6b1a204e16ee"],["docs/V2.0-ALPHA6-SIX-INVENTORIES.md","57d018b8b224afb9c89fdc030e10d82f4aba49a8"]]);
git('merge-base','--is-ancestor',versionArchive,'HEAD');
for(const [p,sha] of versionReports){
 A.equal(git('rev-parse',versionArchive+':'+p),sha,'archive blob mismatch');
 A.ok(!fs.existsSync(path.join(root,p)),p+' remains in active tree');
 A.ok(archiveIndex.includes('/blob/'+versionArchive+'/'+p)&&archiveIndex.includes(sha),'archive link missing '+p);
}
// Guard and source-audit metadata deliberately retain archive paths; runtime must not.
const retiredFile='upload-adapter.js';
const retiredStyles=[["gallery-actions.css","1aae4b0e74e7284980f65b30ea6856d9fa7e8bb5"],["gallery-classic.css","f3d64ed6c0d9c7bef0a5ae4dfb11bd2738c3e773"]];
for(const [p,sha] of retiredStyles){
 A.equal(git('rev-parse',versionArchive+':'+p),sha,'archive stylesheet identity');
 A.ok(!fs.existsSync(path.join(root,p)),p+' remains in active tree');
 for(const source of active.filter(x=>x!=='tools/main_integration_guard.py'))A.ok(!read(source).includes(p),source+' references retired stylesheet '+p);
 A.ok(archiveIndex.includes('/blob/'+versionArchive+'/'+p)&&archiveIndex.includes(sha),'stylesheet archive link missing '+p);
}
for(const p of files) A.ok(!read(p).includes(retiredFile),p+' depends on retired adapter');
A.ok(!JSON.stringify(manifest).includes(retiredFile));
for(const p of active.filter(p=>p!=='tools/main_integration_guard.py')){
 const src=read(p);for(const [retired] of versionReports)A.ok(!src.includes(path.basename(retired)),p+' depends on archived file '+retired);
}
for(const p of ['AGENTS.md','CURRENT-BASELINE.md','docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md','docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json']){
 const src=read(p);for(const [retired] of versionReports)A.ok(!src.includes(path.basename(retired)),p+' retains stale reference '+retired);
}
A.ok(manifest.content_scripts.some(x=>x.js.includes('adapters/upload-rules.js')&&x.js.includes('adapters/upload-runtime.js')));
console.log('PASS old version documents and inactive upload file recoverable; production dependency and manifest checks passed');


// Final-batch static load-edge fence. A source file in the tree does not
// imply it is loaded by the extension. These edges cover manifest scripts,
// actual HTML script tags, classic worker imports and the F4 registration.
const isProduct=p=>/\.(?:js|html|css)$/.test(p)&&!/^(?:docs|tests|tools|vendor|\.github|research\/fixtures)\//.test(p);
const allProduct=new Set(git('ls-files','-z').split('\0').filter(isProduct));
for(const base of ['225398c7beb6cdc11db7d733ac74ed1204566f1d','958b006b004d6ff05dde6dcc06ba3e6295ca626b']){
 const oldProduct=git('ls-tree','-r','--name-only',base).split('\n').filter(isProduct);
 A.deepEqual(oldProduct.filter(p=>!allProduct.has(p)).sort(),[retiredFile,...retiredStyles.map(x=>x[0])].sort(),'unadjudicated historical source path loss');
}
const devCalculators=new Set(['release-gate.js','metrics/ab-comparison.js']);
const runtime=new Set([...allProduct].filter(p=>/\.(?:js|html)$/.test(p)&&!devCalculators.has(p)));
const loaded=new Set();
const addLoad=(from,p,relative=false)=>{
 const dest=relative?path.posix.normalize(path.posix.join(path.posix.dirname(from),p)):p;
 if(dest.startsWith('vendor/')){A.ok(fs.existsSync(path.join(root,dest)),from+' missing '+dest);return;}
 A.ok(runtime.has(dest),from+' references absent runtime script '+dest);
 loaded.add(dest);
};
for(const p of [manifest.background.service_worker,...manifest.content_scripts.flatMap(c=>c.js||[])])addLoad('manifest.json',p);
for(const p of runtime)if(p.endsWith('.html')){
 for(const m of read(p).matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi))addLoad(p,m[1],true);
}
for(const p of ['background.js','f4-control.js']){
 for(const m of read(p).matchAll(/\bimportScripts\s*\(([^)]*)\)|\b(?:files|js)\s*:\s*\[([^\]]*)\]/g)){
  for(const x of (m[1]||m[2]).matchAll(/["']([a-zA-Z0-9_./-]+\.js)["']/g))addLoad(p,x[1]);
 }
}
const scripts=[...runtime].filter(p=>p.endsWith('.js')),pages=[...runtime].filter(p=>p.endsWith('.html'));
A.deepEqual(scripts.filter(p=>!loaded.has(p)),[],'runtime JS lacks a formal static load edge');
// Loaded scripts may still have incomplete behavior. Keep the actual
// cross-module entry and state-machine tests in the full regression.
A.match(bg,/const fallbackWindowId=galleryWindowId;[\s\S]*await recoverCollectorGroup\(taskId,confirmed,engine\.id,fallbackWindowId,latest\.engineTabs,latest\)/);
A.match(bg,/await waitForProviderReadiness\(workerTab\.id,engine/);
A.match(bg,/await readinessWithYandexTrRetry\(tab\.id,engine/);
A.match(read('resource/hub.js'),/ResourceBookmarkDispatch\.dispatch\(/);
A.match(read('resource/hub.js'),/ResourceHistoryBridge\.archive\(/);
A.match(read('resource/learner.js'),/ResourceCollector\.executeUploadFlow\(/);
A.match(read('resource/learner.js'),/JingSouManualLearningBridge\.consume\(/);
A.match(read('resource/learner.js'),/JingSouImageCandidateHandoff\.readGallerySelection\(/);
console.log('PASS historical file presence, '+scripts.length+' runtime scripts / '+pages.length+' HTML pages static loading; selected formal dispatch and cross-module handoff call sites. Not semantic or host acceptance.');

// Every tracked product stylesheet has a formal load edge, including embedded pages.
const styles=[...allProduct].filter(p=>p.endsWith('.css'));
const loadedStyles=new Set();
const addStyle=(from,href)=>{
 const dest=path.posix.normalize(path.posix.join(path.posix.dirname(from),href));
 A.ok(styles.includes(dest),from+' references absent stylesheet '+dest); loadedStyles.add(dest);
};
for(const p of pages)for(const m of read(p).matchAll(/<link\b[^>]*\bhref\s*=\s*["']([^"']+\.css)["'][^>]*>/gi))addStyle(p,m[1]);
for(const c of manifest.content_scripts)for(const p of c.css||[])addStyle('manifest.json',p);
for(const p of styles)for(const m of read(p).matchAll(/@import\s+(?:url\(\s*)?["']([^"']+\.css)["']/g))addStyle(p,m[1]);
A.deepEqual(styles.filter(p=>!loadedStyles.has(p)),[],'unloaded product stylesheet');
const hubCss=read('resource/hub.css');
A.equal(hubCss.split('.history-task-row.history-preview-row>.history-task-actions{grid-column:2}').length-1,1,'history preview action style duplicated');
A.match(hubCss,/@media\(max-width:600px\)\{\.history-task-row>\.history-task-actions\{grid-column:3;max-width:128px\}\}/);
console.log('PASS all '+styles.length+' product stylesheets statically loaded, two unused gallery styles archived');

// Use the canonical engine presentation helpers directly; no shadow wrapper.
A.doesNotMatch(read('popup.js'),/\bfunction engineIcon\(/);
A.match(read('popup.js'),/const path=jingsouEngineIconPath\(engineId\)/);
A.doesNotMatch(gallery,/\bfunction sourceConsoleBrand\(/);
A.match(gallery,/const name=jingsouEngineBrand\(e\)/);
const iconVm=require('node:vm'),iconCtx={};iconVm.createContext(iconCtx);iconVm.runInContext(read('engines.js'),iconCtx);
const iconFiles=fs.readdirSync(path.join(root,'icons/engines')).map(x=>'icons/engines/'+x).sort();
const actualIconPaths=[...new Set(iconCtx.ENGINE_CATALOG.map(e=>iconCtx.jingsouEngineIconPath(e.id)))].sort();
A.deepEqual(iconFiles,actualIconPaths,'engine icon file without a live catalog mapping, or missing mapped file');
const manifestIcons=[...new Set([...Object.values(manifest.icons||{}),...Object.values(manifest.action?.default_icon||{})])].sort();
const rootIcons=fs.readdirSync(path.join(root,'icons'),{withFileTypes:true}).filter(x=>x.isFile()).map(x=>'icons/'+x.name).sort();
A.deepEqual(rootIcons,manifestIcons,'extension icon file without manifest mapping');
console.log('PASS direct shared engine helpers and exact icon asset coverage');

// Settings also uses the shared paired-site identity contract directly.
A.doesNotMatch(options,/\bfunction managedSitePairKey\(/);
A.match(options,/jingsouManagedSiteKey\(\{\.\.\.selected,_builtin:true\}\)/);
A.match(options,/jingsouManagedSiteKey\(\{\.\.\.x,_builtin:true\}\)/);

// Both wire message types remain accepted by one canonical collector dispatch.
A.doesNotMatch(bg,/async function collectExistingBingResults\(/);
const handlerStart=bg.indexOf('  if (message.type === "collectExistingEngineResults" || message.type === "collectExistingBingResults") {');
const handlerEnd=bg.indexOf('  if (message.type === "focusGalleryEnginePage") {',handlerStart);
A.ok(handlerStart>=0&&handlerEnd>handlerStart);
const dispatch=new Function('message','sendResponse','collectExistingEngineResults',bg.slice(handlerStart,handlerEnd));
(async()=>{let count=0;for(const type of ['collectExistingEngineResults','collectExistingBingResults'])for(const fields of [{},{tabId:null,createdAt:null,continuePages:false},{tabId:0,createdAt:0,continuePages:'true'},{tabId:72,createdAt:9,continuePages:true}])for(const fault of [null,new Error('collector fault'),{}]){
 const message={type,taskId:'task',engineId:'google-lens',...fields};let args,calls=0;
 const response=await new Promise(resolve=>{A.equal(dispatch(message,resolve,async(engineId,taskId,tabId=null,continuePages=false,control={stopped:false},createdAt=null)=>{calls++;args=[engineId,taskId,tabId,continuePages,control,createdAt];if(fault)throw fault;return {count:7}}),true);});
 const legacy=type==='collectExistingBingResults';A.equal(calls,1);A.deepEqual(args,[legacy?'bing-visual':'google-lens','task',fields.tabId??null,legacy?false:fields.continuePages===true,{stopped:false},legacy?null:fields.createdAt??null]);A.deepEqual(response,fault?{ok:false,error:fault.message||'采集失败'}:{ok:true,count:7});count++;
 }console.log('PASS '+count+' compatible collector dispatch cases');})().catch(e=>{console.error(e);process.exitCode=1});
