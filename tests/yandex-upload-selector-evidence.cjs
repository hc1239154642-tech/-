'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync('adapters/upload-rules.js','utf8'),ctx);
const rules=ctx.JingSouUploadRules;A.ok(rules&&rules.engines);
const ids=['yandex','yandex-ru','yandex-tr','yandex-kz-reverse-images','yandex-by','yandex-uz','yandex-az','yandex-md','yandex-am'];
for(const id of ids){const row=rules.engines[id];A.ok(row,'missing Yandex upload rule '+id);A.equal(row.selectors[0],'input.CbirCore-FileInput[type=file]',id+' must prefer observed official file-input class');A.equal(row.timeoutMs,id==='yandex-kz-reverse-images'?60000:30000,id+' route-specific timeout');}
A.equal(rules.engines['yandex-kz-reverse-images'].timeoutMs,60000);
A.equal(rules.engines['yandex-tr'].timeoutMs,30000);
A.equal(rules.engines['yandex-tr'].selectors.length,1,'Yandex TR has one exact upload selector');
A.equal(rules.engines['yandex-tr'].selectors[0],'input.CbirCore-FileInput[type=file]','Yandex TR must not fall back to a generic file input');
A.equal(rules.engines['yandex-kz'],undefined,'homepage native-picker entry must not inherit automatic upload');A.equal(rules.engines['yandex-kz-reverse-images'].selectors[1],'input[type=file]#image-search.image-search__picker','retain legacy KZ Images selector as fallback only');
A.equal(rules.hosts['yandex.ge'],undefined);A.equal(rules.hosts['yandex.com.ge'],undefined);
const csv=fs.readFileSync('docs/EF-G-104-engine-rule-matrix.csv','utf8');
A.match(csv,/"yandex-ge".*"false"/);
console.log('PASS Yandex observed upload selector priority: 9 Yandex reverse upload IDs including the restored KZ Images route; legacy KZ selector retained as fallback; Georgia remains manual-only');
