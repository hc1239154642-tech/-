'use strict';
const A = require('node:assert/strict');
const H = require('../visual-v4/image-candidate-handoff.js');
const Q = require('../gallery-quality.js');
const R = require('../resource/adaptive.js');

(async () => {
  const taskId = 'task-image-flow';
  const createdAt = Date.now() - 1000;
  const input = 'data:image/png;base64,aW5wdXQ=';
  const card = {engineId: 'bing', resultId: 'card-1', url: 'https://cdn.example.com/result.jpg',
    sourcePage: 'https://example.com/detail', width: 100, height: 100};
  const data = {
    ['galleryTask:' + taskId]: {taskId, createdAt, sourceImage: input, images: [card]},
    searchHistory: [{id: taskId, taskId, batch: false, status: 'started'}]
  };
  const storage = {
    get: async key => ({[key]: structuredClone(data[key])}),
    set: async value => { Object.assign(data, structuredClone(value)); }
  };
  const locks = {request: async (_key, fn) => fn()};
  const selection = H.gallerySelection(taskId, createdAt, card);
  const gallery = await Q.readGalleryEvidence(storage, locks, {taskId, createdAt, current: () => true});
  A.equal(H.matchesGallerySelection(selection, gallery), true);
  const token = await H.storeGallerySelection(storage, locks, selection, () => true);
  const received = await H.readGallerySelection(storage, token);
  A.deepEqual(received, selection);
  const sourceReference = R.validateActionSourceReference({
    taskId: received.taskId, createdAt: received.createdAt,
    engineId: received.engineId, resultId: received.resultId
  });
  const archiveId = '11111111-1111-4111-8111-111111111111';
  const chain = R.createActionChain('https://example.com', 7, Date.now(), archiveId);
  chain.finish('stopped');
  await R.saveActionArchive(storage, locks, archiveId, chain.result(), 0, Date.now, [], sourceReference);
  const restored = R.actionArchiveRows(data[R.ACTION_ARCHIVE_KEY])[0];
  const sourceGallery = await Q.readGalleryEvidence(storage, locks, {
    taskId: restored.sourceReference.taskId, createdAt: restored.sourceReference.createdAt, current: () => true
  });
  A.equal(sourceGallery.sourceImage, input);
  A.equal(sourceGallery.images.find(x => x.resultId === restored.sourceReference.resultId).engineId, 'bing');
  A.equal(data.searchHistory[0].taskId, restored.sourceReference.taskId);
  data['galleryTask:' + taskId].createdAt++;
  A.equal(await Q.readGalleryEvidence(storage, locks, {
    taskId, createdAt: restored.sourceReference.createdAt, current: () => true
  }), null);
  console.log('PASS image task -> gallery selection -> learner handoff -> recording archive -> source/history readback; stale generation rejected');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
