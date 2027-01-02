'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {URL}=require('node:url');
const clone=value=>JSON.parse(JSON.stringify(value));
const realmClone=value=>vm.runInContext('JSON.parse('+JSON.stringify(JSON.stringify(value))+')',context);
const context={URL,structuredClone,console};
context.globalThis=context;
vm.createContext(context);
for(const file of [
  'engines.js',
  'research/v4-visual-lab/catalog.js',
  'research/v4-visual-lab/expansion.js',
  'visual-v4/candidates.js',
  'engine-registry.js',
  'group-settings-transfer.js',
  'keyword-group-order.js'
]){
  vm.runInNewContext(fs.readFileSync(file,'utf8'),context,{filename:file});
}
const optionsSource=fs.readFileSync('options.js','utf8');
A.match(optionsSource,/JingSouGroupTransfer\.normalize\(\{schema:JingSouGroupTransfer\.SCHEMA,data\},groupBuiltinIds\(\)\)/,'restore must pass historical snapshot through the canonical transfer normalizer');
A.match(optionsSource,/commitLocalImport\(chrome\.storage\.local,current,next/,'restore must use the guarded transactional storage writer');

A.match(optionsSource,/const canonicalSettings=JingSouResourceCategoryMigration\.normalizeSettings\(\{[\s\S]*?customEngines:Array\.isArray\(saved\.customEngines/,'reverse order save must migrate custom-engine identity with enabled state');
A.match(optionsSource,/canonicalCategory\(e\.category\)==="reverse"/,'reverse ordering must use canonical category for legacy custom engines');
const M=context.JingSouResourceCategoryMigration;
const T=context.JingSouGroupTransfer;
const R=context.JingSouEngineRegistry;
const builtinIds=Array.from(R.managementCatalog,x=>x.id);
const assist={id:'legacy-manual-assist',name:'Legacy manual image site',category:'design',mode:'assist',home:'https://images.example.test/'};
const keyword={id:'legacy-keyword-site',name:'Legacy keyword site',category:'design',mode:'keyword',template:'https://search.example.test/?q={query}'};
const oldData={
  keywordGroups:['Manual group'],
  keywordBuiltinGroups:{'v4-dreamstime':'Manual group'},
  customEngines:[assist,keyword],
  // Includes a previously misrouted assist ID, a formal reverse builtin
  // stored under legacy design, a duplicate, and a pending candidate.
  enabled:{
    keyword:['legacy-keyword-site','legacy-manual-assist','v4-dreamstime'],
    design:['legacy-manual-assist','legacy-keyword-site','baidu','v4-dreamstime'],
    reverse:['google-lens']
  },
  reverseEngineOrder:['google-lens','bing-visual','yandex-kz','pinterest-lens'],
  reverseBrandOrder:['google','bing','yandex','pinterest'],
  preferredReverseEngines:{google:'google-lens',bing:'bing-visual',yandex:'yandex-kz',pinterest:'pinterest-lens'},
  hiddenEngineKeys:[]
};
const migrated=M.normalizeSettings(realmClone(oldData));
A.equal(migrated.customEngines.find(x=>x.id===assist.id).category,'reverse');
A.equal(migrated.customEngines.find(x=>x.id===assist.id).mode,'assist');
A.equal(migrated.customEngines.find(x=>x.id===keyword.id).category,'keyword');
A.deepEqual(Array.from(migrated.enabled.keyword),['legacy-keyword-site']);
A.deepEqual(Array.from(migrated.enabled.reverse),['google-lens','legacy-manual-assist','baidu']);
A.ok(!Object.hasOwn(migrated.enabled,'design'));
A.ok(!migrated.enabled.keyword.includes('v4-dreamstime'));
A.equal(assist.category,'design','source custom engine is immutable');
A.equal(oldData.enabled.design.length,4,'source enabled data is immutable');
A.deepEqual(JSON.parse(JSON.stringify(M.normalizeSettings(migrated))),JSON.parse(JSON.stringify(migrated)),'migration is idempotent');

const reverseOnlyLegacyKeyword=M.normalizeSettings({
  customEngines:[keyword],
  enabled:{reverse:['legacy-keyword-site']}
});
A.deepEqual(Array.from(reverseOnlyLegacyKeyword.enabled.keyword),['legacy-keyword-site'],'known keyword identity must be moved out of a legacy reverse bucket');
A.deepEqual(Array.from(reverseOnlyLegacyKeyword.enabled.reverse),[],'misclassified reverse bucket must be cleared');
const backup=T.exportSettings(realmClone(oldData),realmClone(builtinIds));
const imported=T.normalize(backup,realmClone(builtinIds));
A.equal(imported.customEngines.find(x=>x.id===assist.id).category,'reverse');
A.deepEqual(Array.from(imported.enabled.keyword),['legacy-keyword-site']);
A.deepEqual(Array.from(imported.enabled.reverse),['google-lens','legacy-manual-assist','baidu']);
A.ok(!Object.hasOwn(imported.enabled,'design'));

const rawSnapshot=T.normalizeRawStorageSnapshot(realmClone({
  schema:'jingsou-raw-site-storage-snapshot-v1',
  createdAt:'2026-12-31T12:00:00.000Z',
  data:{
    keywordGroups:['Manual group'],
    keywordBuiltinGroups:{'v4-dreamstime':'Manual group'},
    customEngines:[assist,keyword],
    enabled:oldData.enabled,
    reverseEngineOrder:oldData.reverseEngineOrder,
    reverseBrandOrder:oldData.reverseBrandOrder,
    preferredReverseEngines:oldData.preferredReverseEngines,
    hiddenEngineKeys:[]
  }
}),realmClone(builtinIds));
A.equal(rawSnapshot.customEngines.find(x=>x.id===assist.id).category,'reverse');
A.deepEqual(Array.from(rawSnapshot.enabled.keyword),['legacy-keyword-site']);
A.deepEqual(Array.from(rawSnapshot.enabled.reverse),['google-lens','legacy-manual-assist','baidu']);
A.equal(rawSnapshot.includesReverse,true);
const initial={
  keywordGroups:[],keywordBuiltinGroups:{},customEngines:[],
  enabled:{keyword:[],reverse:[]},
  reverseEngineOrder:oldData.reverseEngineOrder,
  reverseBrandOrder:oldData.reverseBrandOrder,
  preferredReverseEngines:oldData.preferredReverseEngines,
  hiddenEngineKeys:[]
};
const merged=T.mergeSettings(realmClone(initial),realmClone(imported));
A.deepEqual(Array.from(merged.enabled.keyword),['legacy-keyword-site']);
A.deepEqual(Array.from(merged.enabled.reverse),['google-lens','legacy-manual-assist','baidu']);
A.equal(merged.customEngines.find(x=>x.id===assist.id).mode,'assist');

async function storageScenario(mode){
  const keys=['keywordGroups','keywordBuiltinGroups','customEngines','enabled','reverseEngineOrder','reverseBrandOrder','preferredReverseEngines','hiddenEngineKeys'];
  const disk=clone(initial);
  let configWrites=0;
  const storage={
    get:async requested=>realmClone(Object.fromEntries(requested.filter(k=>Object.hasOwn(disk,k)).map(k=>[k,disk[k]]))),
    set:async value=>{
      if(Object.hasOwn(value,'lastGroupImportSnapshot')){Object.assign(disk,clone(value));return;}
      configWrites++;
      if(mode==='partial'&&configWrites===1){disk.keywordGroups=clone(value.keywordGroups);throw Error('injected partial write');}
      if(mode==='external'&&configWrites===1){disk.keywordGroups=['external writer'];return;}
      Object.assign(disk,clone(value));
    },
    remove:async names=>names.forEach(k=>delete disk[k])
  };
  if(mode==='success'){
    await T.commitLocalImport(storage,realmClone(initial),realmClone(merged),()=>true,()=>1234);
    A.deepEqual(Array.from(disk.enabled.reverse),['google-lens','legacy-manual-assist','baidu']);
    A.deepEqual(Array.from(disk.enabled.keyword),['legacy-keyword-site']);
    A.ok(!Object.hasOwn(disk.enabled,'design'));
    A.equal(disk.lastGroupImportSnapshot.at,1234);
  }else if(mode==='partial'){
    await A.rejects(()=>T.commitLocalImport(storage,realmClone(initial),realmClone(merged),()=>true,()=>1234),/GROUP_IMPORT_WRITE_FAILED_ROLLED_BACK/);
    A.deepEqual(disk.keywordGroups,initial.keywordGroups);
    A.deepEqual(disk.enabled,initial.enabled);
  }else{
    await A.rejects(()=>T.commitLocalImport(storage,realmClone(initial),realmClone(merged),()=>true,()=>1234),/GROUP_IMPORT_ROLLBACK_CONFLICT/);
    A.deepEqual(disk.keywordGroups,['external writer']);
  }
}
(async()=>{
  await storageScenario('success');
  await storageScenario('partial');
  await storageScenario('external');
  const invalid={...oldData,customEngines:[{...assist,home:'javascript:alert(1)'}]};
  A.throws(()=>M.normalizeSettings(invalid),/HTTPS|URL/);
  A.ok(R.pendingCandidates.every(x=>x.enabled===false&&x.executable===false&&x.verificationState==='NOT_VERIFIED'));
  console.log('PASS pure assist + keyword legacy category migration');
  console.log('PASS enabled lists split by canonical custom and built-in identity');
  console.log('PASS export/import/merge/storage readback');
  console.log('PASS partial-write rollback and external-writer conflict');
  console.log('PASS idempotence, immutability, candidate isolation, fail-closed invalid URL');
})().catch(error=>{console.error(error);process.exitCode=1;});
