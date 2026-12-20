'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs');

const source=fs.readFileSync('background.js','utf8');
const start=source.indexOf('function isGalleryRetryGeneration(');
const end=source.indexOf('\nasync function retryGalleryEngineOnce(',start);
A.ok(start>=0&&end>start,'gallery retry generation helpers must remain extractable');
const resolve=new Function(source.slice(start,end)+'\nreturn {isGalleryRetryGeneration,galleryRetryGeneration};')();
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

console.log('PASS gallery retry generation identity validation (number, numeric string, missing, null, boolean, non-finite, fractional, unsafe and stale cases)');
