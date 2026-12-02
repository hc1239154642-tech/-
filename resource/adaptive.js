/* Local, review-only adaptive rule history. No executable remote rules. */
(function(root){'use strict';
const MAX=500,KEY='resourceAdaptiveV1',LIMIT=16*1024*1024,FORMAT='jingsou-adaptive-evidence';
function origin(url){const u=new URL(url);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('无效网站');return u.origin;}
function fingerprint(raw){const r=raw||{};const tags=String(r.card||'').match(/^[a-z][a-z0-9-]*/i);return {tag:tags?tags[0].toLowerCase():'unknown',title:String(r.title||'').split(/[.#\s:[>]/)[0].toLowerCase(),cover:!!r.cover};}
function signature(r){if(r===null||typeof r!=='object')return JSON.stringify(r);if(Array.isArray(r))return '['+r.map(signature).join(',')+']';return '{'+Object.keys(r).sort().map(k=>JSON.stringify(k)+':'+signature(r[k])).join(',')+'}';}
function normalizedRule(raw){const r=root.ResourceCollector?root.ResourceCollector.rule(raw):require('./collector.js').rule(raw);return r;}
// Declarative, user-entered taxonomy. No URL subscription, script or raw search query.
function terms(raw){if(!Array.isArray(raw)||raw.length>12)throw Error('词条最多12个');const out=[];for(const item of raw){if(typeof item!=='string')throw Error('词条无效');const t=item.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();if(!t||t.length>48||!/^\p{L}[\p{L}\p{N} _.-]*$/u.test(t))throw Error('词条仅支持文字、数字、空格、点、横线及下划线');if(!out.includes(t))out.push(t);}return out.sort();}
// Optional live-page observation, collected only on explicit user action.
// Store counts, never titles, page URLs, image data or query strings.
function cleanObservation(raw){
 const count=x=>Number.isSafeInteger(x)&&x>=0&&x<=200,selector=x=>typeof x==='string'&&!!x.trim()&&x.length<=512;
 if(!raw||Object.keys(raw).some(k=>!['at','covered','reason','rows','unique','controls','upload'].includes(k))||!Number.isSafeInteger(raw.at)||raw.at<0||raw.at>8640000000000000||![raw.rows,raw.unique,raw.covered].every(count)||raw.unique>raw.rows||raw.covered>raw.rows||!['reviewed','wrong-results','missing-results','wrong-field','duplicate-results','other'].includes(raw.reason))throw Error('网页观察记录无效');
 const out={at:raw.at,rows:raw.rows,unique:raw.unique,covered:raw.covered,reason:raw.reason};
 if(raw.controls!==undefined){if(!Array.isArray(raw.controls)||raw.controls.length>3||new Set(raw.controls.map(x=>x?.kind)).size!==raw.controls.length||raw.controls.some(x=>!x||Object.keys(x).sort().join(',')!=='kind,selector,verified'||!['upload','pagination','scroll'].includes(x.kind)||!selector(x.selector)||typeof x.verified!=='boolean'))throw Error('操作控件观察无效');out.controls=raw.controls.map(x=>({...x}));}
 if(raw.upload!==undefined){const u=raw.upload;if(!u||Object.keys(u).sort().join(',')!=='added,baseline,selector,status'||!selector(u.selector)||!count(u.baseline)||!['input-dispatched','new-results-observed','no-new-results'].includes(u.status)||!(u.status==='input-dispatched'?u.added===null:count(u.added)&&(u.status==='new-results-observed'?u.added>0:u.added===0))||!out.controls?.some(x=>x.kind==='upload'&&x.selector===u.selector))throw Error('上传观察无效');out.upload={...u};}
 return out;
}
function cleanEntry(e){if(!e||typeof e.id!=='string'||!/^r[1-9]\d*$/.test(e.id)||!['accepted','rejected','corrected'].includes(e.decision)||!Number.isSafeInteger(e.rev)||e.rev<1)throw Error('经验记录无效');const site=origin(e.site);if(site.length>512||site!==e.site)throw Error('网站身份无效');const candidate=normalizedRule(e.candidate),rule=normalizedRule(e.rule);if(e.decision!=='corrected'&&signature(candidate)!==signature(rule))throw Error('判定与规则不一致');if(e.decision==='corrected'&&signature(candidate)===signature(rule))throw Error('修正前后相同');if(e.observation!==undefined&&e.decision!=='rejected'&&cleanObservation(e.observation).unique<2)throw Error('正面网页样本不足两条');return {id:e.id,site,rev:e.rev,decision:e.decision,candidate,rule,...(e.terms===undefined?{}:{terms:terms(e.terms)}),...(e.observation===undefined?{}:{observation:cleanObservation(e.observation)})};}
function validate(db){if(!db||db.version!==1||!Array.isArray(db.entries)||db.entries.length>MAX)throw Error('经验库损坏');const entries=Array.from(db.entries,cleanEntry);for(let i=0;i<entries.length;i++)if(entries[i].rev!==i+1||entries[i].id!=='r'+(i+1))throw Error('经验版本不连续');return {version:1,entries};}
function append(db,{site,candidate,rule,decision,terms:labels,observation}){const normalizedLabels=labels===undefined?[]:terms(labels);const next=validate(db);if(next.entries.length>=MAX)throw Error('经验库已满，请先备份；不自动删除历史');const rev=next.entries.length+1;next.entries.push(cleanEntry({id:'r'+rev,rev,site:origin(site),candidate,rule,decision,...(normalizedLabels.length?{terms:normalizedLabels}:{}),...(observation===undefined?{}:{observation})}));return next;}
function similarity(a,b){const x=fingerprint(a),y=fingerprint(b);return (x.tag===y.tag&&x.tag!=='unknown'?4:0)+(x.title&&x.title===y.title?2:0)+(x.cover===y.cover?1:0);}
// A coarse structural match is only a ranking hint, never authorization.
function transferable(a,b){return !a.scopedRoot&&!b.scopedRoot&&!a.scrollPlan&&!b.scrollPlan&&!a.publisherImageLimit&&!b.publisherImageLimit&&!a.searchReceipt&&!b.searchReceipt&&similarity(a,b)>=7&&a.title===b.title&&a.link===b.link&&a.cover===b.cover&&(a.type||'other')===(b.type||'other')&&signature(a.metadata||{})===signature(b.metadata||{})&&signature(a.pagination||null)===signature(b.pagination||null)&&!a.scrollSelector&&!b.scrollSelector&&(a.identifier||'')===(b.identifier||'')&&(a.exclude||'')===(b.exclude||'');}
// The extractor treats omitted type as "other". Keep stored formats unchanged,
// but resolve ranking, recall and deployment against the same effective identity.
function effectiveRuleKey(raw){const r=normalizedRule(raw);return signature({...r,type:r.type||'other'});}
function evidenceKey(site,r){return signature([site,effectiveRuleKey(r)]);}
function evidence(entries){const latest=new Map();for(const e of entries){const set=(rule,positive)=>latest.set(evidenceKey(e.site,rule),{entry:e,site:e.site,rule,positive,rev:e.rev});set(e.candidate,e.decision==='accepted');if(e.decision==='corrected'&&effectiveRuleKey(e.candidate)!==effectiveRuleKey(e.rule))set(e.rule,true);}return latest;}
function rank(db,url,candidates){const site=origin(url),entries=readDb(db).entries;if(!Array.isArray(candidates)||candidates.length>8)throw Error('候选数量无效');const latest=evidence(entries);return candidates.map((c,index)=>{const rule=normalizedRule(c.rule),exact=latest.get(evidenceKey(site,rule));const local=exact?.positive?20:0,negative=exact&&!exact.positive?20:0;const donors=new Set(),opposed=new Set();for(const e of latest.values())if(e.site!==site&&transferable(rule,e.rule)){const direct=latest.get(evidenceKey(e.site,rule));if(direct&&direct!==e)continue;(e.positive?donors:opposed).add(e.site);}for(const donor of opposed)donors.delete(donor);const transfer=negative?0:Math.min(5,donors.size);return {...c,rule,index,score:local+transfer-negative,local,transfer,negative,conflictingSites:opposed.size};}).sort((a,b)=>b.score-a.score||a.index-b.index);}
function rejectedForDeployment(db,url,raw){const latest=evidence(readDb(db).entries).get(evidenceKey(origin(url),raw));return !!latest&&!latest.positive;}
async function record(storage,locks,input){if(!locks||typeof locks.request!=='function')throw Error('经验库锁不可用');return locks.request(KEY,async()=>{const current=(await storage.get(KEY))[KEY];const base=readDb(current);const next=append(base,input);await storage.set({[KEY]:next});const actual=readDb((await storage.get(KEY))[KEY]);if(signature(actual)!==signature(next))throw Error('经验库写入回读不一致');return actual;});}
// Final deployment must consume the same negative evidence as ranking.
async function withCandidateReview(storage,locks,url,rule,commit){
 if(!locks?.request||typeof commit!=="function")throw Error('经验核验锁不可用');
 return locks.request(KEY,async()=>{
  const current=(await storage.get(KEY))[KEY];
  if(rejectedForDeployment(current,url,rule))throw Error('当前规则存在本站人工反例，拒绝登记');
  return commit();
 });
}
function readDb(raw){if(raw===undefined)return {version:1,entries:[]};const db=validate(raw);if(signature(raw)!==signature(db))throw Error('经验库含未知字段或非规范记录，拒绝覆盖');return db;}
function stats(raw){const db=readDb(raw),counts={accepted:0,rejected:0,corrected:0};for(const e of db.entries)counts[e.decision]++;return {total:db.entries.length,sites:new Set(db.entries.map(e=>e.site)).size,...counts,remaining:MAX-db.entries.length};}
function termIndex(raw){const db=readDb(raw),index=new Map();for(const e of db.entries)for(const t of e.terms||[]){if(!index.has(t))index.set(t,{term:t,accepted:0,rejected:0,corrected:0,entries:[]});const row=index.get(t);row[e.decision]++;row.entries.push({id:e.id,site:e.site,decision:e.decision});}return [...index.values()].sort((a,b)=>b.entries.length-a.entries.length||a.term.localeCompare(b.term));}
// Latest exact decision wins even if a later rejection has no term labels.
// Reuse is same-origin only; terms are retrieval hints, never rule authorization.
function recall(raw,url,labels=[]){const site=origin(url),wanted=terms(labels),db=readDb(raw),latest=evidence(db.entries);return [...latest.values()].filter(x=>x.site===site&&x.positive&&wanted.every(t=>(x.entry.terms||[]).includes(t))).sort((a,b)=>b.entry.rev-a.entry.rev).slice(0,8).map(x=>({id:x.entry.id,site,rule:x.rule,terms:x.entry.terms||[],decision:x.entry.decision}));}
// Cross-site retrieval is explicitly opt-in and restricted to selector drafts.
// A target rejection (even without tags) vetoes the exact migrated selectors.
function transferDrafts(raw,url,labels){const target=origin(url),wanted=terms(labels),db=readDb(raw);if(!wanted.length)return [];
 const latest=evidence(db.entries);
 const portable=rule=>{const {pagination,scrollSelector,...fields}=rule;return normalizedRule(fields);}, groups=new Map(),blocked=new Set();
 for(const v of latest.values()){if(v.rule.scopedRoot||v.rule.scrollPlan||v.rule.publisherImageLimit||v.rule.searchReceipt)continue;const rule=portable(v.rule),key=effectiveRuleKey(rule);if(!v.positive){if(v.entry.site===target)blocked.add(key);else{const group=groups.get(key)||{rule,positive:new Map(),negative:new Set()};group.negative.add(v.entry.site);groups.set(key,group);}continue;}if(v.entry.site===target||!wanted.every(t=>(v.entry.terms||[]).includes(t)))continue;
  const group=groups.get(key)||{rule,positive:new Map(),negative:new Set()};const previous=group.positive.get(v.entry.site);if(!previous||previous.rev<v.entry.rev)group.positive.set(v.entry.site,v.entry);groups.set(key,group);}
 const out=[];for(const [key,g] of groups){if(blocked.has(key))continue;for(const site of g.negative)g.positive.delete(site);if(!g.positive.size)continue;const entries=[...g.positive.values()].sort((a,b)=>b.rev-a.rev);out.push({rule:g.rule,donors:entries.map(e=>({site:e.site,id:e.id,rev:e.rev})),conflicts:g.negative.size,terms:wanted,latest:entries[0].rev});}
 return out.sort((a,b)=>b.donors.length-a.donors.length||a.conflicts-b.conflicts||b.latest-a.latest).slice(0,8);}
// Local versioned exchange of a single, declarative, same-origin draft.
// This is not an executable rule subscription or an authorization to save.
const PACK_FORMAT='jingsou-rule-draft',PACK_LIMIT=32768;
function makeDraftPack(url,raw,labels=[]){const site=origin(url),rule=normalizedRule(raw);return {format:PACK_FORMAT,version:1,site,rule,terms:terms(labels)};}
function parseDraftPack(text,url){if(typeof text!=='string'||new TextEncoder().encode(text).length>PACK_LIMIT)throw Error('规则包超限');const pack=JSON.parse(text);if(!pack||Object.keys(pack).sort().join(',')!=='format,rule,site,terms,version'||pack.format!==PACK_FORMAT||pack.version!==1||pack.site!==origin(url))throw Error('规则包版本或网站不匹配');const next=makeDraftPack(url,pack.rule,pack.terms);if(signature(next)!==signature(pack))throw Error('规则包含未知字段或非规范内容');return next;}
// A single transient handoff slot: no production rules, credentials or query
// history. An unexpired handoff cannot be overwritten or consumed twice.
const HANDOFF_KEY='resourceLearnerHandoffV1',HANDOFF_TTL=30*60*1000;
function readHandoff(raw,token,now=Date.now()){
 if(!raw||Object.keys(raw).sort().join(',')!=='at,pack,token'||!/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(token||'')||raw.token!==token||!Number.isSafeInteger(raw.at)||raw.at>now||now-raw.at>HANDOFF_TTL)throw Error('学习草稿已过期或被新草稿替换');
 return parseDraftPack(JSON.stringify(raw.pack),raw.pack?.site);
}
async function storeHandoff(storage,locks,data,verify){
 if(!storage?.get||!storage?.set||!locks?.request||typeof verify!=='function')throw Error('临时交接不可用');return locks.request(HANDOFF_KEY,async()=>{const now=Date.now();readHandoff(data,data.token,now);const old=(await storage.get(HANDOFF_KEY))[HANDOFF_KEY];if(old!==undefined){if(!Number.isSafeInteger(old?.at)||old.at>now||now-old.at<=HANDOFF_TTL)throw Error('已有未接收草稿或交接状态异常；不会覆盖');}if(await verify()!==true)throw Error('学习目标已变化');readHandoff(data,data.token);await storage.set({[HANDOFF_KEY]:data});const saved=(await storage.get(HANDOFF_KEY))[HANDOFF_KEY];readHandoff(saved,data.token);if(signature(saved)!==signature(data))throw Error('草稿写入未确认');return true;});
}
async function consumeHandoff(storage,locks,token,verify){
 if(!storage?.get||!storage?.remove||!locks?.request||typeof verify!=='function')throw Error('临时交接不可用');return locks.request(HANDOFF_KEY,async()=>{const raw=(await storage.get(HANDOFF_KEY))[HANDOFF_KEY],pack=readHandoff(raw,token);if(await verify(pack)!==true)throw Error('接收目标已变化');readHandoff(raw,token);await storage.remove(HANDOFF_KEY);if((await storage.get(HANDOFF_KEY))[HANDOFF_KEY]!==undefined)throw Error('草稿消费未确认');return pack;});
}
function handoffSites(pack,sites,templates){return sites.filter(s=>{try{return !s.disabled&&origin(s.url)===pack.site&&typeof templates[s.id]==='string'&&templates[s.id].includes('{query}');}catch{return false;}});}

// Multi-site rule bundles contain only declarative same-origin templates and selectors.
const MULTI_LIMIT=262144,MULTI_MAX=20;
function multiPack(rows){if(!Array.isArray(rows)||!rows.length||rows.length>MULTI_MAX)throw Error('规则包站点数量超限');const seen=new Set();const hub=root.ResourceHub||require('./core.js'),collector=root.ResourceCollector||require('./collector.js');const entries=rows.map(row=>{if(!row||typeof row.template!=='string'||typeof row.site!=='string'||row.site!==origin(row.site)||typeof row.rule!=='object')throw Error('规则包站点无效');const site=row.site,template=row.template,rule=normalizedRule(row.rule),url=hub.searchUrl({url:site},template,'jingsou-validation');if(rule.pagination)collector.pageUrls(url,rule,template);const key=signature([site,template]);if(seen.has(key))throw Error('重复站点模板');seen.add(key);return {site,template,rule,terms:terms(row.terms||[])};});return {format:'jingsou-multi-site-rules',version:1,entries};}
// One portable human-assisted workflow contract. Observation is not authorization.
// The only executable projection in v1 is the existing same-origin GET resource collector.
const WORKFLOW_FORMAT='jingsou-site-workflow',WORKFLOW_LIMIT=131072;
const WORKFLOW_STAGES=Object.freeze(['entry','popup','submit','success','collect','pagination','original','recovery']);
// Portable control references are review candidates, never executable selectors.
const WORKFLOW_FEATURES=Object.freeze(['search','results','image','detail','pagination','upload','filter']);
function workflowPath(evidence,terminal){if(!Array.isArray(evidence?.nodes)||evidence.nodes.length>24)throw Error('行为链节点无效');const map=new Map(evidence.nodes.map(n=>[n.id,n])),path=[],seen=new Set();let node=map.get(terminal);if(!node)throw Error('请选择明确的行为链末端节点');while(node){if(seen.has(node.id)||node.from&&!map.has(node.from))throw Error('行为链前序无效');seen.add(node.id);path.unshift(node);node=node.from?map.get(node.from):null;}return path;}
function workflowBindings(raw,path){
 if(!Array.isArray(raw)||raw.length>168)throw Error('行为链控件引用超限');const nodes=new Map(path.map(n=>[n.id,n])),seen=new Set();
 return raw.map(b=>{const node=nodes.get(b?.node),key=JSON.stringify([b?.node,b?.feature]);if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).sort().join(',')!=='feature,node,selector'||!node||node.truncated||node.transitionEvidenceVersion!==1||!WORKFLOW_FEATURES.includes(b.feature)||!node.features.includes(b.feature)||seen.has(key)||typeof b.selector!=='string'||b.selector.length>512||!/^body(?: > [a-z][a-z0-9-]*:nth-of-type\([1-9]\d{0,4}\)){1,16}$/.test(b.selector))throw Error('行为链控件引用无效或不属于当前路径');seen.add(key);return {node:b.node,feature:b.feature,selector:b.selector};});
}
// Human-confirmed before/after observations; neither replay instructions nor proof of success.
function workflowObservations(raw,path,bindings,now=Date.now()){
 const C=root.ResourceCollector||require('./collector.js');
 if(!Array.isArray(raw)||raw.length>23)throw Error('操作观察数量超限');const nodes=new Map(path.map(n=>[n.id,n])),seen=new Set();
 const snapshot=(v,node)=>{const expected=bindings.filter(b=>b.node===node.id).map(({feature,selector})=>({feature,selector}));if(!v||Object.keys(v).sort().join(',')!=='at,node,receipt,refs'||v.node!==node.id||!Number.isSafeInteger(v.at)||v.at<node.at||v.at>now||v.at-node.at>600000||!expected.length||JSON.stringify(v.refs)!==JSON.stringify(expected))throw Error('操作观察节点或控件引用不一致');return {node:v.node,at:v.at,refs:expected,receipt:C.workflowControlReceipt(v.receipt,expected)};};
 return raw.map(v=>{const a=nodes.get(v?.before?.node),b=nodes.get(v?.after?.node);if(!v||Object.keys(v).sort().join(',')!=='after,before,verdict'||!a||!b||b.from!==a.id||a.truncated||b.truncated||a.transitionEvidenceVersion!==1||b.transitionEvidenceVersion!==1||seen.has(b.id)||!['expected','unexpected','uncertain'].includes(v.verdict))throw Error('操作观察必须属于同一有效直接边');const before=snapshot(v.before,a),after=snapshot(v.after,b);if(b.at<before.at||after.at<before.at||after.at-before.at>600000)throw Error('操作观察时间顺序无效');seen.add(b.id);return {before,after,verdict:v.verdict};});
}
function workflowObservationSummary(row){const a=row.before.receipt,b=row.after.receipt;return {modalOpened:!a.modal&&b.modal,modalClosed:a.modal&&!b.modal,busyAppeared:!a.busy&&b.busy,busyCleared:a.busy&&!b.busy,alertPresent:b.alert,resultControlObserved:b.controls.some(x=>x.feature==='results'&&x.state==='structural-match'),verdict:row.verdict};}
function workflowDraft(raw,now=Date.now()){
 const C=root.ResourceCollector||require('./collector.js'),B=root.JingSouBookmarks||require('../bookmark-import.js'),H=root.ResourceHub||require('./core.js');
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).sort().join(',')!==(raw.version>=4?'bindings,evidence,formReplay,format,mode,notes,observations,previousRule,rule,site,template,terminal,version':raw.version===3?'bindings,evidence,format,mode,notes,observations,previousRule,rule,site,template,terminal,version':raw.version===2?'bindings,evidence,format,mode,notes,previousRule,rule,site,template,terminal,version':'evidence,format,mode,notes,previousRule,rule,site,template,terminal,version')||raw.format!==WORKFLOW_FORMAT||![1,2,3,4,5].includes(raw.version)||!['keyword','image'].includes(raw.mode))throw Error('行为链规则格式无效');
 const p=C.readPageChainEvidence(JSON.stringify(raw.evidence),now),site=origin(raw.site);if(site!==raw.site||site!==p.origin)throw Error('行为链规则与观察来源不一致');
 const path=workflowPath(p,raw.terminal),bindings=raw.version>=2?workflowBindings(raw.bindings,path):[],observations=raw.version>=3?workflowObservations(raw.observations,path,bindings,now):[];
 // Never combine disconnected branches to claim a complete workflow.
 if(!raw.notes||typeof raw.notes!=='object'||Array.isArray(raw.notes)||Object.keys(raw.notes).sort().join(',')!==[...WORKFLOW_STAGES].sort().join(',')||WORKFLOW_STAGES.some(k=>typeof raw.notes[k]!=='string'||raw.notes[k].length>400||/[\x00-\x08\x0b-\x1f\x7f]/.test(raw.notes[k])))throw Error('八步人工说明无效');
 const rule=raw.rule===null?null:normalizedRule(raw.rule),previousRule=raw.previousRule===null?null:normalizedRule(raw.previousRule);
 if(rule&&signature(rule)!==signature(raw.rule)||previousRule&&signature(previousRule)!==signature(raw.previousRule)||previousRule&&(!rule||signature(previousRule)===signature(rule)))throw Error('行为链采集规则或旧版本无效');
 let template=raw.template;
 if(template!==null){if(raw.mode!=='keyword'||typeof template!=='string'||template.includes('JINGSOU_WORKFLOW_QUERY')||B.normalizeSearchTemplate(template)!==template)throw Error('仅支持规范同源 HTTPS GET 候选');const u=new URL(template.replace('{query}','JINGSOU_WORKFLOW_QUERY'));if(u.origin!==site||u.pathname.includes('JINGSOU_WORKFLOW_QUERY')||![...u.searchParams.values()].includes('JINGSOU_WORKFLOW_QUERY'))throw Error('行为链模板必须是同源独立查询参数');const url=H.searchUrl({url:site},template,'jingsou-validation');if(rule?.pagination)C.pageUrls(url,rule,template);}
 if(previousRule&&!template)throw Error('规则升级缺少原模板');
 const feature=raw.mode==='keyword'?'search':'upload',transition=raw.mode==='keyword'?'search-submit-observed':'upload-result-observed';
 const clean=n=>n.transitionEvidenceVersion===1&&!n.truncated;
 const submit=path.findIndex((n,i)=>i>0&&clean(n)&&clean(path[i-1])&&n.transition===transition&&path[i-1].features.includes(feature));
 const result=submit<0?-1:path.findIndex((n,i)=>i>=submit&&clean(n)&&n.role==='search'&&n.features.includes('results')&&path.slice(submit+1,i+1).every(x=>clean(x)&&x.transition==='spa-state-observed'&&x.role==='search'));
 const pagination=result<0?-1:path.findIndex((n,i)=>i>result&&clean(n)&&clean(path[i-1])&&n.transition==='pagination-observed'&&n.features.includes('results')&&path.slice(result+1,i+1).every(x=>clean(x)&&x.role==='search'&&['spa-state-observed','pagination-observed'].includes(x.transition)));
 const stages=[
  {id:'entry',state:submit>=0?'observed':'pending'},
  {id:'popup',state:'manual-review'},
  {id:'submit',state:submit>=0?'observed':'pending'},
  {id:'success',state:result>=0?'observed':'pending'},
  {id:'collect',state:result>=0&&rule?'candidate':'pending'},
  {id:'pagination',state:'manual-review'},
  {id:'original',state:'manual-review'},
  {id:'recovery',state:'pause-manual-review'}
 ];
 const reasons=[];if(observations.some(x=>x.verdict!=='expected'))reasons.push('存在异常或未确认的人工操作观察，须修订并重新核验');if(raw.mode!=='keyword')reasons.push('图片上传不能由此规则包自动执行');if(!template)reasons.push('缺少同源 GET 模板');if(!rule)reasons.push('缺少采集规则');if(submit<0||result<0)reasons.push('缺少同一行为链中的提交及结果观察');if(rule?.pagination&&pagination<0)reasons.push('缺少提交后分页观察');
 // V4 GET / V5 POST are explicit candidates, not imported approvals.
 // POST permits only the keyword. GET may include one reviewed numeric page field.
 let formReplay=null;
 if(raw.version>=4){
  const f=raw.formReplay,contractKeys=raw.version===5?['actionUrl','entryUrl','method','node']:['entryUrl','node'];if(f&&Object.hasOwn(f,'disclosure'))contractKeys.push('disclosure');if(!f||Object.keys(f).sort().join(',')!==contractKeys.sort().join(',')||raw.mode!=='keyword'||!template||submit<1||f.node!==path[submit-1].id)throw Error('V4 表单入口必须对应已观察的关键词提交前节点');
  const u=new URL(f.entryUrl),dest=new URL(template.replace('{query}','JINGSOU_WORKFLOW_QUERY'));
  const safePath=x=>!/(?:^|\/)(?:login|logout|signin|signup|register|account|checkout|payment|delete|upload|subscribe)(?:\/|$)/i.test(decodeURIComponent(x.pathname));
  const params=[...dest.searchParams],keyword=params.find(([,value])=>value==='JINGSOU_WORKFLOW_QUERY');
  const page=raw.version===4?rule?.pagination:null;
  const validParams=keyword&&(page?params.length===2&&page.param!==keyword[0]&&/^(0|[1-9]\d{0,5})$/.test(dest.searchParams.get(page.param)||''):params.length===1);
  if(page&&validParams)C.pageUrls(dest.href,rule,template);
  if(u.href!==f.entryUrl||u.origin!==site||u.protocol!=='https:'||u.port||u.username||u.password||u.search||u.hash||!safePath(u)||!safePath(dest)||!validParams||!/^[-A-Za-z0-9_.]{1,64}$/.test(keyword[0])||/(?:password|passwd|token|secret|session|csrf|auth|credential|api[_-]?key|email|phone|user[_-]?id|account|signature)/i.test(keyword[0])||u.href===dest.href)throw Error('V4/V5 仅支持公开同源单字段表单及确定结果地址');
  const binding=bindings.find(b=>b.node===f.node&&b.feature==='search');
  if(!binding||!observations.some(o=>o.before.node===f.node&&o.after.node===path[submit].id&&o.before.receipt.controls.some(c=>c.feature==='search'&&c.state==='structural-match')))throw Error('V4 缺少同一提交边的搜索控件及人工观察');
  const disclosure=f.disclosure;
  if(Object.hasOwn(f,'disclosure')){
   const entry=path[submit-1],before=path[submit-2];
   if(typeof disclosure!=='string'||!disclosure.endsWith(')')||! / > details:nth-of-type\([1-9]\d{0,4}\)$/.test(disclosure)||!binding.selector.startsWith(disclosure+' > ')||entry.transition!=='spa-state-observed'||entry.sameUrlAsPrevious!==true||!before||!observations.some(o=>o.before.node===before.id&&o.after.node===entry.id&&o.verdict==='expected'&&o.before.refs.some(ref=>ref.feature==='search'&&ref.selector===disclosure+' > summary:nth-of-type(1)')&&o.before.receipt.controls.some(c=>c.feature==='search'&&c.state==='structural-match')&&o.after.receipt.controls.some(c=>c.feature==='search'&&c.state==='structural-match')))throw Error('搜索展开需要同页人工确认的展开观察，且搜索控件须位于该 details 内');
   stages.find(stage=>stage.id==='popup').state=reasons.length?'manual-review':'candidate';
  }
  if(raw.version===5){
   const action=new URL(f.actionUrl);
   if(f.method!=='POST'||action.href!==f.actionUrl||action.origin!==site||action.protocol!=='https:'||action.username||action.password||action.port||action.search||action.hash||!safePath(action)||rule?.pagination)throw Error('V5 仅支持同源公开单字段 POST；不支持查询参数、敏感入口或自动数字分页');
   formReplay={entryUrl:u.href,node:f.node,method:'POST',actionUrl:action.href};
  }else formReplay={entryUrl:u.href,node:f.node};
  if(disclosure)formReplay.disclosure=disclosure;
 }
 if(rule?.searchReceipt&&!formReplay)reasons.push('搜索回执须随正式表单行为链部署');
 if(rule?.pagination?.nextSelector&&!formReplay)reasons.push('下一页链接核验须随正式表单行为链部署');
 if(rule?.publisherImageLimit&&!formReplay)reasons.push('来源图片核验须随正式表单行为链部署');
 const paginationReview=reasons.length?null:rule?.pagination?{
  kind:'numeric',pages:rule.pagination.pages,keywords:formReplay?2:1,nextSelector:rule.pagination.nextSelector||null
 }:rule?.scrollPlan?{kind:'scroll',...rule.scrollPlan,keywords:2}:null;
 if(paginationReview)stages.find(stage=>stage.id==='pagination').state='candidate';
 const publisherImageCandidate=!!(rule?.publisherImageLimit&&formReplay&&!reasons.length);
 if(publisherImageCandidate)stages.find(stage=>stage.id==='original').state='candidate';
 const refs=(ids,kinds)=>bindings.filter(b=>ids.includes(b.node)&&kinds.includes(b.feature));
 const entryIds=submit>0?[path[submit-1].id]:[],resultIds=result>=0?[path[result].id]:[],pageIds=pagination>=0?[path[pagination-1].id]:[],detailIds=path.filter(n=>clean(n)&&n.role==='detail').map(n=>n.id);
 const operations=[
 {stage:'entry',action:'locate-control',refs:refs(entryIds,[feature]),execution:'manual-review'},
 {stage:'popup',action:formReplay?.disclosure?'open-native-search-details':'observe-structure-change',nodes:path.filter(n=>clean(n)&&n.transition==='spa-state-observed').map(n=>n.id),execution:formReplay?.disclosure&&!reasons.length?'existing-verifier':'manual-review'},
 {stage:'submit',action:formReplay?(formReplay.method==='POST'?'submit-native-post-form':'submit-native-get-form'):raw.mode==='keyword'?'submit-get-template':'manual-upload',execution:!reasons.length?'existing-verifier':'manual-review'},
 {stage:'success',action:rule?.searchReceipt&&formReplay?'verify-result-samples-and-receipt':'verify-result-samples',refs:refs(resultIds,['results']),execution:!reasons.length?'existing-verifier':'manual-review'},
 {stage:'collect',action:'extract-cards',refs:refs(resultIds,['results','image','detail']),execution:!reasons.length?'existing-verifier':'manual-review'},
 {stage:'pagination',action:paginationReview?.kind==='scroll'?'bounded-scroll':paginationReview?.nextSelector?'verify-next-link-and-numeric-pages':rule?.pagination?'bounded-numeric-pages':'review-pagination',refs:refs(pageIds,['pagination']),execution:paginationReview?'existing-verifier':'manual-review'},
 {stage:'original',action:publisherImageCandidate?'verify-publisher-image':'review-detail-image',refs:refs(detailIds,['image','detail']),execution:publisherImageCandidate?'existing-verifier':'manual-review'},
 {stage:'recovery',action:'pause-manual-review',execution:'manual-review'}];
 return {pack:{format:WORKFLOW_FORMAT,version:raw.version,site,mode:raw.mode,template,rule,previousRule,evidence:p,terminal:raw.terminal,notes:Object.fromEntries(WORKFLOW_STAGES.map(k=>[k,raw.notes[k]])),...(raw.version>=2?{bindings}:{}),...(raw.version>=3?{observations}:{}),...(formReplay?{formReplay}:{})},stages,operations,paginationReview,observations:observations.map(workflowObservationSummary),reasons,projection:reasons.length?null:formReplay?.method==='POST'?'keyword-post-collection':'keyword-get-collection',liveVerified:false};
}
// Derived, ordered review of the selected path. Never grants replay rights.
function workflowEdgeReview(review){
 const p=review.pack,path=workflowPath(p.evidence,p.terminal),byEnd=new Map((p.observations||[]).map(o=>[o.after.node,o]));
 return path.slice(1).map((node,i)=>{const from=path[i],o=byEnd.get(node.id),eligible=[from,node].every(n=>!n.truncated&&n.transitionEvidenceVersion===1&&(p.bindings||[]).some(b=>b.node===n.id));return {step:i+1,from:from.id,to:node.id,transition:node.transition,state:o?o.verdict:eligible?'unobserved':'needs-controls',signals:o?workflowObservationSummary(o):null};});
}
// Append a new observation without losing the V4/V5 form contract.
// Compile only the observations, not executable commands. A missing or failed
// edge is retained explicitly. The current deploy/compiler contract is unchanged.
function normalizeActionTraceForWorkflow(trace){
 const keys=trace&&Object.keys(trace).sort().join(',');
 const hasSession=keys==='events,sessionId,state,version';
 if(!trace||keys!=='events,state,version'&&!hasSession||trace.version!==1||
    !['stopped','expired','limit','scope-ended','document-revisited','observation-interrupted','context-changed','tab-closed','permission-changed','recovered'].includes(trace.state)||
    !Array.isArray(trace.events)||trace.events.length>64||
    hasSession&&(typeof trace.sessionId!=='string'||!/^session:[a-f0-9-]{36}$/i.test(trace.sessionId)))throw Error('操作记录无效或上下文已丢失');
 const allowed=new Set(['click','link','field','choice','file','submit','submit-trigger','pagination','scroll','unsupported','route','open-trigger','search-control','upload-control','next-control','image-candidate','result-container','result-card','result-title','result-link','result-cover','select-choice','check-choice','modal-opened','modal-closed','busy-started','busy-ended','alert-present','alert-cleared','download-link','result-no-cover']);
 const selectorPattern=new RegExp('^body(?: > [a-z][a-z0-9-]*:nth-of-type\\\\([1-9]\\\\d{0,4}\\\\)){1,16}
 const review=workflowDraft(raw,now),pack=review.pack,path=workflowPath(pack.evidence,pack.terminal),edges=workflowEdgeReview(review),byNode=new Map(path.map(n=>[n.id,n])),stages=Object.fromEntries(WORKFLOW_STAGES.map(k=>[k,[]]));
 for(const edge of edges){const a=byNode.get(edge.from),b=byNode.get(edge.to),o=edge.signals||{},supported=edge.state==='expected';const ref=(node,feature)=>pack.bindings?.find(x=>x.node===node.id&&x.feature===feature)?.selector||null;
  const add=(stage,action,selector=null)=>stages[stage].push({step:edge.step,action,selector,state:supported?'human-observed':edge.state});
  if(['search-submit-observed','upload-result-observed'].includes(edge.transition)){const feature=edge.transition==='search-submit-observed'?'search':'upload';add('entry','locate-'+feature,ref(a,feature));add('submit',edge.transition,ref(a,feature));}
  if(o.modalOpened||o.modalClosed)add('popup',o.modalOpened?'modal-opened':'modal-closed');
  if(o.resultControlObserved&&b.role==='search'){add('success','result-control-observed',ref(b,'results'));add('collect','review-result-structure',ref(b,'results'));}
  if(edge.transition==='pagination-observed')add('pagination','pagination-observed',ref(a,'pagination'));
  if(edge.transition==='detail-opened')add('original','detail-image-candidate',ref(b,'image'));
  if(o.alertPresent||edge.state==='unexpected'||edge.state==='uncertain')add('recovery','pause-and-review');
 }
 const ordered=edges.map(e=>({step:e.step,transition:e.transition,state:e.state,from:e.from,to:e.to}));
 let actions=[];if(trace!==null){
  if(!trace||Object.keys(trace).sort().join(',')!=='events,state,version'||trace.version!==1||!['stopped','expired','limit'].includes(trace.state)||!Array.isArray(trace.events)||trace.events.length>64)throw Error('操作记录无效或上下文已丢失');
  actions=trace.events.map((e,i)=>{if(!e||Object.keys(e).sort().join(',')!=='kind,selector,signals'||!['click','link','field','choice','file','submit','submit-trigger','pagination','scroll','unsupported'].includes(e.kind)||!(e.selector===null&&e.kind==='scroll'||typeof e.selector==='string'&&e.selector.length<=512&&/^body(?: > [a-z][a-z0-9-]*:nth-of-type\([1-9]\d{0,4}\)){1,16}$/.test(e.selector))||!e.signals||Object.keys(e.signals).sort().join(',')!=='alert,busy,modal'||Object.values(e.signals).some(v=>typeof v!=='boolean'))throw Error('操作记录结构无效');const stageHint=({click:'entry-or-popup',link:'navigation-or-detail',field:'submit-field',choice:'submit-field',file:'upload',submit:'submit', 'submit-trigger':'submit',pagination:'pagination',scroll:'pagination-or-browse',unsupported:'unknown'})[e.kind];return {step:i+1,kind:e.kind,stageHint,selector:e.selector,signals:{...e.signals},requiresHumanReview:true};});
 }
 const hints={click:['entry','popup'],link:['original'],field:['submit'],choice:['submit'],file:['submit'],submit:['submit'],'submit-trigger':['submit'],pagination:['pagination'],scroll:['pagination'],unsupported:['recovery']};for(const a of actions)for(const k of hints[a.kind])stages[k].push({step:a.step,action:a.stageHint,selector:a.selector,state:'recorded-candidate'});
 const notes={...pack.notes};for(const k of WORKFLOW_STAGES)if(!notes[k].trim())notes[k]=stages[k].length?stages[k].map(e=>`${e.step}:${e.action}(${e.state})`).join('；').slice(0,400):'尚无对应观察证据，需人工补充与核验';
 return {version:1,site:pack.site,...(sessionId?{sessionId}:{}),ordered,actions,stages,notes,missing:WORKFLOW_STAGES.filter(k=>!stages[k].some(e=>e.state==='human-observed')),liveVerified:false,deployable:false};
}

// Local, bounded same-origin observation. Segments are deliberately not replay
// instructions. Missing/late receipts and document changes remain explicit.
function createActionChain(site,tabId,now=Date.now()){
 if(new URL(site).origin!==site||!site.startsWith('https://')||!Number.isInteger(tabId)||tabId<0)throw Error('连续记录目标无效');
 const sessionId=globalThis.JingSouIdentity?.createId?.('session')||null;
 const deadline=now+120000,segments=[];let active=true,total=0,reason='recording';
 const finish=r=>{active=false;reason=r;};
 const attach=(token,doc,at=Date.now())=>{if(!active||at>=deadline||total>=64||segments.length>=8||!(/^[a-f0-9-]{36}$/i.test(token))||typeof doc!=='string'||!doc)throw Error('连续记录已结束或达到上限');if(segments.some(s=>s.token===token||s.doc===doc))throw Error('重复记录文档');const prev=segments.at(-1);if(prev&&!prev.end)prev.end='navigation-unconfirmed';segments.push({token,doc,events:[],end:null,expected:null});};
 const receive=(m,sender,at=Date.now())=>{if(!active||at>=deadline||m?.type!=='jingsouActionChain'||sender?.tab?.id!==tabId||sender.frameId!==0)return false;let o;try{o=new URL(sender.url).origin;}catch{return false;}if(o!==site)return false;const s=segments.find(x=>x.token===m.token&&x.doc===sender.documentId);if(!s||!Number.isInteger(m.seq)||m.seq<0||m.seq>64)return false;
  if(m.kind==='event'){const e=m.event;if(!e||Object.keys(e).sort().join(',')!=='kind,selector,signals'||!['click','link','field','choice','file','submit','submit-trigger','pagination','scroll','unsupported','route','open-trigger','search-control','upload-control','next-control','image-candidate','result-container','result-card','result-title','result-link','result-cover','select-choice','check-choice','modal-opened','modal-closed','busy-started','busy-ended','alert-present','alert-cleared','download-link','result-no-cover'].includes(e.kind)||!(e.selector===null&&['scroll','route','modal-opened','modal-closed','busy-started','busy-ended','alert-present','alert-cleared','result-no-cover'].includes(e.kind)||typeof e.selector==='string'&&e.selector.length<=512&&/^body(?: > [a-z][a-z0-9-]*:nth-of-type\([1-9]\d{0,4}\)){1,16}$/.test(e.selector))||!e.signals||Object.keys(e.signals).sort().join(',')!=='alert,busy,modal'||Object.values(e.signals).some(v=>typeof v!=='boolean')||m.seq<1||s.events.some(x=>x.seq===m.seq)||total>=64||s.expected!==null&&m.seq>s.expected)return false;const edge={'modal-opened':['modal',true],'modal-closed':['modal',false],'busy-started':['busy',true],'busy-ended':['busy',false],'alert-present':['alert',true],'alert-cleared':['alert',false]}[e.kind];if(edge&&(e.selector!==null||e.signals[edge[0]]!==edge[1])||e.kind==='result-no-cover'&&e.selector!==null)return false;s.events.push({seq:m.seq,event:{kind:e.kind,selector:e.selector,signals:{...e.signals}}});total++;return true;}
  if(!['stopped','expired','limit','context-changed','navigation'].includes(m.kind)||m.event!==null||s.expected!==null||s.events.some(x=>x.seq>m.seq))return false;s.end=m.kind;s.expected=m.seq;return true;
 };
 const result=()=>({version:1,site,state:reason,...(sessionId?{sessionId}:{}),segments:segments.map((s,index)=>{const rows=[...s.events].sort((a,b)=>a.seq-b.seq);return {events:rows.map(r=>({...r.event,...(sessionId?{eventId:globalThis.JingSouIdentity.createActionEventId(sessionId,'document-'+(index+1),r.seq)}:{})})),end:s.end||'unconfirmed',complete:s.expected!==null&&s.expected===rows.length&&rows.every((r,i)=>r.seq===i+1)};}),deployable:false,liveVerified:false});
 return {attach,receive,finish,result,active:()=>active,full:()=>total>=64,deadline,hasDocument:d=>segments.some(s=>s.doc===d)};
}
// Only sanitized observation data survives a restart. Never persist live tokens,
// tab/document identifiers, URLs, input values, or a grant to replay actions.
const ACTION_ARCHIVE_KEY='resourceActionArchivesV1',ACTION_ARCHIVE_TTL=30*86400000;
function validateActionSnapshot(trace){
 const legacy='deployable,liveVerified,segments,site,state,version';
 const withSession='deployable,liveVerified,segments,sessionId,site,state,version';
 const keys=trace&&Object.keys(trace).sort().join(',');
 const hasSession=keys===withSession;
 if(!trace||keys!==legacy&&!hasSession||trace.version!==1||trace.deployable!==false||trace.liveVerified!==false||
    hasSession&&(typeof trace.sessionId!=='string'||!/^session:[a-f0-9-]{36}$/i.test(trace.sessionId))||
    !['recording','stopped','expired','limit','scope-ended','document-revisited','observation-interrupted','context-changed','tab-closed','permission-changed','recovered'].includes(trace.state)||
    !Array.isArray(trace.segments)||trace.segments.length>8)throw Error('记录快照无效');
 const m=createActionChain(trace.site,0,0);let count=0;
 for(const [i,seg] of trace.segments.entries()){
  if(!seg||Object.keys(seg).sort().join(',')!=='complete,end,events'||!Array.isArray(seg.events)||typeof seg.complete!=='boolean'||
     !['stopped','expired','limit','context-changed','navigation','navigation-unconfirmed','unconfirmed'].includes(seg.end)||
     seg.complete&&!['stopped','expired','limit','context-changed','navigation'].includes(seg.end)||(count+=seg.events.length)>64)throw Error('记录分段无效');
  const token='00000000-0000-4000-8000-'+String(i+1).padStart(12,'0'),doc='archive-'+i,
    sender={tab:{id:0},frameId:0,documentId:doc,url:trace.site};
  m.attach(token,doc,1);
  for(const [j,raw] of seg.events.entries()){
   if(!raw||!['kind,selector,signals','eventId,kind,selector,signals'].includes(Object.keys(raw).sort().join(',')))throw Error('记录事件字段无效');
   const event={kind:raw.kind,selector:raw.selector,signals:raw.signals};
   if(hasSession){
    const expected='event:'+JSON.stringify([trace.sessionId,'document-'+(i+1),j+1]);
    if(raw.eventId!==expected)throw Error('记录事件身份不匹配');
   }else if(Object.prototype.hasOwnProperty.call(raw,'eventId'))throw Error('旧记录不得混入未绑定事件身份');
   if(!m.receive({type:'jingsouActionChain',token,kind:'event',seq:j+1,event},sender,2))throw Error('记录事件无效');
  }
 }
 return JSON.parse(JSON.stringify(trace));
}
function actionArchiveRows(raw,now=Date.now()){
 if(raw===undefined)return [];if(!Array.isArray(raw)||raw.length>12)throw Error('学习历史存储损坏');const ids=new Set();return raw.map(row=>{if(!row||Object.keys(row).sort().join(',')!=='at,id,revision,trace'||!/^[a-f0-9-]{36}$/i.test(row.id)||ids.has(row.id)||!Number.isSafeInteger(row.revision)||row.revision<1||!Number.isSafeInteger(row.at)||row.at<0||row.at>now)throw Error('学习历史记录无效');ids.add(row.id);return {...row,trace:validateActionSnapshot(row.trace)};}).filter(row=>now-row.at<=ACTION_ARCHIVE_TTL);
}
async function saveActionArchive(storage,locks,id,trace,expectedRevision=0,clock=Date.now){
 if(!storage||!locks?.request||!/^[a-f0-9-]{36}$/i.test(id)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw Error('学习历史写入上下文无效');const clean=validateActionSnapshot(trace);
 return locks.request(ACTION_ARCHIVE_KEY,async()=>{const at=clock(),rows=actionArchiveRows((await storage.get(ACTION_ARCHIVE_KEY))[ACTION_ARCHIVE_KEY],at),old=rows.find(r=>r.id===id);if((old?.revision||0)!==expectedRevision||old&&old.trace.site!==clean.site)throw Error('学习历史版本已变化');if(!old&&rows.length>=12)throw Error('学习历史已满，请先清理');const next={id,at,revision:expectedRevision+1,trace:clean},all=[...rows.filter(r=>r.id!==id),next];await storage.set({[ACTION_ARCHIVE_KEY]:all});const read=actionArchiveRows((await storage.get(ACTION_ARCHIVE_KEY))[ACTION_ARCHIVE_KEY],clock());if(signature(read)!==signature(all))throw Error('学习历史写入未确认');return next.revision;});
}
async function deleteActionArchive(storage,locks,id,revision){return locks.request(ACTION_ARCHIVE_KEY,async()=>{const rows=actionArchiveRows((await storage.get(ACTION_ARCHIVE_KEY))[ACTION_ARCHIVE_KEY]),row=rows.find(r=>r.id===id);if(!row||row.revision!==revision||row.trace.state==='recording'&&Date.now()-row.at<120000)throw Error('学习历史已变化或仍在记录');const next=rows.filter(r=>r.id!==id);await storage.set({[ACTION_ARCHIVE_KEY]:next});if(signature(actionArchiveRows((await storage.get(ACTION_ARCHIVE_KEY))[ACTION_ARCHIVE_KEY]))!==signature(next))throw Error('学习历史删除未确认');});}
function restoreActionArchive(row){const trace=validateActionSnapshot(row.trace);return {...trace,state:'recovered',segments:trace.segments.map(s=>({...s,complete:false})),deployable:false,liveVerified:false};}
// A manually ordered bundle of independent, explicitly authorized captures.
// A scope change is NOT an observed transition and never compiles to replay.
function joinActionArchives(rows){if(!Array.isArray(rows)||rows.length<2||rows.length>8||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('请选择2至8份不同记录');return {version:1,kind:'review-only-multi-scope',captures:rows.map((r,i)=>({order:i+1,trace:restoreActionArchive(r),transition:i?'manual-unverified':'start'})),deployable:false,liveVerified:false};}
// Build explicitly bounded evidence chains. UI state is not a network receipt;
// recovery and original-image clues are never promoted to certification.
function actionEvidenceReview(raw){const chain=validateActionSnapshot(raw),rows=[];for(const [i,segment] of chain.segments.entries()){let pending=null,error=null;for(const [j,e] of segment.events.entries()){const ref={document:i+1,step:j+1};if(['file','submit','submit-trigger'].includes(e.kind))pending=ref;if(pending&&['busy-ended','result-container','route'].includes(e.kind))rows.push({kind:'success-candidate',from:pending,to:ref,signal:e.kind,serverAccepted:false});if(e.kind==='alert-present'||e.signals.alert)error=ref;if(error&&e.kind==='alert-cleared'){rows.push({kind:'recovery-candidate',from:error,to:ref,signal:e.kind,retryAuthorized:false});error=null;}if(['download-link','image-candidate'].includes(e.kind))rows.push({kind:'original-candidate',from:ref,to:ref,signal:e.kind,originalCertified:false});}}return {version:1,rows,missing:['server-receipt','original-source-proof','recovery-replay-proof'],deployable:false,liveVerified:false};}
function inferActionChain(chain){
 const stages=Object.fromEntries(WORKFLOW_STAGES.map(k=>[k,[]])),actions=[];let previous=null;
 for(const [i,s] of chain.segments.entries()){previous=null;for(const e of s.events){const a={step:actions.length+1,document:i+1,...e,requiresHumanReview:true};actions.push(a);const add=(k,h)=>stages[k].push({step:a.step,document:a.document,selector:a.selector,action:h,state:'recorded-candidate'});
 if(['click','open-trigger','search-control','upload-control'].includes(e.kind))add('entry',e.kind+'-candidate');if(e.kind==='modal-opened'||e.kind==='modal-closed')add('popup',e.kind);else if(previous&&!previous.signals.modal&&e.signals.modal)add('popup','modal-observed-after-prior-action');if(['field','choice','select-choice','check-choice','file','submit','submit-trigger'].includes(e.kind))add('submit',e.kind);if(e.kind==='result-container'){add('collect','repeated-card-container-candidate');add('success','result-structure-not-success-proof');}if(['result-card','result-title','result-link','result-cover','result-no-cover'].includes(e.kind))add('collect',e.kind+'-candidate');if(e.kind==='route')add('success','same-origin-route-change-not-success-proof');if(e.kind==='pagination'||e.kind==='scroll'||e.kind==='next-control')add('pagination',e.kind);if(['link','image-candidate','download-link'].includes(e.kind))add('original','link-or-image-needs-source-review');if(e.kind==='alert-cleared')add('recovery','alert-cleared-not-recovery-proof');if(e.signals.alert||['unsupported','alert-present'].includes(e.kind))add('recovery','inspect-alert-or-unsupported');if(e.kind==='busy-started')add('success','busy-started-not-success-proof');if(e.kind==='busy-ended'||previous?.signals.busy&&!e.signals.busy)add('success','busy-cleared-not-success-proof');previous=e;}}
 return {collectionDrafts:inferCollectionDrafts(chain),uploadDraft:inferUploadDraft(actions,chain),format:'jingsou-multi-document-action-candidate',version:1,site:chain.site,actions,stages,missing:WORKFLOW_STAGES.filter(k=>!stages[k].length),gaps:chain.segments.map((s,i)=>({document:i+1,end:s.end,complete:s.complete})),liveVerified:false,deployable:false};
}
// Produce a real editable schema candidate, never authorize replay. Field values
// are deliberately not learned; an explicit human choice is needed for each.
function inferUploadDraft(actions,chain){
 const files=actions.filter(a=>a.kind==='file');if(files.length!==1)return {ready:false,editable:false,reasons:['需要唯一实际文件选择观察'],selector:null,plan:null};const file=files[0],before=actions.filter(a=>a.step<file.step),after=actions.filter(a=>a.step>file.step),blocked=[],required=[],steps=[];
 if(chain.segments.length!==1||!chain.segments[0].complete||chain.segments[0].end!=='stopped'||chain.state!=='stopped'||actions.some(a=>a.kind==='route'))blocked.push('跨文档、路由变化或不完整记录不得转换为同文档上传草稿');
 const passive=new Set(['search-control','upload-control','next-control','image-candidate','result-container','result-card','result-title','result-link','result-cover','result-no-cover','modal-opened','modal-closed','busy-started','busy-ended','alert-cleared','result-changed']);
 for(const a of before){if(passive.has(a.kind))continue;if(a.kind==='open-trigger'){const next=before.find(x=>x.step>a.step&&!passive.has(x.kind))||file;const expect=next.selector;if(!expect||expect===a.selector)blocked.push('展开后的控件需人工明确');steps.push({kind:'open',selector:a.selector,expect});}else if(['field','select-choice','check-choice'].includes(a.kind)){const [kind,key]=({field:['text','value'],'select-choice':['select','index'],'check-choice':['check','checked']})[a.kind];steps.push({kind,selector:a.selector,[key]:null});required.push({step:steps.length,kind,key,selector:a.selector});}else blocked.push('有无法自动映射的前置动作 '+a.kind);}
 const active=after.filter(a=>!passive.has(a.kind)),submits=active.filter(a=>a.kind==='submit-trigger');if(active.some(a=>!['submit-trigger','submit'].includes(a.kind))||submits.length>1||active.filter(a=>a.kind==='submit').length>1||active.some(a=>a.kind==='submit')&&!submits.length)blocked.push('上传后的提交序列需要人工核对');if(steps.length>8||new Set(steps.map(s=>s.selector)).size!==steps.length||steps.some(s=>!s.selector||s.selector===file.selector)||submits.some(s=>s.selector===file.selector||steps.some(x=>x.selector===s.selector))||!steps.length&&!submits.length)blocked.push('操作序列不满足现有复杂上传规则边界');
 // Null placeholders are deliberately rejected by the existing production normalizer.
 return {ready:!blocked.length&&!required.length,editable:!blocked.length,reasons:[...new Set([...blocked,...(required.length?['必须人工填写辅助字段的值或选项'] :[])])],required,selector:file.selector,plan:{steps,submitSelector:submits[0]?.selector||''},requiresHumanReview:true};
}
// Convert a complete, adjacent structural field group to the existing rule
// schema. No content, links, class names or page-specific data are exported.
function inferCollectionDrafts(chain){
 const found=new Map();for(const [i,segment] of chain.segments.entries()){if(!segment.complete||!['stopped','navigation'].includes(segment.end))continue;const events=segment.events;for(let j=0;j+4<events.length;j++){const group=events.slice(j,j+5),kind=group[4].kind;if(group.slice(0,4).map(e=>e.kind).join(',')!=='result-container,result-card,result-title,result-link'||!['result-cover','result-no-cover'].includes(kind))continue;const [parent,card,title,link,cover]=group.map(e=>e.selector);if(!parent||!card?.startsWith(parent+' > ')||![title,link,...(kind==='result-cover'?[cover]:[])].every(x=>x?.startsWith(card+' > '))||kind==='result-no-cover'&&cover!==null)continue;const suffix=card.slice(parent.length),match=/^ > ([a-z][a-z0-9-]*):nth-of-type\(1\)$/.exec(suffix);if(!match)continue;const relative=x=>':scope'+x.slice(card.length),rule={card:parent+' > '+match[1],title:relative(title),link:relative(link),cover:kind==='result-cover'?relative(cover):''};if(!Object.values(rule).every(x=>x.length<=512))continue;const key=JSON.stringify(rule);if(!found.has(key))found.set(key,{document:i+1,rule,requiresHumanReview:true});}}return [...found.values()];
}
function updateWorkflowObservation(raw,edge,now=Date.now()){
 const {pack}=workflowDraft(raw,now),observations=pack.observations||[];
 if(observations.some(o=>o.after.node===edge?.after?.node))throw Error('已有同一行为边观察；可修订人工判定，重新操作须记录新后继节点');
 const path=workflowPath(pack.evidence,pack.terminal),order=new Map(path.map((n,i)=>[n.id,i]));
 const next=[...observations,edge].sort((a,b)=>(order.get(a?.after?.node)??-1)-(order.get(b?.after?.node)??-1));
 return workflowDraft({...pack,version:Math.max(pack.version,3),observations:next},now);
}
// Correct the human verdict only; the original timestamps and receipts remain unchanged.
function reviseWorkflowObservationVerdict(raw,nodeId,verdict,now=Date.now()){
 const {pack}=workflowDraft(raw,now),observations=pack.observations||[];
 if(!observations.some(o=>o.after.node===nodeId)||!['expected','unexpected','uncertain'].includes(verdict))throw Error('请选择已观察的行为边及有效人工判定');
 return workflowDraft({...pack,observations:observations.map(o=>o.after.node===nodeId?{...o,verdict}:o)},now);
}
// Read-only preflight input shared by learner and future execution review.
function workflowPreflightPlan(review,nodeId){
 const path=workflowPath(review.pack.evidence,review.pack.terminal),node=path.find(n=>n.id===nodeId);
 if(!node||node.truncated||node.transitionEvidenceVersion!==1)throw Error('动作预检节点不属于当前有效行为链');
 const refs=workflowBindings(review.pack.bindings||[],path).filter(b=>b.node===nodeId).map(({feature,selector})=>({feature,selector}));
 if(!refs.length)throw Error('当前节点没有结构化控件引用');
 return {node:node.id,revisionHash:node.revisionHash,refs,execution:'read-only-preflight'};
}
function parseWorkflow(text,now=Date.now()){if(typeof text!=='string'||new TextEncoder().encode(text).length>WORKFLOW_LIMIT)throw Error('行为链规则包超限');return workflowDraft(JSON.parse(text),now);}
function workflowProjection(text,now=Date.now()){
 const review=parseWorkflow(text,now);if(!review.projection)throw Error('不能交给正式执行器：'+review.reasons.join('；'));
 const {site,template,rule,previousRule}=review.pack;const row={site,template,rule,terms:[]};
 // Use the SAME deployment, negative evidence, sample verification and revision journal path.
 return previousRule?upgradePack([{...row,previousRule}]):multiPack([row]);
}
// Explicit trial uses the same registry identity, predecessor and negative-evidence gates.
// Planning itself never opens a tab or grants permission.
function samplePageUrls(site,template,rule,first,second,bothKeywords=false){
 const C=root.ResourceCollector||require('./collector.js'),H=root.ResourceHub||require('./core.js');
 if([first,second].some(q=>typeof q!=='string'||!q.trim()||q.length>512)||first.normalize('NFKC').trim().toLowerCase()===second.normalize('NFKC').trim().toLowerCase())throw Error('请输入两个不同关键词');
 const urls=[first,second].map(q=>H.searchUrl(site,template,q));
 const firstPages=C.pageUrls(urls[0],rule,template),secondPages=bothKeywords?C.pageUrls(urls[1],rule,template):[urls[1]];
 const pages=[...urls,...firstPages.slice(1),...secondPages.slice(1)];
 if(new Set(pages).size!==pages.length||pages.length>6)throw Error('核验地址重复或超限');
 return {urls,pages,...(secondPages.length>1?{pageGroups:[firstPages,secondPages]}:{})};
}
// One compiler shared by trial, verified deployment and normal search.
function workflowFormAction(review,query,url){
 const f=review.pack.formReplay;if(!f)return null;if(!review.projection)throw Error('表单行为链尚未通过人工观察门禁');
 const selector=review.pack.bindings.find(b=>b.node===f.node&&b.feature==='search').selector;
 const params=[...new URL(review.pack.template.replace('{query}','JINGSOU_WORKFLOW_QUERY')).searchParams];
 const [key]=params.find(([,value])=>value==='JINGSOU_WORKFLOW_QUERY'),pageParam=review.pack.rule.pagination?.param;
 const expected=params.map(([name,value])=>[name,name===key?query:value]);
 const H=root.ResourceHub||require('./core.js');if(typeof query!=='string'||/[\x00-\x1f\x7f]/.test(query)||H.searchUrl({url:review.pack.site},review.pack.template,query)!==url||(f.method==='POST'?JSON.stringify([...new URL(url).searchParams])!==JSON.stringify(expected):new URL(url).search!==('?'+new URLSearchParams(expected).toString())))throw Error('V4 原生表单编码与已登记模板不一致，请使用编码一致的关键词');
 return {entryUrl:f.entryUrl,selector,key,query,...(pageParam?{pageParam}:{}),...(f.disclosure?{disclosure:f.disclosure}:{}),...(f.method==='POST'?{method:f.method,actionUrl:f.actionUrl}:{})};
}
function workflowTrialPlan(text,sites,templates,existing,experience,first,second,now=Date.now()){
 const pack=workflowProjection(text,now),[row]=deploymentPlan(pack,sites,templates,existing);
 if(rejectedForDeployment(experience,row.site,row.rule))throw Error('存在本站人工反例');
 const review=parseWorkflow(text,now);
 const plan={row,...samplePageUrls({url:row.site},row.template,row.rule,first,second,!!review.pack.formReplay)};
 const f=workflowFormAction(review,first,plan.urls[0]);
 if(f){workflowFormAction(review,second,plan.urls[1]);const {query,...action}=f;plan.formReplay={...action,queries:[first,second]};}
 return plan;
}
function parseExecutionPack(text){if(typeof text!=='string'||new TextEncoder().encode(text).length>MULTI_LIMIT)throw Error('规则包超限');const raw=JSON.parse(text);return raw?.format===WORKFLOW_FORMAT?workflowProjection(text):parseMultiPack(text);}
// Version 2 is an explicit compare-and-swap update package. Exact previous rules are mandatory.
function upgradePack(rows){const base=multiPack(rows),entries=base.entries.map((row,i)=>{const old=rows[i].previousRule;if(!old||typeof old!=='object')throw Error('升级规则缺少明确旧版本');const previousRule=normalizedRule(old);if(signature(previousRule)===signature(row.rule))throw Error('升级前后规则相同');return {...row,previousRule};});return {...base,version:2,entries};}
function parseMultiPack(text){if(typeof text!=='string'||new TextEncoder().encode(text).length>MULTI_LIMIT)throw Error('多站规则包超限');const raw=JSON.parse(text),pack=raw?.version===2?upgradePack(raw.entries):multiPack(raw?.entries);if(signature(raw)!==signature(pack))throw Error('规则包未知字段、版本或非规范内容');return pack;}
// Only new rules, on an exact unique registered site+template. No replacement.
function deploymentPlan(pack,sites,templates,existing){const upgrade=pack.version===2,rows=(upgrade?upgradePack(pack.entries):multiPack(pack.entries)).entries,used=new Set();return rows.map(row=>{const matches=sites.filter(x=>!x.disabled&&origin(x.url)===row.site&&templates[x.id]===row.template);if(matches.length!==1)throw Error('站点模板不存在或不唯一：'+row.site);const id=matches[0].id;if(used.has(id))throw Error('重复部署目标');used.add(id);const current=existing[id]?signature(normalizedRule(existing[id])):null,desired=signature(row.rule);if(upgrade){if(current===desired)return {...row,id,unchanged:true};if(current!==signature(row.previousRule))throw Error('旧版本冲突：'+row.site);return {...row,id,unchanged:false,upgrade:true};}if(current&&current!==desired)throw Error('正式规则冲突：'+row.site);return {...row,id,unchanged:!!existing[id]};});}
// Read-only proposal inspection. The actual deployment must still rerun all checks and verify live pages.
function reviewMultiPack(text,sites,templates,existing,experience){const pack=parseExecutionPack(text),plan=deploymentPlan(pack,sites,templates,existing);return {version:pack.version,entries:plan.map(row=>({site:row.site,id:row.id,status:row.unchanged?'unchanged':rejectedForDeployment(experience,row.site,row.rule)?'negative-evidence':row.upgrade?'upgrade-pending':'add-pending',card:row.rule.card,pagination:!!row.rule.pagination})),liveVerified:false};}
// Read-only, derived registry: never writes or merges heterogeneous rule stores.
function registrySnapshot(sites,templates,existing,rawJournal,leads=[],prefixRules=[]){const latest=new Map();for(const entry of journal(rawJournal).entries)latest.set(entry.id,entry);const known=new Map(leads.map(row=>[origin(row.home),row]));const hosts=new Map(prefixRules.flatMap(row=>row.hosts.map(host=>[host,row])));return sites.filter(x=>!x.disabled).map(site=>{const url=origin(site.url),template=templates[site.id]||null,rule=existing[site.id]?normalizedRule(existing[site.id]):null,rev=latest.get(site.id),lead=known.get(url),host=lead?.sourceHost||new URL(url).hostname,hint=hosts.get(host),pin=['pinterest.com','www.pinterest.com','i.pinimg.com'].includes(new URL(url).hostname);const revision=!rev?'untracked':rev.site===url&&rev.template===template&&rule&&signature(rev.rule)===signature(rule)?'current':'drift';return {id:site.id,site:url,search:!!template,collection:!!rule,revision,revisionNumber:rev?.rev||null,hdSource:lead?{host:lead.sourceHost,line:lead.line}:null,hdPrefixRule:hint?.id||null,...(pin?{hdCandidateRule:'pinimg-originals',hdCandidateSourceLine:25201}:{}),pagination:rule?.pagination||null,networkPolicy:'existing-guarded',liveVerified:false};});}
// Bounded append-only deployment journal; no automatic pruning or replay.
const JOURNAL_KEY='resourceHubAlphaV1RuleRevisions',JOURNAL_MAX=200,JOURNAL_BYTES=2*1024*1024;
function journal(raw){if(raw===undefined)return {version:1,entries:[]};if(!raw||raw.version!==1||!Array.isArray(raw.entries)||raw.entries.length>JOURNAL_MAX)throw Error('规则修订历史损坏');const entries=raw.entries.map((e,i)=>{if(!e||e.rev!==i+1||!Number.isSafeInteger(e.at)||e.at<0||e.at>8640000000000000||typeof e.id!=='string'||!/^\d+(?:\.\d+)*$/.test(e.id)||e.id.length>256||!['add','upgrade','reverify'].includes(e.action))throw Error('规则修订记录损坏');const row=multiPack([e]).entries[0],previousRule=e.previousRule===null?null:normalizedRule(e.previousRule);if((e.action==='add')!==(previousRule===null)||e.action==='reverify'&&(!e.formReplay||!e.workflowSource||!previousRule||signature(previousRule)!==signature(row.rule))||e.action==='upgrade'&&signature(previousRule)===signature(row.rule))throw Error('规则修订前后不一致');return {...row,rev:e.rev,at:e.at,id:e.id,action:e.action,previousRule,...(e.workflowSource!==undefined?{workflowSource:workflowSource(e.workflowSource)}:{}),...(e.formReplay===true&&e.workflowSource?{formReplay:true}:{})};});const out={version:1,entries};if(signature(out)!==signature(raw)||new TextEncoder().encode(signature(out)).length>JOURNAL_BYTES)throw Error('规则修订历史损坏或超限');return out;}
function appendJournal(raw,plan,at=Date.now()){const next=journal(raw);for(const row of plan.filter(x=>!x.unchanged)){if(row.formReplay!==true&&next.entries.some(e=>e.formReplay&&(e.id===row.id||e.site===row.site&&e.template===row.template)))throw Error('正式表单规则不得被未核验的采集修订覆盖；须重新核验部署');if(row.formReplay!==undefined&&(row.formReplay!==true||!row.workflowSource))throw Error('V4 部署缺少已核验的修订来源');next.entries.push({...multiPack([row]).entries[0],rev:next.entries.length+1,at,id:row.id,action:row.reverify?'reverify':row.upgrade?'upgrade':'add',previousRule:row.upgrade||row.reverify?normalizedRule(row.previousRule):null,...(row.workflowSource!==undefined?{workflowSource:workflowSource(row.workflowSource)}:{}),...(row.formReplay===true&&row.workflowSource?{formReplay:true}:{})});}return journal(next);}
// Manual edits for configured sites share the existing journal schema. Unconfigured sites retain legacy save behavior.
function manualRevisionPlan(site,template,previousRule,rule){if(!template)return null;const row=multiPack([{site:origin(site.url),template,rule,terms:[]}]).entries[0];const old=previousRule?normalizedRule(previousRule):null;if(old&&signature(old)===signature(row.rule))return null;return [{...row,id:site.id,upgrade:!!old,previousRule:old}];}
// Prepare a guarded V2 rollback package only; deployment still requires the existing dual-page verification.
function rollbackPack(raw,rev,sites,templates,existing){const row=journal(raw).entries.find(x=>x.rev===rev);if(!row||!row.previousRule||row.action==='reverify')throw Error('没有可回退的旧采集规则');const pack=upgradePack([{site:row.site,template:row.template,rule:row.previousRule,previousRule:row.rule,terms:row.terms}]);const plan=deploymentPlan(pack,sites,templates,existing);if(plan[0].id!==row.id||plan[0].unchanged)throw Error('当前规则或网站身份已变化');return pack;}
async function digest(value){const encoded=new TextEncoder().encode(signature(value));if(encoded.length>LIMIT)throw Error('经验备份超限');const cryptoApi=root.crypto||require('node:crypto').webcrypto;return Array.from(new Uint8Array(await cryptoApi.subtle.digest('SHA-256',encoded)),x=>x.toString(16).padStart(2,'0')).join('');}
async function exportBackup(storage,locks){if(!locks||typeof locks.request!=='function')throw Error('经验库锁不可用');return locks.request(KEY,async()=>{const raw=(await storage.get(KEY))[KEY];let kind='valid',data;try{data=readDb(raw);}catch{kind='forensic';data=raw;}const payload={format:FORMAT,version:1,kind,data};return {...payload,sha256:await digest(payload)};});}
async function restoreBackup(storage,locks,backup){if(!locks||typeof locks.request!=='function')throw Error('经验库锁不可用');if(!backup||backup.format!==FORMAT||backup.version!==1||backup.kind!=='valid'||!/^([a-f0-9]{64})$/.test(backup.sha256)||Object.keys(backup).sort().join(',')!=='data,format,kind,sha256,version')throw Error('仅支持有效经验备份');const payload={format:backup.format,version:backup.version,kind:backup.kind,data:backup.data};if(await digest(payload)!==backup.sha256)throw Error('经验备份校验不一致');const incoming=readDb(backup.data);if(!backup.data)throw Error('经验备份缺少数据');return locks.request(KEY,async()=>{const current=readDb((await storage.get(KEY))[KEY]);const common=Math.min(current.entries.length,incoming.entries.length);for(let i=0;i<common;i++)if(signature(current.entries[i])!==signature(incoming.entries[i]))throw Error('经验历史分叉，拒绝覆盖');if(incoming.entries.length<=current.entries.length)return {status:'unchanged',total:current.entries.length};await storage.set({[KEY]:incoming});const actual=readDb((await storage.get(KEY))[KEY]);if(signature(actual)!==signature(incoming))throw Error('经验恢复回读不一致');return {status:'restored',total:actual.entries.length};});}
// Revision backups restore evidence only, never deploy or roll back active rules.
const JOURNAL_FORMAT='jingsou-rule-revisions',JOURNAL_BACKUP_LIMIT=JOURNAL_BYTES+4096;
async function journalBackup(raw){const data=journal(raw),payload={format:JOURNAL_FORMAT,version:1,data};return {...payload,sha256:await digest(payload)};}
async function journalRestorePlan(raw,backup){if(!backup||Object.keys(backup).sort().join(',')!=='data,format,sha256,version'||backup.format!==JOURNAL_FORMAT||backup.version!==1||!(/^[a-f0-9]{64}$/).test(backup.sha256)||!backup.data)throw Error('修订备份格式无效');const incoming=journal(backup.data),payload={format:JOURNAL_FORMAT,version:1,data:incoming};if(await digest(payload)!==backup.sha256)throw Error('修订备份校验不一致');const current=journal(raw);for(let i=0;i<Math.min(current.entries.length,incoming.entries.length);i++)if(signature(current.entries[i])!==signature(incoming.entries[i]))throw Error('修订历史分叉，拒绝覆盖');if(incoming.entries.slice(current.entries.length).some(e=>e.formReplay)||incoming.entries.slice(current.entries.length).some(e=>current.entries.some(old=>old.id===e.id&&old.formReplay)))throw Error('备份只能恢复历史证据，不能导入或撤销 V4 动作部署授权；请重新核验');return incoming.entries.length>current.entries.length?{status:'restored',data:incoming}:{status:'unchanged',data:current};}
// Durable drafts only: immutable revisions, scoped by origin and mode. No runtime lease,
// marker identity, approval, execution receipt or automatic replay is restored.
const WORKFLOW_JOURNAL_KEY='resourceAdaptiveWorkflowRevisionsV1',WORKFLOW_JOURNAL_MAX=64,WORKFLOW_JOURNAL_BYTES=2*1024*1024;
function workflowJournal(raw,now=Date.now()){
 if(raw===undefined)return {version:1,entries:[]};
 if(!raw||raw.version!==1||!Array.isArray(raw.entries)||raw.entries.length>WORKFLOW_JOURNAL_MAX||new TextEncoder().encode(JSON.stringify(raw)).length>WORKFLOW_JOURNAL_BYTES)throw Error('行为链修订库损坏或超限');
 const heads=new Map(),entries=[];for(const e of raw.entries){
  if(!e||Object.keys(e).sort().join(',')!=='at,pack,parent,rev'||e.rev!==entries.length+1||!Number.isSafeInteger(e.at)||e.at<0||e.at>now)throw Error('行为链修订记录无效');
  const pack=parseWorkflow(JSON.stringify(e.pack),e.at).pack,key=signature([pack.site,pack.mode]),previous=heads.get(key);
  if(e.parent!==(previous?.rev||null)||previous&&e.at<previous.at||signature(pack)!==signature(e.pack)||previous&&signature(previous.pack)===signature(pack))throw Error('行为链修订前序或内容无效');
  const row={rev:e.rev,parent:e.parent,at:e.at,pack};entries.push(row);heads.set(key,row);
 }
 const out={version:1,entries};if(signature(raw)!==signature(out))throw Error('行为链修订库含未知字段');return out;
}
async function workflowHeadToken(row){return row?{rev:row.rev,sha256:await digest(row)}:null;}
async function workflowHistory(storage,site,now=Date.now()){
 if(origin(site)!==site||!storage?.get)throw Error('行为链修订来源无效');
 const db=workflowJournal((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY],now),rows=db.entries.filter(e=>e.pack.site===site),heads={keyword:null,image:null};
 for(const mode of Object.keys(heads))heads[mode]=await workflowHeadToken(rows.filter(e=>e.pack.mode===mode).at(-1));return {rows,heads};
}
// A saved scope may only execute its exact current immutable draft. Untracked
// external imports retain the legacy verification path, never acquire provenance.
async function workflowExecutionFence(storage,text,expected=undefined,now=Date.now()){
 const pack=parseWorkflow(text,now).pack,db=workflowJournal((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY],now),head=db.entries.filter(e=>e.pack.site===pack.site&&e.pack.mode===pack.mode).at(-1);
 if(head&&signature(head.pack)!==signature(pack))throw Error('行为链不是当前已保存修订，请读取最新版本或明确另存后重新核验');
 const token=await workflowHeadToken(head);
 if(expected!==undefined&&signature(expected)!==signature(token))throw Error('行为链修订已变化，请重新核验');
 return token;
}
// Only an explicitly verified form deployment marker authorizes this path.
// An old journal row with workflowSource alone is NOT a replay authorization.
// Resolve the last deployed action by registry identity, not by an old draft.
// A moved/duplicated bookmark must not silently become a direct GET fallback.
async function formalWorkflowEntry(storage,row,template){
 const revisions=journal((await storage.get(JOURNAL_KEY))[JOURNAL_KEY]).entries;
 const latest=new Map(revisions.map(e=>[e.id,e])),entry=latest.get(row.id);
 if(entry?.formReplay)return entry;
 if(revisions.some(e=>e.formReplay&&(e.id===row.id||e.site===origin(row.url)&&e.template===template)))throw Error('正式 V4 站点身份已变化或重复，须重新核验部署；禁止降级');
 return null;
}
async function formalWorkflowMarker(storage,row,template){
 const entry=await formalWorkflowEntry(storage,row,template);return entry?{source:entry.workflowSource,revision:entry.rev}:null;
}
async function formalWorkflowReview(storage,row,template,rule,now){
 const entry=await formalWorkflowEntry(storage,row,template);if(!entry)return null;
 if(!rule||entry.site!==origin(row.url)||entry.template!==template||signature(entry.rule)!==signature(normalizedRule(rule)))throw Error('正式 V4 规则与部署记录不一致；禁止降级为直接搜索');
 const db=workflowJournal((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY],now),head=db.entries.filter(e=>e.pack.site===entry.site&&e.pack.mode==='keyword').at(-1);
 if(!head||signature(await workflowHeadToken(head))!==signature(entry.workflowSource))throw Error('正式 V4 来源修订已变化，须重新核验部署');
 const review=parseWorkflow(JSON.stringify(head.pack),now);if(!review.projection||!review.pack.formReplay||review.pack.template!==template||signature(review.pack.rule)!==signature(entry.rule))throw Error('正式 V4 规则无法编译');
 if(rejectedForDeployment((await storage.get(KEY))[KEY],entry.site,entry.rule))throw Error('正式 V4 存在人工反例');
 return {entry,review};
}
async function formalWorkflowExport(storage,row,template,rule,now=Date.now()){
 const resolved=await formalWorkflowReview(storage,row,template,rule,now);
 return resolved?resolved.review.pack:null;
}
async function formalWorkflowForm(storage,row,template,rule,query,now=Date.now()){
 const resolved=await formalWorkflowReview(storage,row,template,rule,now);
 if(!resolved)return null;
 const {entry,review}=resolved;
 return {source:entry.workflowSource,revision:entry.rev,...workflowFormAction(review,query,row.url),workflowText:JSON.stringify(review.pack)};
}
function workflowSource(raw){if(!raw||Object.keys(raw).sort().join(',')!=='rev,sha256'||!Number.isSafeInteger(raw.rev)||raw.rev<1||raw.rev>WORKFLOW_JOURNAL_MAX||typeof raw.sha256!=='string'||!/^[a-f0-9]{64}$/.test(raw.sha256))throw Error('行为链来源修订无效');return {rev:raw.rev,sha256:raw.sha256};}
async function saveWorkflowRevision(storage,locks,text,expected,site,verify=async()=>true,clock=Date.now){
 if(!storage?.get||!storage?.set||!locks?.request||typeof verify!=='function'||origin(site)!==site)throw Error('行为链修订存储不可用');
 return locks.request(WORKFLOW_JOURNAL_KEY,async()=>{
  const now=clock(),pack=parseWorkflow(text,now).pack;if(pack.site!==site)throw Error('行为链修订来源不一致');
  const raw=(await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY],db=workflowJournal(raw,now),head=db.entries.filter(e=>e.pack.site===site&&e.pack.mode===pack.mode).at(-1),token=await workflowHeadToken(head);
  if(signature(expected)!==signature(token))throw Error('行为链修订已变化；请先读取当前版本，不覆盖');
  if(await verify()!==true||signature((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY])!==signature(raw))throw Error('行为链草稿或修订库已变化');
  if(head&&signature(head.pack)===signature(pack))return {status:'unchanged',rev:head.rev,token};
  const row={rev:db.entries.length+1,parent:head?.rev||null,at:now,pack},next=workflowJournal({version:1,entries:[...db.entries,row]},now),nextToken=await workflowHeadToken(row);
  if(await verify()!==true||signature((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY])!==signature(raw))throw Error('行为链草稿或修订库已变化');
  await storage.set({[WORKFLOW_JOURNAL_KEY]:next});if(signature(workflowJournal((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY],now))!==signature(next))throw Error('行为链修订写入未确认，请先读取版本，不自动重试');
  return {status:'saved',rev:row.rev,token:nextToken};
 });
}
// A durable checkpoint stores no executable payload, raw query, URL or authorization.
// Formal collection can record the observed result document for read-only recovery.
const WORKFLOW_TRIAL_KEY='resourceAdaptiveWorkflowTrialV1';
function workflowTrialCheckpoint(raw){
 if(raw===undefined)return null;
 if(!raw||!['at,completed,digest,phase,recovered,scroll,site,state,total,version','at,binding,completed,digest,phase,recovered,scroll,site,state,total,version'].includes(Object.keys(raw).sort().join(','))||raw.version!==1||origin(raw.site)!==raw.site||typeof raw.digest!=='string'||!/^[a-f0-9]{64}$/.test(raw.digest)||!Number.isSafeInteger(raw.at)||raw.at<0||!Number.isInteger(raw.total)||raw.total<1||raw.total>6||raw.total===1&&(raw.scroll||raw.recovered&&!Object.hasOwn(raw,'binding'))||!Number.isInteger(raw.completed)||raw.completed<0||raw.completed>raw.total||typeof raw.scroll!=='boolean'||typeof raw.recovered!=='boolean'||!['running','failed','verified','acknowledged'].includes(raw.state)||!['pages','recheck','scroll','done'].includes(raw.phase)||((raw.phase!=='pages')&&raw.completed!==raw.total)||raw.phase==='scroll'&&(!raw.scroll||raw.recovered)||raw.phase==='done'&&raw.state!=='verified'&&raw.state!=='acknowledged'||raw.state==='verified'&&raw.phase!=='done')throw Error('试运行检查点损坏，保留原记录');
 if(Object.hasOwn(raw,'binding')){
  const b=raw.binding;
  if(raw.total!==1||!b||Object.keys(b).sort().join(',')!=='documentId,tabId'||!Number.isSafeInteger(b.tabId)||b.tabId<0||typeof b.documentId!=='string'||!b.documentId||b.documentId.length>128)throw Error('正式搜索结果文档凭据损坏');
 }
 return {...raw};
}
function formalWorkflowCheckpointKey(site){return WORKFLOW_TRIAL_KEY+':formal:'+origin(site);}
async function readWorkflowTrialCheckpoint(storage,key=WORKFLOW_TRIAL_KEY){return workflowTrialCheckpoint((await storage.get(key))[key]);}
async function withWorkflowTrialCheckpoint(storage,locks,{text,plan,source,scroll,recover=false,formalPost=false,formalGet=false,reuseVerified=false,isolateFormal=false},action,clock=Date.now){
 const formal=formalPost||formalGet;
 if(!storage?.get||!storage?.set||!locks?.request||typeof action!=='function'||typeof scroll!=='boolean'||typeof recover!=='boolean'||!Array.isArray(plan?.pages)||plan.pages.length<(formal?1:2)||plan.pages.length>6)throw Error('试运行检查点参数无效');
 const pack=parseWorkflow(text,clock()).pack;
 if(reuseVerified&&(!formal||!recover))throw Error('只能在正式搜索恢复时复用已核验文档');
 if(formal&&(formalPost&&formalGet||pack.version!==(formalPost?5:4)||plan.pages.length!==1||scroll||!source))throw Error('正式搜索检查点参数无效');
 const site=origin(plan.row.site),fingerprint=await digest({pack,plan,source,scroll,...(formalPost?{formalPost:true}:formalGet?{formalGet:true}:{})});
 let key=WORKFLOW_TRIAL_KEY;
 if(isolateFormal&&formal){
  key=formalWorkflowCheckpointKey(site);
  if(!await readWorkflowTrialCheckpoint(storage,key)){
   const legacy=await readWorkflowTrialCheckpoint(storage);
   if(legacy?.total===1&&legacy.site===site&&(recover||['running','failed'].includes(legacy.state)))key=WORKFLOW_TRIAL_KEY;
  }
 }
 return locks.request(key,{ifAvailable:true},async held=>{
  if(!held)throw Error('已有试运行检查点正在执行');
  let previous=await readWorkflowTrialCheckpoint(storage,key),row,poisoned=false;
  const pending=previous&&['running','failed'].includes(previous.state);
  if(recover){
   const verified=reuseVerified&&previous?.state==='verified';
   if((!pending&&!verified)||previous.digest!==fingerprint||previous.site!==site||previous.total!==plan.pages.length)throw Error('恢复需要同一规则、修订、关键词及滚动选项的未确认检查点');
   if(formal&&!previous.binding)throw Error('未记录本次提交抵达的结果文档，请人工核对');
   if(verified)return action(async()=>{},{...previous.binding});
  }
  else if(pending)throw Error('已有未确认试运行；请只读复核现有页或人工清除待核对状态');
  async function write(next){poisoned=true;next=workflowTrialCheckpoint(next);if(signature(await readWorkflowTrialCheckpoint(storage,key))!==signature(previous))throw Error('试运行检查点已变化');await storage.set({[key]:next});if(signature(await readWorkflowTrialCheckpoint(storage,key))!==signature(next))throw Error('试运行检查点写入未确认');previous=next;row=next;poisoned=false;}
  await write({version:1,site,digest:fingerprint,at:clock(),total:plan.pages.length,completed:0,phase:'pages',state:'running',scroll,recovered:recover,...(formal&&recover?{binding:previous.binding}:{})});
  let open=true,inFlight=null,invalid=false;
  const step=async(phase,completed,binding)=>{
   if(!open)throw Error('试运行检查点执行已结束');
   if(inFlight){invalid=true;throw Error('试运行检查点并发写入');}
   if(binding!==undefined&&(!formal||recover||row.binding||phase!=='pages'||completed!==0)){invalid=true;throw Error('结果文档凭据写入顺序无效');}
   if(poisoned||row.state!=='running'||!['pages','recheck','scroll'].includes(phase)||!Number.isInteger(completed)||completed<row.completed||completed>row.total||phase!=='pages'&&completed!==row.total||row.phase==='pages'&&(phase==='scroll'||phase==='recheck'&&row.completed!==row.total)||row.phase==='scroll'&&phase!=='scroll'||row.phase==='recheck'&&phase==='pages'||phase==='scroll'&&(!scroll||recover)){invalid=true;throw Error('试运行检查点进度无效');}
   const pending=write({...row,phase,completed,at:clock(),...(binding!==undefined?{binding}:{})});inFlight=pending;
   try{await pending;}catch(error){invalid=true;throw error;}finally{if(inFlight===pending)inFlight=null;}
  };
  try{const result=await action(step,formal&&recover?{...row.binding}:null);open=false;if(inFlight){invalid=true;await inFlight;}if(invalid||row.completed!==row.total||row.phase==='pages'||scroll&&!recover&&row.phase!=='scroll')throw Error('试运行检查点未完成');await write({...row,state:'verified',phase:'done',at:clock()});return result;}
  catch(err){open=false;if(inFlight)try{await inFlight;}catch{}if(!poisoned)await write({...row,state:'failed',at:clock()});throw err;}
 });
}
async function acknowledgeWorkflowTrial(storage,locks,expected,clock=Date.now,key=WORKFLOW_TRIAL_KEY){
 return locks.request(key,{ifAvailable:true},async held=>{if(!held)throw Error('试运行仍占用执行锁');const row=await readWorkflowTrialCheckpoint(storage,key);if(!row||!['running','failed'].includes(row.state)||signature(row)!==signature(expected))throw Error('待核对检查点已变化，请刷新');const next=workflowTrialCheckpoint({...row,state:'acknowledged',at:clock()});await storage.set({[key]:next});if(signature(await readWorkflowTrialCheckpoint(storage,key))!==signature(next))throw Error('人工核对写入未确认');return next;});
}
const api={KEY,MAX,LIMIT,origin,fingerprint,validate,append,rank,rejectedForDeployment,record,withCandidateReview,stats,terms,termIndex,recall,transferDrafts,makeDraftPack,parseDraftPack,HANDOFF_KEY,HANDOFF_TTL,readHandoff,storeHandoff,consumeHandoff,handoffSites,PACK_LIMIT,WORKFLOW_FORMAT,WORKFLOW_LIMIT,WORKFLOW_STAGES,WORKFLOW_JOURNAL_KEY,WORKFLOW_JOURNAL_MAX,WORKFLOW_JOURNAL_BYTES,workflowJournal,workflowHistory,workflowExecutionFence,saveWorkflowRevision,WORKFLOW_TRIAL_KEY,formalWorkflowCheckpointKey,workflowTrialCheckpoint,readWorkflowTrialCheckpoint,withWorkflowTrialCheckpoint,acknowledgeWorkflowTrial,workflowPath,workflowBindings,workflowObservations,workflowObservationSummary,workflowEdgeReview,normalizeActionTraceForWorkflow,inferWorkflowSequence,createActionChain,inferActionChain,ACTION_ARCHIVE_KEY,validateActionSnapshot,actionArchiveRows,saveActionArchive,deleteActionArchive,restoreActionArchive,joinActionArchives,actionEvidenceReview,updateWorkflowObservation,reviseWorkflowObservationVerdict,workflowPreflightPlan,workflowDraft,parseWorkflow,workflowProjection,samplePageUrls,workflowTrialPlan,workflowFormAction,formalWorkflowMarker,formalWorkflowForm,formalWorkflowExport,parseExecutionPack,multiPack,parseMultiPack,deploymentPlan,reviewMultiPack,registrySnapshot,MULTI_LIMIT,MULTI_MAX,upgradePack,JOURNAL_KEY,JOURNAL_MAX,journal,appendJournal,manualRevisionPlan,rollbackPack,journalBackup,journalRestorePlan,JOURNAL_BACKUP_LIMIT,exportBackup,restoreBackup};if(typeof module==='object')module.exports=api;else root.ResourceAdaptive=api;
})(globalThis);
);
 let previousSeq=0;const seen=new Set();
 const events=trace.events.map(e=>{
  const eventKeys=e&&Object.keys(e).sort().join(',');
  const hasEventId=eventKeys==='eventId,kind,selector,signals';
  const nullSelector=['scroll','route','modal-opened','modal-closed','busy-started','busy-ended','alert-present','alert-cleared','result-no-cover'].includes(e?.kind);
  if(!e||eventKeys!=='kind,selector,signals'&&!hasEventId||!allowed.has(e.kind)||
    !(e.selector===null&&nullSelector||typeof e.selector==='string'&&e.selector.length<=512&&selectorPattern.test(e.selector))||
    !e.signals||Object.keys(e.signals).sort().join(',')!=='alert,busy,modal'||Object.values(e.signals).some(v=>typeof v!=='boolean'))throw Error('操作记录结构无效');
  if(hasSession&&!hasEventId||hasEventId&&!hasSession)throw Error('动作事件身份缺失或不匹配');
  let eventId=null;
  if(hasEventId){
   if(typeof e.eventId!=='string'||!e.eventId.startsWith('event:'))throw Error('动作事件身份无效');
   let ref;try{ref=JSON.parse(e.eventId.slice(6));}catch{throw Error('动作事件身份无效');}
   if(!Array.isArray(ref)||ref.length!==3||ref[0]!==trace.sessionId||ref[1]!=='document-1'||!Number.isSafeInteger(ref[2])||ref[2]<1||ref[2]<=previousSeq||seen.has(e.eventId))throw Error('动作事件身份与会话/顺序不匹配');
   previousSeq=ref[2];seen.add(e.eventId);eventId=e.eventId;
  }
  return {...(eventId?{eventId}:{}),kind:e.kind,selector:e.selector,signals:{...e.signals}};
 });
 return {version:1,state:trace.state,...(hasSession?{sessionId:trace.sessionId}:{}),events};
}
function inferWorkflowSequence(raw,trace=null,now=Date.now()){
 const review=workflowDraft(raw,now),pack=review.pack,path=workflowPath(pack.evidence,pack.terminal),edges=workflowEdgeReview(review),byNode=new Map(path.map(n=>[n.id,n])),stages=Object.fromEntries(WORKFLOW_STAGES.map(k=>[k,[]]));
 for(const edge of edges){const a=byNode.get(edge.from),b=byNode.get(edge.to),o=edge.signals||{},supported=edge.state==='expected';const ref=(node,feature)=>pack.bindings?.find(x=>x.node===node.id&&x.feature===feature)?.selector||null;
  const add=(stage,action,selector=null)=>stages[stage].push({step:edge.step,action,selector,state:supported?'human-observed':edge.state});
  if(['search-submit-observed','upload-result-observed'].includes(edge.transition)){const feature=edge.transition==='search-submit-observed'?'search':'upload';add('entry','locate-'+feature,ref(a,feature));add('submit',edge.transition,ref(a,feature));}
  if(o.modalOpened||o.modalClosed)add('popup',o.modalOpened?'modal-opened':'modal-closed');
  if(o.resultControlObserved&&b.role==='search'){add('success','result-control-observed',ref(b,'results'));add('collect','review-result-structure',ref(b,'results'));}
  if(edge.transition==='pagination-observed')add('pagination','pagination-observed',ref(a,'pagination'));
  if(edge.transition==='detail-opened')add('original','detail-image-candidate',ref(b,'image'));
  if(o.alertPresent||edge.state==='unexpected'||edge.state==='uncertain')add('recovery','pause-and-review');
 }
 const ordered=edges.map(e=>({step:e.step,transition:e.transition,state:e.state,from:e.from,to:e.to}));
 let actions=[],sessionId=null;if(trace!==null){
  const normalized=normalizeActionTraceForWorkflow(trace);sessionId=normalized.sessionId||null;
  actions=normalized.events.map((e,i)=>{const stageHint=({click:'entry-or-popup',open-trigger:'popup-trigger',search-control:'search-entry',upload-control:'upload-entry',link:'navigation-or-detail',field:'submit-field',choice:'submit-field',select-choice:'select-choice',check-choice:'check-choice',file:'upload',submit:'submit','submit-trigger':'submit',pagination:'pagination',next-control:'next-page',scroll:'pagination-or-browse',route:'route-change',modal-opened:'modal-opened',modal-closed:'modal-closed',busy-started:'busy-started',busy-ended:'busy-ended',alert-present:'alert-present',alert-cleared:'alert-cleared',result-container:'result-container',result-card:'result-card',result-title:'result-title',result-link:'result-link',result-cover:'result-cover',result-no-cover:'result-no-cover',image-candidate:'image-candidate',download-link:'download-link',unsupported:'unknown'})[e.kind]||'unknown';return {step:i+1,...(sessionId?{sessionId}:{}),...(e.eventId?{eventId:e.eventId}:{}),kind:e.kind,stageHint,selector:e.selector,signals:{...e.signals},requiresHumanReview:true};});
 }
 const hints={click:['entry','popup'],open-trigger:['popup','entry'],search-control:['entry'],upload-control:['entry','submit'],link:['original'],field:['submit'],choice:['submit'],select-choice:['submit'],check-choice:['submit'],file:['submit'],submit:['submit'],'submit-trigger':['submit'],pagination:['pagination'],next-control:['pagination'],scroll:['pagination'],route:['success'],modal-opened:['popup'],modal-closed:['popup'],busy-started:['success'],busy-ended:['success'],alert-present:['recovery'],alert-cleared:['recovery'],result-container:['success','collect'],result-card:['collect'],result-title:['collect'],result-link:['collect'],result-cover:['collect'],result-no-cover:['collect'],image-candidate:['original'],download-link:['original'],unsupported:['recovery']};for(const a of actions)for(const k of hints[a.kind]||['recovery'])stages[k].push({step:a.step,action:a.stageHint,selector:a.selector,state:'recorded-candidate',...(a.eventId?{eventId:a.eventId}:{}),...(a.sessionId?{sessionId:a.sessionId}:{})});
 const notes={...pack.notes};for(const k of WORKFLOW_STAGES)if(!notes[k].trim())notes[k]=stages[k].length?stages[k].map(e=>`${e.step}:${e.action}(${e.state})`).join('；').slice(0,400):'尚无对应观察证据，需人工补充与核验';
 return {version:1,site:pack.site,ordered,actions,stages,notes,missing:WORKFLOW_STAGES.filter(k=>!stages[k].some(e=>e.state==='human-observed')),liveVerified:false,deployable:false};
}

// Local, bounded same-origin observation. Segments are deliberately not replay
// instructions. Missing/late receipts and document changes remain explicit.
function createActionChain(site,tabId,now=Date.now()){
 if(new URL(site).origin!==site||!site.startsWith('https://')||!Number.isInteger(tabId)||tabId<0)throw Error('连续记录目标无效');
 const sessionId=globalThis.JingSouIdentity?.createId?.('session')||null;
 const deadline=now+120000,segments=[];let active=true,total=0,reason='recording';
 const finish=r=>{active=false;reason=r;};
 const attach=(token,doc,at=Date.now())=>{if(!active||at>=deadline||total>=64||segments.length>=8||!(/^[a-f0-9-]{36}$/i.test(token))||typeof doc!=='string'||!doc)throw Error('连续记录已结束或达到上限');if(segments.some(s=>s.token===token||s.doc===doc))throw Error('重复记录文档');const prev=segments.at(-1);if(prev&&!prev.end)prev.end='navigation-unconfirmed';segments.push({token,doc,events:[],end:null,expected:null});};
 const receive=(m,sender,at=Date.now())=>{if(!active||at>=deadline||m?.type!=='jingsouActionChain'||sender?.tab?.id!==tabId||sender.frameId!==0)return false;let o;try{o=new URL(sender.url).origin;}catch{return false;}if(o!==site)return false;const s=segments.find(x=>x.token===m.token&&x.doc===sender.documentId);if(!s||!Number.isInteger(m.seq)||m.seq<0||m.seq>64)return false;
  if(m.kind==='event'){const e=m.event;if(!e||Object.keys(e).sort().join(',')!=='kind,selector,signals'||!['click','link','field','choice','file','submit','submit-trigger','pagination','scroll','unsupported','route','open-trigger','search-control','upload-control','next-control','image-candidate','result-container','result-card','result-title','result-link','result-cover','select-choice','check-choice','modal-opened','modal-closed','busy-started','busy-ended','alert-present','alert-cleared','download-link','result-no-cover'].includes(e.kind)||!(e.selector===null&&['scroll','route','modal-opened','modal-closed','busy-started','busy-ended','alert-present','alert-cleared','result-no-cover'].includes(e.kind)||typeof e.selector==='string'&&e.selector.length<=512&&/^body(?: > [a-z][a-z0-9-]*:nth-of-type\([1-9]\d{0,4}\)){1,16}$/.test(e.selector))||!e.signals||Object.keys(e.signals).sort().join(',')!=='alert,busy,modal'||Object.values(e.signals).some(v=>typeof v!=='boolean')||m.seq<1||s.events.some(x=>x.seq===m.seq)||total>=64||s.expected!==null&&m.seq>s.expected)return false;const edge={'modal-opened':['modal',true],'modal-closed':['modal',false],'busy-started':['busy',true],'busy-ended':['busy',false],'alert-present':['alert',true],'alert-cleared':['alert',false]}[e.kind];if(edge&&(e.selector!==null||e.signals[edge[0]]!==edge[1])||e.kind==='result-no-cover'&&e.selector!==null)return false;s.events.push({seq:m.seq,event:{kind:e.kind,selector:e.selector,signals:{...e.signals}}});total++;return true;}
  if(!['stopped','expired','limit','context-changed','navigation'].includes(m.kind)||m.event!==null||s.expected!==null||s.events.some(x=>x.seq>m.seq))return false;s.end=m.kind;s.expected=m.seq;return true;
 };
 const result=()=>({version:1,site,state:reason,...(sessionId?{sessionId}:{}),segments:segments.map((s,index)=>{const rows=[...s.events].sort((a,b)=>a.seq-b.seq);return {events:rows.map(r=>({...r.event,...(sessionId?{eventId:globalThis.JingSouIdentity.createActionEventId(sessionId,'document-'+(index+1),r.seq)}:{})})),end:s.end||'unconfirmed',complete:s.expected!==null&&s.expected===rows.length&&rows.every((r,i)=>r.seq===i+1)};}),deployable:false,liveVerified:false});
 return {attach,receive,finish,result,active:()=>active,full:()=>total>=64,deadline,hasDocument:d=>segments.some(s=>s.doc===d)};
}
// Only sanitized observation data survives a restart. Never persist live tokens,
// tab/document identifiers, URLs, input values, or a grant to replay actions.
const ACTION_ARCHIVE_KEY='resourceActionArchivesV1',ACTION_ARCHIVE_TTL=30*86400000;
function validateActionSnapshot(trace){
 const legacy='deployable,liveVerified,segments,site,state,version';
 const withSession='deployable,liveVerified,segments,sessionId,site,state,version';
 const keys=trace&&Object.keys(trace).sort().join(',');
 const hasSession=keys===withSession;
 if(!trace||keys!==legacy&&!hasSession||trace.version!==1||trace.deployable!==false||trace.liveVerified!==false||
    hasSession&&(typeof trace.sessionId!=='string'||!/^session:[a-f0-9-]{36}$/i.test(trace.sessionId))||
    !['recording','stopped','expired','limit','scope-ended','document-revisited','observation-interrupted','context-changed','tab-closed','permission-changed','recovered'].includes(trace.state)||
    !Array.isArray(trace.segments)||trace.segments.length>8)throw Error('记录快照无效');
 const m=createActionChain(trace.site,0,0);let count=0;
 for(const [i,seg] of trace.segments.entries()){
  if(!seg||Object.keys(seg).sort().join(',')!=='complete,end,events'||!Array.isArray(seg.events)||typeof seg.complete!=='boolean'||
     !['stopped','expired','limit','context-changed','navigation','navigation-unconfirmed','unconfirmed'].includes(seg.end)||
     seg.complete&&!['stopped','expired','limit','context-changed','navigation'].includes(seg.end)||(count+=seg.events.length)>64)throw Error('记录分段无效');
  const token='00000000-0000-4000-8000-'+String(i+1).padStart(12,'0'),doc='archive-'+i,
    sender={tab:{id:0},frameId:0,documentId:doc,url:trace.site};
  m.attach(token,doc,1);
  for(const [j,raw] of seg.events.entries()){
   if(!raw||!['kind,selector,signals','eventId,kind,selector,signals'].includes(Object.keys(raw).sort().join(',')))throw Error('记录事件字段无效');
   const event={kind:raw.kind,selector:raw.selector,signals:raw.signals};
   if(hasSession){
    const expected='event:'+JSON.stringify([trace.sessionId,'document-'+(i+1),j+1]);
    if(raw.eventId!==expected)throw Error('记录事件身份不匹配');
   }else if(Object.prototype.hasOwnProperty.call(raw,'eventId'))throw Error('旧记录不得混入未绑定事件身份');
   if(!m.receive({type:'jingsouActionChain',token,kind:'event',seq:j+1,event},sender,2))throw Error('记录事件无效');
  }
 }
 return JSON.parse(JSON.stringify(trace));
}
function actionArchiveRows(raw,now=Date.now()){
 if(raw===undefined)return [];if(!Array.isArray(raw)||raw.length>12)throw Error('学习历史存储损坏');const ids=new Set();return raw.map(row=>{if(!row||Object.keys(row).sort().join(',')!=='at,id,revision,trace'||!/^[a-f0-9-]{36}$/i.test(row.id)||ids.has(row.id)||!Number.isSafeInteger(row.revision)||row.revision<1||!Number.isSafeInteger(row.at)||row.at<0||row.at>now)throw Error('学习历史记录无效');ids.add(row.id);return {...row,trace:validateActionSnapshot(row.trace)};}).filter(row=>now-row.at<=ACTION_ARCHIVE_TTL);
}
async function saveActionArchive(storage,locks,id,trace,expectedRevision=0,clock=Date.now){
 if(!storage||!locks?.request||!/^[a-f0-9-]{36}$/i.test(id)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw Error('学习历史写入上下文无效');const clean=validateActionSnapshot(trace);
 return locks.request(ACTION_ARCHIVE_KEY,async()=>{const at=clock(),rows=actionArchiveRows((await storage.get(ACTION_ARCHIVE_KEY))[ACTION_ARCHIVE_KEY],at),old=rows.find(r=>r.id===id);if((old?.revision||0)!==expectedRevision||old&&old.trace.site!==clean.site)throw Error('学习历史版本已变化');if(!old&&rows.length>=12)throw Error('学习历史已满，请先清理');const next={id,at,revision:expectedRevision+1,trace:clean},all=[...rows.filter(r=>r.id!==id),next];await storage.set({[ACTION_ARCHIVE_KEY]:all});const read=actionArchiveRows((await storage.get(ACTION_ARCHIVE_KEY))[ACTION_ARCHIVE_KEY],clock());if(signature(read)!==signature(all))throw Error('学习历史写入未确认');return next.revision;});
}
async function deleteActionArchive(storage,locks,id,revision){return locks.request(ACTION_ARCHIVE_KEY,async()=>{const rows=actionArchiveRows((await storage.get(ACTION_ARCHIVE_KEY))[ACTION_ARCHIVE_KEY]),row=rows.find(r=>r.id===id);if(!row||row.revision!==revision||row.trace.state==='recording'&&Date.now()-row.at<120000)throw Error('学习历史已变化或仍在记录');const next=rows.filter(r=>r.id!==id);await storage.set({[ACTION_ARCHIVE_KEY]:next});if(signature(actionArchiveRows((await storage.get(ACTION_ARCHIVE_KEY))[ACTION_ARCHIVE_KEY]))!==signature(next))throw Error('学习历史删除未确认');});}
function restoreActionArchive(row){const trace=validateActionSnapshot(row.trace);return {...trace,state:'recovered',segments:trace.segments.map(s=>({...s,complete:false})),deployable:false,liveVerified:false};}
// A manually ordered bundle of independent, explicitly authorized captures.
// A scope change is NOT an observed transition and never compiles to replay.
function joinActionArchives(rows){if(!Array.isArray(rows)||rows.length<2||rows.length>8||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('请选择2至8份不同记录');return {version:1,kind:'review-only-multi-scope',captures:rows.map((r,i)=>({order:i+1,trace:restoreActionArchive(r),transition:i?'manual-unverified':'start'})),deployable:false,liveVerified:false};}
// Build explicitly bounded evidence chains. UI state is not a network receipt;
// recovery and original-image clues are never promoted to certification.
function actionEvidenceReview(raw){const chain=validateActionSnapshot(raw),rows=[];for(const [i,segment] of chain.segments.entries()){let pending=null,error=null;for(const [j,e] of segment.events.entries()){const ref={document:i+1,step:j+1};if(['file','submit','submit-trigger'].includes(e.kind))pending=ref;if(pending&&['busy-ended','result-container','route'].includes(e.kind))rows.push({kind:'success-candidate',from:pending,to:ref,signal:e.kind,serverAccepted:false});if(e.kind==='alert-present'||e.signals.alert)error=ref;if(error&&e.kind==='alert-cleared'){rows.push({kind:'recovery-candidate',from:error,to:ref,signal:e.kind,retryAuthorized:false});error=null;}if(['download-link','image-candidate'].includes(e.kind))rows.push({kind:'original-candidate',from:ref,to:ref,signal:e.kind,originalCertified:false});}}return {version:1,rows,missing:['server-receipt','original-source-proof','recovery-replay-proof'],deployable:false,liveVerified:false};}
function inferActionChain(chain){
 const stages=Object.fromEntries(WORKFLOW_STAGES.map(k=>[k,[]])),actions=[];let previous=null;
 for(const [i,s] of chain.segments.entries()){previous=null;for(const e of s.events){const a={step:actions.length+1,document:i+1,...e,requiresHumanReview:true};actions.push(a);const add=(k,h)=>stages[k].push({step:a.step,document:a.document,selector:a.selector,action:h,state:'recorded-candidate'});
 if(['click','open-trigger','search-control','upload-control'].includes(e.kind))add('entry',e.kind+'-candidate');if(e.kind==='modal-opened'||e.kind==='modal-closed')add('popup',e.kind);else if(previous&&!previous.signals.modal&&e.signals.modal)add('popup','modal-observed-after-prior-action');if(['field','choice','select-choice','check-choice','file','submit','submit-trigger'].includes(e.kind))add('submit',e.kind);if(e.kind==='result-container'){add('collect','repeated-card-container-candidate');add('success','result-structure-not-success-proof');}if(['result-card','result-title','result-link','result-cover','result-no-cover'].includes(e.kind))add('collect',e.kind+'-candidate');if(e.kind==='route')add('success','same-origin-route-change-not-success-proof');if(e.kind==='pagination'||e.kind==='scroll'||e.kind==='next-control')add('pagination',e.kind);if(['link','image-candidate','download-link'].includes(e.kind))add('original','link-or-image-needs-source-review');if(e.kind==='alert-cleared')add('recovery','alert-cleared-not-recovery-proof');if(e.signals.alert||['unsupported','alert-present'].includes(e.kind))add('recovery','inspect-alert-or-unsupported');if(e.kind==='busy-started')add('success','busy-started-not-success-proof');if(e.kind==='busy-ended'||previous?.signals.busy&&!e.signals.busy)add('success','busy-cleared-not-success-proof');previous=e;}}
 return {collectionDrafts:inferCollectionDrafts(chain),uploadDraft:inferUploadDraft(actions,chain),format:'jingsou-multi-document-action-candidate',version:1,site:chain.site,actions,stages,missing:WORKFLOW_STAGES.filter(k=>!stages[k].length),gaps:chain.segments.map((s,i)=>({document:i+1,end:s.end,complete:s.complete})),liveVerified:false,deployable:false};
}
// Produce a real editable schema candidate, never authorize replay. Field values
// are deliberately not learned; an explicit human choice is needed for each.
function inferUploadDraft(actions,chain){
 const files=actions.filter(a=>a.kind==='file');if(files.length!==1)return {ready:false,editable:false,reasons:['需要唯一实际文件选择观察'],selector:null,plan:null};const file=files[0],before=actions.filter(a=>a.step<file.step),after=actions.filter(a=>a.step>file.step),blocked=[],required=[],steps=[];
 if(chain.segments.length!==1||!chain.segments[0].complete||chain.segments[0].end!=='stopped'||chain.state!=='stopped'||actions.some(a=>a.kind==='route'))blocked.push('跨文档、路由变化或不完整记录不得转换为同文档上传草稿');
 const passive=new Set(['search-control','upload-control','next-control','image-candidate','result-container','result-card','result-title','result-link','result-cover','result-no-cover','modal-opened','modal-closed','busy-started','busy-ended','alert-cleared','result-changed']);
 for(const a of before){if(passive.has(a.kind))continue;if(a.kind==='open-trigger'){const next=before.find(x=>x.step>a.step&&!passive.has(x.kind))||file;const expect=next.selector;if(!expect||expect===a.selector)blocked.push('展开后的控件需人工明确');steps.push({kind:'open',selector:a.selector,expect});}else if(['field','select-choice','check-choice'].includes(a.kind)){const [kind,key]=({field:['text','value'],'select-choice':['select','index'],'check-choice':['check','checked']})[a.kind];steps.push({kind,selector:a.selector,[key]:null});required.push({step:steps.length,kind,key,selector:a.selector});}else blocked.push('有无法自动映射的前置动作 '+a.kind);}
 const active=after.filter(a=>!passive.has(a.kind)),submits=active.filter(a=>a.kind==='submit-trigger');if(active.some(a=>!['submit-trigger','submit'].includes(a.kind))||submits.length>1||active.filter(a=>a.kind==='submit').length>1||active.some(a=>a.kind==='submit')&&!submits.length)blocked.push('上传后的提交序列需要人工核对');if(steps.length>8||new Set(steps.map(s=>s.selector)).size!==steps.length||steps.some(s=>!s.selector||s.selector===file.selector)||submits.some(s=>s.selector===file.selector||steps.some(x=>x.selector===s.selector))||!steps.length&&!submits.length)blocked.push('操作序列不满足现有复杂上传规则边界');
 // Null placeholders are deliberately rejected by the existing production normalizer.
 return {ready:!blocked.length&&!required.length,editable:!blocked.length,reasons:[...new Set([...blocked,...(required.length?['必须人工填写辅助字段的值或选项'] :[])])],required,selector:file.selector,plan:{steps,submitSelector:submits[0]?.selector||''},requiresHumanReview:true};
}
// Convert a complete, adjacent structural field group to the existing rule
// schema. No content, links, class names or page-specific data are exported.
function inferCollectionDrafts(chain){
 const found=new Map();for(const [i,segment] of chain.segments.entries()){if(!segment.complete||!['stopped','navigation'].includes(segment.end))continue;const events=segment.events;for(let j=0;j+4<events.length;j++){const group=events.slice(j,j+5),kind=group[4].kind;if(group.slice(0,4).map(e=>e.kind).join(',')!=='result-container,result-card,result-title,result-link'||!['result-cover','result-no-cover'].includes(kind))continue;const [parent,card,title,link,cover]=group.map(e=>e.selector);if(!parent||!card?.startsWith(parent+' > ')||![title,link,...(kind==='result-cover'?[cover]:[])].every(x=>x?.startsWith(card+' > '))||kind==='result-no-cover'&&cover!==null)continue;const suffix=card.slice(parent.length),match=/^ > ([a-z][a-z0-9-]*):nth-of-type\(1\)$/.exec(suffix);if(!match)continue;const relative=x=>':scope'+x.slice(card.length),rule={card:parent+' > '+match[1],title:relative(title),link:relative(link),cover:kind==='result-cover'?relative(cover):''};if(!Object.values(rule).every(x=>x.length<=512))continue;const key=JSON.stringify(rule);if(!found.has(key))found.set(key,{document:i+1,rule,requiresHumanReview:true});}}return [...found.values()];
}
function updateWorkflowObservation(raw,edge,now=Date.now()){
 const {pack}=workflowDraft(raw,now),observations=pack.observations||[];
 if(observations.some(o=>o.after.node===edge?.after?.node))throw Error('已有同一行为边观察；可修订人工判定，重新操作须记录新后继节点');
 const path=workflowPath(pack.evidence,pack.terminal),order=new Map(path.map((n,i)=>[n.id,i]));
 const next=[...observations,edge].sort((a,b)=>(order.get(a?.after?.node)??-1)-(order.get(b?.after?.node)??-1));
 return workflowDraft({...pack,version:Math.max(pack.version,3),observations:next},now);
}
// Correct the human verdict only; the original timestamps and receipts remain unchanged.
function reviseWorkflowObservationVerdict(raw,nodeId,verdict,now=Date.now()){
 const {pack}=workflowDraft(raw,now),observations=pack.observations||[];
 if(!observations.some(o=>o.after.node===nodeId)||!['expected','unexpected','uncertain'].includes(verdict))throw Error('请选择已观察的行为边及有效人工判定');
 return workflowDraft({...pack,observations:observations.map(o=>o.after.node===nodeId?{...o,verdict}:o)},now);
}
// Read-only preflight input shared by learner and future execution review.
function workflowPreflightPlan(review,nodeId){
 const path=workflowPath(review.pack.evidence,review.pack.terminal),node=path.find(n=>n.id===nodeId);
 if(!node||node.truncated||node.transitionEvidenceVersion!==1)throw Error('动作预检节点不属于当前有效行为链');
 const refs=workflowBindings(review.pack.bindings||[],path).filter(b=>b.node===nodeId).map(({feature,selector})=>({feature,selector}));
 if(!refs.length)throw Error('当前节点没有结构化控件引用');
 return {node:node.id,revisionHash:node.revisionHash,refs,execution:'read-only-preflight'};
}
function parseWorkflow(text,now=Date.now()){if(typeof text!=='string'||new TextEncoder().encode(text).length>WORKFLOW_LIMIT)throw Error('行为链规则包超限');return workflowDraft(JSON.parse(text),now);}
function workflowProjection(text,now=Date.now()){
 const review=parseWorkflow(text,now);if(!review.projection)throw Error('不能交给正式执行器：'+review.reasons.join('；'));
 const {site,template,rule,previousRule}=review.pack;const row={site,template,rule,terms:[]};
 // Use the SAME deployment, negative evidence, sample verification and revision journal path.
 return previousRule?upgradePack([{...row,previousRule}]):multiPack([row]);
}
// Explicit trial uses the same registry identity, predecessor and negative-evidence gates.
// Planning itself never opens a tab or grants permission.
function samplePageUrls(site,template,rule,first,second,bothKeywords=false){
 const C=root.ResourceCollector||require('./collector.js'),H=root.ResourceHub||require('./core.js');
 if([first,second].some(q=>typeof q!=='string'||!q.trim()||q.length>512)||first.normalize('NFKC').trim().toLowerCase()===second.normalize('NFKC').trim().toLowerCase())throw Error('请输入两个不同关键词');
 const urls=[first,second].map(q=>H.searchUrl(site,template,q));
 const firstPages=C.pageUrls(urls[0],rule,template),secondPages=bothKeywords?C.pageUrls(urls[1],rule,template):[urls[1]];
 const pages=[...urls,...firstPages.slice(1),...secondPages.slice(1)];
 if(new Set(pages).size!==pages.length||pages.length>6)throw Error('核验地址重复或超限');
 return {urls,pages,...(secondPages.length>1?{pageGroups:[firstPages,secondPages]}:{})};
}
// One compiler shared by trial, verified deployment and normal search.
function workflowFormAction(review,query,url){
 const f=review.pack.formReplay;if(!f)return null;if(!review.projection)throw Error('表单行为链尚未通过人工观察门禁');
 const selector=review.pack.bindings.find(b=>b.node===f.node&&b.feature==='search').selector;
 const params=[...new URL(review.pack.template.replace('{query}','JINGSOU_WORKFLOW_QUERY')).searchParams];
 const [key]=params.find(([,value])=>value==='JINGSOU_WORKFLOW_QUERY'),pageParam=review.pack.rule.pagination?.param;
 const expected=params.map(([name,value])=>[name,name===key?query:value]);
 const H=root.ResourceHub||require('./core.js');if(typeof query!=='string'||/[\x00-\x1f\x7f]/.test(query)||H.searchUrl({url:review.pack.site},review.pack.template,query)!==url||(f.method==='POST'?JSON.stringify([...new URL(url).searchParams])!==JSON.stringify(expected):new URL(url).search!==('?'+new URLSearchParams(expected).toString())))throw Error('V4 原生表单编码与已登记模板不一致，请使用编码一致的关键词');
 return {entryUrl:f.entryUrl,selector,key,query,...(pageParam?{pageParam}:{}),...(f.disclosure?{disclosure:f.disclosure}:{}),...(f.method==='POST'?{method:f.method,actionUrl:f.actionUrl}:{})};
}
function workflowTrialPlan(text,sites,templates,existing,experience,first,second,now=Date.now()){
 const pack=workflowProjection(text,now),[row]=deploymentPlan(pack,sites,templates,existing);
 if(rejectedForDeployment(experience,row.site,row.rule))throw Error('存在本站人工反例');
 const review=parseWorkflow(text,now);
 const plan={row,...samplePageUrls({url:row.site},row.template,row.rule,first,second,!!review.pack.formReplay)};
 const f=workflowFormAction(review,first,plan.urls[0]);
 if(f){workflowFormAction(review,second,plan.urls[1]);const {query,...action}=f;plan.formReplay={...action,queries:[first,second]};}
 return plan;
}
function parseExecutionPack(text){if(typeof text!=='string'||new TextEncoder().encode(text).length>MULTI_LIMIT)throw Error('规则包超限');const raw=JSON.parse(text);return raw?.format===WORKFLOW_FORMAT?workflowProjection(text):parseMultiPack(text);}
// Version 2 is an explicit compare-and-swap update package. Exact previous rules are mandatory.
function upgradePack(rows){const base=multiPack(rows),entries=base.entries.map((row,i)=>{const old=rows[i].previousRule;if(!old||typeof old!=='object')throw Error('升级规则缺少明确旧版本');const previousRule=normalizedRule(old);if(signature(previousRule)===signature(row.rule))throw Error('升级前后规则相同');return {...row,previousRule};});return {...base,version:2,entries};}
function parseMultiPack(text){if(typeof text!=='string'||new TextEncoder().encode(text).length>MULTI_LIMIT)throw Error('多站规则包超限');const raw=JSON.parse(text),pack=raw?.version===2?upgradePack(raw.entries):multiPack(raw?.entries);if(signature(raw)!==signature(pack))throw Error('规则包未知字段、版本或非规范内容');return pack;}
// Only new rules, on an exact unique registered site+template. No replacement.
function deploymentPlan(pack,sites,templates,existing){const upgrade=pack.version===2,rows=(upgrade?upgradePack(pack.entries):multiPack(pack.entries)).entries,used=new Set();return rows.map(row=>{const matches=sites.filter(x=>!x.disabled&&origin(x.url)===row.site&&templates[x.id]===row.template);if(matches.length!==1)throw Error('站点模板不存在或不唯一：'+row.site);const id=matches[0].id;if(used.has(id))throw Error('重复部署目标');used.add(id);const current=existing[id]?signature(normalizedRule(existing[id])):null,desired=signature(row.rule);if(upgrade){if(current===desired)return {...row,id,unchanged:true};if(current!==signature(row.previousRule))throw Error('旧版本冲突：'+row.site);return {...row,id,unchanged:false,upgrade:true};}if(current&&current!==desired)throw Error('正式规则冲突：'+row.site);return {...row,id,unchanged:!!existing[id]};});}
// Read-only proposal inspection. The actual deployment must still rerun all checks and verify live pages.
function reviewMultiPack(text,sites,templates,existing,experience){const pack=parseExecutionPack(text),plan=deploymentPlan(pack,sites,templates,existing);return {version:pack.version,entries:plan.map(row=>({site:row.site,id:row.id,status:row.unchanged?'unchanged':rejectedForDeployment(experience,row.site,row.rule)?'negative-evidence':row.upgrade?'upgrade-pending':'add-pending',card:row.rule.card,pagination:!!row.rule.pagination})),liveVerified:false};}
// Read-only, derived registry: never writes or merges heterogeneous rule stores.
function registrySnapshot(sites,templates,existing,rawJournal,leads=[],prefixRules=[]){const latest=new Map();for(const entry of journal(rawJournal).entries)latest.set(entry.id,entry);const known=new Map(leads.map(row=>[origin(row.home),row]));const hosts=new Map(prefixRules.flatMap(row=>row.hosts.map(host=>[host,row])));return sites.filter(x=>!x.disabled).map(site=>{const url=origin(site.url),template=templates[site.id]||null,rule=existing[site.id]?normalizedRule(existing[site.id]):null,rev=latest.get(site.id),lead=known.get(url),host=lead?.sourceHost||new URL(url).hostname,hint=hosts.get(host),pin=['pinterest.com','www.pinterest.com','i.pinimg.com'].includes(new URL(url).hostname);const revision=!rev?'untracked':rev.site===url&&rev.template===template&&rule&&signature(rev.rule)===signature(rule)?'current':'drift';return {id:site.id,site:url,search:!!template,collection:!!rule,revision,revisionNumber:rev?.rev||null,hdSource:lead?{host:lead.sourceHost,line:lead.line}:null,hdPrefixRule:hint?.id||null,...(pin?{hdCandidateRule:'pinimg-originals',hdCandidateSourceLine:25201}:{}),pagination:rule?.pagination||null,networkPolicy:'existing-guarded',liveVerified:false};});}
// Bounded append-only deployment journal; no automatic pruning or replay.
const JOURNAL_KEY='resourceHubAlphaV1RuleRevisions',JOURNAL_MAX=200,JOURNAL_BYTES=2*1024*1024;
function journal(raw){if(raw===undefined)return {version:1,entries:[]};if(!raw||raw.version!==1||!Array.isArray(raw.entries)||raw.entries.length>JOURNAL_MAX)throw Error('规则修订历史损坏');const entries=raw.entries.map((e,i)=>{if(!e||e.rev!==i+1||!Number.isSafeInteger(e.at)||e.at<0||e.at>8640000000000000||typeof e.id!=='string'||!/^\d+(?:\.\d+)*$/.test(e.id)||e.id.length>256||!['add','upgrade','reverify'].includes(e.action))throw Error('规则修订记录损坏');const row=multiPack([e]).entries[0],previousRule=e.previousRule===null?null:normalizedRule(e.previousRule);if((e.action==='add')!==(previousRule===null)||e.action==='reverify'&&(!e.formReplay||!e.workflowSource||!previousRule||signature(previousRule)!==signature(row.rule))||e.action==='upgrade'&&signature(previousRule)===signature(row.rule))throw Error('规则修订前后不一致');return {...row,rev:e.rev,at:e.at,id:e.id,action:e.action,previousRule,...(e.workflowSource!==undefined?{workflowSource:workflowSource(e.workflowSource)}:{}),...(e.formReplay===true&&e.workflowSource?{formReplay:true}:{})};});const out={version:1,entries};if(signature(out)!==signature(raw)||new TextEncoder().encode(signature(out)).length>JOURNAL_BYTES)throw Error('规则修订历史损坏或超限');return out;}
function appendJournal(raw,plan,at=Date.now()){const next=journal(raw);for(const row of plan.filter(x=>!x.unchanged)){if(row.formReplay!==true&&next.entries.some(e=>e.formReplay&&(e.id===row.id||e.site===row.site&&e.template===row.template)))throw Error('正式表单规则不得被未核验的采集修订覆盖；须重新核验部署');if(row.formReplay!==undefined&&(row.formReplay!==true||!row.workflowSource))throw Error('V4 部署缺少已核验的修订来源');next.entries.push({...multiPack([row]).entries[0],rev:next.entries.length+1,at,id:row.id,action:row.reverify?'reverify':row.upgrade?'upgrade':'add',previousRule:row.upgrade||row.reverify?normalizedRule(row.previousRule):null,...(row.workflowSource!==undefined?{workflowSource:workflowSource(row.workflowSource)}:{}),...(row.formReplay===true&&row.workflowSource?{formReplay:true}:{})});}return journal(next);}
// Manual edits for configured sites share the existing journal schema. Unconfigured sites retain legacy save behavior.
function manualRevisionPlan(site,template,previousRule,rule){if(!template)return null;const row=multiPack([{site:origin(site.url),template,rule,terms:[]}]).entries[0];const old=previousRule?normalizedRule(previousRule):null;if(old&&signature(old)===signature(row.rule))return null;return [{...row,id:site.id,upgrade:!!old,previousRule:old}];}
// Prepare a guarded V2 rollback package only; deployment still requires the existing dual-page verification.
function rollbackPack(raw,rev,sites,templates,existing){const row=journal(raw).entries.find(x=>x.rev===rev);if(!row||!row.previousRule||row.action==='reverify')throw Error('没有可回退的旧采集规则');const pack=upgradePack([{site:row.site,template:row.template,rule:row.previousRule,previousRule:row.rule,terms:row.terms}]);const plan=deploymentPlan(pack,sites,templates,existing);if(plan[0].id!==row.id||plan[0].unchanged)throw Error('当前规则或网站身份已变化');return pack;}
async function digest(value){const encoded=new TextEncoder().encode(signature(value));if(encoded.length>LIMIT)throw Error('经验备份超限');const cryptoApi=root.crypto||require('node:crypto').webcrypto;return Array.from(new Uint8Array(await cryptoApi.subtle.digest('SHA-256',encoded)),x=>x.toString(16).padStart(2,'0')).join('');}
async function exportBackup(storage,locks){if(!locks||typeof locks.request!=='function')throw Error('经验库锁不可用');return locks.request(KEY,async()=>{const raw=(await storage.get(KEY))[KEY];let kind='valid',data;try{data=readDb(raw);}catch{kind='forensic';data=raw;}const payload={format:FORMAT,version:1,kind,data};return {...payload,sha256:await digest(payload)};});}
async function restoreBackup(storage,locks,backup){if(!locks||typeof locks.request!=='function')throw Error('经验库锁不可用');if(!backup||backup.format!==FORMAT||backup.version!==1||backup.kind!=='valid'||!/^([a-f0-9]{64})$/.test(backup.sha256)||Object.keys(backup).sort().join(',')!=='data,format,kind,sha256,version')throw Error('仅支持有效经验备份');const payload={format:backup.format,version:backup.version,kind:backup.kind,data:backup.data};if(await digest(payload)!==backup.sha256)throw Error('经验备份校验不一致');const incoming=readDb(backup.data);if(!backup.data)throw Error('经验备份缺少数据');return locks.request(KEY,async()=>{const current=readDb((await storage.get(KEY))[KEY]);const common=Math.min(current.entries.length,incoming.entries.length);for(let i=0;i<common;i++)if(signature(current.entries[i])!==signature(incoming.entries[i]))throw Error('经验历史分叉，拒绝覆盖');if(incoming.entries.length<=current.entries.length)return {status:'unchanged',total:current.entries.length};await storage.set({[KEY]:incoming});const actual=readDb((await storage.get(KEY))[KEY]);if(signature(actual)!==signature(incoming))throw Error('经验恢复回读不一致');return {status:'restored',total:actual.entries.length};});}
// Revision backups restore evidence only, never deploy or roll back active rules.
const JOURNAL_FORMAT='jingsou-rule-revisions',JOURNAL_BACKUP_LIMIT=JOURNAL_BYTES+4096;
async function journalBackup(raw){const data=journal(raw),payload={format:JOURNAL_FORMAT,version:1,data};return {...payload,sha256:await digest(payload)};}
async function journalRestorePlan(raw,backup){if(!backup||Object.keys(backup).sort().join(',')!=='data,format,sha256,version'||backup.format!==JOURNAL_FORMAT||backup.version!==1||!(/^[a-f0-9]{64}$/).test(backup.sha256)||!backup.data)throw Error('修订备份格式无效');const incoming=journal(backup.data),payload={format:JOURNAL_FORMAT,version:1,data:incoming};if(await digest(payload)!==backup.sha256)throw Error('修订备份校验不一致');const current=journal(raw);for(let i=0;i<Math.min(current.entries.length,incoming.entries.length);i++)if(signature(current.entries[i])!==signature(incoming.entries[i]))throw Error('修订历史分叉，拒绝覆盖');if(incoming.entries.slice(current.entries.length).some(e=>e.formReplay)||incoming.entries.slice(current.entries.length).some(e=>current.entries.some(old=>old.id===e.id&&old.formReplay)))throw Error('备份只能恢复历史证据，不能导入或撤销 V4 动作部署授权；请重新核验');return incoming.entries.length>current.entries.length?{status:'restored',data:incoming}:{status:'unchanged',data:current};}
// Durable drafts only: immutable revisions, scoped by origin and mode. No runtime lease,
// marker identity, approval, execution receipt or automatic replay is restored.
const WORKFLOW_JOURNAL_KEY='resourceAdaptiveWorkflowRevisionsV1',WORKFLOW_JOURNAL_MAX=64,WORKFLOW_JOURNAL_BYTES=2*1024*1024;
function workflowJournal(raw,now=Date.now()){
 if(raw===undefined)return {version:1,entries:[]};
 if(!raw||raw.version!==1||!Array.isArray(raw.entries)||raw.entries.length>WORKFLOW_JOURNAL_MAX||new TextEncoder().encode(JSON.stringify(raw)).length>WORKFLOW_JOURNAL_BYTES)throw Error('行为链修订库损坏或超限');
 const heads=new Map(),entries=[];for(const e of raw.entries){
  if(!e||Object.keys(e).sort().join(',')!=='at,pack,parent,rev'||e.rev!==entries.length+1||!Number.isSafeInteger(e.at)||e.at<0||e.at>now)throw Error('行为链修订记录无效');
  const pack=parseWorkflow(JSON.stringify(e.pack),e.at).pack,key=signature([pack.site,pack.mode]),previous=heads.get(key);
  if(e.parent!==(previous?.rev||null)||previous&&e.at<previous.at||signature(pack)!==signature(e.pack)||previous&&signature(previous.pack)===signature(pack))throw Error('行为链修订前序或内容无效');
  const row={rev:e.rev,parent:e.parent,at:e.at,pack};entries.push(row);heads.set(key,row);
 }
 const out={version:1,entries};if(signature(raw)!==signature(out))throw Error('行为链修订库含未知字段');return out;
}
async function workflowHeadToken(row){return row?{rev:row.rev,sha256:await digest(row)}:null;}
async function workflowHistory(storage,site,now=Date.now()){
 if(origin(site)!==site||!storage?.get)throw Error('行为链修订来源无效');
 const db=workflowJournal((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY],now),rows=db.entries.filter(e=>e.pack.site===site),heads={keyword:null,image:null};
 for(const mode of Object.keys(heads))heads[mode]=await workflowHeadToken(rows.filter(e=>e.pack.mode===mode).at(-1));return {rows,heads};
}
// A saved scope may only execute its exact current immutable draft. Untracked
// external imports retain the legacy verification path, never acquire provenance.
async function workflowExecutionFence(storage,text,expected=undefined,now=Date.now()){
 const pack=parseWorkflow(text,now).pack,db=workflowJournal((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY],now),head=db.entries.filter(e=>e.pack.site===pack.site&&e.pack.mode===pack.mode).at(-1);
 if(head&&signature(head.pack)!==signature(pack))throw Error('行为链不是当前已保存修订，请读取最新版本或明确另存后重新核验');
 const token=await workflowHeadToken(head);
 if(expected!==undefined&&signature(expected)!==signature(token))throw Error('行为链修订已变化，请重新核验');
 return token;
}
// Only an explicitly verified form deployment marker authorizes this path.
// An old journal row with workflowSource alone is NOT a replay authorization.
// Resolve the last deployed action by registry identity, not by an old draft.
// A moved/duplicated bookmark must not silently become a direct GET fallback.
async function formalWorkflowEntry(storage,row,template){
 const revisions=journal((await storage.get(JOURNAL_KEY))[JOURNAL_KEY]).entries;
 const latest=new Map(revisions.map(e=>[e.id,e])),entry=latest.get(row.id);
 if(entry?.formReplay)return entry;
 if(revisions.some(e=>e.formReplay&&(e.id===row.id||e.site===origin(row.url)&&e.template===template)))throw Error('正式 V4 站点身份已变化或重复，须重新核验部署；禁止降级');
 return null;
}
async function formalWorkflowMarker(storage,row,template){
 const entry=await formalWorkflowEntry(storage,row,template);return entry?{source:entry.workflowSource,revision:entry.rev}:null;
}
async function formalWorkflowReview(storage,row,template,rule,now){
 const entry=await formalWorkflowEntry(storage,row,template);if(!entry)return null;
 if(!rule||entry.site!==origin(row.url)||entry.template!==template||signature(entry.rule)!==signature(normalizedRule(rule)))throw Error('正式 V4 规则与部署记录不一致；禁止降级为直接搜索');
 const db=workflowJournal((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY],now),head=db.entries.filter(e=>e.pack.site===entry.site&&e.pack.mode==='keyword').at(-1);
 if(!head||signature(await workflowHeadToken(head))!==signature(entry.workflowSource))throw Error('正式 V4 来源修订已变化，须重新核验部署');
 const review=parseWorkflow(JSON.stringify(head.pack),now);if(!review.projection||!review.pack.formReplay||review.pack.template!==template||signature(review.pack.rule)!==signature(entry.rule))throw Error('正式 V4 规则无法编译');
 if(rejectedForDeployment((await storage.get(KEY))[KEY],entry.site,entry.rule))throw Error('正式 V4 存在人工反例');
 return {entry,review};
}
async function formalWorkflowExport(storage,row,template,rule,now=Date.now()){
 const resolved=await formalWorkflowReview(storage,row,template,rule,now);
 return resolved?resolved.review.pack:null;
}
async function formalWorkflowForm(storage,row,template,rule,query,now=Date.now()){
 const resolved=await formalWorkflowReview(storage,row,template,rule,now);
 if(!resolved)return null;
 const {entry,review}=resolved;
 return {source:entry.workflowSource,revision:entry.rev,...workflowFormAction(review,query,row.url),workflowText:JSON.stringify(review.pack)};
}
function workflowSource(raw){if(!raw||Object.keys(raw).sort().join(',')!=='rev,sha256'||!Number.isSafeInteger(raw.rev)||raw.rev<1||raw.rev>WORKFLOW_JOURNAL_MAX||typeof raw.sha256!=='string'||!/^[a-f0-9]{64}$/.test(raw.sha256))throw Error('行为链来源修订无效');return {rev:raw.rev,sha256:raw.sha256};}
async function saveWorkflowRevision(storage,locks,text,expected,site,verify=async()=>true,clock=Date.now){
 if(!storage?.get||!storage?.set||!locks?.request||typeof verify!=='function'||origin(site)!==site)throw Error('行为链修订存储不可用');
 return locks.request(WORKFLOW_JOURNAL_KEY,async()=>{
  const now=clock(),pack=parseWorkflow(text,now).pack;if(pack.site!==site)throw Error('行为链修订来源不一致');
  const raw=(await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY],db=workflowJournal(raw,now),head=db.entries.filter(e=>e.pack.site===site&&e.pack.mode===pack.mode).at(-1),token=await workflowHeadToken(head);
  if(signature(expected)!==signature(token))throw Error('行为链修订已变化；请先读取当前版本，不覆盖');
  if(await verify()!==true||signature((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY])!==signature(raw))throw Error('行为链草稿或修订库已变化');
  if(head&&signature(head.pack)===signature(pack))return {status:'unchanged',rev:head.rev,token};
  const row={rev:db.entries.length+1,parent:head?.rev||null,at:now,pack},next=workflowJournal({version:1,entries:[...db.entries,row]},now),nextToken=await workflowHeadToken(row);
  if(await verify()!==true||signature((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY])!==signature(raw))throw Error('行为链草稿或修订库已变化');
  await storage.set({[WORKFLOW_JOURNAL_KEY]:next});if(signature(workflowJournal((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY],now))!==signature(next))throw Error('行为链修订写入未确认，请先读取版本，不自动重试');
  return {status:'saved',rev:row.rev,token:nextToken};
 });
}
// A durable checkpoint stores no executable payload, raw query, URL or authorization.
// Formal collection can record the observed result document for read-only recovery.
const WORKFLOW_TRIAL_KEY='resourceAdaptiveWorkflowTrialV1';
function workflowTrialCheckpoint(raw){
 if(raw===undefined)return null;
 if(!raw||!['at,completed,digest,phase,recovered,scroll,site,state,total,version','at,binding,completed,digest,phase,recovered,scroll,site,state,total,version'].includes(Object.keys(raw).sort().join(','))||raw.version!==1||origin(raw.site)!==raw.site||typeof raw.digest!=='string'||!/^[a-f0-9]{64}$/.test(raw.digest)||!Number.isSafeInteger(raw.at)||raw.at<0||!Number.isInteger(raw.total)||raw.total<1||raw.total>6||raw.total===1&&(raw.scroll||raw.recovered&&!Object.hasOwn(raw,'binding'))||!Number.isInteger(raw.completed)||raw.completed<0||raw.completed>raw.total||typeof raw.scroll!=='boolean'||typeof raw.recovered!=='boolean'||!['running','failed','verified','acknowledged'].includes(raw.state)||!['pages','recheck','scroll','done'].includes(raw.phase)||((raw.phase!=='pages')&&raw.completed!==raw.total)||raw.phase==='scroll'&&(!raw.scroll||raw.recovered)||raw.phase==='done'&&raw.state!=='verified'&&raw.state!=='acknowledged'||raw.state==='verified'&&raw.phase!=='done')throw Error('试运行检查点损坏，保留原记录');
 if(Object.hasOwn(raw,'binding')){
  const b=raw.binding;
  if(raw.total!==1||!b||Object.keys(b).sort().join(',')!=='documentId,tabId'||!Number.isSafeInteger(b.tabId)||b.tabId<0||typeof b.documentId!=='string'||!b.documentId||b.documentId.length>128)throw Error('正式搜索结果文档凭据损坏');
 }
 return {...raw};
}
function formalWorkflowCheckpointKey(site){return WORKFLOW_TRIAL_KEY+':formal:'+origin(site);}
async function readWorkflowTrialCheckpoint(storage,key=WORKFLOW_TRIAL_KEY){return workflowTrialCheckpoint((await storage.get(key))[key]);}
async function withWorkflowTrialCheckpoint(storage,locks,{text,plan,source,scroll,recover=false,formalPost=false,formalGet=false,reuseVerified=false,isolateFormal=false},action,clock=Date.now){
 const formal=formalPost||formalGet;
 if(!storage?.get||!storage?.set||!locks?.request||typeof action!=='function'||typeof scroll!=='boolean'||typeof recover!=='boolean'||!Array.isArray(plan?.pages)||plan.pages.length<(formal?1:2)||plan.pages.length>6)throw Error('试运行检查点参数无效');
 const pack=parseWorkflow(text,clock()).pack;
 if(reuseVerified&&(!formal||!recover))throw Error('只能在正式搜索恢复时复用已核验文档');
 if(formal&&(formalPost&&formalGet||pack.version!==(formalPost?5:4)||plan.pages.length!==1||scroll||!source))throw Error('正式搜索检查点参数无效');
 const site=origin(plan.row.site),fingerprint=await digest({pack,plan,source,scroll,...(formalPost?{formalPost:true}:formalGet?{formalGet:true}:{})});
 let key=WORKFLOW_TRIAL_KEY;
 if(isolateFormal&&formal){
  key=formalWorkflowCheckpointKey(site);
  if(!await readWorkflowTrialCheckpoint(storage,key)){
   const legacy=await readWorkflowTrialCheckpoint(storage);
   if(legacy?.total===1&&legacy.site===site&&(recover||['running','failed'].includes(legacy.state)))key=WORKFLOW_TRIAL_KEY;
  }
 }
 return locks.request(key,{ifAvailable:true},async held=>{
  if(!held)throw Error('已有试运行检查点正在执行');
  let previous=await readWorkflowTrialCheckpoint(storage,key),row,poisoned=false;
  const pending=previous&&['running','failed'].includes(previous.state);
  if(recover){
   const verified=reuseVerified&&previous?.state==='verified';
   if((!pending&&!verified)||previous.digest!==fingerprint||previous.site!==site||previous.total!==plan.pages.length)throw Error('恢复需要同一规则、修订、关键词及滚动选项的未确认检查点');
   if(formal&&!previous.binding)throw Error('未记录本次提交抵达的结果文档，请人工核对');
   if(verified)return action(async()=>{},{...previous.binding});
  }
  else if(pending)throw Error('已有未确认试运行；请只读复核现有页或人工清除待核对状态');
  async function write(next){poisoned=true;next=workflowTrialCheckpoint(next);if(signature(await readWorkflowTrialCheckpoint(storage,key))!==signature(previous))throw Error('试运行检查点已变化');await storage.set({[key]:next});if(signature(await readWorkflowTrialCheckpoint(storage,key))!==signature(next))throw Error('试运行检查点写入未确认');previous=next;row=next;poisoned=false;}
  await write({version:1,site,digest:fingerprint,at:clock(),total:plan.pages.length,completed:0,phase:'pages',state:'running',scroll,recovered:recover,...(formal&&recover?{binding:previous.binding}:{})});
  let open=true,inFlight=null,invalid=false;
  const step=async(phase,completed,binding)=>{
   if(!open)throw Error('试运行检查点执行已结束');
   if(inFlight){invalid=true;throw Error('试运行检查点并发写入');}
   if(binding!==undefined&&(!formal||recover||row.binding||phase!=='pages'||completed!==0)){invalid=true;throw Error('结果文档凭据写入顺序无效');}
   if(poisoned||row.state!=='running'||!['pages','recheck','scroll'].includes(phase)||!Number.isInteger(completed)||completed<row.completed||completed>row.total||phase!=='pages'&&completed!==row.total||row.phase==='pages'&&(phase==='scroll'||phase==='recheck'&&row.completed!==row.total)||row.phase==='scroll'&&phase!=='scroll'||row.phase==='recheck'&&phase==='pages'||phase==='scroll'&&(!scroll||recover)){invalid=true;throw Error('试运行检查点进度无效');}
   const pending=write({...row,phase,completed,at:clock(),...(binding!==undefined?{binding}:{})});inFlight=pending;
   try{await pending;}catch(error){invalid=true;throw error;}finally{if(inFlight===pending)inFlight=null;}
  };
  try{const result=await action(step,formal&&recover?{...row.binding}:null);open=false;if(inFlight){invalid=true;await inFlight;}if(invalid||row.completed!==row.total||row.phase==='pages'||scroll&&!recover&&row.phase!=='scroll')throw Error('试运行检查点未完成');await write({...row,state:'verified',phase:'done',at:clock()});return result;}
  catch(err){open=false;if(inFlight)try{await inFlight;}catch{}if(!poisoned)await write({...row,state:'failed',at:clock()});throw err;}
 });
}
async function acknowledgeWorkflowTrial(storage,locks,expected,clock=Date.now,key=WORKFLOW_TRIAL_KEY){
 return locks.request(key,{ifAvailable:true},async held=>{if(!held)throw Error('试运行仍占用执行锁');const row=await readWorkflowTrialCheckpoint(storage,key);if(!row||!['running','failed'].includes(row.state)||signature(row)!==signature(expected))throw Error('待核对检查点已变化，请刷新');const next=workflowTrialCheckpoint({...row,state:'acknowledged',at:clock()});await storage.set({[key]:next});if(signature(await readWorkflowTrialCheckpoint(storage,key))!==signature(next))throw Error('人工核对写入未确认');return next;});
}
const api={KEY,MAX,LIMIT,origin,fingerprint,validate,append,rank,rejectedForDeployment,record,withCandidateReview,stats,terms,termIndex,recall,transferDrafts,makeDraftPack,parseDraftPack,HANDOFF_KEY,HANDOFF_TTL,readHandoff,storeHandoff,consumeHandoff,handoffSites,PACK_LIMIT,WORKFLOW_FORMAT,WORKFLOW_LIMIT,WORKFLOW_STAGES,WORKFLOW_JOURNAL_KEY,WORKFLOW_JOURNAL_MAX,WORKFLOW_JOURNAL_BYTES,workflowJournal,workflowHistory,workflowExecutionFence,saveWorkflowRevision,WORKFLOW_TRIAL_KEY,formalWorkflowCheckpointKey,workflowTrialCheckpoint,readWorkflowTrialCheckpoint,withWorkflowTrialCheckpoint,acknowledgeWorkflowTrial,workflowPath,workflowBindings,workflowObservations,workflowObservationSummary,workflowEdgeReview,inferWorkflowSequence,createActionChain,inferActionChain,ACTION_ARCHIVE_KEY,validateActionSnapshot,actionArchiveRows,saveActionArchive,deleteActionArchive,restoreActionArchive,joinActionArchives,actionEvidenceReview,updateWorkflowObservation,reviseWorkflowObservationVerdict,workflowPreflightPlan,workflowDraft,parseWorkflow,workflowProjection,samplePageUrls,workflowTrialPlan,workflowFormAction,formalWorkflowMarker,formalWorkflowForm,formalWorkflowExport,parseExecutionPack,multiPack,parseMultiPack,deploymentPlan,reviewMultiPack,registrySnapshot,MULTI_LIMIT,MULTI_MAX,upgradePack,JOURNAL_KEY,JOURNAL_MAX,journal,appendJournal,manualRevisionPlan,rollbackPack,journalBackup,journalRestorePlan,JOURNAL_BACKUP_LIMIT,exportBackup,restoreBackup};if(typeof module==='object')module.exports=api;else root.ResourceAdaptive=api;
})(globalThis);
