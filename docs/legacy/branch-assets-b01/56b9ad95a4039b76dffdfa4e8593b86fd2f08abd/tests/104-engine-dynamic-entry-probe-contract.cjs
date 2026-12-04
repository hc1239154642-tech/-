'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync('tests/104-engine-dynamic-entry-probe.py','utf8');
assert.ok(source.includes('f"google-lens{suffix}"'));
assert.ok(source.includes('f"pinterest-lens{suffix}"'));
for(const suffix of ['','-hk','-jp','-uk','-de','-fr','-ca','-au'])assert.ok(source.includes('"'+suffix+'"'),'Google regional suffix missing: '+suffix);
for(const suffix of ['','-us','-uk','-de','-fr','-jp'])assert.ok(source.includes('"'+suffix+'"'),'Pinterest regional suffix missing: '+suffix);
for(const id of ['yandex-ge','yandex-ge-images','lianty','3d66-image','znzmo-visual','jjkjnet-visual'])
 assert.ok(source.includes('"'+id+'"'),'dynamic probe target missing: '+id);
assert.match(source,/DELAY_MS\s*=\s*\(700,\s*3200\)/);
assert.match(source,/for frame in page\.frames/);
assert.match(source,/page\.wait_for_timeout\(delay\)/);
assert.match(source,/input\[type=file\]/);
assert.match(source,/liveVerifiedChanged["']?\s*:\s*False/);
for(const forbidden of [/\.click\s*\(/,/set_input_files\s*\(/,/form\.submit\s*\(/,/\.submit\s*\(/,/chrome\.storage/,/storage\.set\s*\(/])
 assert.equal(forbidden.test(source),false,'read-only probe contains forbidden side effect: '+forbidden);
console.log('PASS 20-site delayed DOM probe is read-only, observes child frames and cannot upload or submit');
