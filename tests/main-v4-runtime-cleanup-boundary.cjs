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
