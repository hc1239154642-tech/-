/* M07.4B isolated IndexedDB prototype. Not loaded by the production hub. */
(function(root){'use strict';
const LIMIT=10000, DB='jingsou-resource-history-v1';
function prepare(id,raw,catalog){
 if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(id))throw Error('Invalid task identity');
 const snapshot=catalog.restore(raw);if(!snapshot)throw Error('Invalid snapshot');
 const items=[];for(const b of snapshot.batches){for(const x of b.items){items.push({...x,taskId:id,ordinal:items.length,siteId:b.siteId,site:b.site});}}
 return {task:{id,query:snapshot.query,createdAt:snapshot.createdAt,count:items.length,snapshot},items};
}
function capacity(existing,additional){if(!Number.isSafeInteger(existing)||existing<0||!Number.isSafeInteger(additional)||additional<1||existing+additional>LIMIT)throw Error('History capacity exceeded');return existing+additional;}
function open(factory){return new Promise((resolve,reject)=>{let r;try{r=factory.open(DB,2);}catch(e){reject(e);return;}let blocked=false;r.onblocked=()=>{blocked=true;reject(Error('History database upgrade blocked'));};r.onerror=()=>reject(r.error);r.onupgradeneeded=()=>{const db=r.result;if(!db.objectStoreNames.contains('tasks')){const t=db.createObjectStore('tasks',{keyPath:'id'});t.createIndex('byQuery','query');t.createIndex('byDate','createdAt');}if(!db.objectStoreNames.contains('items')){const i=db.createObjectStore('items',{keyPath:['taskId','ordinal']});i.createIndex('byTask','taskId');i.createIndex('byType','type');}if(!db.objectStoreNames.contains('annotations'))db.createObjectStore('annotations',{keyPath:'key'});};r.onsuccess=()=>{const db=r.result;if(blocked){db.close();return;}db.onversionchange=()=>db.close();resolve(db);};});}
// Count and append within the SAME readwrite transaction, preventing competing tabs
// from both consuming the last capacity. add (not put) refuses duplicate task IDs.
function append(db,id,raw,catalog){let data;try{data=prepare(id,raw,catalog);}catch(e){return Promise.reject(e);}return new Promise((resolve,reject)=>{let tx,reason;try{tx=db.transaction(['tasks','items'],'readwrite');}catch(e){reject(e);return;}tx.oncomplete=()=>resolve({id,count:data.items.length});tx.onabort=()=>reject(reason||tx.error||Error('History transaction aborted'));const fail=e=>{reason=e;try{tx.abort();}catch{reject(e);}};const items=tx.objectStore('items'),tasks=tx.objectStore('tasks'),r=items.count();r.onsuccess=()=>{try{capacity(r.result,data.items.length);tasks.add(data.task);for(const row of data.items)items.add(row);}catch(e){fail(e);}};});}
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
 function labels(v){if(!Array.isArray(v)||v.length>50)throw Error('Invalid labels');return [...new Set(v.map(x=>{if(typeof x!=='string'||!x.trim()||x.length>128)throw Error('Invalid label');return x.trim().normalize('NFC');}))];}
 return {key,favorite:raw.favorite,tags:labels(raw.tags),projects:labels(raw.projects)};}
// Compare-and-set in one transaction: stale UI cannot overwrite another tab's annotations.
function storedAnnotation(raw){const a=annotation(raw?.key,raw);const revision=raw.revision??0;if(!Number.isSafeInteger(revision)||revision<0||revision>=Number.MAX_SAFE_INTEGER)throw Error('Invalid annotation revision');return {...a,revision};}
function annotate(db,key,raw,expected){let next;try{next=annotation(key,raw);}catch(e){return Promise.reject(e);}return new Promise((resolve,reject)=>{let tx;try{tx=db.transaction('annotations','readwrite');}catch(e){reject(e);return;}let reason;tx.oncomplete=()=>resolve(next);tx.onabort=()=>reject(reason||tx.error||Error('Annotation aborted'));const s=tx.objectStore('annotations'),r=s.get(key);r.onsuccess=()=>{try{const current=r.result?storedAnnotation(r.result):null;const prior=expected?storedAnnotation(expected):null;if(JSON.stringify(current)!==JSON.stringify(prior))throw Error('Annotation conflict');if(current?.revision>=Number.MAX_SAFE_INTEGER-1)throw Error('Annotation revision exhausted');next={...next,revision:(current?.revision??0)+1};s.put(next);}catch(e){reason=e;tx.abort();}};});}
function filterAnnotations(rows,map,options={}){const norm=v=>String(v??'').normalize('NFC').trim();const tag=norm(options.tag),project=norm(options.project);return rows.filter(r=>{const a=map.get(r.key);return (!options.favorite||a?.favorite===true)&&(!tag||a?.tags.includes(tag))&&(!project||a?.projects.some(p=>p===project||p.startsWith(project+'/')));});}
const api={storedAnnotation,filterAnnotations,search,annotation,annotate,list:db=>read(db,'tasks'),annotations:db=>read(db,'annotations'),LIMIT,prepare,capacity,open,append,task:(db,id)=>read(db,'tasks',null,id),items:(db,id)=>read(db,'items','byTask',id)};if(typeof module==='object')module.exports=api;else root.ResourceHistory=api;
})(globalThis);
