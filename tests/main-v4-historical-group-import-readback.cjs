'use strict';
const A=require('node:assert/strict'),T=require('../group-settings-transfer.js'),fs=require('node:fs');
const initial={keywordGroups:['old'],keywordBuiltinGroups:{a:'old'},customEngines:[],enabled:{keyword:['a'],design:[],reverse:['r']},reverseEngineOrder:['r']};
const next={...initial,keywordGroups:['new'],keywordBuiltinGroups:{a:'new'}};
const key='lastGroupImportSnapshot';
const reorder=v=>Array.isArray(v)?v.map(reorder):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).reverse().map(k=>[k,reorder(v[k])])):v;
async function test(mode){let disk=structuredClone(initial),writes=[],approved=true,reads=0;const storage={get:async keys=>{reads++;if(mode==='stale-before'&&reads===1)disk.keywordGroups=['external'];const r=Object.fromEntries(keys.filter(k=>Object.hasOwn(disk,k)).map(k=>[k,structuredClone(disk[k])]));if(mode==='reordered-fields')return reorder(r);return r;},set:async val=>{writes.push(Object.keys(val));if(mode==='lost-backup'&&key in val)return;if(mode==='backup-changed'&&key in val){disk[key]={at:99,data:{}};return;}if(mode==='cancel-after-backup'&&key in val)approved=false;if(mode==='stale-after-backup'&&key in val)disk.keywordGroups=['external'];if(mode==='lost-config'&&!(key in val))return;Object.assign(disk,structuredClone(val));if(mode==='partial-config'&&!(key in val))disk.keywordGroups=['wrong'];if(mode==='lost-snapshot'&&!(key in val))delete disk[key];}};
 const run=()=>T.commitLocalImport(storage,initial,next,()=>approved,()=>100);
 if(['normal','reordered-fields'].includes(mode)){A.deepEqual(await run(),next);A.deepEqual(disk[key],{at:100,data:initial});A.deepEqual(disk.keywordGroups,['new']);A.equal(writes.length,2);}
 else{await A.rejects(run,/GROUP_IMPORT_(?:CONTEXT_CHANGED|BACKUP_NOT_CONFIRMED|READBACK_NOT_CONFIRMED)/);if(['stale-before','lost-backup','backup-changed','cancel-after-backup','stale-after-backup'].includes(mode))A.ok(writes.every(keys=>keys.length===1&&keys[0]===key),'no config write before verified backup and current approval');else A.equal(writes.length,2);if(mode==='lost-config')A.deepEqual(disk.keywordGroups,initial.keywordGroups);}
}
(async()=>{for(const mode of ['normal','reordered-fields','stale-before','lost-backup','backup-changed','cancel-after-backup','stale-after-backup','lost-config','partial-config','lost-snapshot']){await test(mode);console.log('PASS',mode);}
 const source=fs.readFileSync('options.js','utf8');A.match(source,/await navigator\.locks\.request\("jingsou-custom-engines",async\(\)=>\{[\s\S]*?await JingSouGroupTransfer\.commitLocalImport\(chrome\.storage\.local,current,next,\(\)=>pendingGroupSettings===approvedImport\)/);A.ok(source.indexOf('await JingSouGroupTransfer.commitLocalImport')<source.indexOf('customEngines=next.customEngines'));console.log('PASS actual options import waits for verified snapshot and config before reporting success');
 const validationStart=source.indexOf('function isCustomEngineRecord('),validationEnd=source.indexOf('function setCustomEngineStorageWarning(',validationStart);
 A.ok(validationStart>=0&&validationEnd>validationStart,'custom site storage validators are present');
 const validation=new Function(source.slice(validationStart,validationEnd)+'\\nreturn {isCustomEngineRecord,isValidCustomEngineStorage,customEngineDisplayRows};')();
 A.equal(validation.isValidCustomEngineStorage(undefined),true);
 A.equal(validation.isValidCustomEngineStorage([]),true);
 A.equal(validation.isValidCustomEngineStorage({corrupt:true}),false);
 A.equal(validation.isValidCustomEngineStorage([null]),false);
 A.equal(validation.customEngineDisplayRows({corrupt:true}).length,0);
 console.log('PASS malformed custom-site storage is detected without converting it to an empty persisted list');
 const restoreStart=source.indexOf('async function restoreLastGroupImportSnapshot('),restoreEnd=source.indexOf('\\nasync function refreshGroupSettingsRecoveryControls(',restoreStart);
 A.ok(restoreStart>=0&&restoreEnd>restoreStart,'explicit previous-import restore helper is present');
 const engine=(id,name)=>({id,name,category:'keyword',mode:'keyword',color:'#64748b',template:'https://example.com/search?q={query}'});
 const previous={keywordGroups:['旧分组'],keywordBuiltinGroups:{},customEngines:[engine('custom-before','旧网站')],enabled:{keyword:[],design:[],reverse:[]},reverseEngineOrder:[],hiddenEngineKeys:[]};
 const current={keywordGroups:['新分组'],keywordBuiltinGroups:{},customEngines:[engine('custom-current','当前网站')],enabled:{keyword:[],design:[],reverse:[]},reverseEngineOrder:[],hiddenEngineKeys:[]};
 const disk={...structuredClone(current),lastGroupImportSnapshot:{at:123,data:structuredClone(previous)}};
 const storage={get:async keys=>Object.fromEntries(keys.filter(k=>Object.prototype.hasOwnProperty.call(disk,k)).map(k=>[k,structuredClone(disk[k])])),
  set:async value=>Object.assign(disk,structuredClone(value))};
 const restore=new Function('chrome','navigator','JingSouGroupTransfer','groupBuiltinIds',source.slice(restoreStart,restoreEnd)+'\\nreturn restoreLastGroupImportSnapshot;')(
  {storage:{local:storage}},{locks:{request:async(_name,fn)=>fn()}},T,()=>[]);
 const restored=await restore();
 A.equal(restored.next.customEngines[0].id,'custom-before');
 A.equal(disk.customEngines[0].id,'custom-before');
 A.equal(disk.keywordGroups[0],'旧分组');
 A.equal(disk.lastGroupImportSnapshot.data.customEngines[0].id,'custom-current','pre-restore current state becomes a new rollback snapshot');
 const writesBefore=JSON.stringify(disk);
 const noBackupRestore=new Function('chrome','navigator','JingSouGroupTransfer','groupBuiltinIds',source.slice(restoreStart,restoreEnd)+'\\nreturn restoreLastGroupImportSnapshot;')(
  {storage:{local:{get:async keys=>Object.fromEntries(keys.filter(k=>Object.prototype.hasOwnProperty.call(disk,k)&&k!=='lastGroupImportSnapshot').map(k=>[k,structuredClone(disk[k])])),set:async value=>Object.assign(disk,structuredClone(value))}}},
  {locks:{request:async(_name,fn)=>fn()}},T,()=>[]);
 await A.rejects(noBackupRestore(),/LAST_GROUP_IMPORT_SNAPSHOT_UNAVAILABLE/);
 A.equal(JSON.stringify(disk),writesBefore,'missing recovery snapshot must not write any settings');
 console.log('PASS explicit previous-import website recovery and rollback snapshot');

})().catch(e=>{console.error(e);process.exitCode=1});
