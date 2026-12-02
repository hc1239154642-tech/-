'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync('tests/104-engine-dynamic-entry-probe.py','utf8');
const ids=[
 'google-lens','google-lens-hk','google-lens-jp','google-lens-uk','google-lens-de','google-lens-fr','google-lens-ca','google-lens-au',
 'pinterest-lens','pinterest-lens-us','pinterest-lens-uk','pinterest-lens-de','pinterest-lens-fr','pinterest-lens-jp',
 'yandex-ge','yandex-ge-images','lianty','3d66-image','znzmo-visual','jjkjnet-visual'
];
for(const id of ids)assert.ok(source.includes('"'+id+'"'),'dynamic probe target missing: '+id);
assert.match(source,/DELAY_MS\s*=\s*\(700,\s*3200\)/);
assert.match(source,/for frame in page\.frames/);
assert.match(source,/page\.wait_for_timeout\(delay\)/);
assert.match(source,/input\[type=file\]/);
assert.match(source,/liveVerifiedChanged["']?\s*:\s*False/);
for(const forbidden of [/\.click\s*\(/,/set_input_files\s*\(/,/form\.submit\s*\(/,/\.submit\s*\(/,/chrome\.storage/,/storage\.set\s*\(/])
 assert.equal(forbidden.test(source),false,'read-only probe contains forbidden side effect: '+forbidden);
console.log('PASS 20-site delayed DOM probe is read-only, observes child frames and cannot upload or submit');
