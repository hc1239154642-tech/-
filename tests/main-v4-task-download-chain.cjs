'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');
const core=require('../quality-core.js');
const source=fs.readFileSync('tasks.js','utf8');
const gallerySource=fs.readFileSync('gallery.js','utf8');
A.match(gallerySource,/taskId:context\.taskId,taskCreatedAt:context\.createdAt,requestedQuality:selected\.quality/,'single-image download must carry the exact gallery generation');
const start=source.indexOf('function galleryDownloadChain('),end=source.indexOf('function galleryDownloadChainLabel(',start);
A.ok(start>=0&&end>start,'task recovery download-chain helper must remain extractable');
const fn=source.slice(start,end);
const helper=new Function('JingSouQualityCore','globalThis',fn+';return galleryDownloadChain;')(core,{JingSouQualityCore:core});
const task={taskId:'gallery-task-1',createdAt:100};
const row=(id,patch={})=>({id,taskId:task.taskId,taskCreatedAt:task.createdAt,resultId:'result-'+id,sourceEngine:'google',status:'completed',updatedAt:id,bytesReceived:10,totalBytes:10,fileExists:true,diskCheckedAt:1,reportedMime:'image/png',previewWidth:10,previewHeight:10,quality:'preview-only',...patch});
const verified=row(1);
const check={...core.checkFile({format:'PNG',width:10,height:10,size:10,sha256:''},verified),downloadId:1};
const rows=[
 verified,
 row(2,{quality:'verified-original'}),
 row(3,{quality:'verified-original',photoEvidenceId:'photo-receipt-3'}),
 row(4,{fileExists:false}),
 row(5,{fileExists:undefined}),
 row(6,{taskCreatedAt:101})
];
const result=helper(task,{rows,checks:[check]});
A.deepEqual(result,{attempts:5,completed:5,diskConfirmed:3,diskMissing:1,diskUnknown:1,verified:1,sourceEvidenceBound:1,sourceEvidenceMissing:1});
A.equal(helper({...task,createdAt:101},{rows,checks:[check]}).attempts,1,'only the exact task generation may be joined');
A.equal(helper({...task,createdAt:0},{rows,checks:[check]}),null,'invalid generation must fail closed');
console.log('PASS task recovery joins download attempts, disk receipts, verification and source evidence by exact generation');
