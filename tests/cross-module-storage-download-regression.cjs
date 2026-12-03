'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('background.js', 'utf8');
const section = (start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));
const data = {};
const ledger = new Map();
const storage = {
  async get(keys) {
    if (typeof keys === 'string') keys = [keys];
    return Object.fromEntries(keys.map(key => [key, data[key]]));
  },
  async set(values) { Object.assign(data, values); },
  async remove(key) { delete data[key]; }
};
const context = vm.createContext({
  chrome: {storage: {local: storage}, downloads: {
    async download() { return 3; }, async search() { return []; }
  }},
  navigator: {locks: {}},
  JingSouGalleryQuality: {
    withGalleryStorage: (_locks, fn) => fn(),
    preserveGalleryEvidence: (next, old) => ({...old, ...next}),
    verifiedOriginalMatches: item => item.originalVerified === true && !!item.originalByteEvidence
  },
  JingSouDownloadLedger: {
    async migrate() {}, async get(id) { return ledger.get(id); },
    async put(row) { ledger.set(row.id, row); }, async list() { return [...ledger.values()]; }
  },
  ensureOffscreenDocument: async () => {},
  console, URL, Date, Promise, Set, String, Number, Object, Math
});
vm.runInContext(section('function galleryStorageKey(', 'function rollbackPendingGallery('), context);
vm.runInContext(section('let downloadAuditQueue=', 'function downloadFailureCategory('), context);
vm.runInContext(section('const activeDownloadKeys=', 'let fluxDownBatchActive'), context);
(async () => {
  data['galleryTask:a'] = {taskId:'b', images:['wrong']};
  data.extractedImages = {taskId:'a', images:['correct']};
  assert.equal((await context.readGalleryTask('a')).images[0], 'correct');
  await assert.rejects(context.writeGalleryTask({taskId:'a',images:[]}), /GALLERY_TASK_ID_MISMATCH/);
  assert.equal(data['galleryTask:a'].taskId, 'b');
  await assert.rejects(context.writeGalleryTask({images:[]}), /GALLERY_TASK_ID_REQUIRED/);
  data.downloadAudit = {'3':{id:3,status:'queued',taskId:'old'}};
  ledger.set(3,{id:3,status:'completed',taskId:'new'});
  await context.updateDownloadAudit(3,{status:'downloading'});
  assert.equal(ledger.get(3).status,'completed');
  assert.equal(ledger.get(3).taskId,'new');
  ledger.set(4,{id:4,taskId:'task',resultId:'result',status:'completed'});
  assert.equal(await context.reserveDownloadIdentity({taskId:'task',resultId:'result'}), null);
  ledger.clear(); data.downloadAudit = {};
  const image = {url:'https://example.com/preview.jpg', verifiedOriginalUrl:'https://example.com/original.jpg',
    originalVerified:true, originalByteEvidence:{sha256:'x'}, originalWidth:1000, originalHeight:1000};
  await context.downloadImages([{...image,downloadUrl:image.url}]);
  assert.equal(ledger.get(3).quality,'preview-only');
  assert.equal(ledger.get(3).verifiedOriginalWidth,0);
  ledger.clear(); data.downloadAudit = {};
  await context.downloadImages([{...image,downloadUrl:image.verifiedOriginalUrl}]);
  assert.equal(ledger.get(3).quality,'verified-original');
  console.log('PASS gallery task identity and durable download ledger regression');
})().catch(error => { console.error(error); process.exitCode=1; });
