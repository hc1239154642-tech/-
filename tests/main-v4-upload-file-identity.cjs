'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.resolve(__dirname, '../adapters/upload-runtime.js'), 'utf8');
const match = source.match(/const apply=async\(input,file,mark,inScope\)=>\{[\s\S]*?\n  \};/);
assert.ok(match, 'production async apply implementation must remain directly testable');
const expression = match[0].replace(/^const apply=/, '').replace(/;\s*$/, '');
const makeApply = new Function('globalThis', 'DataTransfer', 'Event', 'return (' + expression + ');');

function fixture(mode, replacementBytes = [66,66,66,66]) {
  const events = [];
  const stages = [];
  const metrics = {};
  const originalBytes = [65,65,65,65];
  const file = {
    name: 'sample.png', size: 4, type: 'image/png',
    arrayBuffer: async () => new Uint8Array(originalBytes).buffer
  };
  const replacement = {
    name: file.name, size: file.size, type: file.type,
    arrayBuffer: async () => new Uint8Array(replacementBytes).buffer
  };
  class Transfer {
    constructor() {
      if(mode==="transfer-throws")throw Error("DATATRANSFER_CONSTRUCTOR_FAILED");
      this.items = { add: value => {
        if(mode==="add-throws")throw Error("DATATRANSFER_ADD_FAILED");
        this.file = value;
      } };
    }
    get files() { return this.file?[this.file]:[]; }
  }
  class EventMock { constructor(type) { this.type = type; } }
  const realm = { DataTransfer: Transfer, Event: EventMock };
  const input = {
    ownerDocument: { defaultView: realm },
    _files: [],
    set files(value) { this._files = value; },
    get files() { return this._files; },
    dispatchEvent(event) {
      events.push(event.type);
      if (event.type === 'input' && mode === 'replace-input') this._files = [replacement];
      if (event.type === 'change' && mode === 'replace-change') this._files = [replacement];
      if (event.type === 'input' && mode === 'same-byte-rewrap') {
        this._files = [{ ...replacement, arrayBuffer: async () => new Uint8Array(originalBytes).buffer }];
      }
    }
  };
  const host = { JingSouVisualEntry: { safeFileInput: () => true }, JingSouUploadRuntime: { metrics } };
  const apply = makeApply(host, Transfer, EventMock);
  return apply(input, file, stage => stages.push(stage), () => true)
    .then(result => ({ result, events, stages, inputFile: input.files[0], metrics }));
}

test('same-metadata different bytes are rejected after input before change', async () => {
  const r = await fixture('replace-input');
  assert.equal(r.result, false);
  assert.deepEqual(r.events, ['input']);
  assert.deepEqual(r.stages, ['INPUT_READY', 'HANDOFF_ATTEMPTED']);
  assert.equal(r.metrics.handoffStage, 7);
  assert.equal(r.metrics.handoffFailureStage, 7);
  assert.deepEqual(Array.from(new Uint8Array(await r.inputFile.arrayBuffer())), [66,66,66,66]);
});

test('same-metadata different bytes are rejected after change without replay', async () => {
  const r = await fixture('replace-change');
  assert.equal(r.result, false);
  assert.deepEqual(r.events, ['input', 'change']);
  assert.deepEqual(r.stages, ['INPUT_READY', 'HANDOFF_ATTEMPTED']);
  assert.equal(r.metrics.handoffStage, 9);
  assert.equal(r.metrics.handoffFailureStage, 9);
  assert.deepEqual(Array.from(new Uint8Array(await r.inputFile.arrayBuffer())), [66,66,66,66]);
});

test('same-byte File wrapper is accepted after byte comparison', async () => {
  const r = await fixture('same-byte-rewrap');
  assert.equal(r.result, true);
  assert.deepEqual(r.events, ['input', 'change']);
  assert.deepEqual(r.stages, ['INPUT_READY', 'HANDOFF_ATTEMPTED']);
  assert.equal(r.metrics.handoffStage, 9);
  assert.equal(r.metrics.handoffFailureStage, undefined);
});

test('unchanged File object takes the identity fast path', async () => {
  const r = await fixture('unchanged');
  assert.equal(r.result, true);
  assert.deepEqual(r.events, ['input', 'change']);
  assert.deepEqual(r.stages, ['INPUT_READY', 'HANDOFF_ATTEMPTED']);
  assert.equal(r.metrics.handoffStage, 9);
  assert.equal(r.metrics.handoffFailureStage, undefined);
});

test('DataTransfer preparation failure remains pre-handoff and never writes the input', async () => {
  for (const mode of ['transfer-throws','add-throws']) {
    const r = await fixture(mode);
    assert.equal(r.result, false);
    assert.deepEqual(r.events, []);
    assert.deepEqual(r.stages, ['INPUT_READY', 'FAILED']);
    assert.equal(r.metrics.handoffStage, 2);
    assert.equal(r.metrics.handoffFailureStage, 2);
    assert.equal(r.inputFile, undefined);
  }
});
