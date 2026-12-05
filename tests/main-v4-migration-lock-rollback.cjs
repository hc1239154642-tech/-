'use strict';
const A=require('node:assert/strict'),M=require('../resource/identity-migration.js');
async function exercise(M,A,clone){
 const refs={searchTaskId:'task',engineRunId:'run',galleryId:'gallery',galleryItemId:'item',assetId:null,evidenceId:'evidence',sourceId:'source',verificationId:'verify',sessionId:'session'};
 const row=(key,updatedAt=1)=>({legacyKey:M.legacyKey('ns','gallery',key),namespace:'ns',store:'gallery',key,sourceFingerprint:'a'.repeat(64),refs:{...refs},createdAt:1,updatedAt});
 const base={version:1,entries:[row('old')]};
 const cases=[['normal',true],['same count replacement',true],['same count mutation',true],['queued addition mutation',true],['queued count mutation',true],['queued additions mutation',true],['missing rollback',false],['null rollback',false],['existing rollback',true],['conflicting rollback',true],['missing base signature',true]];
 let pass=0,results=[];
 for(const [name,existing] of cases){
  const initial=name==='null rollback'?null:existing?clone(base):undefined;
  let state=initial===undefined?{}:{[M.KEY]:clone(initial)},writes=0,reads=0;
  const plan={version:1,namespace:'ns',additions:[row('new')],unchanged:[],conflicts:[],ambiguous:[],unresolved:[],baseCount:existing?1:0,baseSignature:M.canonical(M.ledger(initial))};
  const storage={get:async()=>{reads++;if(name.includes('rollback')&&reads===2)throw Error('readback fault');if(name==='conflicting rollback'&&reads===3)state[M.KEY]={version:1,entries:[row('unrelated')]};return clone(state);},set:async obj=>{writes++;Object.assign(state,clone(obj));},remove:async key=>{delete state[key];}};
  const locks={request:async(_key,fn)=>{if(name==='same count replacement')state[M.KEY].entries=[row('other')];if(name==='same count mutation')state[M.KEY].entries[0].updatedAt=2;if(name==='queued addition mutation')plan.additions[0].refs.sourceId='changed';if(name==='queued count mutation')plan.baseCount=999;if(name==='queued additions mutation')plan.additions.push(row('injected'));return fn();}};
  if(name==='missing base signature')delete plan.baseSignature;
  let out,error;try{out=await M.commit(storage,locks,plan);}catch(e){error=e;}
  try{
   if(name==='same count replacement'||name==='same count mutation')A(error?.message==='MIGRATION_BASE_CHANGED'&&writes===0);
   else if(name==='missing base signature')A(error?.message==='MIGRATION_PLAN_NOT_CLEAN'&&writes===0);
   else if(name==='conflicting rollback')A(error?.message==='MIGRATION_ROLLBACK_FAILED'&&state[M.KEY].entries[0].key==='unrelated');
   else if(name.includes('rollback'))A(error?.message==='readback fault'&&(initial===undefined?!Object.hasOwn(state,M.KEY):M.canonical(state[M.KEY])===M.canonical(initial)));
   else A(out?.added===1&&state[M.KEY].entries.length===2&&state[M.KEY].entries[1].key==='new'&&state[M.KEY].entries[1].refs.sourceId==='source');
   pass++;results.push([name,'PASS']);
  }catch(e){results.push([name,'FAIL',error?.message||'incorrect state']);}
 }
 return {pass,total:cases.length,results};
}
(async()=>{const r=await exercise(M,A,structuredClone);console.log(JSON.stringify(r));A.equal(r.pass,r.total);const p=await M.plan({namespace:'ns',rows:[],now:1});A.equal(p.baseSignature,M.canonical(M.ledger(undefined)));})().catch(e=>{console.error(e);process.exitCode=1;});
