'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');

const source=fs.readFileSync('background.js','utf8');
const start=source.indexOf('function isGalleryRetryGeneration(');
const end=source.indexOf('\nasync function retryGalleryEngineOnce(',start);
A.ok(start>=0&&end>start,'gallery retry generation helpers must remain extractable');
const resolve=new Function(source.slice(start,end)+'\nreturn {isGalleryRetryGeneration,galleryRetryGeneration,galleryGenerationMatches};')();
const valid=(createdAt,requested=null)=>resolve.galleryRetryGeneration({taskId:'gallery-task',createdAt},requested);

A.equal(valid(123),123);
A.equal(valid(0),0,'zero is a valid safe-integer identity when explicitly persisted');
A.equal(valid('123'),123,'canonical numeric strings remain compatible');
A.equal(valid(123,'123'),123);
A.equal(valid(123,null),123);
A.equal(valid(123,undefined),123);
A.throws(()=>valid(123,124),/SEARCH_TASK_CHANGED/);
A.throws(()=>resolve.galleryRetryGeneration({},null),/GALLERY_TASK_NOT_FOUND/);

for(const value of [undefined,null,'',' ','true',true,false,NaN,Infinity,-Infinity,1.5,Number.MAX_SAFE_INTEGER+1]){
 A.equal(resolve.isGalleryRetryGeneration(value),false,'invalid generation must not coerce to zero: '+String(value));
 A.throws(()=>valid(value),/GALLERY_TASK_GENERATION_INVALID/);
}
for(const value of ['', ' ', true, false, NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER+1]){
 A.throws(()=>valid(123,value),/GALLERY_TASK_GENERATION_INVALID/,'invalid requested generation must fail closed');
}
A.ok(source.includes('else createdAt=galleryRetryGeneration({taskId,createdAt},createdAt);'),
 'explicit retry generations must use the same strict validator as snapshot-derived generations');

A.throws(()=>resolve.galleryRetryGeneration({},0),/GALLERY_TASK_NOT_FOUND/);

A.equal(resolve.galleryGenerationMatches({taskId:'gallery-task',createdAt:0},'gallery-task',0),true,
 'an explicitly persisted generation zero remains valid');
A.equal(resolve.galleryGenerationMatches({taskId:'gallery-task',createdAt:'123'},'gallery-task',123),true,
 'numeric-string persisted generations remain compatible');
for(const value of [undefined,null,'',' ',true,false,NaN,Infinity,1.5,Number.MAX_SAFE_INTEGER+1]){
 A.equal(resolve.galleryGenerationMatches({taskId:'gallery-task',createdAt:value},'gallery-task',0),false,
  'malformed persisted generation must never alias generation zero: '+String(value));
}
A.equal(resolve.galleryGenerationMatches({taskId:'other-task',createdAt:0},'gallery-task',0),false,
 'task ID remains part of the generation identity');

A.ok(source.includes('const initial=await readGalleryTask(taskId),generation=galleryRetryGeneration(initial,createdAt);'),
 'checkpoint recovery validates the persisted task generation before reading its proof');
A.ok(source.includes('if(!galleryGenerationMatches(latest,taskId,generation)||latest.running===true'),
 'checkpoint recovery revalidates generation after asynchronous reads');
A.ok(source.includes('if(!galleryGenerationMatches(current,taskId,generation)||current.running===true'),
 'checkpoint final CAS revalidates generation inside the write lock');
A.ok(source.includes('const persistedGeneration=galleryRetryGeneration(gallerySnapshot,createdAt);'),
 'single-engine retry validates the second persisted snapshot after startup');
A.ok(source.includes('!isGalleryRetryGeneration(data.createdAt)'),
 'retry execution rejects a missing persisted generation instead of coercing it to zero');
A.ok(source.includes('if(!isGalleryRetryGeneration(snapshot.createdAt))throw Error("GALLERY_TASK_GENERATION_INVALID");'),
 'gallery storage writes require an explicit generation');
A.ok(source.includes('const generationValid=isGalleryRetryGeneration(snapshot.createdAt)'),
 'MV3 restart reconciliation does not infer generation zero from a missing identity');
A.ok(source.includes('const taskId=message.taskId,rawCreatedAt=message.createdAt;'),
 'gallery control message handlers validate raw generation values before numeric conversion');
A.ok(source.includes('if(!galleryGenerationMatches(current,taskId,galleryGeneration))throw Error("SEARCH_TASK_CHANGED");'),
 'manager state persistence is fenced by the same strict generation contract');

console.log('PASS gallery retry generation identity validation (number, numeric string, missing, null, boolean, non-finite, fractional, unsafe and stale cases)');
