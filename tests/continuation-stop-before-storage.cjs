'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

async function main() {
  const source = fs.readFileSync(require('node:path').join(__dirname, '../background.js'), 'utf8');
  const start = source.indexOf('let galleryWriteQueue =');
  const end = source.indexOf('function rollbackPendingGallery', start);
  let beginRead;
  let finishRead;
  const reading = new Promise(resolve => { beginRead = resolve; });
  const readResult = new Promise(resolve => { finishRead = resolve; });
  const writes = [];
  const existing = { taskId: 'task', images: [{ resultId: 'saved' }] };
  const context = vm.createContext({
    galleryStorageKey: id => 'galleryTask:' + id,
    navigator: { locks: {} },
    JingSouGalleryQuality: {
      withGalleryStorage: (_locks, work) => work(),
      preserveGalleryEvidence: snapshot => snapshot,
    },
    chrome: { storage: { local: {
      get: async () => { beginRead(); return readResult; },
      set: async values => { writes.push(values); },
    } } },
  });
  vm.runInContext(source.slice(start, end), context);

  let stopped = false;
  const late = { taskId: 'task', images: [...existing.images, { resultId: 'late' }] };
  const pending = context.writeGalleryTask(late, false, () => !stopped);
  await reading;
  stopped = true;
  finishRead({ extractedImages: existing, 'galleryTask:task': existing });
  assert.equal(await pending, false);
  assert.equal(writes.length, 0, 'late batch must not write the gallery');

  await context.writeGalleryTask({ ...existing, paginationStop: 'USER_STOPPED' });
  assert.equal(writes.length, 1);
  assert.equal(writes[0].extractedImages.images[0].resultId, 'saved');
  assert.equal(writes[0].extractedImages.images.length, 1);
  assert.equal(writes[0].extractedImages.paginationStop, 'USER_STOPPED');
  console.log('PASS: delayed write skipped, saved results and stop status retained');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
