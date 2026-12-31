'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {URL}=require('node:url');
const read=file=>fs.readFileSync(file,'utf8');
const clone=value=>JSON.parse(JSON.stringify(value));
const context={URL,structuredClone,console};
context.globalThis=context;
for(const file of [
  'engines.js',
  'research/v4-visual-lab/catalog.js',
  'research/v4-visual-lab/expansion.js',
  'visual-v4/candidates.js',
  'engine-registry.js',
  'initial-site-config.js'
]) vm.runInNewContext(read(file),context,{filename:file});

const registry=context.JingSouEngineRegistry;
const migration=context.JingSouResourceCategoryMigration;
const initial=context.JingSouInitialSites;
A.ok(registry?.pendingCandidates?.length===40,'actual registry exposes all 40 pending candidates');
A.equal(typeof initial.migrateResourceCategories,'function');
const candidateId=registry.pendingCandidates[0].id;
const assist={id:'legacy-manual-assist',name:'Legacy manual assist',category:'design',mode:'assist',home:'https://assist.example.test/'};
const keyword={id:'legacy-keyword',name:'Legacy keyword',category:'design',mode:'keyword',template:'https://search.example.test/?q={query}'};
const legacy={
  customEngines:[assist,keyword],
  enabled:{
    keyword:['legacy-keyword','legacy-manual-assist',candidateId],
    design:['legacy-manual-assist','legacy-keyword',candidateId],
    reverse:['google-lens']
  },
  reverseEngineOrder:['google-lens','bing-visual','yandex-kz','pinterest-lens'],
  reverseBrandOrder:['google','bing','yandex','pinterest']
};
const normalized=migration.normalizeSettings(legacy);
A.equal(normalized.customEngines.find(x=>x.id===assist.id).category,'reverse');
A.equal(normalized.customEngines.find(x=>x.id===keyword.id).category,'keyword');
A.deepEqual(Array.from(normalized.enabled.keyword),['legacy-keyword']);
A.deepEqual(Array.from(normalized.enabled.reverse),['google-lens','legacy-manual-assist']);
A.ok(!Object.hasOwn(normalized.enabled,'design'));
A.equal(assist.category,'design','normalization must not mutate source custom engines');
A.ok(legacy.enabled.design.includes(candidateId),'normalization must not mutate source enabled state');
A.deepEqual(JSON.parse(JSON.stringify(migration.normalizeSettings(normalized))),JSON.parse(JSON.stringify(normalized)),'normalization is idempotent');

const disk=clone(legacy);
let writes=0;
context.chrome={storage:{local:{
  get:async keys=>{
    if(keys===null)return clone(disk);
    const list=Array.isArray(keys)?keys:[keys];
    return Object.fromEntries(list.filter(k=>Object.hasOwn(disk,k)).map(k=>[k,clone(disk[k])]));
  },
  set:async patch=>{writes++;Object.assign(disk,clone(patch));}
}}};
const background=read('background.js');
const migrationStart=background.indexOf('let resourceCategoryMigrationChain=Promise.resolve();');
const migrationEnd=background.indexOf('chrome.runtime.onInstalled.addListener',migrationStart);
A.ok(migrationStart>=0&&migrationEnd>migrationStart,'background migration persistence helper is present');
vm.runInContext(background.slice(migrationStart,migrationEnd)+';globalThis.persistResourceCategoryMigration=persistResourceCategoryMigration;',context,{filename:'background-resource-migration.js'});
(async()=>{
  const result=await context.persistResourceCategoryMigration();
  A.equal(result.changed,true);
  A.deepEqual(Array.from(result.keys).sort(),['customEngines','enabled']);
  A.equal(disk.customEngines.find(x=>x.id===assist.id).category,'reverse');
  A.equal(disk.customEngines.find(x=>x.id===keyword.id).category,'keyword');
  A.deepEqual(disk.enabled.keyword,['legacy-keyword']);
  A.deepEqual(disk.enabled.reverse,['google-lens','legacy-manual-assist']);
  A.ok(!Object.hasOwn(disk.enabled,'design'));
  A.ok(!disk.enabled.keyword.includes(candidateId)&&!disk.enabled.reverse.includes(candidateId),'pending candidate must never migrate into formal enabled settings');
  const beforeSecond=writes;
  const again=await context.persistResourceCategoryMigration();
  A.equal(again.changed,false);
  A.equal(writes,beforeSecond,'repeat startup migration must not write again');

  const getStart=background.indexOf('async function getSettings()');
  const getEnd=background.indexOf('\n}\n\nlet resourceCategoryMigrationChain',getStart);
  A.ok(getStart>=0&&getEnd>getStart,'background getSettings function boundary exists');
  context.DEFAULT_ENABLED={keyword:[],reverse:[]};
  vm.runInContext(background.slice(getStart,getEnd+2)+';globalThis.getSettings=getSettings;',context,{filename:'background-get-settings.js'});
  const settings=await context.getSettings();
  A.deepEqual(Array.from(settings.enabled.keyword),['legacy-keyword']);
  A.deepEqual(Array.from(settings.enabled.reverse),['google-lens','legacy-manual-assist']);

  const installedStart=background.indexOf('chrome.runtime.onInstalled.addListener(async (details) => {');
  const installedEnd=background.indexOf('chrome.contextMenus.removeAll',installedStart);
  const installBlock=background.slice(installedStart,installedEnd);
  A.ok(installBlock.includes('await persistResourceCategoryMigration();'),'install/update must persist canonical resource migration');
  A.ok(installBlock.indexOf('await persistResourceCategoryMigration();')<installBlock.indexOf('JingSouF4.activateIfPermitted'),'migration must be confirmed before F4 activation');
  const startupStart=background.indexOf('chrome.runtime.onStartup.addListener(async () => {');
  const startupEnd=background.indexOf('\n});',startupStart);
  A.ok(background.slice(startupStart,startupEnd).includes('await persistResourceCategoryMigration();'),'startup must retry an interrupted idempotent migration');

  // Fault injection: a failed storage write must reject and remain retryable.
  const failedDisk=clone(legacy);
  const localStorage=context.chrome.storage.local;
  context.chrome.storage.local={
    get:async keys=>{
      if(keys===null)return clone(failedDisk);
      const list=Array.isArray(keys)?keys:[keys];
      return Object.fromEntries(list.filter(k=>Object.hasOwn(failedDisk,k)).map(k=>[k,clone(failedDisk[k])]));
    },
    set:async()=>{throw Error('INJECTED_STORAGE_WRITE_FAILURE');}
  };
  await A.rejects(()=>context.persistResourceCategoryMigration(),/INJECTED_STORAGE_WRITE_FAILURE/);
  A.ok(Object.hasOwn(failedDisk.enabled,'design'),'failed write must not mutate persisted legacy state');
  context.chrome.storage.local={
    get:async keys=>{
      if(keys===null)return clone(failedDisk);
      const list=Array.isArray(keys)?keys:[keys];
      return Object.fromEntries(list.filter(k=>Object.hasOwn(failedDisk,k)).map(k=>[k,clone(failedDisk[k])]));
    },
    set:async patch=>{Object.assign(failedDisk,clone(patch));}
  };
  const recovered=await context.persistResourceCategoryMigration();
  A.equal(recovered.changed,true,'a later startup retries the interrupted migration');
  A.ok(!Object.hasOwn(failedDisk.enabled,'design'));

  // Fault injection: write succeeds but stale readback must never be reported as confirmed.
  const staleDisk=clone(legacy);
  let staleReadback=true;
  context.chrome.storage.local={
    get:async keys=>{
      if(keys===null)return clone(staleDisk);
      const list=Array.isArray(keys)?keys:[keys];
      const result=Object.fromEntries(list.filter(k=>Object.hasOwn(staleDisk,k)).map(k=>[k,clone(staleDisk[k])]));
      if(staleReadback&&list.includes('enabled'))result.enabled=clone(legacy.enabled);
      return result;
    },
    set:async patch=>{Object.assign(staleDisk,clone(patch));}
  };
  await A.rejects(()=>context.persistResourceCategoryMigration(),/RESOURCE_CATEGORY_MIGRATION_READBACK_MISMATCH/);
  staleReadback=false;
  const readbackRetry=await context.persistResourceCategoryMigration();
  A.equal(readbackRetry.changed,false,'after successful persisted write, retry confirms canonical state without a second write');
  A.ok(!Object.hasOwn(staleDisk.enabled,'design'));

  context.chrome.storage.local=localStorage;
  const keywordGuardSource=read('keyword-result-route-guard.js');
  vm.runInContext(keywordGuardSource,context,{filename:'keyword-result-route-guard.js'});
  const route=context.JingSouKeywordRouteGuard;
  const legacyDesign={id:'legacy-keyword',category:'design',template:'https://search.example.test/?q={query}'};
  const routeCheck=route.check(legacyDesign,'https://search.example.test/?q=red','red');
  A.equal(routeCheck.applicable,true);
  A.equal(routeCheck.valid,true);
  A.equal(route.retryUrl(legacyDesign,'red',0),'https://search.example.test/?q=red');
  A.equal(route.check({...legacyDesign,category:'other'},'https://search.example.test/?q=red','red').applicable,false);

  const continuationSource=read('search-continuation.js');
  A.match(continuationSource,/const isKeywordSearchCategory=category=>category==="keyword"\|\|category==="design"/,'pagination replay keeps read compatibility for historical design tasks');
  vm.runInContext(continuationSource,context,{filename:'search-continuation.js'});
  A.ok(context.JingSouSearchContinuation&&typeof context.JingSouSearchContinuation.collect==='function');

  const gallery=read('gallery.js');
  const normalizerStart=gallery.indexOf('function normalizeGalleryTaskCategory(');
  const normalizerEnd=gallery.indexOf('\nfunction inferEngineCategory',normalizerStart);
  const continuationStart=gallery.indexOf('function taskContinuationEngines(){');
  const continuationEnd=gallery.indexOf('\nasync function continueTaskEngines()',continuationStart);
  A.ok(normalizerStart>=0&&normalizerEnd>normalizerStart&&continuationStart>=0&&continuationEnd>continuationStart);
  const galleryContext=vm.createContext({
    state:{
      engineStatuses:{
        'legacy-design':{status:'failed'},
        'pending-candidate':{status:'failed'},
        'unknown-id':{status:'failed'}
      },
      images:[],
      engineCatalog:[
        {id:'legacy-design',category:'design',registryClass:'formal',registryStatus:'formal'},
        {id:'pending-candidate',category:'keyword',registryClass:'candidate',registryStatus:'pending-review'}
      ]
    },
    ENGINE_CATALOG:[],
    isCustomReverseEngine:()=>false
  });
  const extracted=gallery.slice(normalizerStart,normalizerEnd)+'\n'+gallery.slice(continuationStart,continuationEnd)+'\nglobalThis.taskContinuationEngines=taskContinuationEngines;';
  vm.runInContext(extracted,galleryContext,{filename:'gallery-continuation-contract.js'});
  const continuation=galleryContext.taskContinuationEngines();
  A.deepEqual(Array.from(continuation.engines,x=>[x.id,x.category]),[['legacy-design','keyword']]);
  A.deepEqual(Array.from(continuation.skipped).sort(),['pending-candidate','unknown-id']);
  A.match(gallery,/if\(!engine\|\|engine\.registryClass==="candidate"\|\|engine\.registryStatus==="pending-review"\)\s*\{/,'direct retry entry rejects pending candidates');
  A.match(gallery,/if\(!engine\|\|engine\.registryClass==="candidate"\|\|engine\.registryStatus==="pending-review"\|\|isCustomReverseEngine\(engine\)\)/,'existing-result collection rejects candidates and custom reverse handoffs');
  console.log('PASS actual A2 legacy design -> reverse/keyword migration and candidate exclusion');
  console.log('PASS install/update + startup persistence, readback, idempotency, and canonical getSettings');
  console.log('PASS historical design route/pagination compatibility');
  console.log('PASS gallery continuation normalizes legacy task category and counts skipped IDs individually');
  console.log('PASS pending candidate retry and existing-result collection fail closed');
})().catch(error=>{console.error(error);process.exitCode=1;});
