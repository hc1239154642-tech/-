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
  const existing = { taskId: 'task', createdAt: 1, images: [{ resultId: 'saved' }] };
  let stored = { extractedImages: existing, 'galleryTask:task': existing }, reads = 0;
  const context = vm.createContext({
    galleryStorageKey: id => 'galleryTask:' + id,
    navigator: { locks: {} },
    JingSouGalleryQuality: {
      withGalleryStorage: (_locks, work) => work(),
      preserveGalleryEvidence: snapshot => snapshot,
    },
    chrome: { storage: { local: {
      get: async () => { reads++; if (reads === 1) { beginRead(); return readResult; } return { ...stored }; },
      set: async values => { writes.push(values); Object.assign(stored, values); },
    } } },
  });
  const sanitizerStart=source.indexOf('function sanitizeGallerySourceProvenance('),sanitizerEnd=source.indexOf('\nfunction galleryStorageKey(',sanitizerStart),publisherStart=source.indexOf('function isActualPublisherPage('),publisherEnd=source.indexOf('\nfunction appendUnmergedResult(',publisherStart);
  assert.ok(sanitizerStart>=0&&sanitizerEnd>sanitizerStart&&publisherStart>=0&&publisherEnd>publisherStart);
  vm.runInContext(source.slice(sanitizerStart,sanitizerEnd)+'\n'+source.slice(publisherStart,publisherEnd),context);
  vm.runInContext("function isGalleryRetryGeneration(value){\n return (typeof value===\"number\"&&Number.isSafeInteger(value))||\n  (typeof value===\"string\"&&value.trim()!==\"\"&&Number.isSafeInteger(Number(value)));\n}\nfunction galleryRetryGeneration(snapshot,requested){\n if(!snapshot?.taskId)throw Error(\"GALLERY_TASK_NOT_FOUND\");\n if(!isGalleryRetryGeneration(snapshot.createdAt))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n const generation=Number(snapshot.createdAt);\n if(requested!==null&&requested!==undefined){\n  if(!isGalleryRetryGeneration(requested))throw Error(\"GALLERY_TASK_GENERATION_INVALID\");\n  if(Number(requested)!==generation)throw Error(\"SEARCH_TASK_CHANGED\");\n }\n return generation;\n}\nfunction galleryGenerationMatches(row,taskId,generation){\n return row?.taskId===taskId&&isGalleryRetryGeneration(row.createdAt)&&\n  isGalleryRetryGeneration(generation)&&Number(row.createdAt)===Number(generation);\n}"+'\n'+source.slice(start, end), context);

  let stopped = false;
  const late = { taskId: 'task', createdAt: 1, images: [...existing.images, { resultId: 'late' }] };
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
