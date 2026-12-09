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
  const otherTrace = R.createActionChain('https://example.com', 8, 101, 'different-session').result();
  await A.rejects(() => R.saveActionArchive(storage, locks, id, otherTrace, 2, () => 204, []), /录制来源会话已变化/);
  A.equal(JSON.stringify(data), before);
  const legacy = structuredClone(rows[0]);
  delete legacy.sourceReference;
  A.equal(R.actionArchiveRows([legacy], 205).length, 1);
  for (const invalid of [{...source, createdAt: 0}, {...source, taskId: true}, {...source, imageUrl: 'https://example.com/image.jpg'}]) {
    A.throws(() => R.validateActionSourceReference(invalid), /录制来源身份无效/);
  }
  const other = {...legacy, id: '22222222-2222-4222-8222-222222222222'};
  const joined = R.joinActionArchives([rows[0], other]);
  A.equal(joined.captures[0].sourceReference.taskId, 'image-task');
  A.equal(Object.hasOwn(joined.captures[1], 'sourceReference'), false);
  A.equal(joined.deployable, false);
  A.equal(joined.captures[1].transition, 'manual-unverified');
  const ui = fs.readFileSync('resource/learner.js', 'utf8');
  A.match(ui, /Date.now,markerReview,session.sourceReference/);
  // Restore must use the fresh revision-checked archive, not its stale first read.
  A.match(ui, /const \[fresh\]=await selectedArchives\(expected\)/);
  A.match(ui, /sourceReference:fresh\.sourceReference/);
  A.match(ui, /ResourceAdaptive\.restoreActionArchive\(fresh\)/);
  A.match(ui, /sourceReference:session.sourceReference/);
  A.match(ui, /target\?\.id!==sourceTargetId/);
  const begin = ui.indexOf('  let sourceReference;');
  const end = ui.indexOf('  const sessionId=crypto.randomUUID()', begin);
  A.ok(begin >= 0 && end > begin);
  const bind = new Function('gallerySource', 'target', 'verifyGallerySource', 'ResourceAdaptive',
    'return (async()=>{' + ui.slice(begin, end) + ';return sourceReference;})();');
  const gallery = {taskId: 'image-task', createdAt: 99, engineId: 'bing', resultId: 'result-1',
    sourceUrl: 'https://example.com/detail', tabId: 7};
  const target = {id: 7, url: gallery.sourceUrl};
  A.equal((await bind({...gallery}, {...target}, async () => {}, R)).taskId, 'image-task');
  const changedSource = {...gallery};
  await A.rejects(() => bind(changedSource, {...target}, async () => { changedSource.resultId = 'other'; }, R), /图库来源已变化/);
  const changedTarget = {...target};
  await A.rejects(() => bind({...gallery}, changedTarget, async () => { changedTarget.id = 8; }, R), /录制目标/);
  A.equal(await bind({...gallery}, {id: 8, url: 'https://other.example/'}, async () => {}, R), undefined);

  // Both lock contention and an asynchronous storage read must preserve
  // the exact source and marker snapshot from the invocation boundary.
  for (const boundary of ['lock', 'read']) {
    for (const mode of ['source', 'marker', 'both', 'stable']) {
      let value, writes=0, release, entered;
      const wait=new Promise(resolve=>{release=resolve;});
      const reached=new Promise(resolve=>{entered=resolve;});
      let firstRead=true;
      const delayedStorage={
        get:async key=>{if(boundary==='read'&&firstRead){firstRead=false;entered();await wait;}return {[key]:structuredClone(value)};},
        set:async record=>{writes++;value=structuredClone(record[R.ACTION_ARCHIVE_KEY]);}
      };
      const delayedLocks={request:async(_key,fn)=>{if(boundary==='lock'){entered();await wait;}return fn();}};
      const chain=R.createActionChain('https://example.com',7,100,id);
      chain.attach('33333333-3333-4333-8333-333333333333','live-doc',101);
      const expectedSource={taskId:'image-task',createdAt:99,engineId:'bing',resultId:'result-1'};
      const expectedMarkers=[{documentId:'document-1',kind:'search',selector:'body > input:nth-of-type(1)',triggerSelector:null}];
      const suppliedSource=structuredClone(expectedSource),suppliedMarkers=structuredClone(expectedMarkers);
      const pending=R.saveActionArchive(delayedStorage,delayedLocks,id,chain.result(),0,()=>200,suppliedMarkers,suppliedSource);
      await reached;
      if(mode==='source'||mode==='both')suppliedSource.resultId='another-image';
      if(mode==='marker'||mode==='both')suppliedMarkers[0].selector='body > input:nth-of-type(2)';
      release();
      A.equal(await pending,1);A.equal(writes,1);
      const stored=R.actionArchiveRows(value,201)[0];
      A.deepEqual(stored.sourceReference,expectedSource);
      A.deepEqual(stored.markerReview,expectedMarkers);
    }
  }
  console.log('PASS recording source identity persists, survives history revisions/readback and remains immutable');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
