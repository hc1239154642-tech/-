'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={URL,globalThis:{}};vm.runInNewContext(fs.readFileSync('engines.js','utf8'),ctx);
const rows=ctx.globalThis.ENGINE_CATALOG;
const rev=rows.find(x=>x.id==='yandex-ge'),kw=rows.find(x=>x.id==='yandex-ge-images');
A.ok(rev&&kw);
for(const row of [rev,kw]){A.equal(row.mode,'assist');A.equal(row.home,'https://yandex.com.ge/');A.equal(row.template,undefined);}
A.equal(ctx.globalThis.buildEngineUrl(rev,'https://example.org/image.png'),'https://yandex.com.ge/');
A.equal(ctx.globalThis.buildEngineUrl(kw,'景观'),'https://yandex.com.ge/');
const cap=require('../search-engine-capabilities');
A.equal(cap.describe(rev).trustedUpload,false);A.equal(cap.describe(rev).family,'generic');
const upload=fs.readFileSync('adapters/upload-rules.js','utf8'),result=fs.readFileSync('adapters/result-rules.js','utf8');
A.doesNotMatch(upload,/"yandex\.ge"\s*:/);A.doesNotMatch(upload,/"yandex-ge"\s*:/);A.doesNotMatch(result,/"yandex-ge"\s*:/);
const manifest=JSON.parse(fs.readFileSync('manifest.json','utf8'));
A.ok(manifest.host_permissions.includes('https://yandex.com.ge/*'));A.ok(!manifest.host_permissions.includes('https://yandex.ge/*'));
A.ok(manifest.content_scripts.every(x=>!x.matches.includes('https://yandex.ge/*')&&!x.matches.includes('https://yandex.com.ge/*')));
const csv=fs.readFileSync('docs/EF-G-104-engine-rule-matrix.csv','utf8');
A.match(csv,/"yandex-ge".*official-home-manual.*manual-home-only/);A.match(csv,/"yandex-ge-images".*official-home-manual.*manual-assist/);
console.log('PASS Yandex Georgia uses verified .com.ge homepage as manual assist only; no invalid .ge upload/result adapter remains; matrix remains non-live-verified');
