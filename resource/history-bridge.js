/* Opt-in archive of verified resource snapshots. No migration or primary-store writes. */
(function(root){'use strict';
function canonical(v){if(v===null||typeof v!=='object')return JSON.stringify(v);if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';}
async function archive(raw,{history,catalog,factory,crypto}){
 const snapshot=history.prepare('validation',raw,catalog).task.snapshot;
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(snapshot)));
 const id='rh_'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
 const db=await history.open(factory);try{let result;try{result=await history.archiveSnapshot(db,id,snapshot,catalog);}catch(e){if(!history.repairableIndexError(e))throw e;const repair=await history.repairDerived(db,catalog);result=await history.archiveSnapshot(db,id,snapshot,catalog);result={...result,repaired:repair.added+repair.completed};}const audit=await history.auditedRead(db,catalog);const found=audit.tasks.find(t=>t.id===id);if(!found||canonical(found.snapshot)!==canonical(snapshot)||found.count!==result.count)throw Error('History archive readback not confirmed');return result;}finally{db.close();}
}
const api={archive};if(typeof module==='object')module.exports=api;else root.ResourceHistoryBridge=api;
})(globalThis);
