'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const retired=['escapeHtml','siteIconPath','galleryEngineIcon','collectorDelay','isTrustedUploadEngine','handoffTrustedUpload','waitForDownload','openVisualUploadPicker','setTrustedFileInput','normalizedImageUrl','imageFeatureKey','imageQualityScore','mergeImageIntoMap','searchLocalHdSelected','updateSummary','resourcePdfDownloadCandidate'];
const files=cp.execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(p=>/\.(?:js|html)$/.test(p)&&!/^(?:docs|tests|tools|vendor|\.github)\//.test(p));
A.ok(files.includes('background.js')&&files.includes('popup.js')&&files.includes('options.js')&&files.includes('gallery.js'));
for(const p of files)for(const name of retired)A.doesNotMatch(read(p),new RegExp('\\b'+name+'\\b'),p+' retains retired helper '+name);
const bg=read('background.js'),gallery=read('gallery.js'),options=read('options.js');
A.match(bg,/async function uploadSearchImage\(/);
A.match(bg,/AUTO_DOWNLOAD_DISABLED/);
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
console.log('PASS sixteen unused helpers retired; all tracked product JS/HTML references and supported successors checked');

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
