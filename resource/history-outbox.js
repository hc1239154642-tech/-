/* One durable local intent; callers serialize all operations with the primary Web Lock.
 * Never assume chrome.storage multi-key writes are transactional. */
(function(root){'use strict';
const KEY='resourceHubAlphaV1', SLOT=KEY+'HistoryOutboxV1', PENDING=KEY+'Pending', BACKUP=KEY+'Backup';
function canonical(v){if(v===null||typeof v!=='object')return JSON.stringify(v);if(Array.isArray(v))return '['+v.map(x=>canonical(x)??'null').join(',')+']';return '{'+Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';}
function equal(a,b){if(Object.is(a,b))return true;if(a===null||b===null||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;if(Array.isArray(a)&&a.length!==b.length)return false;const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&equal(a[k],b[k]));}
async function hash(v,crypto){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(v)));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}
function create({storage,crypto,history,catalog,archive}){
 const read=async k=>(await storage.get(k))[k]??null;
 async function write(v){await storage.set({[SLOT]:v});if(!equal(await read(SLOT),v))throw Error('历史补偿队列回读未确认');}
 const normalize=raw=>history.prepare('validation',raw,catalog).task.snapshot;
 async function seal(body){return {...body,checksum:await hash(body,crypto)};}
 async function load(){const r=await read(SLOT);if(r===null)return null;
  const {checksum,...body}=r;const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
  if(!['prepared','ready'].includes(body.state)||body.version!==1||!hex(checksum)||checksum!==await hash(body,crypto)||!equal(normalize(body.snapshot),body.snapshot)||!equal(Object.keys(body).sort(),(body.state==='prepared'?['version','state','snapshot','base','target','pending']:['version','state','snapshot']).sort())||(body.state==='prepared'&&![body.base,body.target,body.pending].every(hex)))throw Error('历史补偿记录损坏，未覆盖原记录');return r;
 }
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
 return {load,reconcile,stage,enqueue,drain};
}
const api={create,KEY,SLOT,PENDING,BACKUP};if(typeof module==='object')module.exports=api;else root.ResourceHistoryOutbox=api;
})(globalThis);
