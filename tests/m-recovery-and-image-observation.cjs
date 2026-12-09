'use strict';
const assert = require('node:assert/strict');
const recovery = require('../adapters/read-recovery');
const learning = require('../resource/scoped-learning');
const quality = require('../gallery-quality');

async function main() {
  const site = 'https://example.test';
  const sourcePage = site + '/detail';
  const url = site + '/candidate.png';
  const declaration = {sourcePage, url, claims: ['image-src'], authorityVerified: false};
  const observedDimensions = {width: 600, height: 400};
  for (const width of [599, 600, 601]) {
    let reads = 0;
    const run = learning.verifyPublisherImage(declaration, {
      quality, observedDimensions, current: async () => true,
      permitted: async () => true,
      load: async () => {
        reads++;
        return {width, height: 400, sha256: 'a'.repeat(64)};
      },
    });
    if (width === 600) {
      const result = await run;
      assert.equal(result.originalVerified, false);
      assert.equal(reads, 2);
    } else {
      await assert.rejects(run, /解码尺寸不一致/);
      assert.equal(reads, 1);
    }
  }
  for (const blockedAfterRead of [false, true]) {
    let collected = false;
    let receiptsAccepted = 0;
    const run = recovery.read({
      tabId: 1, engine: {id: 'demo'}, isCurrent: async () => true,
      readTab: async () => ({id: 1, url: sourcePage}),
      route: () => true, validImage: image => image.url === url,
      blocked: async () => collected && blockedAfterRead,
      collect: async () => {
        collected = true;
        return [{url}];
      },
      session: {
        capture: async () => ({}),
        accept: async images => {
          receiptsAccepted++;
          return images;
        },
        assertPublish: async () => {},
      },
    });
    if (blockedAfterRead) {
      await assert.rejects(run, /ACCESS_BLOCKED/);
      assert.equal(receiptsAccepted, 0);
    } else {
      assert.deepEqual((await run).images, [{url}]);
      assert.equal(receiptsAccepted, 1);
    }
  }
  console.log('PASS: declared image dimensions and late access boundary');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
