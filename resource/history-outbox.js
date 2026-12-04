/* One durable local intent; callers serialize all operations with the primary Web Lock.
 * Never assume chrome.storage multi-key writes are transactional. */
(function(root){'use strict';
const KEY='resourceHubAlphaV1', SLOT=KEY+'HistoryOutboxV1', PENDING=KEY+'Pending', BACKUP=KEY+'Backup', QUARANTINE=SLOT+'Quarantine', LIMIT=8*1024*1024;
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const size=v=>new TextEncoder().encode(JSON.stringify(v)).length;
class InvalidRecord extends Error{}
function canonical(v){if(v===null||typeof v!=='object')return JSON.stringify(v);if(Array.isArray(v))return '['+v.map(x=>canonical(x)??'null').join(',')+']';return '{'+Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';}
function equal(a,b){if(Object.is(a,b))return true;if(a===null||b===null||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;if(Array.isArray(a)&&a.length!==b.length)return false;const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&equal(a[k],b[k]));}
async function hash(v,crypto){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(v)));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}
function create({storage,crypto,history,catalog,archive}){
 const read=async k=>(await storage.get(k))[k]??null;
 async function write(v){await storage.set({[SLOT]:v});if(!equal(await read(SLOT),v))throw Error('历史补偿队列回读未确认');}
 const normalize=raw=>history.prepare('validation',raw,catalog).task.snapshot;
 async function seal(body){return {...body,checksum:await hash(body,crypto)};}
 async function validate(r){
  const invalid=()=>{throw new InvalidRecord('历史补偿记录损坏，未覆盖原记录');};
  if(!plain(r))invalid();const {checksum,...body}=r;
  if(!['prepared','ready'].includes(body.state)||body.version!==1||!hex(checksum)||!equal(Object.keys(body).sort(),(body.state==='prepared'?['version','state','snapshot','base','target','pending']:['version','state','snapshot']).sort())||(body.state==='prepared'&&(![body.base,body.target,body.pending].every(hex)||body.base===body.target)))invalid();
  let normalized;try{normalized=normalize(body.snapshot);}catch{invalid();}
  if(!equal(normalized,body.snapshot)||checksum!==await hash(body,crypto))invalid();return r;
 }
 async function load(){const r=await read(SLOT);return r===null?null:validate(r);}
 // Independent file format; forensic exports are never accepted as replayable intents.
 async function inspect(r){if(r===null)return 'empty';try{await validate(r);return 'valid';}catch(e){if(e instanceof InvalidRecord)return 'damaged';throw e;}}
 async function context(){const primary=await read(KEY),pending=await read(PENDING),backup=await read(BACKUP);return {primary,pending,backup,digests:{primary:await hash(primary,crypto),pending:await hash(pending,crypto),backup:await hash(backup,crypto)}};}
 async function exportBackup(){const record=await read(SLOT),quarantine=await read(QUARANTINE),kind=await inspect(record);const {digests}=await context();const body={format:'jingsou-history-outbox',version:1,kind,record,quarantine,context:digests};const envelope=await seal(body);if(size(envelope)>LIMIT)throw Error('补偿备份超过8 MB，未导出；原记录保持不变');return envelope;}
 async function restoreBackup(envelope){
  if(!plain(envelope)||size(envelope)>LIMIT)throw Error('补偿备份格式或容量无效');
  const {checksum,...body}=envelope;
  if(!equal(Object.keys(body).sort(),['format','version','kind','record','quarantine','context'].sort())||body.format!=='jingsou-history-outbox'||body.version!==1||body.kind!=='valid'||!plain(body.context)||!equal(Object.keys(body.context).sort(),['primary','pending','backup'].sort())||!Object.values(body.context).every(hex)||!hex(checksum)||checksum!==await hash(body,crypto))throw Error('备份无效或仅供取证，禁止恢复');
  const candidate=await validate(body.record),current=await read(SLOT),kind=await inspect(current);
  if(kind==='valid'){if(equal(current,candidate))return {status:'unchanged'};throw Error('存在另一条有效补偿记录，禁止覆盖');}
  // A prepared intent is not proof of a completed primary write; verify current live evidence.
  if(candidate.state==='prepared'){const {primary,pending,digests:d}=await context();if(d.primary!==candidate.target||pending!==null||d.backup!==candidate.base||!equal(primary?.collection,candidate.snapshot))throw Error('备份意图未能证明主库已提交，禁止恢复');}
  if(kind==='damaged'){
   // Only checksum-only damage can be matched unambiguously without guessing the original snapshot.
   if(!plain(current))throw Error('损坏记录身份无法确定，保留原记录');
   const {checksum:oldChecksum,...oldBody}=current,{checksum:newChecksum,...newBody}=candidate;
   if(!equal(oldBody,newBody))throw Error('损坏记录与备份内容不一致，禁止覆盖');
   const existing=await read(QUARANTINE);const evidence=await seal({version:1,record:current});
   if(existing!==null&&!equal(existing,evidence))throw Error('隔离区已占用，禁止覆盖旧证据');
   if(existing===null){await storage.set({[QUARANTINE]:evidence});if(!equal(await read(QUARANTINE),evidence))throw Error('损坏现场保全未确认，禁止恢复');}
  }
  if(!equal(await read(SLOT),current))throw Error('补偿记录已变化，禁止恢复');
  await write(candidate);return {status:'restored',preserved:kind==='damaged'};
 }
 async function rollbackCheck(){const current=await read(SLOT),kind=await inspect(current),pending=await read(PENDING),quarantine=await read(QUARANTINE);return {safe:kind==='empty'&&pending===null&&quarantine===null,kind,pending:pending!==null,quarantine:quarantine!==null};}
 async function ready(snapshot){const r=await seal({version:1,state:'ready',snapshot});await write(r);return r;}
 async function reconcile(){const r=await load();if(!r||r.state==='ready')return r;
  const primary=await read(KEY),pending=await read(PENDING),backup=await read(BACKUP);
  const [p,q,b]=await Promise.all([hash(primary,crypto),hash(pending,crypto),hash(backup,crypto)]);
  if(p===r.target&&pending===null&&b===r.base&&equal(primary?.collection,r.snapshot))return ready(r.snapshot);
  if(p===r.base&&q===r.pending){await write(null);return null;}
  throw Error('历史归档意图与主库提交状态不一致；保留原记录，禁止覆盖，请核对备份与任务');
 }
 async function stage(next,base,pending){const snapshot=normalize(next.collection);if(!equal(snapshot,next.collection))throw Error('历史快照不稳定');const old=await reconcile();if(old)throw Error('存在待补偿历史归档，请先重试；未覆盖主库');
  const [a,b,c]=await Promise.all([hash(base,crypto),hash(next,crypto),hash(pending,crypto)]);if(a===b||pending===null)throw Error('无法唯一确认采集提交');await write(await seal({version:1,state:'prepared',snapshot,base:a,target:b,pending:c}));
 }
 async function enqueue(raw){const snapshot=normalize(raw);if(!equal(snapshot,raw))throw Error('历史快照不稳定');const r=await reconcile();if(r){if(!equal(r.snapshot,snapshot))throw Error('存在另一条待补偿归档，请先重试');return r;}return ready(snapshot);}
 async function drain(){const r=await reconcile();if(!r)return null;const result=await archive(r.snapshot);const expected=history.prepare('validation',r.snapshot,catalog).task;const id='rh_'+await hash(r.snapshot,crypto);if(!result||result.id!==id||result.count!==expected.count||typeof result.duplicate!=='boolean')throw Error('历史归档回执无效');if(!equal(await load(),r))throw Error('历史补偿记录已变化，未清除');await write(null);return result;}
 return {load,reconcile,stage,enqueue,drain,exportBackup,restoreBackup,rollbackCheck};
}
const api={create,KEY,SLOT,PENDING,BACKUP,QUARANTINE,LIMIT};if(typeof module==='object')module.exports=api;else root.ResourceHistoryOutbox=api;
})(globalThis);
