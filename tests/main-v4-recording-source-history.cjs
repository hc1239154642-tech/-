'use strict';
const A = require('node:assert/strict');
const fs = require('node:fs');
const R = require('../resource/adaptive.js');

(async () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const trace = R.createActionChain('https://example.com', 7, 100, id).result();
  const source = {taskId: 'image-task', createdAt: 99, engineId: 'bing', resultId: 'result-1'};
  let data = {};
  const storage = {
    get: async key => ({[key]: structuredClone(data[key])}),
    set: async value => { Object.assign(data, structuredClone(value)); }
  };
  const locks = {request: async (_key, fn) => fn()};
  await R.saveActionArchive(storage, locks, id, trace, 0, () => 200, [], source);
  source.taskId = 'changed-after-save';
  let rows = R.actionArchiveRows(data[R.ACTION_ARCHIVE_KEY], 201);
  A.equal(rows[0].sourceReference.taskId, 'image-task');
  A.equal(R.restoreActionArchive(rows[0]).state, 'recovered');
  await R.saveActionArchive(storage, locks, id, trace, 1, () => 202, []);
  rows = R.actionArchiveRows(data[R.ACTION_ARCHIVE_KEY], 203);
  A.equal(rows[0].sourceReference.resultId, 'result-1');
  const before = JSON.stringify(data);
  await A.rejects(() => R.saveActionArchive(storage, locks, id, trace, 2, () => 204, [], source), /录制来源身份已变化/);
  A.equal(JSON.stringify(data), before);
  const legacy = structuredClone(rows[0]);
  delete legacy.sourceReference;
  A.equal(R.actionArchiveRows([legacy], 205).length, 1);
  for (const invalid of [{...source, createdAt: 0}, {...source, taskId: true}, {...source, imageUrl: 'https://example.com/image.jpg'}]) {
    A.throws(() => R.validateActionSourceReference(invalid), /录制来源身份无效/);
  }
  const ui = fs.readFileSync('resource/learner.js', 'utf8');
  A.match(ui, /Date.now,markerReview,session.sourceReference/);
  A.match(ui, /sourceReference:rows\[0\].sourceReference/);
  A.match(ui, /sourceReference:session.sourceReference/);
  A.match(ui, /target\?\.id!==sourceTargetId/);
  console.log('PASS recording source identity persists, survives history revisions/readback and remains immutable');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
