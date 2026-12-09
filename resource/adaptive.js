/* Local, review-only adaptive rule history. No executable remote rules. */
(function(root){'use strict';
const Identity=root.JingSouIdentity||(typeof require==='function'?require('./identity.js'):null);if(!Identity)throw Error('JingSouIdentity unavailable');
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
const STAGE_VERDICTS=['confirmed','not-applicable','rejected','uncertain','missing'];
function workflowStageEvidenceOptions(stage,path,bindings,observations,actionInference=null){
 const observed=new Set(observations.flatMap(row=>{const summary=workflowObservationSummary(row);if(stage==='popup'&&(summary.modalOpened||summary.modalClosed))return [row.after.node];if(stage==='submit'&&(summary.busyAppeared||summary.busyCleared))return [row.after.node];if(stage==='recovery'&&row.verdict==='expected'&&(summary.busyCleared||summary.modalClosed))return [row.after.node];return [];}));
 const has=(node,feature)=>node.features.includes(feature)||bindings.some(b=>b.node===node.id&&b.feature===feature);
 const pageOptions=path.filter(node=>{
  if(!node||node.truncated||node.transitionEvidenceVersion!==1)return false;
  if(stage==='entry')return has(node,'search')||has(node,'upload');
  if(stage==='popup')return observed.has(node.id)||node.transition==='spa-state-observed';
  if(stage==='submit')return observed.has(node.id)||['search-submit-observed','upload-result-observed'].includes(node.transition);
  if(stage==='success')return has(node,'results');
  if(stage==='collect')return ['results','image','detail'].some(feature=>has(node,feature));
  if(stage==='pagination')return has(node,'pagination')||node.transition==='pagination-observed';
  if(stage==='original')return has(node,'image')||has(node,'detail');
  if(stage==='recovery')return observed.has(node.id)||node.transition==='manual-navigation';
  return false;
 }).map(node=>({id:node.id,role:node.role,transition:node.transition,source:'page-chain'}));
 // Action events are evidence references only. They never become replay commands.
 const actionOptions=(actionInference?.stages?.[stage]||[]).filter(row=>typeof row.eventId==='string').map(row=>({
  id:'action:'+row.eventId,role:'action-event',transition:row.action,source:'action-trace',document:row.document,step:row.step
 }));
 return [...pageOptions,...actionOptions];
}
function workflowUploadRuleRef(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).sort().join(',')!=='engineId,revision,ruleId,sha256'||typeof raw.engineId!=='string'||!/^custom-[a-f0-9-]{36}$/i.test(raw.engineId)||typeof raw.ruleId!=='string'||!/^upload-rule-[a-f0-9-]{36}$/i.test(raw.ruleId)||!Number.isSafeInteger(raw.revision)||raw.revision<1||typeof raw.sha256!=='string'||! /^[a-f0-9]{64}$/i.test(raw.sha256))throw Error('图片行为链上传规则引用无效');
 return {engineId:raw.engineId,ruleId:raw.ruleId,revision:raw.revision,sha256:raw.sha256.toLowerCase()};
}
function workflowStageVerdicts(raw,evidenceOptions){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).sort().join(',')!==[...WORKFLOW_STAGES].sort().join(','))throw Error('八步人工判定结构无效');
 return Object.fromEntries(WORKFLOW_STAGES.map(stage=>{const v=raw[stage];if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).sort().join(',')!=='node,reason,verdict'||!STAGE_VERDICTS.includes(v.verdict)||v.node!==null&&typeof v.node!=='string'||typeof v.reason!=='string'||v.reason.length>240||/[\x00-\x08\x0b-\x1f\x7f]/.test(v.reason))throw Error('八步人工判定字段无效：'+stage);const ids=new Set(evidenceOptions.get(stage).map(x=>x.id));if(v.verdict==='confirmed'&&(!v.node||!ids.has(v.node))||v.node!==null&&!ids.has(v.node)||v.verdict==='not-applicable'&&(v.node!==null||!v.reason.trim()))throw Error('八步人工判定缺少匹配证据或不适用理由：'+stage);return [stage,{verdict:v.verdict,node:v.node,reason:v.reason}];}));
}
// The historical V6 schema used this same journal key before stageVerdicts existed.
// Preserve its original record and expose a new, unapproved review draft only.
const LEGACY_WORKFLOW_SESSION_ID=/^[a-f0-9-]{36}$/i;
function legacyWorkflowSessions(raw,site,now=Date.now()){
 if(!Array.isArray(raw)||raw.length>32)throw Error('八步学习会话引用数量超限');
 const seen=new Set();
 return raw.map(row=>{
  if(!row||Object.keys(row).sort().join(',')!=='at,documentCount,eventCount,recordMode,sessionId,site,state,traceSignature'||
   !LEGACY_WORKFLOW_SESSION_ID.test(row.sessionId)||seen.has(row.sessionId)||row.site!==site||
   !['single-document','same-site-multi-document'].includes(row.recordMode)||
   !['stopped','expired','limit','context-changed','scope-ended','document-revisited','observation-interrupted','tab-closed','permission-changed','recovered'].includes(row.state)||
   !Number.isSafeInteger(row.documentCount)||row.documentCount<1||row.documentCount>8||
   !Number.isSafeInteger(row.eventCount)||row.eventCount<1||row.eventCount>64||
   !Number.isSafeInteger(row.at)||row.at<0||row.at>now||
   typeof row.traceSignature!=='string'||row.traceSignature.length<8||row.traceSignature.length>256)throw Error('八步学习会话引用无效');
  if(row.recordMode==='single-document'&&row.documentCount!==1)throw Error('单文档会话包含多个文档');
  seen.add(row.sessionId);return {...row};
 });
}
function legacyWorkflowAnnotations(raw,path,sessions,now=Date.now()){
 if(!Array.isArray(raw)||raw.length>32)throw Error('八步人工标注数量超限');
 const nodes=new Set(path.map(n=>n.id)),sessionMap=new Map(sessions.map(s=>[s.sessionId,s])),samples=new Set(),pairs=new Set(),count=new Map();
 const clean=(v,required=false)=>typeof v==='string'&&v.length<=512&&!/[\x00-\x08\x0b-\x1f\x7f]/.test(v)&&(!required||!!v.trim());
 return raw.map(row=>{
  if(!row||Object.keys(row).sort().join(',')!=='actualOutcome,at,expectedOutcome,failureReason,history,nodeIds,recordMode,revision,sampleId,sessionId,step,verdict'||
   !WORKFLOW_STAGES.includes(row.step)||!LEGACY_WORKFLOW_SESSION_ID.test(row.sampleId)||samples.has(row.sampleId)||
   !LEGACY_WORKFLOW_SESSION_ID.test(row.sessionId)||!sessionMap.has(row.sessionId)||sessionMap.get(row.sessionId).recordMode!==row.recordMode||
   !['single-document','same-site-multi-document'].includes(row.recordMode)||
   !Array.isArray(row.nodeIds)||!row.nodeIds.length||row.nodeIds.length>8||new Set(row.nodeIds).size!==row.nodeIds.length||row.nodeIds.some(id=>!nodes.has(id))||
   !clean(row.expectedOutcome,true)||!clean(row.actualOutcome,true)||!clean(row.failureReason)||
   !['expected','unexpected','uncertain'].includes(row.verdict)||
   !Number.isSafeInteger(row.at)||row.at<0||row.at>now||
   !Number.isSafeInteger(row.revision)||row.revision<1||row.revision>10||!Array.isArray(row.history)||row.history.length!==row.revision)throw Error('八步人工标注记录无效');
  const pair=row.step+'|'+row.sessionId;if(pairs.has(pair))throw Error('同一动作会话不能伪装成该步骤的第二个独立样本');
  pairs.add(pair);samples.add(row.sampleId);count.set(row.step,(count.get(row.step)||0)+1);if(count.get(row.step)>4)throw Error('单个步骤最多保留4份样本');
  for(let i=0;i<row.history.length;i++){
   const h=row.history[i];
   if(!h||Object.keys(h).sort().join(',')!=='actualOutcome,at,expectedOutcome,failureReason,revision,verdict'||
    h.revision!==i+1||!Number.isSafeInteger(h.at)||h.at<0||h.at>now||
    !clean(h.expectedOutcome,true)||!clean(h.actualOutcome,true)||!clean(h.failureReason)||
    !['expected','unexpected','uncertain'].includes(h.verdict))throw Error('人工标注修订历史无效');
  }
  const last=row.history[row.history.length-1];
  if(last.revision!==row.revision||last.at!==row.at||last.expectedOutcome!==row.expectedOutcome||
    last.actualOutcome!==row.actualOutcome||last.failureReason!==row.failureReason||last.verdict!==row.verdict)throw Error('人工标注当前版本与修订历史不一致');
  return {...row,nodeIds:[...row.nodeIds],history:row.history.map(x=>({...x}))};
 });
}
function legacyWorkflowEvidence(raw,now=Date.now()){
 if(raw?.version!==6||!Object.hasOwn(raw,'actionSessions')&&!Object.hasOwn(raw,'annotations'))return null;
 if(new TextEncoder().encode(JSON.stringify(raw)).length>WORKFLOW_LIMIT)throw Error('行为链规则包超限');
 if(!raw||Object.keys(raw).sort().join(',')!=='actionSessions,annotations,bindings,evidence,formReplay,format,mode,notes,observations,previousRule,rule,site,template,terminal,version'||raw.format!==WORKFLOW_FORMAT||!['keyword','image'].includes(raw.mode))throw Error('旧版行为链格式无效');
 const C=root.ResourceCollector||require('./collector.js'),evidence=C.readPageChainEvidence(JSON.stringify(raw.evidence),now),site=origin(raw.site);
 if(site!==raw.site||site!==evidence.origin)throw Error('旧版行为链与观察来源不一致');
 const path=workflowPath(evidence,raw.terminal),sessions=legacyWorkflowSessions(raw.actionSessions,site,now),annotations=legacyWorkflowAnnotations(raw.annotations,path,sessions,now);
 const {actionSessions,annotations:oldAnnotations,formReplay,...base}=raw;
 let form=formReplay;
 if(form!==null){
  if(raw.mode!=='keyword'||!form||typeof form!=='object'||Array.isArray(form))throw Error('旧版表单入口无效');
  const keys=form.method==='POST'?['actionUrl','entryUrl','method','node']:['entryUrl','node'];if(Object.hasOwn(form,'disclosure'))keys.push('disclosure');
  if(Object.keys(form).sort().join(',')!==keys.sort().join(','))throw Error('旧版表单入口无效');
  if(!Object.hasOwn(form,'method'))form={...form,method:'GET',actionUrl:new URL(String(raw.template).replace('{query}','JINGSOU_WORKFLOW_QUERY')).href};
 }
 const draft=raw.mode==='image'?workflowDraft({...base,version:3},now):workflowDraft({...base,version:6,formReplay:form,stageVerdicts:Object.fromEntries(WORKFLOW_STAGES.map(k=>[k,{verdict:'missing',node:null,reason:'旧版样本仅供复核，须重新确认'}]))},now);
 if(draft.projection||draft.imageExecutionCandidate)throw Error('旧版资料不得继承执行许可');
 // No legacy summary can be promoted into a full V7/V8 action trace or sample binding.
 return {original:structuredClone(raw),draft,legacyReview:{sessions,annotations,deployable:false,liveVerified:false}};
}
function parseWorkflowForReview(text,now=Date.now()){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>WORKFLOW_LIMIT)throw Error('行为链规则包超限');
 const raw=JSON.parse(text),legacy=legacyWorkflowEvidence(raw,now);
 return legacy?{...legacy.draft,legacyReview:legacy.legacyReview}:workflowDraft(raw,now);
}
function workflowDraft(raw,now=Date.now()){
 const C=root.ResourceCollector||require('./collector.js'),B=raw&&raw.template!==null?(root.JingSouBookmarks||require('../bookmark-import.js')):null,H=raw&&raw.template!==null?(root.ResourceHub||require('./core.js')):null;
 const expectedKeys=raw?.version>=8?'actionMarkers,actionTrace,bindings,evidence,formReplay,format,mode,notes,observations,previousRule,rule,site,stageVerdicts,template,terminal,uploadRuleRef,version':raw?.version>=7?'actionMarkers,actionTrace,bindings,evidence,formReplay,format,mode,notes,observations,previousRule,rule,site,stageVerdicts,template,terminal,version':raw?.version>=6?'bindings,evidence,formReplay,format,mode,notes,observations,previousRule,rule,site,stageVerdicts,template,terminal,version':raw?.version>=4?'bindings,evidence,formReplay,format,mode,notes,observations,previousRule,rule,site,template,terminal,version':raw?.version===3?'bindings,evidence,format,mode,notes,observations,previousRule,rule,site,template,terminal,version':raw?.version===2?'bindings,evidence,format,mode,notes,previousRule,rule,site,template,terminal,version':'evidence,format,mode,notes,previousRule,rule,site,template,terminal,version';
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).sort().join(',')!==expectedKeys||raw.format!==WORKFLOW_FORMAT||![1,2,3,4,5,6,7,8].includes(raw.version)||!['keyword','image'].includes(raw.mode))throw Error('行为链规则格式无效');
 if(raw.version>=4&&raw.mode==='image'&&raw.version<7)throw Error('图片行为链需要 V7 统一录制证据契约');
 if(raw.version>=8&&raw.mode!=='image')throw Error('V8 上传规则绑定仅适用于图片行为链');
 const p=C.readPageChainEvidence(JSON.stringify(raw.evidence),now),site=origin(raw.site);if(site!==raw.site||site!==p.origin)throw Error('行为链规则与观察来源不一致');
 const actionTrace=raw.version>=7?validateActionSnapshot(raw.actionTrace):null;
 const actionMarkers=raw.version>=7?validateActionMarkers(raw.actionMarkers,actionTrace):[];
 const uploadRuleRef=raw.version>=8?workflowUploadRuleRef(raw.uploadRuleRef):null;
 if(actionTrace&&actionTrace.site!==site)throw Error('统一动作录制与行为链网站来源不一致');
 const actionInference=actionTrace?inferActionChain(actionTrace,actionMarkers):null;
 const path=workflowPath(p,raw.terminal),bindings=raw.version>=2?workflowBindings(raw.bindings,path):[],observations=raw.version>=3?workflowObservations(raw.observations,path,bindings,now):[];
 const evidenceOptions=new Map(WORKFLOW_STAGES.map(stage=>[stage,workflowStageEvidenceOptions(stage,path,bindings,observations,actionInference)]));
 const stageVerdicts=raw.version>=6?workflowStageVerdicts(raw.stageVerdicts,evidenceOptions):null;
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
 const actionSubmit=actionInference?.actions.findIndex(row=>raw.mode==='keyword'?['submit','submit-trigger'].includes(row.kind):['file','submit-trigger'].includes(row.kind))??-1;
 const actionResult=actionSubmit<0?-1:actionInference.actions.findIndex((row,index)=>index>actionSubmit&&['result-container','result-card','result-title','result-link'].includes(row.kind));
 const observedSubmit=submit>=0||actionSubmit>=0,observedResult=result>=0||actionResult>=0;
 const observedPagination=pagination>=0||!!actionInference?.stages?.pagination?.length;
 // A V6 stage can be marked inapplicable only if the deployed rule
 // would never execute that step. Preserve incomplete drafts for review.
 const requiredReviews=new Set(['entry','submit','success','collect']);
 if(raw.formReplay?.disclosure)requiredReviews.add('popup');
 if(rule?.pagination||rule?.scrollPlan)requiredReviews.add('pagination');
 if(rule?.publisherImageLimit||raw.mode==='image'&&rule?.cover)requiredReviews.add('original');
 if(raw.mode==='image'&&actionTrace?.segments.some(segment=>segment.events.some(event=>['modal-opened','modal-closed'].includes(event.kind))))requiredReviews.add('popup');
 if(raw.mode==='image'&&actionTrace?.segments.some(segment=>segment.events.some(event=>['alert-present','alert-cleared','unsupported'].includes(event.kind))))requiredReviews.add('recovery');
 const stages=[
  {id:'entry',state:observedSubmit?'observed':'pending'},
  {id:'popup',state:'manual-review'},
  {id:'submit',state:observedSubmit?'observed':'pending'},
  {id:'success',state:observedResult?'observed':'pending'},
  {id:'collect',state:observedResult&&rule?'candidate':'pending'},
  {id:'pagination',state:'manual-review'},
  {id:'original',state:'manual-review'},
  {id:'recovery',state:'pause-manual-review'}
 ].map(stage=>{const options=evidenceOptions.get(stage.id),verdict=stageVerdicts?.[stage.id]||{verdict:'unreviewed',node:null,reason:''};return {...stage,manualVerdict:verdict.verdict,evidenceNode:verdict.node,machineObserved:options.length>0,inferredCandidate:['observed','candidate'].includes(stage.state),missingEvidence:verdict.verdict!=='confirmed'&&(requiredReviews.has(stage.id)||verdict.verdict!=='not-applicable'),evidenceOptions:options};});
 const reasons=[];if(observations.some(x=>x.verdict!=='expected'))reasons.push('存在异常或未确认的人工操作观察，须修订并重新核验');if(stageVerdicts)for(const stage of stages){if(stage.missingEvidence)reasons.push('八步 '+stage.id+(requiredReviews.has(stage.id)?' 是此规则执行的必需步骤，须绑定证据并人工确认':' 尚未完成人工确认'));}
 if(actionTrace&&(actionTrace.state!=='stopped'||actionTrace.segments.some(segment=>!segment.complete)))reasons.push('统一动作录制未完整结束或存在未确认文档，不能作为规则核验依据');
 if(raw.mode==='image'&&raw.version<8)reasons.push('图片上传行为已保存；正式执行仍须通过现有学习上传规则与上传回执核验，当前不生成图片执行投影');
 if(raw.mode==='image'&&raw.version>=8&&!uploadRuleRef)reasons.push('缺少已核验的学习上传规则引用');
 if(raw.mode==='image'&&raw.version>=8&&!rule?.cover)reasons.push('图片执行链缺少原图/封面提取规则');
 if(raw.mode==='image'&&raw.version>=8&&(rule?.pagination||rule?.scrollPlan))reasons.push('当前图片上传执行器尚未接入分页/滚动适配，禁止跳过分页门禁');
 if(raw.mode==='keyword'&&!template)reasons.push('缺少同源 GET 模板');if(!rule)reasons.push('缺少采集规则');if(!observedSubmit||!observedResult)reasons.push('缺少同一行为链中的提交及结果观察');if(rule?.pagination&&!observedPagination)reasons.push('缺少提交后的分页观察');
 // V4 GET / V5 POST are explicit candidates, not imported approvals.
 // POST permits only the keyword. GET may include one reviewed numeric page field.
 let formReplay=null;
 if(raw.version>=4&&raw.mode==='keyword'&&(raw.version<6||raw.formReplay!==null)){
  const f=raw.formReplay,contractKeys=raw.version>=5?['actionUrl','entryUrl','method','node']:['entryUrl','node'];if(f&&Object.hasOwn(f,'disclosure'))contractKeys.push('disclosure');if(!f||Object.keys(f).sort().join(',')!==contractKeys.sort().join(',')||raw.mode!=='keyword'||!template||submit<1||f.node!==path[submit-1].id)throw Error('V4 表单入口必须对应已观察的关键词提交前节点');
  const u=new URL(f.entryUrl),dest=new URL(template.replace('{query}','JINGSOU_WORKFLOW_QUERY'));
  const safePath=x=>!/(?:^|\/)(?:login|logout|signin|signup|register|account|checkout|payment|delete|upload|subscribe)(?:\/|$)/i.test(decodeURIComponent(x.pathname));
  const params=[...dest.searchParams],keyword=params.find(([,value])=>value==='JINGSOU_WORKFLOW_QUERY');
  // POST sends only the keyword; a reviewed numeric page belongs to the redirected GET result.
  const post=f.method==='POST',page=rule?.pagination;
  if(post&&page&&(!page.nextSelector||!observedPagination||/(?:password|passwd|token|secret|session|csrf|auth|credential|api[_-]?key|email|phone|user[_-]?id|account|signature)/i.test(page.param)))throw Error('POST 分页须有人工分页观察及明确下一页链接，且页码为公开参数');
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
  if(raw.version===5||raw.version>=6&&f.method==='POST'){
   const action=new URL(f.actionUrl);
   if(f.method!=='POST'||action.href!==f.actionUrl||action.origin!==site||action.protocol!=='https:'||action.username||action.password||action.port||action.search||action.hash||!safePath(action))throw Error('V5 仅支持同源公开单字段 POST；不支持查询参数或敏感入口');
   formReplay={entryUrl:u.href,node:f.node,method:'POST',actionUrl:action.href};
  }else if(raw.version>=6&&f.method==='GET'){
   const action=new URL(f.actionUrl);if(action.href!==dest.href||action.origin!==site||action.protocol!=='https:'||action.username||action.password||action.port||!safePath(action))throw Error('V6 GET 动作地址必须与已审查模板及同源结果地址完全一致');formReplay={entryUrl:u.href,node:f.node,method:'GET',actionUrl:action.href};
  }else if(raw.version>=6)throw Error('V6 表单方法仅允许已核验的 GET 或 POST');else formReplay={entryUrl:u.href,node:f.node};
  if(disclosure)formReplay.disclosure=disclosure;
 }
 if(raw.mode==='keyword'&&raw.version>=4&&raw.version<6&&raw.formReplay===null)throw Error('V4/V5 规则包必须包含已观察表单入口');if(raw.mode==='keyword'&&raw.version>=6&&!formReplay)reasons.push('缺少同源表单入口人工确认');
 if(raw.mode==='keyword'&&rule?.searchReceipt&&!formReplay)reasons.push('搜索回执须随正式表单行为链部署');
 if(raw.mode==='keyword'&&rule?.pagination?.nextSelector&&!formReplay)reasons.push('下一页链接核验须随正式表单行为链部署');
 if(raw.mode==='keyword'&&rule?.publisherImageLimit&&!formReplay)reasons.push('来源图片核验须随正式表单行为链部署');
 if(raw.version>=7&&raw.mode==='image'&&raw.formReplay!==null)throw Error('图片上传行为不得伪装为关键词表单');
 const paginationReview=reasons.length?null:rule?.pagination?{
  kind:'numeric',pages:rule.pagination.pages,keywords:formReplay?2:1,nextSelector:rule.pagination.nextSelector||null
 }:rule?.scrollPlan?{kind:'scroll',...rule.scrollPlan,keywords:2}:null;
 if(paginationReview)stages.find(stage=>stage.id==='pagination').state='candidate';
 const publisherImageCandidate=!!(raw.mode==='keyword'&&rule?.publisherImageLimit&&formReplay&&!reasons.length);
 if(publisherImageCandidate)stages.find(stage=>stage.id==='original').state='candidate';
 const imageExecutionCandidate=!!(raw.mode==='image'&&raw.version>=8&&uploadRuleRef&&rule?.cover&&!reasons.length&&actionTrace?.state==='stopped'&&actionTrace.segments.length>0&&actionTrace.segments.every(segment=>segment.complete));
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
 const review={pack:{format:WORKFLOW_FORMAT,version:raw.version,site,mode:raw.mode,template,rule,previousRule,evidence:p,terminal:raw.terminal,notes:Object.fromEntries(WORKFLOW_STAGES.map(k=>[k,raw.notes[k]])),...(raw.version>=2?{bindings}:{}),...(raw.version>=3?{observations}:{}),...(stageVerdicts?{stageVerdicts}:{}),...(raw.version>=4?{formReplay:formReplay||null}:{}),...(raw.version>=7?{actionTrace,actionMarkers}:{}),...(raw.version>=8?{uploadRuleRef}:{})},stages,operations,paginationReview,observations:observations.map(workflowObservationSummary),actionTraceReview:actionInference?.stageReview||null,reasons,imageExecutionCandidate,projection:reasons.length||raw.mode!=='keyword'?null:formReplay?.method==='POST'?'keyword-post-collection':'keyword-get-collection',liveVerified:false};
 review.executionPlan=workflowExecutionPlan(review);return review;
}
// Canonical dispatch contract shared by keyword and image formal executors.
// It describes which existing adapter may run each stage; it never invents a handler.
function workflowExecutionPlan(review){
 const rows=review?.operations;
 if(!review?.pack||!Array.isArray(rows)||rows.length!==WORKFLOW_STAGES.length)throw Error('八步执行计划结构无效');
 const byStage=new Map(rows.map(row=>[row.stage,row]));
 if(byStage.size!==WORKFLOW_STAGES.length||WORKFLOW_STAGES.some(stage=>!byStage.has(stage)))throw Error('八步执行计划缺少阶段或存在重复阶段');
 const stages=WORKFLOW_STAGES.map((stage,index)=>{
  const row=byStage.get(stage);let executor='manual-review';
  if(stage==='entry')executor='read-only-entry-preflight';
  else if(stage==='popup'&&review.pack.formReplay?.disclosure&&row.execution==='existing-verifier')executor='native-details-verifier';
  else if(stage==='submit'&&review.pack.mode==='image'&&review.imageExecutionCandidate)executor='learned-image-upload';
  else if(stage==='submit'&&review.pack.mode==='keyword'&&review.projection)executor=review.pack.formReplay?.method==='POST'?'native-post-form':review.pack.formReplay?'native-get-form':'same-origin-get-template';
  else if(stage==='success'&&review.pack.mode==='image'&&review.imageExecutionCandidate)executor='learned-upload-result-verifier';
  else if(stage==='success'&&review.pack.mode==='keyword'&&review.projection)executor='result-sample-verifier';
  else if(stage==='collect'&&review.pack.mode==='image'&&review.imageExecutionCandidate)executor='learned-upload-result-collector';
  else if(stage==='collect'&&review.pack.mode==='keyword'&&review.projection)executor='resource-collector';
  else if(stage==='pagination'&&review.pack.mode==='keyword'&&review.projection&&review.paginationReview?.kind==='numeric')executor='bounded-numeric-pagination';
  else if(stage==='pagination'&&review.pack.mode==='keyword'&&review.projection&&review.paginationReview?.kind==='scroll')executor='bounded-scroll';
  // Learned upload verifies stable result/cover URLs, not publisher original bytes.
  // Keep the original stage manual until a dedicated original verifier is connected.
  else if(stage==='original'&&review.pack.mode==='keyword'&&review.projection&&row.action==='verify-publisher-image'&&row.execution==='existing-verifier')executor='publisher-image-verifier';
  else if(stage==='recovery')executor='pause-manual-review';
  const requiresHumanReview=['manual-review','read-only-entry-preflight','pause-manual-review'].includes(executor);
  return {sequence:index+1,stage,action:row.action,executor,execution:requiresHumanReview?'manual-review':'existing-verifier',requiresHumanReview,refs:row.refs||[],nodes:row.nodes||[]};
 });
 return {format:'jingsou-workflow-execution-plan',version:1,site:review.pack.site,mode:review.pack.mode,stages,automatedStages:stages.filter(x=>!x.requiresHumanReview).map(x=>x.stage),manualStages:stages.filter(x=>x.requiresHumanReview).map(x=>x.stage),failurePolicy:{onError:'pause',onAmbiguous:'pause',sideEffectReplay:'forbidden',revisionFence:'required'}};
}
// Admit only the exact stage capabilities implemented by the current adapters.
// A recorded operation or imported plan alone never grants execution permission.
function requireWorkflowExecutionPlan(review){
 const p=review?.pack,plan=review?.executionPlan,keyword=p?.mode==='keyword',image=p?.mode==='image';
 if(!p||!(keyword&&review.projection||image&&review.imageExecutionCandidate)||plan?.format!=='jingsou-workflow-execution-plan'||plan.version!==1||plan.site!==p.site||plan.mode!==p.mode||!Array.isArray(plan.stages)||plan.stages.length!==WORKFLOW_STAGES.length||plan.failurePolicy?.onError!=='pause'||plan.failurePolicy?.onAmbiguous!=='pause'||plan.failurePolicy?.sideEffectReplay!=='forbidden'||plan.failurePolicy?.revisionFence!=='required')throw Error('正式执行器八步契约或副作用恢复门禁无效');
 const form=p.formReplay,rule=p.rule;
 const expected={
  entry:'read-only-entry-preflight',
  popup:keyword&&form?.disclosure?'native-details-verifier':'manual-review',
  submit:image?'learned-image-upload':form?.method==='POST'?'native-post-form':form?'native-get-form':'same-origin-get-template',
  success:image?'learned-upload-result-verifier':'result-sample-verifier',
  collect:image?'learned-upload-result-collector':'resource-collector',
  pagination:keyword&&rule?.pagination?'bounded-numeric-pagination':keyword&&rule?.scrollPlan?'bounded-scroll':'manual-review',
  original:keyword&&rule?.publisherImageLimit&&form?'publisher-image-verifier':'manual-review',
  recovery:'pause-manual-review'
 };
 if(image&&(rule?.pagination||rule?.scrollPlan))throw Error('图片执行器不支持当前分页规则');
 const manual=[],automated=[];
 for(const [index,stage] of WORKFLOW_STAGES.entries()){
  const row=plan.stages[index],executor=expected[stage],human=['manual-review','read-only-entry-preflight','pause-manual-review'].includes(executor);
  if(!row||row.sequence!==index+1||row.stage!==stage||row.executor!==executor||row.requiresHumanReview!==human||row.execution!==(human?'manual-review':'existing-verifier'))throw Error('正式执行器阶段能力不一致：'+stage);
  (human?manual:automated).push(stage);
 }
 if(signature(plan.manualStages)!==signature(manual)||signature(plan.automatedStages)!==signature(automated))throw Error('正式执行器阶段分类不一致');
 return plan;
}
// Derived, ordered review of the selected path. Never grants replay rights.
function workflowEdgeReview(review){
 const p=review.pack,path=workflowPath(p.evidence,p.terminal),byEnd=new Map((p.observations||[]).map(o=>[o.after.node,o]));
 return path.slice(1).map((node,i)=>{const from=path[i],o=byEnd.get(node.id),eligible=[from,node].every(n=>!n.truncated&&n.transitionEvidenceVersion===1&&(p.bindings||[]).some(b=>b.node===n.id));return {step:i+1,from:from.id,to:node.id,transition:node.transition,state:o?o.verdict:eligible?'unobserved':'needs-controls',signals:o?workflowObservationSummary(o):null};});
}
// Append a new observation without losing the V4/V5 form contract.
// Compile only the observations, not executable commands. A missing or failed
// edge is retained explicitly. The current deploy/compiler contract is unchanged.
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
 let actions=[];if(trace!==null){
  if(!trace||Object.keys(trace).sort().join(',')!=='events,state,version'||trace.version!==1||!['stopped','expired','limit'].includes(trace.state)||!Array.isArray(trace.events)||trace.events.length>64)throw Error('操作记录无效或上下文已丢失');
  actions=trace.events.map((e,i)=>{if(!e||Object.keys(e).sort().join(',')!=='kind,selector,signals'||!['click','link','field','choice','file','submit','submit-trigger','pagination','scroll','unsupported'].includes(e.kind)||!(e.selector===null&&e.kind==='scroll'||typeof e.selector==='string'&&e.selector.length<=512&&/^body(?: > [a-z][a-z0-9-]*:nth-of-type\([1-9]\d{0,4}\)){1,16}$/.test(e.selector))||!e.signals||Object.keys(e.signals).sort().join(',')!=='alert,busy,modal'||Object.values(e.signals).some(v=>typeof v!=='boolean'))throw Error('操作记录结构无效');const stageHint=({click:'entry-or-popup',link:'navigation-or-detail',field:'submit-field',choice:'submit-field',file:'upload',submit:'submit', 'submit-trigger':'submit',pagination:'pagination',scroll:'pagination-or-browse',unsupported:'unknown'})[e.kind];return {step:i+1,kind:e.kind,stageHint,selector:e.selector,signals:{...e.signals},requiresHumanReview:true};});
 }
 const hints={click:['entry','popup'],link:['original'],field:['submit'],choice:['submit'],file:['submit'],submit:['submit'],'submit-trigger':['submit'],pagination:['pagination'],scroll:['pagination'],unsupported:['recovery']};for(const a of actions)for(const k of hints[a.kind])stages[k].push({step:a.step,action:a.stageHint,selector:a.selector,state:'recorded-candidate'});
 const notes={...pack.notes};for(const k of WORKFLOW_STAGES)if(!notes[k].trim())notes[k]=stages[k].length?stages[k].map(e=>`${e.step}:${e.action}(${e.state})`).join('；').slice(0,400):'尚无对应观察证据，需人工补充与核验';
 return {version:1,site:pack.site,ordered,actions,stages,notes,missing:WORKFLOW_STAGES.filter(k=>!stages[k].some(e=>e.state==='human-observed')),liveVerified:false,deployable:false};
}

// Local, bounded same-origin observation. Segments are deliberately not replay
// instructions. Missing/late receipts and document changes remain explicit.
// One recorder session model for single-page and same-origin multi-document observation.
// Raw Chrome document IDs stay in memory; persisted documentId values are session-scoped aliases.
function createActionChain(site,tabId,now=Date.now(),sessionId=null){
 if(new URL(site).origin!==site||!site.startsWith('https://')||!Number.isInteger(tabId)||tabId<0)throw Error('连续记录目标无效');
 const sid=typeof sessionId==='string'&&sessionId.trim()&&sessionId.length<=128?sessionId:root.crypto.randomUUID();
 const deadline=now+120000,segments=[];let active=true,total=0,reason='recording';
 const finish=r=>{active=false;reason=r;};
 const attach=(token,doc,at=Date.now())=>{if(!active||at>=deadline||total>=64||segments.length>=8||!(/^[a-f0-9-]{36}$/i.test(token))||typeof doc!=='string'||!doc)throw Error('连续记录已结束或达到上限');if(segments.some(s=>s.token===token||s.doc===doc))throw Error('重复记录文档');const prev=segments.at(-1);if(prev&&!prev.end)prev.end='navigation-unconfirmed';segments.push({token,doc,documentId:Identity.documentRef(segments.length+1),frameId:0,startedAt:at,events:[],end:null,expected:null,lastSignals:null});};
 const receive=(m,sender,at=Date.now())=>{if(!active||at>=deadline||m?.type!=='jingsouActionChain'||sender?.tab?.id!==tabId||sender.frameId!==0)return false;let o;try{o=new URL(sender.url).origin;}catch{return false;}if(o!==site)return false;const s=segments.find(x=>x.token===m.token&&x.doc===sender.documentId);if(!s||!Number.isInteger(m.seq)||m.seq<0||m.seq>64)return false;
  if(m.kind==='event'){const e=m.event;if(!e||Object.keys(e).sort().join(',')!=='kind,selector,signals'||!['click','link','field','choice','file','submit','submit-trigger','pagination','scroll','unsupported','route','open-trigger','search-control','upload-control','next-control','image-candidate','result-container','result-card','result-title','result-link','result-cover','select-choice','check-choice','modal-opened','modal-closed','busy-started','busy-ended','alert-present','alert-cleared','download-link','result-no-cover','pause-gap'].includes(e.kind)||!(e.selector===null&&['scroll','route','modal-opened','modal-closed','busy-started','busy-ended','alert-present','alert-cleared','result-no-cover','pause-gap'].includes(e.kind)||typeof e.selector==='string'&&e.selector.length<=512&&/^body(?: > [a-z][a-z0-9-]*:nth-of-type\([1-9]\d{0,4}\)){1,16}$/.test(e.selector))||!e.signals||Object.keys(e.signals).sort().join(',')!=='alert,busy,modal'||Object.values(e.signals).some(v=>typeof v!=='boolean')||m.seq<1||s.events.some(x=>x.seq===m.seq)||total>=64||s.expected!==null&&m.seq>s.expected)return false;const edge={'modal-opened':['modal',true],'modal-closed':['modal',false],'busy-started':['busy',true],'busy-ended':['busy',false],'alert-present':['alert',true],'alert-cleared':['alert',false]}[e.kind];if(edge&&(e.selector!==null||e.signals[edge[0]]!==edge[1])||['result-no-cover','pause-gap'].includes(e.kind)&&e.selector!==null||e.kind==='pause-gap'&&Object.values(e.signals).some(Boolean))return false;const afterSignals={...e.signals},eventAt=Number.isSafeInteger(m.at)?m.at:at;if(eventAt<s.startedAt||eventAt>deadline)return false;s.events.push({seq:m.seq,at:eventAt,tabId,frameId:sender.frameId,documentId:s.documentId,afterSignals,structureSummary:{kind:e.kind,selector:e.selector},kind:e.kind,selector:e.selector,signals:afterSignals});total++;return true;}
  if(!['stopped','expired','limit','context-changed','navigation'].includes(m.kind)||m.event!==null||s.expected!==null||s.events.some(x=>x.seq>m.seq))return false;s.end=m.kind;s.expected=m.seq;return true;
 };
 const result=()=>({version:2,schema:'jingsou-action-recording-1',sessionId:sid,site,tabId,startedAt:now,state:reason,segments:segments.map(s=>{const rows=[...s.events].sort((a,b)=>a.seq-b.seq);let beforeSignals=null;const events=rows.map(r=>{const row={...r,eventId:Identity.actionEventId(sid,s.documentId,r.seq),beforeSignals:beforeSignals?{...beforeSignals}:null};beforeSignals=row.afterSignals;return row;});const orderedTimes=events.every((r,i)=>!i||r.at>=events[i-1].at);return {documentId:s.documentId,frameId:s.frameId,startedAt:s.startedAt,events,end:s.end||'unconfirmed',complete:rows.length>0&&s.expected!==null&&s.expected===rows.length&&rows.every((r,i)=>r.seq===i+1)&&orderedTimes};}),deployable:false,liveVerified:false});
 return {attach,receive,finish,result,active:()=>active,full:()=>total>=64,deadline,hasDocument:d=>segments.some(s=>s.doc===d)};
}
// Only sanitized observation data survives a restart. Never persist live tokens,
// tab/document identifiers, URLs, input values, or a grant to replay actions.
const ACTION_ARCHIVE_KEY='resourceActionArchivesV1',ACTION_ARCHIVE_TTL=30*86400000;
// Live tab identities are memory-only. After restart archived evidence can be
// reviewed, but it cannot authorize appending new observations to an old session.
const archiveLiveTabs=new Map();
function rememberArchiveTab(id,trace){
 if(trace?.schema!=='jingsou-action-recording-1')return;
 archiveLiveTabs.delete(id);archiveLiveTabs.set(id,{sessionId:trace.sessionId,startedAt:trace.startedAt,tabId:trace.tabId});
 while(archiveLiveTabs.size>24)archiveLiveTabs.delete(archiveLiveTabs.keys().next().value);
}
function archiveActionSnapshot(trace){
 const clean=validateActionSnapshot(trace);
 if(clean.version!==2||clean.schema==='jingsou-action-archive-1')return clean;
 const {tabId,...rest}=clean;
 return {...rest,schema:'jingsou-action-archive-1',segments:clean.segments.map(seg=>({...seg,events:seg.events.map(({tabId,...event})=>event)}))};
}
function validateActionSnapshot(trace){
 const states=['recording','stopped','expired','limit','scope-ended','document-revisited','observation-interrupted','context-changed','tab-closed','permission-changed','recovered'];
 const validSignals=v=>!!v&&Object.keys(v).sort().join(',')==='alert,busy,modal'&&Object.values(v).every(x=>typeof x==='boolean');
 const validSelector=(kind,selector)=>selector===null&&['scroll','route','modal-opened','modal-closed','busy-started','busy-ended','alert-present','alert-cleared','result-no-cover','pause-gap'].includes(kind)||typeof selector==='string'&&selector.length<=512&&/^body(?: > [a-z][a-z0-9-]*:nth-of-type\([1-9]\d{0,4}\)){1,16}$/.test(selector);
 if(!trace||trace.deployable!==false||trace.liveVerified!==false||!states.includes(trace.state)||!Array.isArray(trace.segments)||trace.segments.length>8)throw Error('记录快照无效');
 if(trace.version===1){
  if(Object.keys(trace).sort().join(',')!=='deployable,liveVerified,segments,site,state,version')throw Error('旧版记录快照字段无效');
  if(typeof trace.site!=='string'||new URL(trace.site).origin!==trace.site||!trace.site.startsWith('https://'))throw Error('记录来源无效');
  const m=createActionChain(trace.site,0,0);let count=0;for(const [i,seg] of trace.segments.entries()){
   if(!seg||Object.keys(seg).sort().join(',')!=='complete,end,events'||!Array.isArray(seg.events)||typeof seg.complete!=='boolean'||!['stopped','expired','limit','context-changed','navigation','navigation-unconfirmed','unconfirmed'].includes(seg.end)||(count+=seg.events.length)>64)throw Error('记录分段无效');
   // A legacy completion flag cannot upgrade an unconfirmed or empty segment.
   if(seg.complete&&(!seg.events.length||!['stopped','expired','limit','context-changed','navigation'].includes(seg.end)))throw Error('旧版记录检查点不完整');
   const token='00000000-0000-4000-8000-'+String(i+1).padStart(12,'0'),doc='archive-'+i,sender={tab:{id:0},frameId:0,documentId:doc,url:trace.site};m.attach(token,doc,1);for(const [j,event] of seg.events.entries())if(!m.receive({type:'jingsouActionChain',token,kind:'event',seq:j+1,event},sender,2))throw Error('记录事件无效');
  }
  return JSON.parse(JSON.stringify(trace));
 }
 if(trace.version===2&&trace.schema==='jingsou-action-archive-1'){
  if(Object.keys(trace).sort().join(',')!=='deployable,liveVerified,schema,segments,sessionId,site,startedAt,state,version'||trace.segments.some(seg=>!seg||!Array.isArray(seg.events)||seg.events.some(e=>!e||Object.hasOwn(e,'tabId'))))throw Error('归档记录身份无效');
  // Validate the identical event schema using an internal synthetic tab only.
  validateActionSnapshot({...trace,schema:'jingsou-action-recording-1',tabId:0,segments:trace.segments.map(seg=>({...seg,events:seg.events.map(e=>({...e,tabId:0}))}))});
  return JSON.parse(JSON.stringify(trace));
 }
 if(trace.version!==2||trace.schema!=='jingsou-action-recording-1'||Object.keys(trace).sort().join(',')!=='deployable,liveVerified,schema,segments,sessionId,site,startedAt,state,tabId,version'||typeof trace.sessionId!=='string'||!trace.sessionId.trim()||trace.sessionId.length>128||!Number.isSafeInteger(trace.tabId)||trace.tabId<0||!Number.isSafeInteger(trace.startedAt)||trace.startedAt<0||typeof trace.site!=='string'||new URL(trace.site).origin!==trace.site||!trace.site.startsWith('https://'))throw Error('统一记录会话身份无效');
 let count=0;const documentRefs=new Set();for(const seg of trace.segments){
  if(!seg||Object.keys(seg).sort().join(',')!=='complete,documentId,end,events,frameId,startedAt'||typeof seg.documentId!=='string'||!/^document-[1-8]$/.test(seg.documentId)||documentRefs.has(seg.documentId)||seg.frameId!==0||!Number.isSafeInteger(seg.startedAt)||seg.startedAt<trace.startedAt||seg.startedAt>trace.startedAt+120000||!Array.isArray(seg.events)||typeof seg.complete!=='boolean'||!['stopped','expired','limit','context-changed','navigation','navigation-unconfirmed','unconfirmed'].includes(seg.end)||(count+=seg.events.length)>64)throw Error('统一记录分段身份无效');documentRefs.add(seg.documentId);
  let priorSeq=0,priorSignals=null;
  for(const e of seg.events){
   if(!e||Object.keys(e).sort().join(',')!=='afterSignals,at,beforeSignals,documentId,eventId,frameId,kind,selector,seq,signals,structureSummary,tabId'||e.eventId!==Identity.actionEventId(trace.sessionId,seg.documentId,e.seq)||e.documentId!==seg.documentId||e.frameId!==0||e.tabId!==trace.tabId||!Number.isSafeInteger(e.seq)||e.seq<=priorSeq||!Number.isSafeInteger(e.at)||e.at<seg.startedAt||e.at>trace.startedAt+120000||!['click','link','field','choice','file','submit','submit-trigger','pagination','scroll','unsupported','route','open-trigger','search-control','upload-control','next-control','image-candidate','result-container','result-card','result-title','result-link','result-cover','select-choice','check-choice','modal-opened','modal-closed','busy-started','busy-ended','alert-present','alert-cleared','download-link','result-no-cover','pause-gap'].includes(e.kind)||!validSignals(e.afterSignals)||!validSignals(e.signals)||JSON.stringify(e.afterSignals)!==JSON.stringify(e.signals)||JSON.stringify(e.beforeSignals)!==JSON.stringify(priorSignals)||!validSelector(e.kind,e.selector)||e.kind==='pause-gap'&&(e.selector!==null||Object.values(e.signals).some(Boolean))||!e.structureSummary||Object.keys(e.structureSummary).sort().join(',')!=='kind,selector'||e.structureSummary.kind!==e.kind||e.structureSummary.selector!==e.selector)throw Error('统一记录事件无效');
   const edge={'modal-opened':['modal',true],'modal-closed':['modal',false],'busy-started':['busy',true],'busy-ended':['busy',false],'alert-present':['alert',true],'alert-cleared':['alert',false]}[e.kind];if(edge&&(e.selector!==null||e.signals[edge[0]]!==edge[1])||e.kind==='result-no-cover'&&e.selector!==null)throw Error('统一记录事件信号无效');
   priorSeq=e.seq;priorSignals=e.afterSignals;
  }
  if(seg.complete&&(!seg.events.length||seg.events.some((e,i)=>e.seq!==i+1||i>0&&e.at<seg.events[i-1].at)||!['stopped','expired','limit','context-changed','navigation'].includes(seg.end)))throw Error('统一记录检查点不完整');
 }
 return JSON.parse(JSON.stringify(trace));
}
// Separate read-only marker observations from real website actions. Archive
// only public segment references and bounded structural selectors, never live tokens.
function validateActionMarkers(raw,trace){
 if(!Array.isArray(raw)||raw.length>64||trace?.version!==2)throw Error('分文档标记记录无效');
 const docs=new Set(trace.segments.map(s=>s.documentId)),seen=new Set();
 const selector=s=>typeof s==='string'&&s.length<=512&&/^body(?: > [a-z][a-z0-9-]*:nth-of-type\([1-9]\d{0,4}\)){1,16}$/.test(s);
 return raw.map(row=>{
  if(!row||Object.keys(row).sort().join(',')!=='documentId,kind,selector,triggerSelector'||!docs.has(row.documentId)||!['trigger','search','upload','results','image','detail','pagination','filter'].includes(row.kind)||!selector(row.selector)||row.triggerSelector!==null&&(row.kind!=='upload'||!selector(row.triggerSelector)))throw Error('分文档标记证据无效');
  const key=row.documentId+':'+row.kind;if(seen.has(key))throw Error('重复分文档标记');seen.add(key);return {...row};
 });
}
function validateActionSourceReference(value) {
 if(!value||Object.keys(value).sort().join(',')!=='createdAt,engineId,resultId,taskId'||
    !Number.isSafeInteger(value.createdAt)||value.createdAt<1)throw Error('录制来源身份无效');
 for(const key of ['taskId','engineId','resultId']){
  const text=value[key];
  if(typeof text!=='string'||!text.trim()||text!==text.trim()||text.length>512||/[\x00-\x1f\x7f]/.test(text))throw Error('录制来源身份无效');
 }
 return {...value};
}
// Independent archived samples are evidence for human review, never execution grants.
function actionSampleEligible(trace,at=Date.now()){
 if(trace.version!==2||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(trace.sessionId)||trace.state!=='stopped'||!trace.segments.length||!Number.isSafeInteger(at)||trace.startedAt>at)return false;
 let last=trace.startedAt;
 return trace.segments.every((s,index)=>{
  if(s.documentId!==Identity.documentRef(index+1)||!s.complete||s.end!==(index===trace.segments.length-1?'stopped':'navigation')||!s.events.length||s.startedAt<last||s.startedAt>at||s.events.some(e=>e.kind==='pause-gap'||e.at<s.startedAt||e.at>at))return false;
  last=s.events.at(-1).at;return true;
 });
}
function actionSampleOptions(trace,markers=[],now=Date.now()){
 const clean=validateActionSnapshot(trace);
 if(!actionSampleEligible(clean,now))return Object.fromEntries(WORKFLOW_STAGES.map(stage=>[stage,[]]));
 const inferred=inferActionChain(clean,markers);
 return Object.fromEntries(WORKFLOW_STAGES.map(stage=>[stage,[...new Map(inferred.stages[stage].filter(e=>typeof e.eventId==='string').map(e=>[e.eventId,{eventId:e.eventId,document:e.document,step:e.step,action:e.action}])).values()]]));
}
function actionSampleReviews(raw,trace,markers,now){
 if(!Array.isArray(raw)||raw.length>8)throw Error('八步样本审查数量无效');
 if(!raw.length)return [];
 if(!actionSampleEligible(trace,now))throw Error('八步样本录制结束或时间证据无效');
 const options=actionSampleOptions(trace,markers,now),seen=new Set(),times=new Map(trace.segments.flatMap(s=>s.events.map(e=>[e.eventId,e.at])));
 const note=(v,required)=>typeof v==='string'&&v.length<=512&&!/[\x00-\x08\x0b-\x1f\x7f]/.test(v)&&(!required||!!v.trim());
 return raw.map(row=>{
  if(!row||Object.keys(row).sort().join(',')!=='history,stage'||!WORKFLOW_STAGES.includes(row.stage)||seen.has(row.stage)||!Array.isArray(row.history)||row.history.length<1||row.history.length>10)throw Error('八步样本审查记录无效');
  seen.add(row.stage);
  const ids=new Set(options[row.stage].map(e=>e.eventId));let prev=trace.startedAt;
  const history=row.history.map((r,j)=>{
   if(!r||Object.keys(r).sort().join(',')!=='actualOutcome,at,eventId,expectedOutcome,failureReason,revision,verdict'||r.revision!==j+1||!Number.isSafeInteger(r.at)||r.at<prev||r.at>now||!ids.has(r.eventId)||r.at<times.get(r.eventId)||!note(r.expectedOutcome,true)||!note(r.actualOutcome,true)||!note(r.failureReason,false)||!['expected','unexpected','uncertain'].includes(r.verdict))throw Error('八步样本证据或修订无效');
   prev=r.at;return {...r};
  });
  return {stage:row.stage,history};
 });
}
async function saveActionSampleReview(storage,locks,id,expectedRevision,stage,review,clock=Date.now){
 if(!storage||!locks?.request||typeof id!=='string'||!Number.isSafeInteger(expectedRevision)||expectedRevision<1||!WORKFLOW_STAGES.includes(stage)||!review||Object.keys(review).sort().join(',')!=='actualOutcome,eventId,expectedOutcome,failureReason,verdict'||Object.values(review).some(v=>typeof v!=='string'))throw Error('八步样本审查上下文无效');
 const input={...review};
 return locks.request(ACTION_ARCHIVE_KEY,async()=>{
  const at=clock(),rows=actionArchiveRows((await storage.get(ACTION_ARCHIVE_KEY))[ACTION_ARCHIVE_KEY],at),old=rows.find(r=>r.id===id);
  if(!old||old.revision!==expectedRevision||!actionSampleEligible(old.trace,old.at))throw Error('样本历史已变化或录制不完整');
  const prior=old.sampleReviews||[],existing=prior.find(r=>r.stage===stage),history=existing?.history||[];
  const sampleReviews=actionSampleReviews([...prior.filter(r=>r.stage!==stage),{stage,history:[...history,{...input,revision:history.length+1,at}]}],old.trace,old.markerReview||[],at);
  const next={...old,at,revision:expectedRevision+1,sampleReviews},all=rows.map(r=>r.id===id?next:r);
  await storage.set({[ACTION_ARCHIVE_KEY]:all});
  if(signature((await storage.get(ACTION_ARCHIVE_KEY))[ACTION_ARCHIVE_KEY])!==signature(all))throw Error('样本审查写入未确认');
  return next;
 });
}
function reviewActionArchiveSamples(raw,now=Date.now()){
 const rows=actionArchiveRows(raw,now);
 if(!rows.length||rows.length>8||rows.length!==raw.length)throw Error('样本历史数量或期限无效');
 const sites=[...new Set(rows.map(r=>r.trace.site))];
 const reports=sites.map(site=>{
  const local=rows.filter(r=>r.trace.site===site),counts=new Map();
  for(const r of local)if(actionSampleEligible(r.trace,r.at)){const key=r.trace.sessionId.toLowerCase();counts.set(key,(counts.get(key)||0)+1);}
  const eligible=local.filter(r=>actionSampleEligible(r.trace,r.at)&&counts.get(r.trace.sessionId.toLowerCase())===1);
  const stages=WORKFLOW_STAGES.map(stage=>{
   const samples=eligible.flatMap(r=>{const history=r.sampleReviews?.find(x=>x.stage===stage)?.history;if(!history)return [];const last=history.at(-1);return [{archiveId:r.id,archiveRevision:r.revision,sessionId:r.trace.sessionId,eventId:last.eventId,revision:last.revision,verdict:last.verdict,history}];});
   const expected=samples.filter(x=>x.verdict==='expected').length;
   return {stage,independentSamples:samples.length,expected,unresolved:samples.length-expected,readyForHumanReview:expected>=2&&expected===samples.length,samples};
  });
  return {site,sessionCount:eligible.length,excludedCount:local.length-eligible.length,readyForHumanReview:stages.every(s=>s.readyForHumanReview),stages};
 });
 return {version:1,kind:'review-only-independent-action-samples',reports,deployable:false,liveVerified:false};
}
function actionArchiveRows(raw,now=Date.now()){
 if(raw===undefined)return [];if(!Array.isArray(raw)||raw.length>12)throw Error('学习历史存储损坏');const ids=new Set();return raw.map(row=>{if(!row||!['at,id,revision,trace','at,id,markerReview,revision,trace','at,id,revision,sourceReference,trace','at,id,markerReview,revision,sourceReference,trace'].includes(Object.keys(row).filter(k=>k!=='sampleReviews').sort().join(','))||!/^[a-f0-9-]{36}$/i.test(row.id)||ids.has(row.id)||!Number.isSafeInteger(row.revision)||row.revision<1||!Number.isSafeInteger(row.at)||row.at<0||row.at>now)throw Error('学习历史记录无效');ids.add(row.id);const trace=archiveActionSnapshot(row.trace);return {...row,trace,...(Object.hasOwn(row,'sourceReference')?{sourceReference:validateActionSourceReference(row.sourceReference)}:{}),...(Object.hasOwn(row,'markerReview')?{markerReview:validateActionMarkers(row.markerReview,trace)}:{}),...(Object.hasOwn(row,'sampleReviews')?{sampleReviews:actionSampleReviews(row.sampleReviews,trace,row.markerReview||[],row.at)}:{})};}).filter(row=>now-row.at<=ACTION_ARCHIVE_TTL);
}
async function saveActionArchive(storage,locks,id,trace,expectedRevision=0,clock=Date.now,markerReview=undefined,sourceReference=undefined){
 if(!storage||!locks?.request||!/^[a-f0-9-]{36}$/i.test(id)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw Error('学习历史写入上下文无效');const live=validateActionSnapshot(trace),clean=archiveActionSnapshot(live);
 // Snapshot all caller-owned data before waiting on the storage lock or read.
 const requestedSource=sourceReference===undefined?undefined:validateActionSourceReference(sourceReference);
 const requestedMarkers=markerReview===undefined?undefined:validateActionMarkers(markerReview,clean);
 return locks.request(ACTION_ARCHIVE_KEY,async()=>{const at=clock(),raw=(await storage.get(ACTION_ARCHIVE_KEY))[ACTION_ARCHIVE_KEY],rows=actionArchiveRows(raw,at),old=rows.find(r=>r.id===id);if((old?.revision||0)!==expectedRevision||old&&old.trace.site!==clean.site)throw Error('学习历史版本已变化');if(!old&&rows.length>=12)throw Error('学习历史已满，请先清理');if(old?.sampleReviews?.length&&signature(old.trace)!==signature(clean))throw Error('已审查样本的原始录制不可替换');if(old?.markerReview?.length&&old.trace.sessionId!==clean.sessionId)throw Error('标记记录会话已变化');const source=requestedSource===undefined?old?.sourceReference:requestedSource;
 if(old?.sourceReference&&old.trace.sessionId!==clean.sessionId)throw Error('录制来源会话已变化');
 if(old?.sourceReference&&signature(source)!==signature(old.sourceReference))throw Error('录制来源身份已变化');
 // A V2 checkpoint is a revision of one recorder session, not a reusable archive slot.
 if(old?.trace.version===2&&(clean.version!==2||old.trace.sessionId!==clean.sessionId||old.trace.startedAt!==clean.startedAt))throw Error('学习历史录制会话身份已变化');
 let verifiedLiveBinding=!old;
 if(!old&&live.schema==='jingsou-action-archive-1')throw Error('恢复记录没有现场录制权限');
 if(old?.trace.version===2){
  const stored=raw.find(r=>r.id===id)?.trace,remembered=archiveLiveTabs.get(id);
  const binding=stored?.schema==='jingsou-action-recording-1'?stored:remembered?.sessionId===live.sessionId&&remembered.startedAt===live.startedAt?remembered:null;
  if(live.schema==='jingsou-action-recording-1'&&binding&&binding.tabId!==live.tabId)throw Error('学习历史录制会话身份已变化');
  verifiedLiveBinding=live.schema==='jingsou-action-recording-1'&&!!binding;
  if((live.schema!=='jingsou-action-recording-1'||!binding)&&signature(old.trace)!==signature(clean))throw Error('学习历史录制会话身份已变化；恢复记录不能追加现场观察');
 }
 // Checkpoints may grow and fill late sequence gaps; existing observations cannot be rewritten.
 if(old?.trace.version===2){
  const previous=old.trace,observed=e=>{const {beforeSignals,...stable}=e;return stable;};
  if(previous.state!=='recording'&&signature(previous)!==signature(clean)||clean.segments.length<previous.segments.length)throw Error('学习历史原始录制不可替换');
  for(const [index,seg] of previous.segments.entries()){
   const next=clean.segments[index];
   if(!next||next.documentId!==seg.documentId||next.startedAt!==seg.startedAt||next.frameId!==seg.frameId||seg.complete&&(!next.complete||next.events.length!==seg.events.length)||!['unconfirmed','navigation-unconfirmed'].includes(seg.end)&&next.end!==seg.end)throw Error('学习历史记录分段不可替换');
   const events=new Map(next.events.map(e=>[e.eventId,e]));
   if(seg.events.some(e=>!events.has(e.eventId)||signature(observed(e))!==signature(observed(events.get(e.eventId)))))throw Error('学习历史已观察事件不可替换');
  }
 }
 const observations=requestedMarkers===undefined?old?.markerReview:requestedMarkers;const next={id,at,revision:expectedRevision+1,trace:clean,...(source===undefined?{}:{sourceReference:source}),...(observations===undefined?{}:{markerReview:validateActionMarkers(observations,clean)}),...(old?.sampleReviews?{sampleReviews:actionSampleReviews(old.sampleReviews,clean,observations||[],at)}:{})},all=[...rows.filter(r=>r.id!==id),next];await storage.set({[ACTION_ARCHIVE_KEY]:all});const read=(await storage.get(ACTION_ARCHIVE_KEY))[ACTION_ARCHIVE_KEY];if(signature(read)!==signature(all))throw Error('学习历史写入未确认');if(verifiedLiveBinding)rememberArchiveTab(id,live);return next.revision;});
}
async function deleteActionArchive(storage,locks,id,revision){return locks.request(ACTION_ARCHIVE_KEY,async()=>{const rows=actionArchiveRows((await storage.get(ACTION_ARCHIVE_KEY))[ACTION_ARCHIVE_KEY]),row=rows.find(r=>r.id===id);if(!row||row.revision!==revision||row.trace.state==='recording'&&Date.now()-row.at<120000)throw Error('学习历史已变化或仍在记录');const next=rows.filter(r=>r.id!==id);await storage.set({[ACTION_ARCHIVE_KEY]:next});if(signature((await storage.get(ACTION_ARCHIVE_KEY))[ACTION_ARCHIVE_KEY])!==signature(next))throw Error('学习历史删除未确认');archiveLiveTabs.delete(id);});}
function restoreActionArchive(row){const trace=archiveActionSnapshot(row.trace);return {...trace,state:'recovered',segments:trace.segments.map(s=>({...s,complete:false})),deployable:false,liveVerified:false};}
// A manually ordered bundle of independent, explicitly authorized captures.
// A scope change is NOT an observed transition and never compiles to replay.
function joinActionArchives(rows){if(!Array.isArray(rows)||rows.length<2||rows.length>8||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('请选择2至8份不同记录');return {version:1,kind:'review-only-multi-scope',captures:rows.map((r,i)=>({order:i+1,trace:restoreActionArchive(r),...(r.sourceReference?{sourceReference:validateActionSourceReference(r.sourceReference)}:{}),...(r.markerReview?{markerReview:validateActionMarkers(r.markerReview,r.trace)}:{}),transition:i?'manual-unverified':'start'})),deployable:false,liveVerified:false};}
// Build explicitly bounded evidence chains. UI state is not a network receipt;
// recovery and original-image clues are never promoted to certification.
function actionEvidenceReview(raw){const chain=validateActionSnapshot(raw),rows=[];for(const [i,segment] of chain.segments.entries()){let pending=null,error=null;for(const [j,e] of segment.events.entries()){const ref={document:i+1,step:j+1};if(e.kind==='pause-gap'){pending=null;error=null;continue;}if(['file','submit','submit-trigger'].includes(e.kind))pending=ref;if(pending&&['busy-ended','result-container','route'].includes(e.kind))rows.push({kind:'success-candidate',from:pending,to:ref,signal:e.kind,serverAccepted:false});if(e.kind==='alert-present'||e.signals.alert)error=ref;if(error&&e.kind==='alert-cleared'){rows.push({kind:'recovery-candidate',from:error,to:ref,signal:e.kind,retryAuthorized:false});error=null;}if(['download-link','image-candidate'].includes(e.kind))rows.push({kind:'original-candidate',from:ref,to:ref,signal:e.kind,originalCertified:false});}}return {version:1,rows,missing:['server-receipt','original-source-proof','recovery-replay-proof'],deployable:false,liveVerified:false};}
const ACTION_CHAIN_STAGE_REQUIREMENTS=Object.freeze({
 entry:['唯一且可见的真实搜索/上传入口','同源站点、标签页和文档身份复核'],
 popup:['弹窗由哪一个入口动作触发','打开与关闭状态在同一行为边中关联'],
 submit:['本次关键词或文件提交与目标表单关联','不保存敏感字段值、文件内容或凭据'],
 success:['与本次提交关联的服务器业务回执','提交前后新旧结果差异及失败反例'],
 collect:['两个独立文档中的结果卡片样本','字段唯一性、来源链接和重复项回读'],
 pagination:['下一页/滚动后的新文档或新结果回执','有界页数、断点身份和重复页检查'],
 original:['实际获取的原图响应字节及 SHA-256','最终地址、像素、MIME 与来源链分别核验'],
 recovery:['失败原因分类及恢复前后状态','副作用操作的人工确认、禁止盲目重放']
});
const ACTION_CHAIN_MISSING_PROOFS=Object.freeze([
 'entry-unique-control-proof','popup-causal-edge-proof','submit-operation-proof',
 'server-business-receipt','collection-independent-sample-proof',
 'pagination-continuation-receipt','original-byte-source-proof','recovery-side-effect-proof'
]);
function actionChainStageReview(stages){
 return {version:1,stages:WORKFLOW_STAGES.map(stage=>{
  const candidates=(stages?.[stage]||[]).slice(0,64).map(x=>({step:x.step,document:x.document,selector:x.selector,action:x.action}));
  return {stage,observationStatus:candidates.length?'candidate-observed':'no-observation',candidateCount:candidates.length,candidates,proofStatus:'not-established',requiredEvidence:[...ACTION_CHAIN_STAGE_REQUIREMENTS[stage]],executorGate:'blocked'};
 }),missingProofs:[...ACTION_CHAIN_MISSING_PROOFS],deployable:false,liveVerified:false};
}
function inferActionChain(chain,markerReview=[]){
 // V2 observations must retain their session/document/event identity even without manual markers.
 if(chain?.version===2)chain=validateActionSnapshot(chain);
 const stages=Object.fromEntries(WORKFLOW_STAGES.map(k=>[k,[]])),actions=[];let previous=null;
 for(const [i,s] of chain.segments.entries()){previous=null;for(const e of s.events){const a={step:actions.length+1,document:i+1,...e,requiresHumanReview:true};actions.push(a);if(e.kind==='pause-gap'){previous=null;continue;}const add=(k,h)=>stages[k].push({step:a.step,document:a.document,eventId:a.eventId,selector:a.selector,action:h,state:'recorded-candidate'});
 if(['click','open-trigger','search-control','upload-control'].includes(e.kind))add('entry',e.kind+'-candidate');if(e.kind==='modal-opened'||e.kind==='modal-closed')add('popup',e.kind);else if(previous&&!previous.signals.modal&&e.signals.modal)add('popup','modal-observed-after-prior-action');if(['field','choice','select-choice','check-choice','file','submit','submit-trigger'].includes(e.kind))add('submit',e.kind);if(e.kind==='result-container'){add('collect','repeated-card-container-candidate');add('success','result-structure-not-success-proof');}if(['result-card','result-title','result-link','result-cover','result-no-cover'].includes(e.kind))add('collect',e.kind+'-candidate');if(e.kind==='route')add('success','same-origin-route-change-not-success-proof');if(e.kind==='pagination'||e.kind==='scroll'||e.kind==='next-control')add('pagination',e.kind);if(['link','image-candidate','download-link'].includes(e.kind))add('original','link-or-image-needs-source-review');if(e.kind==='alert-cleared')add('recovery','alert-cleared-not-recovery-proof');if(e.signals.alert||['unsupported','alert-present'].includes(e.kind))add('recovery','inspect-alert-or-unsupported');if(e.kind==='busy-started')add('success','busy-started-not-success-proof');if(e.kind==='busy-ended'||previous?.signals.busy&&!e.signals.busy)add('success','busy-cleared-not-success-proof');previous=e;}}
 const stageReview=actionChainStageReview(stages);
 const notes=Object.fromEntries(WORKFLOW_STAGES.map(k=>[k,stages[k].length?stages[k].map(x=>x.step+':'+x.action+'('+x.state+')').join('；').slice(0,400):'尚无对应观察证据，需人工补充与核验']));
 const result={collectionDrafts:inferCollectionDrafts(chain),uploadDraft:inferUploadDraft(actions,chain),format:'jingsou-multi-document-action-candidate',version:2,site:chain.site,actions,stages,notes,stageReview,missing:WORKFLOW_STAGES.filter(k=>!stages[k].length),gaps:chain.segments.map((s,i)=>({document:i+1,end:s.end,complete:s.complete,...(s.events.some(e=>e.kind==='pause-gap')?{pausedGap:true}:{})})),liveVerified:false,deployable:false};
 // Reconcile human structural observations with automatic evidence, not with
 // executable rules. A mark cannot fabricate an action or a server receipt.
 if(!Array.isArray(markerReview))throw Error('分文档标记记录无效');
 if(markerReview.length){
  const marks=validateActionMarkers(markerReview,validateActionSnapshot(chain)),mapping={trigger:'popup',search:'entry',upload:'submit',results:'collect',image:'original',detail:'original',pagination:'pagination',filter:'submit'};
  for(const row of stageReview.stages){
   const manual=marks.filter(m=>mapping[m.kind]===row.stage).map(m=>{const document=Number(m.documentId.split('-')[1]),same=stages[row.stage].filter(a=>a.document===document&&a.selector);return {...m,comparison:same.some(a=>a.selector===m.selector)?'matches-observation':same.length?'different-observation':'manual-only'};});
   if(!manual.length)continue;
   row.manualCandidates=manual;row.manualReviewRequired=true;
   const hint=manual.map(m=>m.documentId+' '+m.kind+' '+m.comparison).join('；');
   notes[row.stage]=('人工标记待复核：'+hint+'；自动观察：'+notes[row.stage]).slice(0,400);
  }
  // A conflicting file marker must not silently hand off a different upload
  // selector. Preserve original observations and require a fresh capture.
  const upload=marks.filter(m=>m.kind==='upload');
  if(result.uploadDraft.selector&&upload.some(m=>m.documentId!=='document-1'||m.selector!==result.uploadDraft.selector)){
   result.uploadDraft={...result.uploadDraft,ready:false,editable:false,reasons:[...result.uploadDraft.reasons,'人工上传标记与实际文件选择不一致，须重新观察和复核']};
  }
  // Only narrow an existing structural collection candidate after an exact
  // same-document container match. Never synthesize fields from a mark.
  const containers=marks.filter(m=>m.kind==='results');
  if(containers.length)result.collectionDrafts=inferCollectionDrafts(chain,containers);
 }
 return result;
}
// Produce a real editable schema candidate, never authorize replay. Field values
// are deliberately not learned; an explicit human choice is needed for each.
function inferUploadDraft(actions,chain){
 const files=actions.filter(a=>a.kind==='file');if(files.length!==1)return {ready:false,editable:false,reasons:['需要唯一实际文件选择观察'],selector:null,plan:null};const file=files[0],before=actions.filter(a=>a.step<file.step),after=actions.filter(a=>a.step>file.step),blocked=[],required=[],steps=[];
 if(chain.segments.length!==1||!chain.segments[0].complete||chain.segments[0].end!=='stopped'||chain.state!=='stopped'||actions.some(a=>a.kind==='route'||a.kind==='pause-gap'))blocked.push('跨文档、路由变化、录制暂停或不完整记录不得转换为同文档上传草稿');
 const passive=new Set(['search-control','upload-control','next-control','image-candidate','result-container','result-card','result-title','result-link','result-cover','result-no-cover','modal-opened','modal-closed','busy-started','busy-ended','alert-cleared','result-changed']);
 for(const a of before){if(passive.has(a.kind))continue;if(a.kind==='open-trigger'){const next=before.find(x=>x.step>a.step&&!passive.has(x.kind))||file;const expect=next.selector;if(!expect||expect===a.selector)blocked.push('展开后的控件需人工明确');steps.push({kind:'open',selector:a.selector,expect});}else if(['field','select-choice','check-choice'].includes(a.kind)){const [kind,key]=({field:['text','value'],'select-choice':['select','index'],'check-choice':['check','checked']})[a.kind];steps.push({kind,selector:a.selector,[key]:null});required.push({step:steps.length,kind,key,selector:a.selector});}else blocked.push('有无法自动映射的前置动作 '+a.kind);}
 const active=after.filter(a=>!passive.has(a.kind)),submits=active.filter(a=>a.kind==='submit-trigger');if(active.some(a=>!['submit-trigger','submit'].includes(a.kind))||submits.length>1||active.filter(a=>a.kind==='submit').length>1||active.some(a=>a.kind==='submit')&&!submits.length)blocked.push('上传后的提交序列需要人工核对');if(steps.length>8||new Set(steps.map(s=>s.selector)).size!==steps.length||steps.some(s=>!s.selector||s.selector===file.selector)||submits.some(s=>s.selector===file.selector||steps.some(x=>x.selector===s.selector))||!steps.length&&!submits.length)blocked.push('操作序列不满足现有复杂上传规则边界');
 // Null placeholders are deliberately rejected by the existing production normalizer.
 return {ready:!blocked.length&&!required.length,editable:!blocked.length,reasons:[...new Set([...blocked,...(required.length?['必须人工填写辅助字段的值或选项'] :[])])],required,selector:file.selector,plan:{steps,submitSelector:submits[0]?.selector||''},requiresHumanReview:true};
}
// Convert a complete, adjacent structural field group to the existing rule
// schema. No content, links, class names or page-specific data are exported.
function inferCollectionDrafts(chain,containers=[]){
 const found=new Map();for(const [i,segment] of chain.segments.entries()){if(!segment.complete||!['stopped','navigation'].includes(segment.end))continue;const events=segment.events;for(let j=0;j+4<events.length;j++){const group=events.slice(j,j+5),kind=group[4].kind;if(group.slice(0,4).map(e=>e.kind).join(',')!=='result-container,result-card,result-title,result-link'||!['result-cover','result-no-cover'].includes(kind))continue;const [parent,card,title,link,cover]=group.map(e=>e.selector);if(containers.length&&!containers.some(m=>m.documentId==='document-'+(i+1)&&m.selector===parent))continue;if(!parent||!card?.startsWith(parent+' > ')||![title,link,...(kind==='result-cover'?[cover]:[])].every(x=>x?.startsWith(card+' > '))||kind==='result-no-cover'&&cover!==null)continue;const suffix=card.slice(parent.length),match=/^ > ([a-z][a-z0-9-]*):nth-of-type\(1\)$/.exec(suffix);if(!match)continue;const relative=x=>':scope'+x.slice(card.length),rule={card:parent+' > '+match[1],title:relative(title),link:relative(link),cover:kind==='result-cover'?relative(cover):''};if(!Object.values(rule).every(x=>x.length<=512))continue;const key=JSON.stringify(rule);if(!found.has(key))found.set(key,{document:i+1,rule,requiresHumanReview:true});}}return [...found.values()];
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
 requireWorkflowExecutionPlan(review);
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
 requireWorkflowExecutionPlan(review);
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
// A reviewed workflow may explicitly bind an immutable snapshot of independent
// local archives. This is supplementary evidence, never an execution grant.
function workflowSampleReview(review,raw,now=Date.now()){
 const pack=review?.pack;
 if(!pack||pack.version<7||!pack.actionTrace||!pack.stageVerdicts)throw Error('独立样本须绑定已保存的 V7/V8 八步草稿');
 const rows=actionArchiveRows(raw,now).sort((a,b)=>a.id.localeCompare(b.id));
 if(!Array.isArray(raw)||rows.length!==raw.length||rows.length<2||rows.length>8||rows.some(r=>r.trace.site!==pack.site))throw Error('须选择2至8份本站有效独立录制');
 const report=reviewActionArchiveSamples(rows,now).reports[0];
 const primary=rows.find(r=>signature(r.trace)===signature(archiveActionSnapshot(pack.actionTrace))&&signature(r.markerReview||[])===signature(pack.actionMarkers||[]));
 if(!primary||report.excludedCount!==0)throw Error('缺少当前草稿的原始录制或存在重复/不完整样本');
 for(const row of rows){
  const kinds=row.trace.segments.flatMap(s=>s.events.map(e=>e.kind));
  if(pack.mode==='image'?!kinds.includes('file'):kinds.includes('file')||!kinds.some(k=>k==='submit'||k==='submit-trigger'))throw Error('独立样本搜索模式不一致');
 }
 const stages=report.stages.map(s=>{
  const stage=review.stages.find(v=>v.id===s.stage),verdict=pack.stageVerdicts[s.stage],own=s.samples.find(x=>x.archiveId===primary.id);
  const applicable=verdict.verdict!=='not-applicable';
  const matches=!!own&&own.verdict==='expected'&&(!verdict.node?.startsWith('action:')||verdict.node==='action:'+own.eventId);
  const ready=applicable?verdict.verdict==='confirmed'&&!stage.missingEvidence&&s.readyForHumanReview&&matches:!stage.missingEvidence&&s.independentSamples===0;
  return {stage:s.stage,applicable,independentSamples:s.independentSamples,expected:s.expected,unresolved:s.unresolved,primaryMatches:matches,ready};
 });
 const readyForFormalReview=!!(review.imageExecutionCandidate||review.projection&&pack.formReplay)&&stages.every(s=>s.ready);
 return {version:1,site:pack.site,mode:pack.mode,primaryArchiveId:primary.id,archives:rows,stages,readyForFormalReview,deployable:false,liveVerified:false};
}
function workflowSampleBinding(raw,review,now){
 if(!raw||Object.keys(raw).sort().join(',')!=='archives,version'||raw.version!==1)throw Error('独立样本绑定格式无效');
 const result=workflowSampleReview(review,raw.archives,now);
 if(!result.readyForFormalReview)throw Error('独立样本未齐备或与当前八步判定不一致');
 const binding={version:1,archives:result.archives};
 // Preserve hashes of old immutable workflow revisions. Compare their privacy
 // projection, but do not silently rewrite previously authorized revision bytes.
 const projected={version:1,archives:raw.archives.map(row=>({...row,trace:archiveActionSnapshot(row.trace)}))};
 if(signature(binding)!==signature(projected)||new TextEncoder().encode(JSON.stringify(raw)).length>512*1024)throw Error('独立样本绑定顺序或容量无效');
 return JSON.parse(JSON.stringify(raw));
}
async function selectedWorkflowSamples(storage,selection,now){
 if(!Array.isArray(selection)||selection.length<2||selection.length>8||new Set(selection.map(r=>r?.[0])).size!==selection.length||selection.some(r=>!Array.isArray(r)||r.length!==2||typeof r[0]!=='string'||!Number.isSafeInteger(r[1])||r[1]<1))throw Error('独立样本选择无效');
 const rows=actionArchiveRows((await storage.get(ACTION_ARCHIVE_KEY))[ACTION_ARCHIVE_KEY],now);
 return selection.map(([id,revision])=>{const r=rows.find(r=>r.id===id&&r.revision===revision);if(!r)throw Error('独立样本已变化，请刷新选择');return r;}).sort((a,b)=>a.id.localeCompare(b.id));
}
async function assertWorkflowSamplesCurrent(storage,head,now=Date.now()){
 if(!head?.sampleBinding)return true;
 const rows=actionArchiveRows((await storage.get(ACTION_ARCHIVE_KEY))[ACTION_ARCHIVE_KEY],now);
 // A missing live record cannot prove that its last revision is still the
 // reviewed one. Deletion/expiry must not undo a later contrary observation.
 for(const saved of head.sampleBinding.archives){
  const current=rows.find(row=>row.id===saved.id);
  if(!current)throw Error('已绑定独立样本已删除或过期，须重新采样并核验');
  if(signature(current)!==signature({...saved,trace:archiveActionSnapshot(saved.trace)}))throw Error('已绑定独立样本的修订已变化，须重新核验');
 }
 return true;
}
function workflowJournal(raw,now=Date.now()){
 if(raw===undefined)return {version:1,entries:[]};
 if(!raw||raw.version!==1||!Array.isArray(raw.entries)||raw.entries.length>WORKFLOW_JOURNAL_MAX||new TextEncoder().encode(JSON.stringify(raw)).length>WORKFLOW_JOURNAL_BYTES)throw Error('行为链修订库损坏或超限');
 const heads=new Map(),entries=[];for(const e of raw.entries){
  if(!e||!['at,pack,parent,rev','at,pack,parent,rev,sampleBinding'].includes(Object.keys(e).sort().join(','))||e.rev!==entries.length+1||!Number.isSafeInteger(e.at)||e.at<0||e.at>now)throw Error('行为链修订记录无效');
  const legacy=legacyWorkflowEvidence(e.pack,e.at),review=legacy?legacy.draft:parseWorkflow(JSON.stringify(e.pack),e.at),pack=legacy?legacy.original:review.pack,key=signature([pack.site,pack.mode]),previous=heads.get(key);
  if(legacy&&Object.hasOwn(e,'sampleBinding'))throw Error('旧版行为链不得绑定现行执行样本');
  const sampleBinding=Object.hasOwn(e,'sampleBinding')?workflowSampleBinding(e.sampleBinding,review,e.at):undefined;
  if(e.parent!==(previous?.rev||null)||previous&&e.at<previous.at||signature(pack)!==signature(e.pack)||previous&&signature(previous.pack)===signature(pack)&&signature(previous.sampleBinding)===signature(sampleBinding))throw Error('行为链修订前序或内容无效');
  const row={rev:e.rev,parent:e.parent,at:e.at,pack,...(sampleBinding?{sampleBinding}:{})};entries.push(row);heads.set(key,row);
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
 await assertWorkflowSamplesCurrent(storage,head,now);
 if(expected!==undefined&&signature(expected)!==signature(token))throw Error('行为链修订已变化，请重新核验');
 return token;
}
function requireImageWorkflowEngine(review,site,engine,uploadRule){
 const ref=review.pack.uploadRuleRef,engineHome=(()=>{try{return origin(engine?.home);}catch{return '';}})();
 if(!review.imageExecutionCandidate||review.pack.site!==site||review.pack.mode!=='image'||review.pack.version!==8||!ref||ref.engineId!==engine?.id||engineHome!==site||engine.uploadRuleStatus!=='active'||engine.activeUploadRuleRevision!==uploadRule?.revision||engine.uploadSelector!==uploadRule?.inputSelector||uploadRule?.site!==site||ref.ruleId!==uploadRule?.ruleId||ref.revision!==uploadRule?.revision||ref.sha256!==uploadRule?.sha256||engine.uploadRule?.ruleId!==uploadRule.ruleId||engine.uploadRule?.revision!==uploadRule.revision||engine.uploadRule?.sha256!==uploadRule.sha256||engine.uploadRuleReceipt?.ruleId!==uploadRule.ruleId||engine.uploadRuleReceipt?.revision!==uploadRule.revision||engine.uploadRuleReceipt?.sha256!==uploadRule.sha256)throw Error('图片行为链、当前学习上传规则或引擎身份不一致');
 const flowRule=engine.uploadFlow?.resultRule;if(!flowRule||signature(normalizedRule(flowRule))!==signature(review.pack.rule))throw Error('图片行为链采集规则与正式上传执行器不一致');
 requireWorkflowExecutionPlan(review);
 return ref;
}
async function imageWorkflowExecutionFence(storage,site,token,engine,uploadRule,now=Date.now()){
 if(!storage||typeof storage.get!=='function'||!token||!Number.isSafeInteger(token.rev)||typeof token.sha256!=='string')throw Error('图片行为链修订凭据无效');
 const db=workflowJournal((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY],now),head=db.entries.filter(entry=>entry.pack.site===site&&entry.pack.mode==='image').at(-1);
 if(!head||signature(await workflowHeadToken(head))!==signature(token))throw Error('图片行为链不是当前已保存修订，须重新核验');
 await assertWorkflowSamplesCurrent(storage,head,now);
 const review=workflowDraft(head.pack,now),ref=requireImageWorkflowEngine(review,site,engine,uploadRule);
 const isCurrent=async()=>{const latest=workflowJournal((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY],Date.now()),current=latest.entries.filter(entry=>entry.pack.site===site&&entry.pack.mode==='image').at(-1);if(!current||signature(await workflowHeadToken(current))!==signature(token))return false;try{await assertWorkflowSamplesCurrent(storage,current);}catch{return false;}const next=workflowDraft(current.pack,Date.now());return next.imageExecutionCandidate&&signature(next.pack.uploadRuleRef)===signature(ref);};
 if(!await isCurrent())throw Error('图片行为链修订在核验期间发生变化');
 return {revision:head.rev,sha256:token.sha256,pack:review.pack,uploadRuleRef:ref,executionPlan:review.executionPlan,isCurrent};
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
 await assertWorkflowSamplesCurrent(storage,head,now);
 const review=parseWorkflow(JSON.stringify(head.pack),now);if(!review.projection||!review.pack.formReplay||review.pack.template!==template||signature(review.pack.rule)!==signature(entry.rule))throw Error('正式 V4 规则无法编译');
 requireWorkflowExecutionPlan(review);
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
// Reuse the already verified V8 engine: evidence-only changes must not orphan its source.
async function imageWorkflowSampleEnginePatch(storage,db,review,nextToken){
 const pack=review.pack,ref=pack.uploadRuleRef,raw=(await storage.get('customEngines')).customEngines;
 if(!Array.isArray(raw)||!ref)throw Error('图片样本须绑定已经登记的 V8 引擎');
 const matches=raw.filter(row=>row?.id===ref.engineId);
 if(matches.length!==1)throw Error('图片样本原引擎不存在或身份重复');
 const engine=matches[0],source=engine.workflowSource;
 requireImageWorkflowEngine(review,pack.site,engine,engine.uploadRule);
 if(engine.category!=='reverse'||engine.mode!=='assist'||!source)throw Error('图片样本须绑定已经登记的 V8 引擎');
 const prior=db.entries.find(row=>row.rev===source.rev);
 if(!prior||signature(await workflowHeadToken(prior))!==signature(source)||prior.pack.site!==pack.site||prior.pack.mode!=='image'||signature(prior.pack.uploadRuleRef)!==signature(ref)||signature(prior.pack.rule)!==signature(pack.rule))throw Error('原图片引擎的已验证规则来源不一致；不得自动重新登记');
 requireImageWorkflowEngine(workflowDraft(prior.pack,prior.at),pack.site,engine,engine.uploadRule);
 return {raw,next:raw.map(row=>row===engine?{...row,workflowSource:nextToken}:row)};
}
async function saveWorkflowRevision(storage,locks,text,expected,site,verify=async()=>true,clock=Date.now,sampleSelection=undefined){
 if(!storage?.get||!storage?.set||!locks?.request||typeof verify!=='function'||origin(site)!==site)throw Error('行为链修订存储不可用');
 const selection=sampleSelection===undefined?undefined:JSON.parse(JSON.stringify(sampleSelection));
 const save=async()=>{
  const now=clock(),review=parseWorkflow(text,now),pack=review.pack;if(pack.site!==site)throw Error('行为链修订来源不一致');
  const raw=(await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY],db=workflowJournal(raw,now),head=db.entries.filter(e=>e.pack.site===site&&e.pack.mode===pack.mode).at(-1),token=await workflowHeadToken(head);
  if(signature(expected)!==signature(token))throw Error('行为链修订已变化；请先读取当前版本，不覆盖');
  if(await verify()!==true||signature((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY])!==signature(raw))throw Error('行为链草稿或修订库已变化');
  const samePack=head&&signature(head.pack)===signature(pack);
  if(head?.sampleBinding&&!samePack&&selection===undefined)throw Error('已绑定独立样本的规则修改后须重新绑定样本');
  const binding=selection===undefined?(samePack?head.sampleBinding:undefined):workflowSampleBinding({version:1,archives:await selectedWorkflowSamples(storage,selection,now)},review,now);
  const unchanged=!!samePack&&signature(head.sampleBinding)===signature(binding),imageBinding=selection!==undefined&&pack.mode==='image';
  if(unchanged&&!imageBinding)return {status:'unchanged',rev:head.rev,token};
  const row=unchanged?head:{rev:db.entries.length+1,parent:head?.rev||null,at:now,pack,...(binding?{sampleBinding:binding}:{})},next=unchanged?db:workflowJournal({version:1,entries:[...db.entries,row]},now),nextToken=unchanged?token:await workflowHeadToken(row);
  const persist=async()=>{
   const enginePatch=imageBinding?await imageWorkflowSampleEnginePatch(storage,db,review,nextToken):null;
   if(await verify()!==true||signature((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY])!==signature(raw))throw Error('行为链草稿或修订库已变化');
   if(selection!==undefined&&signature(await selectedWorkflowSamples(storage,selection,clock()))!==signature(binding.archives))throw Error('独立样本修订已变化，须重新选择');
   if(enginePatch&&signature((await storage.get('customEngines')).customEngines)!==signature(enginePatch.raw))throw Error('原图片引擎注册表已变化');
   if(await verify()!==true||signature((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY])!==signature(raw))throw Error('行为链草稿或修订库已变化');
   if(!unchanged||enginePatch&&signature(enginePatch.raw)!==signature(enginePatch.next))await storage.set({[WORKFLOW_JOURNAL_KEY]:next,...(enginePatch?{customEngines:enginePatch.next}:{})});
   if(signature(workflowJournal((await storage.get(WORKFLOW_JOURNAL_KEY))[WORKFLOW_JOURNAL_KEY],now))!==signature(next)||enginePatch&&signature((await storage.get('customEngines')).customEngines)!==signature(enginePatch.next))throw Error('行为链或原图片引擎修订写入未确认，请先读取版本，不自动重试');
   return {status:unchanged?'unchanged':'saved',rev:row.rev,token:nextToken};
  };
  // Same registry lock as other engine mutations. The current registry writers
  // only read workflow revisions during their verification.
  return imageBinding?locks.request('jingsou-custom-engines',persist):persist();
 };
 // Serialize sample writes/deletes with the entire explicit binding commit.
 // All paths acquire the workflow lock before the archive lock; archive
 // writers do not acquire the workflow lock.
 return locks.request(WORKFLOW_JOURNAL_KEY,()=>selection===undefined?save():locks.request(ACTION_ARCHIVE_KEY,save));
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
const api={KEY,MAX,LIMIT,origin,fingerprint,validate,append,rank,rejectedForDeployment,record,withCandidateReview,stats,terms,termIndex,recall,transferDrafts,makeDraftPack,parseDraftPack,HANDOFF_KEY,HANDOFF_TTL,readHandoff,storeHandoff,consumeHandoff,handoffSites,PACK_LIMIT,WORKFLOW_FORMAT,WORKFLOW_LIMIT,WORKFLOW_STAGES,WORKFLOW_JOURNAL_KEY,WORKFLOW_JOURNAL_MAX,WORKFLOW_JOURNAL_BYTES,workflowJournal,workflowHistory,workflowSampleReview,workflowExecutionFence,imageWorkflowExecutionFence,saveWorkflowRevision,WORKFLOW_TRIAL_KEY,formalWorkflowCheckpointKey,workflowTrialCheckpoint,readWorkflowTrialCheckpoint,withWorkflowTrialCheckpoint,acknowledgeWorkflowTrial,workflowPath,workflowBindings,workflowObservations,workflowObservationSummary,workflowEdgeReview,inferWorkflowSequence,createActionChain,inferActionChain,ACTION_ARCHIVE_KEY,validateActionSnapshot,archiveActionSnapshot,validateActionMarkers,validateActionSourceReference,actionArchiveRows,saveActionArchive,deleteActionArchive,restoreActionArchive,joinActionArchives,actionSampleOptions,saveActionSampleReview,reviewActionArchiveSamples,actionEvidenceReview,updateWorkflowObservation,reviseWorkflowObservationVerdict,workflowPreflightPlan,workflowDraft,workflowExecutionPlan,requireWorkflowExecutionPlan,parseWorkflow,parseWorkflowForReview,workflowProjection,samplePageUrls,workflowTrialPlan,workflowFormAction,formalWorkflowMarker,formalWorkflowForm,formalWorkflowExport,parseExecutionPack,multiPack,parseMultiPack,deploymentPlan,reviewMultiPack,registrySnapshot,MULTI_LIMIT,MULTI_MAX,upgradePack,JOURNAL_KEY,JOURNAL_MAX,journal,appendJournal,manualRevisionPlan,rollbackPack,journalBackup,journalRestorePlan,JOURNAL_BACKUP_LIMIT,exportBackup,restoreBackup};if(typeof module==='object')module.exports=api;else root.ResourceAdaptive=api;
})(globalThis);
