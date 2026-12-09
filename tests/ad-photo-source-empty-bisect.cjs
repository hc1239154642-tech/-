'use strict';
const A=require('node:assert/strict'),Q=require('../gallery-quality'),vm=require('node:vm'),cp=require('node:child_process');
const source=cp.execFileSync('git',['show','554659bf9dd6c7188a535e1b5036ccb51ebf54cc:gallery-quality.js'],{encoding:'utf8'});
const old=vm.runInNewContext('(function(require,module){'+source+'\nreturn module.exports;})',{URL,Date})(p=>require('../resource/identity'),{exports:{}});
const img={engineId:'google-lens',resultId:'fixture',url:'https://example.org/p.jpg',originalUrl:'https://example.org/original.jpg'};
const checked={status:'verified-large',url:img.originalUrl,width:2200,height:2200,byteEvidence:{method:'fetched-bytes-sha256-v1',byteLength:100,finalUrl:img.originalUrl,mimeType:'image/jpeg',sha256:'a'.repeat(64)}};
const context={taskId:'task-hd-fixture',createdAt:Date.now()-1000};
const primary=[undefined,'','http://insecure.example/a','https://127.0.0.1/a','https://publisher.example/a'];
const extras=[undefined,[],[''],['javascript:alert(1)','https://publisher.example/b'],['https://publisher.example/a','https://publisher.example/a','https://publisher.example/b']];
const cases=primary.flatMap(sourcePage=>extras.map(sourcePages=>({...img,sourcePage,sourcePages})));
function failures(api,rows){return rows.filter(row=>!api.validPhotoEvidenceRecord(api.photoEvidenceRecord(row,checked,context)));}
function bisect(api,rows){let probes=0;function visit(rs){probes++;if(!failures(api,rs).length)return [];if(rs.length===1)return rs;const mid=rs.length>>1;return [...visit(rs.slice(0,mid)),...visit(rs.slice(mid))];}const bad=visit(rows);return {probes,bad};}
const before=bisect(old,cases),after=bisect(Q,cases);
A.equal(before.bad.length,20);A.equal(after.bad.length,0);
for(const row of cases){const result=Q.photoEvidenceRecord(row,checked,context);A.ok(Q.validPhotoEvidenceRecord(result));A.ok(!result.sourcePages.includes(''));A.equal(result.sourcePages.length,new Set(result.sourcePages).size);A.ok(result.sourcePages.every(x=>Q.publicHttpsUrl(x)));A.equal(result.sourceId,row.sourcePage==='https://publisher.example/a'?JSON.stringify(['https://publisher.example','https://publisher.example/a']):null);}
const injected=Q.photoEvidenceRecord(cases[0],checked,context);injected.sourcePages=[''];A.equal(Q.validPhotoEvidenceRecord(injected),false,'validator still rejects forged empty sources');
console.log('PASS 25 source combinations; baseline '+before.bad.length+' invalid / '+before.probes+' probes; current 0 / '+after.probes+' probes; injected invalid record rejected');
