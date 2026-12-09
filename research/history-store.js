/* Independent historical resource database; experimental runtime integration. */
(function(root){'use strict';
const LIMIT=10000, DB='jingsou-resource-history-v1';
function prepare(id,raw,catalog){
 if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(id))throw Error('Invalid task identity');
 if(Array.isArray(raw?.errors)&&Array.from(raw.errors).some(x=>typeof x!=='string'))throw Error('Invalid snapshot errors');
 const snapshot=catalog.restore(raw);if(!snapshot||!equal(snapshot,catalog.restore(snapshot)))throw Error('Invalid snapshot: unstable normalization');
 const items=[];for(const b of snapshot.batches){for(const x of b.items){items.push({...x,taskId:id,ordinal:items.length,siteId:b.siteId,site:b.site});}}
 return {task:{id,query:snapshot.query,createdAt:snapshot.createdAt,count:items.length,snapshot},items};
}
function capacity(existing,additional){if(!Number.isSafeInteger(existing)||existing<0||!Number.isSafeInteger(additional)||additional<1||existing+additional>LIMIT)throw Error('History capacity exceeded');return existing+additional;}
function open(factory){return new Promise((resolve,reject)=>{let r;try{r=factory.open(DB,2);}catch(e){reject(e);return;}let blocked=false;r.onblocked=()=>{blocked=true;reject(Error('History database upgrade blocked'));};r.onerror=()=>reject(r.error);r.onupgradeneeded=()=>{if(blocked){r.transaction.abort();return;}const db=r.result;if(!db.objectStoreNames.contains('tasks')){const t=db.createObjectStore('tasks',{keyPath:'id'});t.createIndex('byQuery','query');t.createIndex('byDate','createdAt');}if(!db.objectStoreNames.contains('items')){const i=db.createObjectStore('items',{keyPath:['taskId','ordinal']});i.createIndex('byTask','taskId');i.createIndex('byType','type');}if(!db.objectStoreNames.contains('annotations'))db.createObjectStore('annotations',{keyPath:'key'});};r.onsuccess=()=>{const db=r.result;if(blocked){db.close();return;}db.onversionchange=()=>db.close();resolve(db);};});}
// Count and append within the SAME readwrite transaction, preventing competing tabs
// from both consuming the last capacity. add (not put) refuses duplicate task IDs.
// All mutation preconditions are evaluated inside the same transaction as writes.
function auditedWrite(db,catalog,mutate,validate=audit){return new Promise((resolve,reject)=>{let tx,reason,result;try{tx=db.transaction(['tasks','items','annotations'],'readwrite');}catch(e){reject(e);return;}tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(reason||tx.error||Error('History write aborted'));const fail=e=>{reason=e;try{tx.abort();}catch{reject(e);}};try{const stores=Object.fromEntries(['tasks','items','annotations'].map(n=>[n,tx.objectStore(n)])),data={};let pending=3;for(const [name,store] of Object.entries(stores)){const q=store.getAll(undefined,LIMIT+1);q.onsuccess=()=>{if(reason)return;try{data[name]=q.result;if(--pending===0){const valid=validate(data.tasks,data.items,data.annotations,catalog);result=mutate(stores,valid);}}catch(e){fail(e);}};}}catch(e){fail(e);}});}
function append(db,id,raw,catalog){let data;try{data=prepare(id,raw,catalog);}catch(e){return Promise.reject(e);}return auditedWrite(db,catalog,(stores,valid)=>{capacity(valid.count,data.items.length);if(valid.tasks.some(t=>t.id===id))throw Error('Duplicate history task');stores.tasks.add(data.task);for(const row of data.items)stores.items.add(row);return {id,count:data.items.length};});}
// Idempotent archival: compare existing task content inside the same audited
// transaction. A repeated snapshot is a no-op, never an overwrite.
function archiveSnapshot(db,id,raw,catalog){let data;try{data=prepare(id,raw,catalog);}catch(e){return Promise.reject(e);}return auditedWrite(db,catalog,(stores,valid)=>{const old=valid.tasks.find(t=>t.id===id);if(old){if(!equal(old,data.task))throw Error('History archive identity conflict');return {id,count:data.items.length,duplicate:true};}capacity(valid.count,data.items.length);stores.tasks.add(data.task);for(const row of data.items)stores.items.add(row);return {id,count:data.items.length,duplicate:false};});}

// Explicit selected task removal: compare the complete audited snapshot in
// the write transaction, preserve annotations and all other primary rows.
function planTaskRemoval(valid,expected,catalog){
 if(!Array.isArray(expected)||!expected.length||expected.length>LIMIT||!Array.isArray(valid?.tasks)||!Array.isArray(valid?.annotations))throw Error('Invalid history removal selection');
 const actual=new Map(valid.tasks.map(t=>[t.id,t])),ids=new Set();
 for(const row of Array.from(expected)){
  if(!row||typeof row.id!=='string'||ids.has(row.id)||!equal(actual.get(row.id),row))throw Error('History removal task missing or changed');
  ids.add(row.id);
 }
 const kept=valid.tasks.filter(t=>!ids.has(t.id)),removed=valid.tasks.filter(t=>ids.has(t.id)),known=new Set();
 for(const t of kept)for(const row of catalog.aggregate(t.snapshot.batches))known.add(row.key);
 if(valid.annotations.some(a=>!known.has(a.key)))throw Error('History removal would orphan annotations; preserve annotated resources');
 const keys=[];for(const t of removed)for(const row of prepare(t.id,t.snapshot,catalog).items)keys.push([row.taskId,row.ordinal]);
 return {ids:[...ids],keys,tasks:kept.length,count:valid.count-keys.length,removedTasks:removed.length,removedItems:keys.length};
}
function removeTasks(db,expected,catalog){
 return auditedWrite(db,catalog,(stores,valid)=>{
  const plan=planTaskRemoval(valid,expected,catalog);
  for(const key of plan.keys)stores.items.delete(key);
  for(const id of plan.ids)stores.tasks.delete(id);
  return {removedTasks:plan.removedTasks,removedItems:plan.removedItems,tasks:plan.tasks,count:plan.count};
 });
}
function read(db,store,index,key){return new Promise((resolve,reject)=>{let tx;try{tx=db.transaction(store,'readonly');}catch(e){reject(e);return;}let result;tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(tx.error||Error('History read aborted'));try{const s=tx.objectStore(store),q=index?s.index(index).getAll(key):key===undefined?s.getAll():s.get(key);q.onsuccess=()=>{result=q.result;};}catch(e){try{tx.abort();}catch{}reject(e);}});}
// History queries preserve task provenance even when catalog identity merges sources.
function search(tasks,options,catalog){
 if(!Array.isArray(tasks)||tasks.length>LIMIT)throw Error('Invalid history task list');
 const {query='',type='all',taskId=null}=options||{};
 if(typeof query!=='string'||query.length>512||!['all',...catalog.types].includes(type))throw Error('Invalid history query');
 const groups=new Map(),seen=new Set();let total=0;
 for(const t of tasks){if(!t||seen.has(t.id))throw Error('Duplicate or invalid history task');seen.add(t.id);const p=prepare(t.id,t.snapshot,catalog);total=capacity(total,p.items.length);if(t.query!==p.task.query||t.createdAt!==p.task.createdAt||t.count!==p.task.count)throw Error("History task metadata mismatch");if(taskId!==null&&t.id!==taskId)continue;
 for(const row of catalog.aggregate(p.task.snapshot.batches)){let g=groups.get(row.key);if(!g){g={...row,sources:[],occurrences:[]};groups.set(row.key,g);}g.occurrences.push({taskId:t.id,query:p.task.query,createdAt:p.task.createdAt});for(const source of row.sources)g.sources.push({...source,taskId:t.id});}}
 return catalog.filter([...groups.values()],type,query);
}
function annotation(key,raw){if(typeof key!=='string'||!key||key.length>8300||!raw||typeof raw.favorite!=='boolean')throw Error('Invalid annotation');
 function labels(v){if(!Array.isArray(v)||v.length>50)throw Error('Invalid labels');return [...new Set(Array.from(v,x=>{if(typeof x!=='string'||!x.trim()||x.length>128)throw Error('Invalid label');const normalized=x.trim().normalize('NFC');if(normalized.length>128)throw Error('Invalid normalized label');return normalized;}))];}
 return {key,favorite:raw.favorite,tags:labels(raw.tags),projects:labels(raw.projects)};}
// Compare-and-set in one transaction: stale UI cannot overwrite another tab's annotations.
function storedAnnotation(raw){const a=annotation(raw?.key,raw);const revision=raw.revision===undefined?0:raw.revision;if(!Number.isSafeInteger(revision)||revision<0||revision>=Number.MAX_SAFE_INTEGER)throw Error('Invalid annotation revision');return {...a,revision};}
function annotate(db,key,raw,expected,catalog){let next,prior;try{next=annotation(key,raw);prior=expected===null?null:storedAnnotation(expected);}catch(e){return Promise.reject(e);}return auditedWrite(db,catalog,(stores,valid)=>{if(!valid.tasks.some(t=>catalog.aggregate(t.snapshot.batches).some(r=>r.key===key)))throw Error('Orphan annotation');const current=valid.annotations.find(a=>a.key===key)??null;if(!equal(current,prior))throw Error('Annotation conflict');if(current?.revision>=Number.MAX_SAFE_INTEGER-1)throw Error('Annotation revision exhausted');next={...next,revision:(current?.revision??0)+1};stores.annotations.put(next);return next;});}
// Explicit key/expected pairs bind a batch edit to the previewed revisions.
// All changes commit together, including the creation of new annotations.
function batchAnnotations(db,entries,patch,catalog){
 let list,change;try{
 if(!Array.isArray(entries)||!entries.length||entries.length>100||!patch||typeof patch!=='object')throw Error('Invalid batch annotation');
 const allowed=['favorite','addTags','removeTags','addProjects','removeProjects'];
 if(!Object.keys(patch).length||Object.keys(patch).some(k=>!allowed.includes(k)))throw Error('Invalid batch patch');
 if(Object.hasOwn(patch,'favorite')&&typeof patch.favorite!=='boolean')throw Error('Invalid batch favorite');
 const normalize=(v)=>annotation('batch',{favorite:false,tags:v,projects:[]}).tags;
 change={...patch};for(const k of allowed.slice(1))if(Object.hasOwn(patch,k))change[k]=normalize(patch[k]);
 for(const [a,b] of [['addTags','removeTags'],['addProjects','removeProjects']])if((change[a]||[]).some(v=>(change[b]||[]).includes(v)))throw Error('Contradictory batch patch');
 const seen=new Set();list=Array.from(entries,e=>{const key=e?.key;annotation(key,{favorite:false,tags:[],projects:[]});if(seen.has(key))throw Error('Duplicate batch key');seen.add(key);if(!Object.hasOwn(e,'expected'))throw Error('Missing batch revision');const expected=e.expected===null?null:storedAnnotation(e.expected);if(expected&&expected.key!==key)throw Error('Batch key mismatch');return {key,expected};});
 }catch(e){return Promise.reject(e);}
 return auditedWrite(db,catalog,(stores,valid)=>{
 const known=new Set();for(const t of valid.tasks)for(const r of catalog.aggregate(t.snapshot.batches))known.add(r.key);
 const existing=new Map(valid.annotations.map(a=>[a.key,a])),next=[];
 const merge=(old,add,remove)=>[...new Set([...old,...(add||[])])].filter(v=>!(remove||[]).includes(v));
 for(const {key,expected} of list){if(!known.has(key))throw Error('Orphan batch annotation');const current=existing.get(key)??null;if(!equal(current,expected))throw Error('Batch annotation conflict');const old=current||{favorite:false,tags:[],projects:[]};const updated=annotation(key,{favorite:change.favorite??old.favorite,tags:merge(old.tags,change.addTags,change.removeTags),projects:merge(old.projects,change.addProjects,change.removeProjects)});if(equal(updated,{key,favorite:old.favorite,tags:old.tags,projects:old.projects}))continue;if(old.revision>=Number.MAX_SAFE_INTEGER-1)throw Error('Annotation revision exhausted');next.push({...updated,revision:(old.revision??0)+1});}
 for(const row of next)stores.annotations.put(row);return {count:next.length,annotations:next};
 });
}
function filterAnnotations(rows,map,options={}){const norm=v=>String(v??'').normalize('NFC').trim();const tag=norm(options.tag),project=typeof options.projectExact==='string'?options.projectExact:norm(options.project);return rows.filter(r=>{const a=map.get(r.key);return (!options.favorite||a?.favorite===true)&&(!tag||a?.tags.includes(tag))&&(!project||a?.projects.some(p=>p===project||p.startsWith(project+'/')));});}
// Read-only project navigation derived from annotations. Preserve exact stored paths;
// parent counts are unique resources (not the sum of child counts).
function projectTree(values){
 if(!Array.isArray(values)||values.length>LIMIT)throw Error('Invalid project annotations');
 const root=new Map(),seen=new Set();
 for(const raw of values){const a=storedAnnotation(raw);if(seen.has(a.key))throw Error('Duplicate annotation');seen.add(a.key);
  for(const path of a.projects){let level=root,prefix='';const parts=path.split('/');for(let i=0;i<parts.length;i++){const part=parts[i];prefix=i?prefix+'/'+part:part;let node=level.get(part);if(!node){node={name:part||'（空层级）',path:prefix,keys:new Set(),children:new Map()};level.set(part,node);}node.keys.add(a.key);level=node.children;}}
 }
 const finish=map=>Array.from(map.values(),n=>({name:n.name,path:n.path,count:n.keys.size,children:finish(n.children)}));return finish(root);
}
// Project moves operate on exact stored paths, including descendants. Preview is
// read-only; commit recomputes it inside the audited write transaction.
function planProjectMove(values,source,destination){
 if(!Array.isArray(values)||values.length>LIMIT||typeof source!=='string'||!source||source.length>128||typeof destination!=='string')throw Error('Invalid project move');
 const target=destination.trim().normalize('NFC');
 if(!target||target.length>128||target.split('/').some(p=>!p||p!==p.trim()||p==='.'||p==='..')||target===source||target.startsWith(source+'/'))throw Error('Invalid project destination');
 const within=(p,base)=>p===base||p.startsWith(base+'/');
 const seen=new Set(),before=[],after=[];
 for(const raw of values){const a=storedAnnotation(raw);if(seen.has(a.key))throw Error('Duplicate annotation');seen.add(a.key);
  if(a.projects.some(p=>within(p,target)))throw Error('Destination already exists');
  if(!a.projects.some(p=>within(p,source)))continue;
  if(a.revision>=Number.MAX_SAFE_INTEGER-1)throw Error('Annotation revision exhausted');
  const paths=a.projects.map(p=>within(p,source)?target+p.slice(source.length):p);
  const next=annotation(a.key,{...a,projects:paths});if(next.projects.length!==a.projects.length||!paths.every((p,i)=>p===next.projects[i]))throw Error('Project move changes path identity');
  before.push(a);after.push({...next,revision:a.revision+1});
 }
 if(!before.length)throw Error('Project source does not exist');
 const byKey=(a,b)=>a.key<b.key?-1:a.key>b.key?1:0;
 return {source,destination:target,before:before.sort(byKey),after:after.sort(byKey)};
}
function moveProject(db,plan,catalog){try{plan=structuredClone(plan);}catch(e){return Promise.reject(e);}return auditedWrite(db,catalog,(stores,valid)=>{
 const actual=planProjectMove(valid.annotations,plan?.source,plan?.destination);
 if(!equal(actual,plan))throw Error('Project move conflict; refresh preview');
 for(const a of actual.after)stores.annotations.put(a);
 return {count:actual.after.length,destination:actual.destination};
});}
// The tasks store is authoritative. Check the redundant item index and annotations
// in one consistent snapshot before exporting or exposing audited data.
// Compare the structured-clone data directly; JSON stringification conflates
// NaN/null and silently discards undefined properties.
function equal(a,b){if(Object.is(a,b))return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b)||Object.getPrototypeOf(a)!==Object.getPrototypeOf(b))return false;const ak=Object.keys(a),bk=Object.keys(b);return ak.length===bk.length&&(!Array.isArray(a)||a.length===b.length)&&ak.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));}
function audit(tasks,items,annotations,catalog){
 if(!Array.isArray(tasks)||!Array.isArray(items)||!Array.isArray(annotations)||tasks.length>LIMIT||items.length>LIMIT||annotations.length>LIMIT)throw Error('History audit capacity or data invalid');
 const expected=new Map(),known=new Set(),taskIds=new Set(),normalized=[];let total=0;
 for(const t of tasks){if(!t||taskIds.has(t.id))throw Error('Duplicate history task');taskIds.add(t.id);const p=prepare(t.id,t.snapshot,catalog);if(!equal(t,p.task))throw Error('History task metadata or snapshot mismatch');total=capacity(total,p.items.length);normalized.push(p.task);for(const item of p.items)expected.set(JSON.stringify([item.taskId,item.ordinal]),item);for(const row of catalog.aggregate(p.task.snapshot.batches))known.add(row.key);}
 for(const item of items){if(!item)throw Error('Invalid history item');const key=JSON.stringify([item.taskId,item.ordinal]);if(!expected.has(key)||!equal(item,expected.get(key)))throw Error('History item index mismatch');expected.delete(key);}
 if(expected.size)throw Error('History item index incomplete');
 const seen=new Set(),valid=[];for(const a of annotations){const x=storedAnnotation(a);const original={...a,revision:a.revision===undefined?0:a.revision};if(!equal(original,x))throw Error('Noncanonical stored annotation');if(!known.has(x.key)||seen.has(x.key))throw Error('Orphan or duplicate annotation');seen.add(x.key);valid.push(x);}
 return {tasks:normalized,annotations:valid,count:total};
}
// Repair only provably reconstructible derived rows. Never delete, overwrite
// conflicting values, normalize primary snapshots or discard annotations.
function planDerivedRepair(tasks,items,annotations,catalog){
 if(!Array.isArray(tasks)||!Array.isArray(items)||!Array.isArray(annotations)||tasks.length>LIMIT||items.length>LIMIT||annotations.length>LIMIT)throw Error('History repair capacity or data invalid');
 const expected=[],byKey=new Map();let total=0;
 for(const t of tasks){const p=prepare(t?.id,t?.snapshot,catalog);total=capacity(total,p.items.length);for(const item of p.items){expected.push(item);byKey.set(JSON.stringify([item.taskId,item.ordinal]),item);}}
 // Strict audit of primary data and annotations against the authoritative index.
 audit(tasks,expected,annotations,catalog);
 const seen=new Set(),complete=[];
 for(const item of items){if(!item||Object.getPrototypeOf(item)!==Object.prototype)throw Error('History repair invalid item');const key=JSON.stringify([item.taskId,item.ordinal]),target=byKey.get(key);if(!target||seen.has(key))throw Error('History repair orphan or duplicate item');seen.add(key);
  if(equal(item,target))continue;
  if(!Object.keys(item).every(k=>Object.hasOwn(target,k)&&equal(item[k],target[k])))throw Error('History repair conflicting item; original retained');
  complete.push(target);
 }
 const missing=expected.filter(item=>!seen.has(JSON.stringify([item.taskId,item.ordinal])));
 return {missing,complete};
}
async function repairDerived(db,catalog){
 const result=await auditedWrite(db,catalog,(stores,plan)=>{for(const item of plan.missing)stores.items.add(item);for(const item of plan.complete)stores.items.put(item);return {added:plan.missing.length,completed:plan.complete.length};},planDerivedRepair);
 try{const data=await auditedRead(db,catalog);return {...result,data};}catch(e){throw Error('History repair commit/readback not confirmed: '+e.message);}
}
function repairableIndexError(e){return e?.message==='History item index incomplete'||e?.message==='History item index mismatch';}
async function recoverRead(db,catalog){try{return {data:await auditedRead(db,catalog),added:0,completed:0};}catch(e){if(!repairableIndexError(e))throw e;return repairDerived(db,catalog);}}
function backup(data,catalog){if(!data||data.format!=='jingsou-history'||data.version!==1||!Array.isArray(data.tasks)||data.tasks.length>LIMIT)throw Error('Invalid history backup');const items=[];for(const t of data.tasks){const p=prepare(t?.id,t?.snapshot,catalog);capacity(items.length,p.items.length);items.push(...p.items);}return audit(data.tasks,items,data.annotations,catalog);}
function auditedRead(db,catalog){return new Promise((resolve,reject)=>{let tx,reason;const result={};try{tx=db.transaction(['tasks','items','annotations'],'readonly');for(const name of ['tasks','items','annotations']){const q=tx.objectStore(name).getAll(undefined,LIMIT+1);q.onsuccess=()=>{result[name]=q.result;};}}catch(e){try{tx?.abort();}catch{}reject(e);return;}tx.onabort=()=>reject(tx.error||Error('History audit read aborted'));tx.oncomplete=()=>{try{resolve(audit(result.tasks,result.items,result.annotations,catalog));}catch(e){reject(e);}};});}
function exportBackup(data,catalog){const raw={format:'jingsou-history',version:1,tasks:data.tasks,annotations:data.annotations};const a=backup(raw,catalog);return {...raw,tasks:a.tasks,annotations:a.annotations};}
// Recovery is deliberately empty-target only. All three stores participate in
// one transaction; a collision or any write failure aborts the entire restore.
function restoreEmpty(db,raw,catalog){let data,items=[];try{data=backup(raw,catalog);for(const t of data.tasks)items.push(...prepare(t.id,t.snapshot,catalog).items);}catch(e){return Promise.reject(e);}return new Promise((resolve,reject)=>{let tx,reason;try{tx=db.transaction(['tasks','items','annotations'],'readwrite');}catch(e){reject(e);return;}tx.onabort=()=>reject(reason||tx.error||Error('History restore aborted'));tx.oncomplete=()=>resolve({tasks:data.tasks.length,count:data.count,annotations:data.annotations.length});const names=['tasks','items','annotations'],stores=names.map(n=>tx.objectStore(n));let remaining=3;const fail=e=>{reason=e;try{tx.abort();}catch{reject(e);}};try{for(const store of stores){const q=store.count();q.onsuccess=()=>{if(reason)return;try{if(q.result!==0)throw Error('History restore requires an empty database');if(--remaining===0){for(const t of data.tasks)stores[0].add(t);for(const i of items)stores[1].add(i);for(const a of data.annotations)stores[2].add(a);}}catch(e){fail(e);}};}}catch(e){fail(e);}});}
const api={DB,LIMIT,planTaskRemoval,removeTasks,repairDerived,planDerivedRepair,recoverRead,repairableIndexError,archiveSnapshot,batchAnnotations,planProjectMove,moveProject,projectTree,audit,backup,auditedRead,exportBackup,restoreEmpty,storedAnnotation,filterAnnotations,search,annotation,annotate,list:db=>read(db,'tasks'),annotations:db=>read(db,'annotations'),prepare,capacity,open,append,task:(db,id)=>read(db,'tasks',null,id),items:(db,id)=>read(db,'items','byTask',id)};if(typeof module==='object')module.exports=api;else root.ResourceHistory=api;
})(globalThis);
