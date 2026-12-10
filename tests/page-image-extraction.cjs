'use strict';
const A = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../background.js'), 'utf8');
const match = source.match(/async function runPageImageExtraction\(options = \{\}\) \{[\s\S]*?\n\}\n\nlet pageImageExtractionQueue/);
A.ok(match, 'production extraction transaction helper is present');
const functionSource = match[0].replace(/\n\nlet pageImageExtractionQueue[\s\S]*$/, '');
const run = vm.runInNewContext('(' + functionSource + ')', { URL });
const galleryUrl = 'chrome-extension://extension-id/gallery.html';
const sourceTab = { id: 17, url: 'https://example.test/private?token=secret', title: 'SECRET_PAGE_TITLE' };
const images = [{ url: 'https://image.test/private.jpg?sig=secret', bytes: 'data:image/png;base64,PRIVATE' }];
const clone = value => value === undefined ? undefined : structuredClone(value);
function harness(config = {}) {
  const data = {};
  if (Object.prototype.hasOwnProperty.call(config, 'prior')) data.extractedImages = clone(config.prior);
  const calls = [];
  let extractionReads = 0;
  let extractionWrites = 0;
  let lockCalls = 0;
  const storage = {
    async get(key) {
      calls.push('get:' + key);
      if (key === 'extractedImages') {
        extractionReads++;
        if (config.snapshotReadFail && extractionReads === 1) throw Error('storage unavailable');
        if (config.readbackMismatch && extractionReads === 2) return { extractedImages: { damaged: true } };
      }
      return Object.prototype.hasOwnProperty.call(data, key) ? { [key]: clone(data[key]) } : {};
    },
    async set(values) {
      const key = Object.keys(values)[0];
      calls.push('set:' + key);
      if (key === 'extractedImages') {
        extractionWrites++;
        if (config.writeFail && extractionWrites === 1) throw Error('write rejected');
        if (config.rollbackFail && extractionWrites >= 2) throw Error('rollback rejected');
      }
      if (key === 'pageImageExtractionDiagnostics' && config.diagnosticWriteFail) throw Error('diagnostic write rejected');
      data[key] = clone(values[key]);
    },
    async remove(key) { calls.push('remove:' + key); delete data[key]; }
  };
  const tabs = {
    async create() {
      calls.push('tabs.create');
      if (config.createFail) throw Error('tab create rejected');
      return config.missingTabId ? {} : { id: 88 };
    },
    async get(id) {
      calls.push('tabs.get:' + id);
      if (config.verifyFail) return { id, url: 'chrome-extension://other/gallery.html' };
      return { id, url: galleryUrl };
    }
  };
  const options = {
    targetTab: sourceTab,
    getActiveTab: async () => sourceTab,
    collect: async () => {
      calls.push('collect');
      if (config.collectFail) throw Error('script failed');
      return config.invalidResult ? { images } : images;
    },
    storage, tabs, galleryUrl,
    withStorageLock: async action => { lockCalls++; if (config.lockFail) throw Error('lock denied'); return action(); },
    now: (() => { let n = 1000; return () => ++n; })(),
    makeId: () => 'attempt-0001'
  };
  return { data, calls, options, get lockCalls() { return lockCalls; } };
}
async function main() {
  let h = harness();
  let result = await run(h.options);
  A.equal(result.count, 1);
  A.equal(result.galleryTabId, 88);
  A.equal(result.diagnosticPersisted, true);
  A.equal(h.lockCalls, 1);
  A.deepEqual(h.data.extractedImages.images, images);
  A.equal(h.data.extractedImages.sourceTabId, 17);
  A.equal(h.data.extractedImages.extractionId, 'attempt-0001');
  A.ok(h.calls.includes('tabs.get:88'));
  const diagnosticText = JSON.stringify(h.data.pageImageExtractionDiagnostics);
  for (const secret of ['example.test/private', 'image.test/private', 'SECRET_PAGE_TITLE', 'PRIVATE', 'token=secret', 'sig=secret']) A.equal(diagnosticText.includes(secret), false);
  A.deepEqual(h.data.pageImageExtractionDiagnostics[0].phases.map(x => x.name), [
    'source_tab', 'dom_extraction', 'storage_lock', 'storage_snapshot',
    'storage_write', 'storage_readback', 'gallery_tab_create', 'gallery_tab_verify'
  ]);
  A.equal(h.data.pageImageExtractionDiagnostics[0].phases.every(x => x.status === 'PASS'), true);
  console.log('PASS success: payload readback, shared storage lock, exact gallery tab identity, privacy-minimized phase trace');

  h = harness({ collectFail: true });
  await A.rejects(run(h.options), e => e.code === 'EXTRACT_DOM_EXTRACTION_FAILED' && e.phase === 'dom_extraction');
  A.equal(Object.hasOwn(h.data, 'extractedImages'), false);
  A.equal(h.data.pageImageExtractionDiagnostics[0].failureCode, 'EXTRACT_DOM_EXTRACTION_FAILED');
  console.log('PASS script fault: failure phase persisted; no storage write or gallery tab');

  h = harness({ invalidResult: true });
  await A.rejects(run(h.options), e => e.code === 'EXTRACT_RESULT_INVALID');
  A.equal(Object.hasOwn(h.data, 'extractedImages'), false);
  console.log('PASS invalid result: malformed collector output rejected before storage write');

  h = harness({ snapshotReadFail: true });
  await A.rejects(run(h.options), e => e.code === 'EXTRACT_STORAGE_SNAPSHOT_FAILED');
  A.equal(Object.hasOwn(h.data, 'extractedImages'), false);
  console.log('PASS snapshot fault: no overwrite and explicit storage failure');

  h = harness({ prior: { keep: 'old' }, writeFail: true });
  await A.rejects(run(h.options), e => e.code === 'EXTRACT_STORAGE_WRITE_FAILED' && e.diagnosticPersisted === true);
  A.deepEqual(h.data.extractedImages, { keep: 'old' });
  A.equal(h.data.pageImageExtractionDiagnostics[0].rollbackStatus, 'RESTORED');
  console.log('PASS storage write fault: original extractedImages restored and verified');

  h = harness({ prior: { keep: 'old' }, readbackMismatch: true });
  await A.rejects(run(h.options), e => e.code === 'EXTRACT_STORAGE_READBACK_MISMATCH');
  A.deepEqual(h.data.extractedImages, { keep: 'old' });
  A.equal(h.data.pageImageExtractionDiagnostics[0].rollbackStatus, 'RESTORED');
  console.log('PASS readback mismatch: corrupted receipt rejected; original data restored and verified');

  h = harness({ createFail: true });
  await A.rejects(run(h.options), e => e.code === 'EXTRACT_GALLERY_TAB_CREATE_FAILED');
  A.deepEqual(h.data.extractedImages.images, images);
  A.equal(h.data.pageImageExtractionDiagnostics[0].failurePhase, 'gallery_tab_create');
  console.log('PASS gallery create fault: no success receipt; durable extracted data retained for recovery');

  h = harness({ verifyFail: true });
  await A.rejects(run(h.options), e => e.code === 'EXTRACT_GALLERY_TAB_VERIFY_FAILED');
  A.equal(h.data.pageImageExtractionDiagnostics[0].failureCode, 'EXTRACT_GALLERY_TAB_VERIFY_FAILED');
  console.log('PASS gallery tab identity fault: wrong extension URL is rejected');

  h = harness({ missingTabId: true });
  await A.rejects(run(h.options), e => e.code === 'EXTRACT_GALLERY_TAB_CREATE_FAILED');
  console.log('PASS gallery create receipt fault: missing tab id is rejected');

  h = harness({ diagnosticWriteFail: true });
  result = await run(h.options);
  A.equal(result.diagnosticPersisted, false);
  A.deepEqual(h.data.extractedImages.images, images);
  console.log('PASS diagnostic-store fault: functional success kept separate from diagnostic persistence status');

  h = harness();
  h.options.targetTab = { id: 17, url: 'file:///private/local.html' };
  await A.rejects(run(h.options), e => e.code === 'EXTRACT_SOURCE_TAB_INVALID');
  A.equal(h.calls.includes('collect'), false);
  console.log('PASS invalid source origin: local file page is rejected before extraction');

  h = harness({ prior: { keep: 'old' }, writeFail: true, rollbackFail: true });
  await A.rejects(run(h.options), e => e.code === 'EXTRACT_STORAGE_ROLLBACK_FAILED');
  A.equal(h.data.pageImageExtractionDiagnostics[0].rollbackStatus, 'FAILED');
  console.log('PASS rollback fault: recovery uncertainty reported explicitly');

  h = harness({ lockFail: true });
  await A.rejects(run(h.options), e => e.code === 'EXTRACT_STORAGE_LOCK_FAILED');
  A.equal(Object.hasOwn(h.data, 'extractedImages'), false);
  console.log('PASS shared lock fault: write is blocked before touching the active alias');

  console.log('TOTAL 12 PASS; production transaction helper with injected storage and tabs');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
