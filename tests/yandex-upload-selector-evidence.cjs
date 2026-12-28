'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync('adapters/upload-rules.js','utf8'),ctx);
const rules=ctx.JingSouUploadRules;A.ok(rules&&rules.engines);
const ids=['yandex','yandex-ru','yandex-tr','yandex-kz','yandex-kz-reverse-images','yandex-by','yandex-uz','yandex-az','yandex-md','yandex-am'];
for(const id of ids){const row=rules.engines[id];A.ok(row,'missing Yandex upload rule '+id);A.equal(row.selectors[0],'input.CbirCore-FileInput[type=file]',id+' must prefer observed official file-input class');A.equal(row.selectors.length,2,id+' exact selector count');const legacy=['yandex-tr','yandex-kz','yandex-kz-reverse-images'].includes(id);A.equal(row.selectors[1],legacy?'input[type=file]#image-search.image-search__picker':"input[type='file']",id+' exact provider fallback identity');A.equal(row.timeoutMs,id.startsWith('yandex-kz')?60000:30000,id+' route-specific timeout');}
A.equal(rules.engines['yandex-kz-reverse-images'].timeoutMs,60000);
A.equal(rules.engines['yandex-tr'].timeoutMs,30000);
A.equal(rules.engines['yandex-tr'].selectors.length,2,'Yandex TR has two exact provider-owned input identities');
A.equal(rules.engines['yandex-tr'].selectors[0],'input.CbirCore-FileInput[type=file]','Yandex TR prefers CbirCore input');
A.equal(rules.engines['yandex-tr'].selectors[1],'input[type=file]#image-search.image-search__picker','Yandex TR accepts exact legacy input');
A.ok(rules.engines['google-lens'].selectors.includes('input[type=file][jsname=pvR4Pb]'),'Google signed-in pvR4Pb input is registered');
A.ok(rules.engines['yandex-kz'],'canonical KZ Images has an automatic upload rule');A.equal(rules.canonicalEngineId('yandex-kz-reverse-images'),'yandex-kz','legacy gallery ID resolves to canonical KZ');A.equal(rules.engines['yandex-kz-reverse-images'].selectors[1],'input[type=file]#image-search.image-search__picker','retain legacy selector evidence for historical IDs');
A.equal(rules.hosts['yandex.ge'],undefined);A.equal(rules.hosts['yandex.com.ge'],undefined);
const csv=fs.readFileSync('docs/EF-G-104-engine-rule-matrix.csv','utf8');
A.match(csv,/"yandex-ge".*"false"/);
console.log('PASS Yandex provider upload identities: CbirCore plus exact image-search legacy input for TR/KZ Images; Google pvR4Pb signed-in input included; Georgia remains manual-only');
