'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const Identity=require('../resource/identity.js');
const source=fs.readFileSync('background.js','utf8');
const start=source.indexOf('function normalizeBookmarkHistoryTargets(');
const end=source.indexOf('\nasync function saveSearchHistory',start);
A.ok(start>=0&&end>start,'bookmark history target normalizer must exist');
const context={JingSouIdentity:Identity,URL};
vm.createContext(context);
vm.runInContext(source.slice(start,end)+';globalThis.normalizeBookmarkHistoryTargets=normalizeBookmarkHistoryTargets;',context);
const task='m153-search-task-000000000001';
const row={id:'site-a',targetRunId:Identity.bookmarkTargetRunId(task,'site-a'),title:'Site A',searchMode:'native'};
const valid=context.normalizeBookmarkHistoryTargets(task,[{...row,url:'https://www.example.com/search'}]);
A.equal(valid.length,1);
A.equal(valid[0].host,'www.example.com');
for(const url of [
 'http://localhost/search',
 'https://printer.localhost/search',
 'https://nas.local/search',
 'https://router.lan/search',
 'https://router.home.arpa/search',
 'https://[::1]/search',
 'https://[fe80::1]/search',
 'http://192.168.1.1/search',
 'https://user:pass@example.com/search',
 'javascript:alert(1)'
])A.throws(()=>context.normalizeBookmarkHistoryTargets(task,[{...row,url}]),undefined,url+' must be rejected');
A.throws(()=>context.normalizeBookmarkHistoryTargets(task,[{...row,url:'https://example.com/search',targetRunId:'forged'}]),/RUN_ID_MISMATCH/);
A.throws(()=>context.normalizeBookmarkHistoryTargets(task,[{...row,url:'https://example.com/search'},{...row,url:'https://other.example/search'}]),/TARGET_ID_INVALID/);
console.log('M153 bookmark history URL admission: PASS');
console.log('TOTAL 1 PASS; isolated Node normalization harness, not Windows Chrome host acceptance');