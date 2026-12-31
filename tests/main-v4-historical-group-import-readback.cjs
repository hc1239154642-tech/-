'use strict';
const A=require('node:assert/strict'),T=require('../group-settings-transfer.js'),fs=require('node:fs'),vm=require('node:vm');
const initial={keywordGroups:['old'],keywordBuiltinGroups:{a:'old'},customEngines:[],enabled:{keyword:['a'],design:[],reverse:['r']},reverseEngineOrder:['r'],reverseBrandOrder:['google','bing','yandex','pinterest'],preferredReverseEngines:{google:'google-lens-hk',bing:'bing-visual-uk',yandex:'yandex-tr',pinterest:'pinterest-lens-jp'}};
const next={...initial,keywordGroups:['new'],keywordBuiltinGroups:{a:'new'}};
const key='lastGroupImportSnapshot';
const reorder=v=>Array.isArray(v)?v.map(reorder):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).reverse().map(k=>[k,reorder(v[k])])):v;
async function test(mode){let disk=structuredClone(initial),writes=[],approved=true,reads=0,partialThrown=false;const storage={get:async keys=>{reads++;if(mode==='stale-before'&&reads===1)disk.keywordGroups=['external'];const r=Object.fromEntries(keys.filter(k=>Object.hasOwn(disk,k)).map(k=>[k,structuredClone(disk[k])]));if(mode==='reordered-fields')return reorder(r);return r;},set:async val=>{writes.push(Object.keys(val));if(mode==='lost-backup'&&key in val)return;if(mode==='backup-changed'&&key in val){disk[key]={at:99,data:{}};return;}if(mode==='cancel-after-backup'&&key in val)approved=false;if(mode==='stale-after-backup'&&key in val)disk.keywordGroups=['external'];if(mode==='lost-config'&&!(key in val))return;if(mode==='partial-config'&&!(key in val)){disk.keywordGroups=structuredClone(val.keywordGroups);return;}if(mode==='external-conflict'&&!(key in val)){disk.keywordGroups=['external'];return;}if(mode==='write-throws-partial'&&!(key in val)&&!partialThrown){partialThrown=true;disk.keywordGroups=structuredClone(val.keywordGroups);throw Error('injected partial write');}if(mode==='lost-snapshot'&&!(key in val))delete disk[key];Object.assign(disk,structuredClone(val));},remove:async keys=>{for(const k of keys)delete disk[k];}};
 const run=()=>T.commitLocalImport(storage,initial,next,()=>approved,()=>100);
 if(['normal','reordered-fields'].includes(mode)){A.deepEqual(await run(),next);A.deepEqual(disk[key],{at:100,data:initial});A.deepEqual(disk.keywordGroups,['new']);A.equal(writes.length,2);}
 else{await A.rejects(run,/GROUP_IMPORT_(?:CONTEXT_CHANGED|BACKUP_NOT_CONFIRMED|ROLLBACK_CONFLICT|WRITE_FAILED_ROLLED_BACK)/);if(['stale-before','lost-backup','backup-changed','cancel-after-backup','stale-after-backup'].includes(mode))A.ok(writes.every(keys=>keys.length===1&&keys[0]===key),'no config write before verified backup and current approval');if(['partial-config','write-throws-partial','lost-config'].includes(mode)){A.deepEqual(disk.keywordGroups,initial.keywordGroups,'partial writes must roll back to the original value');A.deepEqual(disk[key],{at:100,data:initial});}if(mode==='external-conflict')A.deepEqual(disk.keywordGroups,['external'],'foreign concurrent changes are not overwritten');if(mode==='lost-snapshot')A.deepEqual(disk.keywordGroups,['new'],'snapshot conflict is explicit and does not overwrite an unknown writer');}
}
(async()=>{for(const mode of ['normal','reordered-fields','stale-before','lost-backup','backup-changed','cancel-after-backup','stale-after-backup','lost-config','partial-config','external-conflict','write-throws-partial','lost-snapshot']){await test(mode);console.log('PASS',mode);}
  const rawEngine={id:'raw-site',name:'原始备份网站',category:'keyword',mode:'keyword',color:'#64748b',template:'https://example.com/search?q={query}'};
 const learnedEngine={id:'raw-learned',name:'学习证据网站',category:'reverse',mode:'assist',home:'https://example.com/',uploadRule:{selector:'input[type=file]'},workflowSource:{site:'example.com'}};
 const complexEngine={id:'raw-complex',name:'复杂流程网站',category:'reverse',mode:'assist',home:'https://example.com/',uploadFlow:{steps:[]}};
 const rawReport={schema:'jingsou-raw-site-storage-snapshot-v1',createdAt:new Date(1000).toISOString(),data:{
  keywordGroups:['原始备份分组'],keywordBuiltinGroups:{'builtin-a':'原始备份分组'},customEngines:[rawEngine,learnedEngine,complexEngine],
  enabled:{keyword:['raw-site'],design:[],reverse:[]},reverseEngineOrder:[],reverseBrandOrder:['google','bing','yandex','pinterest'],preferredReverseEngines:{google:'google-lens',bing:'bing-visual',yandex:'yandex-kz',pinterest:'pinterest-lens'},hiddenEngineKeys:['deleted:yandex-tr'],
  lastGroupImportSnapshot:{at:1,data:{customEngines:['ignored']}}
 }};
 const raw=T.normalizeRawStorageSnapshot(rawReport,['builtin-a']);
 A.equal(raw.rawCreatedAt,rawReport.createdAt);A.equal(raw.skippedLearningEngines,2);
 A.deepEqual(raw.customEngines.map(e=>e.id),['raw-site']);A.deepEqual(raw.keywordGroups,['原始备份分组']);
 A.deepEqual(raw.hiddenEngineKeys,['deleted:yandex-tr']);A.deepEqual(raw.reverseBrandOrder,['google','bing','yandex','pinterest']);A.deepEqual(raw.preferredReverseEngines,{google:'google-lens',bing:'bing-visual',yandex:'yandex-kz',pinterest:'pinterest-lens'});A.equal(raw.includesReverse,true);
 A.throws(()=>T.normalizeRawStorageSnapshot({...rawReport,schema:'wrong'},['builtin-a']),/INVALID_RAW_STORAGE_SNAPSHOT/);
 A.throws(()=>T.normalizeRawStorageSnapshot({...rawReport,data:{...rawReport.data,unexpected:'x'}},['builtin-a']),/INVALID_RAW_STORAGE_KEYS/);
 const missing={...rawReport,data:{...rawReport.data}};delete missing.data.customEngines;
 A.throws(()=>T.normalizeRawStorageSnapshot(missing,['builtin-a']),/INVALID_RAW_STORAGE_REQUIRED_KEY/);
 A.throws(()=>T.normalizeRawStorageSnapshot({...rawReport,createdAt:'yesterday'},['builtin-a']),/INVALID_RAW_STORAGE_SNAPSHOT/);
 A.throws(()=>T.normalizeRawStorageSnapshot({...rawReport,data:{...rawReport.data,hiddenEngineKeys:['../../bad']}},['builtin-a']),/INVALID_HIDDEN_ENGINE_KEYS/);
 A.throws(()=>T.normalizeRawStorageSnapshot({...rawReport,data:{...rawReport.data,customEngines:[{...rawEngine,template:'http://example.com/?q={query}'}]}},['builtin-a']),/INVALID_ENGINE_TEMPLATE/);
 console.log('PASS raw storage backup schema, bounded fields, learning-evidence exclusion and website recovery plan');
 const portable=T.exportSettings({keywordGroups:[],keywordBuiltinGroups:{},customEngines:[],enabled:{keyword:[],design:[],reverse:[]},reverseEngineOrder:['google-lens','bing-visual','yandex-kz','pinterest-lens'],reverseBrandOrder:['bing','google','yandex','pinterest'],preferredReverseEngines:{google:'google-lens-jp',bing:'bing-visual-us',yandex:'yandex-tr',pinterest:'pinterest-lens-us'}},[]);
 A.deepEqual(portable.data.reverseBrandOrder,['bing','google','yandex','pinterest']);
 A.deepEqual(portable.data.preferredReverseEngines,{google:'google-lens-jp',bing:'bing-visual-us',yandex:'yandex-tr',pinterest:'pinterest-lens-us'});
 A.throws(()=>T.normalize({schema:T.SCHEMA,data:{...portable.data,preferredReverseEngines:{yandex:'google-lens'}}},[]),/INVALID_PREFERRED_REVERSE_ENGINE/);

 const source=fs.readFileSync('options.js','utf8');A.match(source,/await navigator\.locks\.request\("jingsou-custom-engines",async\(\)=>\{[\s\S]*?await JingSouGroupTransfer\.commitLocalImport\(chrome\.storage\.local,current,next,\(\)=>pendingGroupSettings===approvedImport\)/);A.ok(source.indexOf('await JingSouGroupTransfer.commitLocalImport')<source.indexOf('customEngines=next.customEngines'));
 A.match(source,/normalizeRawStorageSnapshot/);A.match(source,/importRawGroupSettings/);A.match(source,/reverseBrandOrder/);A.match(source,/preferredReverseEngines/);
 A.match(source,/function saveReverseEngineEnabled/);A.match(source,/function effectiveReverseOrder/);A.match(source,/JingSouReverseBrand\.flatten\(reverseCatalog\(\),reverseEngineOrder,reverseBrandOrder\)/);
 A.match(source,/function saveReverseBrandEnabled/);
 A.match(source,/preferredEngineId/);
 A.match(source,/regionCandidate===true/);A.match(source,/legacyAliasOf/);
console.log('PASS actual options import waits for verified snapshot and config before reporting success');
 const validationStart=source.indexOf('function isCustomEngineRecord('),validationEnd=source.indexOf('function setCustomEngineStorageWarning(',validationStart);
 A.ok(validationStart>=0&&validationEnd>validationStart,'custom site storage validators are present');
 const validation=new Function(source.slice(validationStart,validationEnd)+'\nreturn {isCustomEngineRecord,isValidCustomEngineStorage,customEngineDisplayRows};')();
 A.equal(validation.isValidCustomEngineStorage(undefined),true);
 A.equal(validation.isValidCustomEngineStorage([]),true);
 A.equal(validation.isValidCustomEngineStorage({corrupt:true}),false);
 A.equal(validation.isValidCustomEngineStorage([null]),false);
 A.equal(validation.customEngineDisplayRows({corrupt:true}).length,0);
 console.log('PASS malformed custom-site storage is detected without converting it to an empty persisted list');
 const restoreStart=source.indexOf('async function restoreLastGroupImportSnapshot('),restoreEnd=source.indexOf('\nasync function refreshGroupSettingsRecoveryControls(',restoreStart);
 A.ok(restoreStart>=0&&restoreEnd>restoreStart,'explicit previous-import restore helper is present');
 const preferredStart=source.indexOf('function preferredReverseEnginesFor('),preferredEnd=source.indexOf('\nfunction samePreferredReverseEngines(',preferredStart);
 A.ok(preferredStart>=0&&preferredEnd>preferredStart,'preferred-engine derivation helper is present');
 const preferredSource=source.slice(preferredStart,preferredEnd);
 const engineContext={};vm.createContext(engineContext);
 vm.runInContext(fs.readFileSync('engines.js','utf8'),engineContext,{filename:'engines.js'});
 vm.runInContext(fs.readFileSync('reverse-brand-order.js','utf8'),engineContext,{filename:'reverse-brand-order.js'});
 const engineCatalog=vm.runInContext('ENGINE_CATALOG',engineContext);
 const reverseBrand=engineContext.JingSouReverseBrand;
 const makeRestore=storage=>new Function('chrome','navigator','JingSouGroupTransfer','groupBuiltinIds','JingSouReverseBrand','ENGINE_CATALOG',
  preferredSource+'\n'+source.slice(restoreStart,restoreEnd)+'\nreturn restoreLastGroupImportSnapshot;')(
   {storage:{local:storage}},{locks:{request:async(_name,fn)=>fn()}},T,()=>[],reverseBrand,engineCatalog);
 const engine=(id,name)=>({id,name,category:'keyword',mode:'keyword',color:'#64748b',template:'https://example.com/search?q={query}'});
 const previous={keywordGroups:['旧分组'],keywordBuiltinGroups:{},customEngines:[engine('custom-before','之前网站')],
  enabled:{keyword:[],design:[],reverse:['google-lens','bing-visual','yandex-kz','pinterest-lens']},
  reverseBrandOrder:['google','bing','yandex','pinterest'],
  reverseEngineOrder:['google-lens','bing-visual','yandex-kz','pinterest-lens'],
  preferredReverseEngines:{google:'stale-google',bing:'stale-bing',yandex:'stale-yandex',pinterest:'stale-pinterest'},hiddenEngineKeys:[]};
 const current={keywordGroups:['新分组'],keywordBuiltinGroups:{},customEngines:[engine('custom-current','当前网站')],enabled:{keyword:[],design:[],reverse:[]},reverseEngineOrder:[],hiddenEngineKeys:[]};
 const disk={...structuredClone(current),lastGroupImportSnapshot:{at:123,data:structuredClone(previous)}};
 const storage={get:async keys=>Object.fromEntries(keys.filter(k=>Object.prototype.hasOwnProperty.call(disk,k)).map(k=>[k,structuredClone(disk[k])])),
  set:async value=>Object.assign(disk,structuredClone(value))};
 const restore=makeRestore(storage); const restored=await restore();
 A.equal(restored.next.customEngines[0].id,'custom-before');
 A.equal(disk.customEngines[0].id,'custom-before');
 A.equal(disk.keywordGroups[0],'旧分组');
  A.deepEqual(disk.preferredReverseEngines,{google:'google-lens',bing:'bing-visual',yandex:'yandex-kz',pinterest:'pinterest-lens'},'restore derives preferred mirror from canonical engine order instead of stale snapshot metadata');
 A.equal(disk.lastGroupImportSnapshot.data.customEngines[0].id,'custom-current','pre-restore current state becomes a new rollback snapshot');
 const writesBefore=JSON.stringify(disk);
 const noBackupRestore=makeRestore({
  get:async keys=>Object.fromEntries(keys.filter(k=>Object.prototype.hasOwnProperty.call(disk,k)&&k!=='lastGroupImportSnapshot').map(k=>[k,structuredClone(disk[k])])),
  set:async value=>Object.assign(disk,structuredClone(value))
 });
 await A.rejects(noBackupRestore(),/LAST_GROUP_IMPORT_SNAPSHOT_UNAVAILABLE/);
 A.equal(JSON.stringify(disk),writesBefore,'missing recovery snapshot must not write any settings');
 console.log('PASS explicit previous-import website recovery and rollback snapshot');

})().catch(e=>{console.error(e);process.exitCode=1});
