'use strict';
const A=require('node:assert/strict'),Q=require('../gallery-quality.js');
const context={taskId:'migration-legacy-gallery',createdAt:100},key='galleryTask:'+context.taskId,L=Q.PHOTO_EVIDENCE_KEY;
const image={resultId:'r1',engineId:'bing',url:'https://cdn.example.com/preview.png',sourcePage:'https://site.example.com/item/1',sourcePages:['https://site.example.com/item/1'],originalUrl:'https://cdn.example.com/full.png',width:400,height:300};
const bytes={sha256:'a'.repeat(64),byteLength:2048,mimeType:'image/png',finalUrl:image.originalUrl,method:'fetched-bytes-sha256-v1'};
const checked={status:'verified-large',url:image.originalUrl,width:2400,height:1800,byteEvidence:bytes},record=Q.photoEvidenceRecord(image,checked,context,1000),patch=Q.verificationPatch(image,checked,context);
const fields=['searchTaskId','engineRunId','galleryId','galleryItemId','assetId','evidenceId','verificationId','sourceId','sourceUrl'];
function legacyRecord(row){const r={...row,version:1};for(const k of fields.filter(k=>k!=='evidenceId'))delete r[k];return r;}
const old={...image,...patch};for(const k of fields)delete old[k];old.photoEvidenceSyncStatus='pending';
function fixture(change=()=>{}){const saved={...context,images:[structuredClone(old)]},data={[key]:saved,extractedImages:structuredClone(saved),[L]:{schema:1,records:[legacyRecord(record)]}};change(data);let writes=0;const storage={get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>Object.hasOwn(data,k)).map(k=>[k,structuredClone(data[k])])),set:async o=>{writes++;Object.assign(data,structuredClone(o));},remove:async keys=>{for(const k of keys)delete data[k];}};const run=(apply=false,current=()=>true)=>Q.migrateSavedPhotoEvidence(storage,{request:async(_k,fn)=>fn()},{...context,apply,current});return {data,storage,run,writes:()=>writes};}
async function exerciseCrossGalleryAudit(Q,A,clone=structuredClone){
 const image={resultId:'r1',engineId:'bing',url:'https://cdn.example.com/preview.png',sourcePage:'https://site.example.com/item/1',sourcePages:['https://site.example.com/item/1'],originalUrl:'https://cdn.example.com/full.png',width:400,height:300};
 const bytes={sha256:'a'.repeat(64),byteLength:2048,mimeType:'image/png',finalUrl:image.originalUrl,method:'fetched-bytes-sha256-v1'},checked={status:'verified-large',url:image.originalUrl,width:2400,height:1800,byteEvidence:bytes};
 const fields=['searchTaskId','engineRunId','galleryId','galleryItemId','assetId','evidenceId','verificationId','sourceId','sourceUrl'],key='galleryTask:one',L=Q.PHOTO_EVIDENCE_KEY;
 function create(taskId){const context={taskId,createdAt:100},record=Q.photoEvidenceRecord(image,checked,context,1000),card={...image,...Q.verificationPatch(image,checked,context),photoEvidenceSyncStatus:'synced'};return {task:{...context,images:[card]},record};}
 function fixture(change=()=>{},keysApi=false){
  const a=create('one'),b=create('two'),data={[key]:a.task,'galleryTask:two':b.task,[L]:{schema:1,records:[a.record,b.record]},extractedImages:clone(a.task)};
  change(data);const before=clone(data);let writes=0,locked=0,gets=[];
  const storage={get:async keys=>{gets.push(keys);return keys===null?clone(data):Object.fromEntries(keys.filter(k=>Object.hasOwn(data,k)).map(k=>[k,clone(data[k])]));},set:async()=>{writes++;throw Error('write not permitted');}};
  if(keysApi)storage.getKeys=async()=>[...Object.keys(data),'unrelated'];
  const run=()=>Q.auditSavedPhotoEvidence(storage,{request:async(k,fn)=>{locked++;return fn();}});
  return {data,before,run,gets,check:()=>{A.deepEqual(data,before);A.equal(writes,0);A.equal(locked,1);}};
 }
 const cases=[
 ['two galleries same asset distinct evidence',()=>fixture(),r=>A.ok(r.consistent&&r.galleries===2&&r.matched===2&&r.ledgerEntries===2)],
 ['legacy v1 and missing card fields',()=>fixture(d=>{const row=d[L].records[0];row.version=1;for(const k of fields.filter(k=>k!=='evidenceId'))delete row[k];for(const k of fields)delete d[key].images[0][k];d[key].images[0].photoEvidenceSyncStatus='pending';d.extractedImages=clone(d[key]);}),r=>A.ok(r.consistent&&r.legacyRecords===1&&r.needsIdentity===1&&r.matched===2)],
 ['gallery only',()=>fixture(d=>d[L].records.shift()),r=>A.ok(!r.consistent&&r.galleryOnly===1)],
 ['ledger only',()=>fixture(d=>{delete d['galleryTask:two'];}),r=>A.ok(!r.consistent&&r.ledgerOnly===1)],
 ['same evidence id duplicate',()=>fixture(d=>d[L].records.push(clone(d[L].records[0]))),r=>A.ok(!r.consistent&&r.conflicts===1)],
 ['duplicate card identity',()=>fixture(d=>{d[key].images.push(clone(d[key].images[0]));d.extractedImages=clone(d[key]);}),r=>A.ok(!r.consistent&&r.conflicts===2)],
 ['wrong byte evidence',()=>fixture(d=>{d[key].images[0].originalByteEvidence.byteLength++;d.extractedImages=clone(d[key]);}),r=>A.ok(!r.consistent&&r.conflicts===1)],
 ['wrong parent gallery',()=>fixture(d=>{d[key].images[0]=clone(d['galleryTask:two'].images[0]);d.extractedImages=clone(d[key]);}),r=>A.ok(!r.consistent&&r.conflicts===1&&r.ledgerOnly===1)],
 ['invalid ledger row preserved',()=>fixture(d=>{d[L].records.push({bad:true});}),r=>A.ok(!r.consistent&&r.invalidRecords===1)],
 ['alias mismatch',()=>fixture(d=>{d.extractedImages.images[0].title='different';}),r=>A.ok(!r.consistent&&r.conflicts===1)],
 ['unmapped active legacy gallery',()=>fixture(d=>{delete d.extractedImages.taskId;}),r=>A.ok(!r.consistent&&r.unmappedActiveGallery===1)],
 ['historical sidecar detected without writing',()=>fixture(d=>{d.jingsouIdentityMigrationV1={version:1,entries:[{opaque:'historical'}]};}),r=>A.ok(r.legacyIndexPresent)],
 ['getKeys path excludes unrelated data',()=>fixture(d=>{d.unrelated={value:'private'};},true),(r,f)=>{A.ok(r.consistent);A.ok(Array.isArray(f.gets[0])&&!f.gets[0].includes('unrelated'));}]
 ];
 for(const [name,make,check] of cases){const f=make(),r=await f.run();try{check(r,f);f.check();}catch(e){throw Error(name+': '+e.message);}}
 const corrupt=fixture(d=>{d[L]={schema:99,records:[]};});await A.rejects(()=>corrupt.run(),/结构无效/);corrupt.check();
 return cases.length+1;
}
async function exerciseLegacyIndex(Q,A,digest,fp){
 const data={'galleryTask:old-task':{taskId:'old-task',images:[{resultId:'a'}]}};
 const refs={searchTaskId:'task:old',engineRunId:'run:old',galleryId:'gallery:old',galleryItemId:'item:old',evidenceId:'evidence:old',sourceId:'source:old',verificationId:'verification:old',sessionId:'session:old',assetId:null};
 const row={legacyKey:JSON.stringify(['profile-A','galleryTask','old-task']),namespace:'profile-A',store:'galleryTask',key:'old-task',sourceFingerprint:fp,refs,createdAt:100,updatedAt:100};
 const wrap=(...entries)=>({version:1,entries}),before=JSON.stringify(data),run=rows=>Q.auditLegacyIdentityIndex(rows,data,digest);
 let o=await run(wrap(row));A.ok(o.valid===1&&o.matchedSource===1);
 o=await run(wrap({...row,sourceFingerprint:'f'.repeat(64)}));A.equal(o.changedSource,1);
 o=await run(wrap(row,row));A.equal(o.duplicate,2);
 o=await run(wrap(row,{...row,namespace:'profile-B',legacyKey:JSON.stringify(['profile-B','galleryTask','old-task'])}));A.equal(o.duplicate,2);
 o=await run(wrap({...row,key:'missing',legacyKey:JSON.stringify(['profile-A','galleryTask','missing'])}));A.equal(o.missingSource,1);
 o=await run(wrap({...row,store:'bookmark',legacyKey:JSON.stringify(['profile-A','bookmark','old-task'])}));A.equal(o.unsupportedStore,1);
 o=await run(wrap({...row,refs:{...refs,engineRunId:refs.searchTaskId}}));A.equal(o.invalid,1);
 o=await run(wrap({...row,refs:{...refs,assetId:'unverified'}}));A.equal(o.invalid,1);
 o=await run({version:2,entries:[row]});A.equal(o.invalid,1);
 o=await Q.auditLegacyIdentityIndex(wrap(row),data,async()=>{throw Error('digest')});A.equal(o.unverified,1);
 A.equal(JSON.stringify(data),before);return 10;
}
async function exerciseMigrationFence(Q,A,fixture,context,old,L,key,clone){
 const prep=f=>Q.migrateSavedPhotoEvidence(f.storage,{request:async(_k,fn)=>fn()},{...context,prepare:true});
 let f=fixture(),p=await prep(f);A.ok(typeof p.commit==='function');A.equal(f.writes(),0);A.equal((await p.commit()).applied,true);
 f=fixture();p=await prep(f);f.data[key].images[0].title='changed';await A.rejects(()=>p.commit(),/图库已变化/);A.equal(f.writes(),0);
 f=fixture();p=await prep(f);f.data[L].records.push({...f.data[L].records[0]});await A.rejects(()=>p.commit(),/图库已变化/);A.equal(f.writes(),0);
 f=fixture(d=>{d[key].images.push({...clone(old),resultId:'unmatched',photoEvidenceId:'missing'});d.extractedImages=clone(d[key]);});p=await prep(f);A.ok(p.unresolved===1&&!p.commit);A.equal((await f.run(true)).applied,false);A.equal(f.writes(),0);
 f=fixture(d=>{d[key].running=true});await A.rejects(()=>prep(f),/图库已变化/);A.equal(f.writes(),0);
 f=fixture();let current=true;const before=clone(f.data),set=f.storage.set;f.storage.set=async v=>{await set(v);current=false;};await A.rejects(()=>f.run(true,()=>current),/回读未确认/);A.deepEqual(f.data,before);
 return 6;
}
async function exerciseExportFence(source,A){
 const a=source.indexOf('async function exportCurrentBugChain(){'),b=source.indexOf('\nfunction resultSelectionId',a);A.ok(a>=0&&b>a);
 for(const phase of ['stable','read','save','reject']){
  const state={taskId:'t',taskCreatedAt:1},summary={textContent:''},button={disabled:false};let saves=0,built=0;
  const chrome={storage:{local:{get:async()=>{if(phase==='read')state.taskId='new';return {}}}},runtime:{getManifest:()=>({version:'4'})}};
  const J={buildReport:({taskId})=>{A.equal(taskId,'t');built++;return {chains:[1],summary:{engineChains:1,failures:0}}},saveReport:async()=>{saves++;if(phase==='save'||phase==='reject')state.taskCreatedAt=2;if(phase==='reject')throw Error('late');return {matched:true,actual:'x'}}};
  await new Function('state','$','chrome','JingSouBugChain',source.slice(a,b)+'\nreturn exportCurrentBugChain')(state,id=>id==='#summary'?summary:button,chrome,J)();
  A.equal(built,phase==='read'?0:1);A.equal(saves,phase==='read'?0:1);A.equal(!!summary.textContent,phase==='stable');A.equal(button.disabled,false);
 }return 4;
}
(async()=>{
 const f=fixture();const before=structuredClone(f.data),preview=await f.run();A.equal(preview.changed,1);A.equal(preview.upgraded,1);A.deepEqual(f.data,before);A.equal(f.writes(),0);const result=await f.run(true);A.equal(result.applied,true);for(const k of fields)A.deepEqual(f.data[key].images[0][k],record[k]);A.deepEqual(f.data[L].records,[record]);A.deepEqual(f.data.extractedImages,f.data[key]);A.equal(f.writes(),1);A.equal((await f.run(true)).applied,false);A.equal(f.writes(),1);console.log('PASS preview, apply, raw v1 upgrade, alias readback, repeat');
 for(const [name,change,field] of [['no receipt',d=>d[L].records=[],'unresolved'],['conflicting bytes',d=>d[key].images[0].originalByteEvidence.byteLength++,'conflicts'],['conflicting source',d=>d[key].images[0].sourcePage='https://site.example.com/other','conflicts'],['duplicate card',d=>d[key].images.push(structuredClone(d[key].images[0])),'conflicts'],['duplicate receipt',d=>d[L].records.push(structuredClone(d[L].records[0])),'conflicts'],['existing wrong ID',d=>d[key].images[0].assetId='wrong','conflicts']]){const x=fixture(change),original=structuredClone(x.data),r=await x.run(true);A.ok(r[field]>=1);A.equal(r.applied,false);A.deepEqual(x.data,original);console.log('PASS preserve',name);}
 const x=fixture(d=>d.extractedImages.images[0].title='different');await A.rejects(()=>x.run(true),/活动图库冲突/);A.equal(x.writes(),0);console.log('PASS alias conflict');
 const y=fixture();await A.rejects(()=>y.run(true,()=>false));A.equal(y.writes(),0);console.log('PASS stale task');
 const z=fixture();z.storage.set=async()=>{};await A.rejects(()=>z.run(true),/回读未确认/);A.equal(z.data[L].records[0].version,1);console.log('PASS unconfirmed write rejected');
 const unrelated=Q.photoEvidenceRecord(image,checked,{taskId:'other-task',createdAt:100},1000),u=fixture(d=>d[L].records.push(legacyRecord(unrelated)));await u.run(true);A.equal(u.data[L].records[1].version,1);console.log('PASS unrelated records not migrated');
 console.log('PASS 11 legacy migration cases');
 console.log('PASS '+await exerciseMigrationFence(Q,A,fixture,context,old,L,key,structuredClone)+' exact preview migration cases');
 console.log('PASS '+await exerciseExportFence(require('node:fs').readFileSync('gallery.js','utf8'),A)+' diagnostic export fence cases');
 console.log('PASS '+await exerciseCrossGalleryAudit(Q,A)+' cross-gallery audit cases');
 const wc=require('node:crypto').webcrypto,canonical=JSON.stringify({images:[{resultId:'a'}],taskId:'old-task'}),fp=Buffer.from(await wc.subtle.digest('SHA-256',new TextEncoder().encode(canonical))).toString('hex');
 console.log('PASS '+await exerciseLegacyIndex(Q,A,wc.subtle.digest.bind(wc.subtle),fp)+' opaque legacy index audit cases');
})().catch(e=>{console.error(e);process.exitCode=1;});
