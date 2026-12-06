/* Recovery: bounded FIFO intent queue shared by cooperating extension contexts.
 * No payload, URLs, credentials or automatic replay. Two slots cap jobs, not HTTP requests. */
(function(root){'use strict';
 const KEY='jingsouRecoveryNetworkIntentsV1',LOCK='jingsou:recovery-network-intents:v1',SLOTS=['jingsou:recovery-network-slot:0','jingsou:recovery-network-slot:1'],TTL=30000,LIMIT=128;
 const id=x=>typeof x==='string'&&/^[a-zA-Z0-9:_-]{1,1024}$/.test(x);
 function validate(raw,now){if(raw==null)return {version:1,entries:[]};if(raw.version!==1||Object.keys(raw).sort().join(',')!=='entries,version'||!Array.isArray(raw.entries)||raw.entries.length>LIMIT)throw Error('网络等待记录损坏');const seen=new Set(),owners=new Set();for(const t of raw.entries){if(!t||Object.keys(t).sort().join(',')!=='createdAt,id,owner,touchedAt'||!id(t.id)||!id(t.owner)||seen.has(t.id)||owners.has(t.owner)||!Number.isSafeInteger(t.createdAt)||!Number.isSafeInteger(t.touchedAt)||t.createdAt<0||t.touchedAt<t.createdAt||t.touchedAt>now+5000)throw Error('网络等待凭证损坏');seen.add(t.id);owners.add(t.owner);}return {version:1,entries:raw.entries.filter(t=>now-t.touchedAt<=TTL).map(t=>({...t}))};}
 async function mutate(storage,locks,fn,clock){return locks.request(LOCK,async()=>{const now=clock(),before=validate((await storage.get(KEY))[KEY],now),result=fn(before.entries,now),next=validate({version:1,entries:before.entries},now);await storage.set({[KEY]:next});const raw=(await storage.get(KEY))[KEY];if(!raw||raw.version!==1||!Array.isArray(raw.entries)||raw.entries.length!==next.entries.length||raw.entries.some((t,i)=>!t||Object.keys(t).sort().join(',')!=='createdAt,id,owner,touchedAt'||['id','owner','createdAt','touchedAt'].some(k=>t[k]!==next.entries[i][k])))throw Error('网络等待凭证回读不一致');return result;});}
 const ownerKey=owner=>'jingsou:recovery-network-owner:'+owner;
 // Remove only tickets whose owner lock can be obtained; never replay payloads.
 async function reconcile(storage,locks,{clock=Date.now}={}){
  if(!locks?.request)throw Error("网络恢复锁不可用");
  const snapshot=await mutate(storage,locks,entries=>entries.map(t=>({...t})),clock);let removed=0;
  for(const t of snapshot)await locks.request(ownerKey(t.owner),{ifAvailable:true},async held=>{if(!held)return;removed+=await mutate(storage,locks,entries=>{const i=entries.findIndex(e=>e.id===t.id&&e.owner===t.owner&&e.createdAt===t.createdAt&&e.touchedAt===t.touchedAt);if(i<0)return 0;entries.splice(i,1);return 1;},clock);});
  return removed;
 }
 async function run(storage,locks,owner,action,{wait=true,attempts=60,delay=1000,sleep=ms=>new Promise(r=>setTimeout(r,ms)),clock=Date.now,token=()=>globalThis.crypto.randomUUID(),current=async()=>true}={}){
  if(!id(owner)||typeof action!=='function'||!storage?.get||!storage?.set||!locks?.request||!Number.isInteger(attempts)||attempts<1||attempts>120)throw Error('网络准入参数无效');
  const ticket=token();if(!id(ticket))throw Error('网络凭证无效');
  return locks.request(ownerKey(owner),{ifAvailable:true},async ownerLock=>{
   if(!ownerLock)throw Error('同一网络任务正在执行');let registered=false,ticketCreatedAt=null;
   try{
    if(!await current())throw Error('任务已变化');
    await mutate(storage,locks,(entries,now)=>{const stale=entries.findIndex(t=>t.owner===owner);if(stale>=0)entries.splice(stale,1);if(entries.length>=LIMIT)throw Error('已有等待任务或队列已满');if(!wait&&entries.length)throw Error('已有任务等待，未执行');if(entries.some(t=>t.id===ticket))throw Error('网络凭证重复');ticketCreatedAt=now;entries.push({id:ticket,owner,createdAt:now,touchedAt:now});registered=true;},clock);
    for(let i=0;i<(wait?attempts:1);i++){
     if(!await current())throw Error('任务已取消或变化');
     const head=await mutate(storage,locks,(entries,now)=>{const entry=entries.find(t=>t.id===ticket);if(!entry)throw Error('等待凭证已失效');entry.touchedAt=now;return entries[0]===entry;},clock);
     if(head)for(const slotName of SLOTS){let admitted=false;const result=await locks.request(slotName,{ifAvailable:true},async slot=>{
      if(!slot)return;if(!await current())throw Error('任务已变化');
      const taken=await mutate(storage,locks,entries=>{if(entries[0]?.id!==ticket)return false;entries.shift();return true;},clock);
      if(!taken)return;registered=false;if(!await current())throw Error('任务已变化');admitted=true;return action();
     });if(admitted)return result;}
     if(wait&&i+1<attempts)await sleep(delay);
    }
    throw Error('全局网络任务繁忙，请手动继续');
   }finally{if(registered)try{await mutate(storage,locks,entries=>{const i=entries.findIndex(t=>t.id===ticket&&t.owner===owner&&t.createdAt===ticketCreatedAt);if(i>=0)entries.splice(i,1);},clock);}catch(e){console.warn('网络等待凭证清理未确认；会按有效期过期',e);}}
  });
 }
 const api={KEY,LOCK,SLOTS,TTL,LIMIT,validate,reconcile,run};if(typeof module==='object')module.exports=api;else root.JingSouNetworkAdmission=api;
})(globalThis);
