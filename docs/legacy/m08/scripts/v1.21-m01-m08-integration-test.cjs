'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),exists=p=>fs.existsSync(path.join(root,p));
const modules={
 M01:['search-engine-capabilities.js','engine-health.js','adapters/upload-result-session.js','adapters/read-recovery.js'],
 M02:['adaptive-search-scheduler.js'],
 M03:['gallery-quality.js','quality-core.js','gallery-hd-progress.js'],
 M04:['search-continuation.js','gallery-grid-reconcile.js'],
 M05:['gallery-cross-engine.js'],
 M06:['gallery-keyword-second-search.js','gallery-keyword-engine-selection.js'],
 M07:['group-settings-transfer.js','group-management.html'],
 M08:['keyword-map.js','dual-search.js']
};
test('M01-M08 production assets are present',()=>{for(const [m,files] of Object.entries(modules))for(const p of files){assert.ok(exists(p),m+' missing '+p);assert.ok(fs.statSync(path.join(root,p)).size>20,m+' empty '+p);}});
test('manifest and original UI entrypoints are preserved',()=>{
 const m=JSON.parse(read('manifest.json'));assert.equal(m.manifest_version,3);
 assert.equal(m.background?.service_worker,'background.js');assert.equal(m.action?.default_popup,'popup.html');
 assert.equal(m.options_page,'options.html');
 for(const p of ['background.js','popup.html','options.html','gallery.html','gallery.js','popup.js','options.js'])assert.ok(exists(p),p);
});
test('background imports contain valid unique local modules',()=>{
 const match=read('background.js').match(/\bimportScripts\(([^;]+)\);/);assert.ok(match);
 const names=[...match[1].matchAll(/['"]([^'"]+\.js)['"]/g)].map(m=>m[1]);
 assert.ok(names.length>=10);assert.equal(new Set(names).size,names.length);
 for(const p of names){assert.ok(!p.includes('..')&&!path.isAbsolute(p));assert.ok(exists(p),p);}
 for(const p of ['adaptive-search-scheduler.js','search-engine-capabilities.js','adapters/upload-result-session.js'])assert.ok(names.includes(p),p);
});
test('literal HTML dependencies resolve to existing local files',()=>{
 for(const page of ['popup.html','options.html','gallery.html','group-management.html','diagnostics.html']){
  const html=read(page);
  for(const m of html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)\s*=\s*['"]([^'"]+)['"]/gi)){
   const target=m[1];if(/^(?:https?:|data:|chrome-extension:|#|\/\/)/i.test(target))continue;
   const p=target.split(/[?#]/)[0];if(!p||p.startsWith('/'))continue;
   assert.ok(!p.includes('..'),page+' unsafe '+p);
   assert.ok(exists(path.join(path.dirname(page),p)),page+' missing '+p);
  }
 }
});
test('M06 gallery and M08 keyword controls survive integration',()=>{
 for(const id of ['sendToKeyword','galleryLiveKeyword','galleryLiveSubmit','grid','engineStrip'])assert.ok(read('gallery.html').includes('id="'+id+'"'),id);
 for(const id of ['keyword','dualAiKeywords','keywordReference','recognizeImage'])assert.ok(read('popup.html').includes('id="'+id+'"'),id);
});
test('CI includes all module tests and test-only provenance protection',()=>{
 const ci=read('.github/workflows/v1.21-m01-source-regression.yml');
 for(const s of ['m01','m02','m04','m05','m06','m07','m08'])assert.ok(ci.includes('scripts/v1.21-'+s+'-'),s);
 assert.ok(ci.includes('JINGSOU_RELEASE_CHANNEL: test'));assert.ok(ci.includes('EXPECTED_SOURCE_COMMIT:'));
 assert.ok(ci.includes("startsWith(github.head_ref, 'feat/v1.21-m0')"));
});
