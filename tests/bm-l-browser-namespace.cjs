'use strict';
const A=require('node:assert/strict'),R=require('../resource/core'),B=require('../bookmark-import');
(async()=>{
 let n=0;const t=async(name,fn)=>{await fn();console.log('PASS',++n,name)};
 const nsA='11111111-1111-4111-8111-111111111111',nsB='22222222-2222-4222-8222-222222222222';
 const native=(id,title,url)=>R.normalize(B.browserTree([{id:'root',title:'Root',children:[{id,title,url}]}]));
 const uuid=value=>({randomUUID:()=>value});
 await t('namespace is generated once, serialized by lock and read back',async()=>{
  let data={},writes=0,tail=Promise.resolve();const storage={get:async k=>structuredClone(data),set:async x=>{writes++;Object.assign(data,structuredClone(x));}};
  const locks={request:(k,fn)=>{const p=tail.then(fn);tail=p.catch(()=>{});return p;}};
  const [a,b]=await Promise.all([R.ensureBrowserNamespace(storage,locks,uuid(nsA)),R.ensureBrowserNamespace(storage,locks,uuid(nsB))]);
  A.equal(a,b);A.equal(a,nsA);A.equal(writes,1);A.equal(data[R.BROWSER_NAMESPACE_KEY],nsA);
 });
 await t('damaged persisted namespace fails closed without overwrite',async()=>{
  let writes=0;const storage={get:async()=>({[R.BROWSER_NAMESPACE_KEY]:'not-a-uuid'}),set:async()=>{writes++;}};
  await A.rejects(R.ensureBrowserNamespace(storage,{request:async(k,fn)=>fn()},uuid(nsA)),/身份损坏/);A.equal(writes,0);
 });
 await t('namespace write without exact readback is not accepted',async()=>{
  let writes=0;const storage={get:async()=>({}),set:async()=>{writes++;}};
  await A.rejects(R.ensureBrowserNamespace(storage,{request:async(k,fn)=>fn()},uuid(nsA)),/写入未确认/);A.equal(writes,1);
 });
 const first=R.browserDelta([],native('42','A','https://a.example/'),{namespace:nsA});
 await t('browser namespace survives resource normalization and backup roundtrip',()=>{
  A.equal(first.tree[0].sourceNamespace,nsA);A.deepEqual(R.normalize(JSON.parse(JSON.stringify(first.tree))),first.tree);
  A.throws(()=>R.normalize([{title:'HTML import',sourceNamespace:nsA,children:[{title:'A',url:'https://a.example/'}]}]));
  A.throws(()=>R.normalize([{title:'浏览器书签',sourceNamespace:'bad',children:[{title:'A',url:'https://a.example/'}]}]));
  A.throws(()=>R.normalize([{title:'浏览器书签',sourceNamespace:nsA,children:[{title:'folder',children:[{title:'A',url:'https://a.example/'}]}]}]),/缺少原生来源 ID/);
 });
 await t('same native bookmark ID in another profile is not treated as a change',()=>{
  const delta=R.browserDelta(first.tree,native('42','B','https://b.example/'),{namespace:nsB});
  A.equal(delta.changed,0);A.equal(delta.unscoped,0);A.equal(delta.added,1);A.equal(delta.tree.length,2);A.equal(delta.tree[1].sourceNamespace,nsB);
 });
 await t('same native ID changed inside same profile remains a protected conflict',()=>{
  const delta=R.browserDelta(first.tree,native('42','B','https://b.example/'),{namespace:nsA});
  A.equal(delta.changed,1);A.equal(delta.added,0);A.equal(delta.tree,first.tree);
 });
 await t('legacy unscoped same-ID mismatch is isolated for manual review',()=>{
  const legacy=R.browserDelta([],native('42','A','https://a.example/')).tree;
  const delta=R.browserDelta(legacy,native('42','B','https://b.example/'),{namespace:nsA});
  A.equal(delta.unscoped,1);A.equal(delta.changed,0);A.equal(delta.added,0);A.equal(delta.tree,legacy);
 });
 await t('legacy unscoped same-ID exact match is not silently claimed by a new profile',()=>{
  const legacy=R.browserDelta([],native('42','A','https://a.example/')).tree;
  const delta=R.browserDelta(legacy,native('42','A','https://a.example/'),{namespace:nsA});
  A.equal(delta.unscoped,1);A.equal(delta.duplicate,0);A.equal(delta.added,0);A.equal(delta.tree,legacy);
 });
 await t('same content from another profile retains its independent source identity',()=>{
  const delta=R.browserDelta(first.tree,native('99','A','https://a.example/'),{namespace:nsB});
  A.equal(delta.duplicate,0);A.equal(delta.added,1);A.equal(delta.tree.length,2);A.equal(delta.tree[1].sourceNamespace,nsB);A.equal(R.flatten(delta.tree).filter(x=>x.url==='https://a.example/').length,2);
 });
 await t('different native IDs in one profile remain distinct even when content matches',()=>{
  const delta=R.browserDelta(first.tree,native('99','A','https://a.example/'),{namespace:nsA});
  A.equal(delta.duplicate,0);A.equal(delta.added,1);A.equal(delta.tree.length,2);
 });
 await t('audit compares only active profile and reports legacy/other-profile identities separately',()=>{
  const other=R.browserDelta(first.tree,native('42','B','https://b.example/'),{namespace:nsB}).tree;
  const current=native('42','B','https://b.example/');
  const audit=R.browserAudit(other,current,{details:true,namespace:nsB});
  A.equal(audit.unchanged,1);A.equal(audit.changed,0);A.equal(audit.missing,0);A.equal(audit.otherProfiles,1);A.equal(audit.legacyUnscoped,0);
  const legacy=R.browserDelta([],native('42','A','https://a.example/')).tree;
  const isolated=R.browserAudit(legacy,current,{details:true,namespace:nsA});
  A.equal(isolated.unchanged,0);A.equal(isolated.missing,0);A.equal(isolated.legacyUnscoped,1);A.equal(isolated.newIds,1);
 });
 await t('invalid namespace cannot enter import or audit paths',()=>{
  A.throws(()=>R.browserDelta([],native('1','A','https://a.example/'),{namespace:'wrong'}));
  A.throws(()=>R.browserAudit([],native('1','A','https://a.example/'),{namespace:'wrong'}));
  A.throws(()=>R.browserDelta([],R.normalize([{title:'A',url:'https://a.example/'}]),{namespace:nsA}),/缺少原生来源 ID/);
  A.throws(()=>R.appendTree([],native('1','A','https://a.example/'),'HTML','bad'));
 });
 await t('duplicate native IDs in one incoming snapshot fail closed',()=>{
  const dup=R.normalize([{title:'root',children:[{title:'A',url:'https://a.example/',browserId:'42'},{title:'B',url:'https://b.example/',browserId:'42'}]}]);
  A.throws(()=>R.browserDelta([],dup,{namespace:nsA}),/重复/);A.throws(()=>R.browserAudit([],dup,{namespace:nsA}),/重复/);
 });
 await t('same-profile historical variants are ambiguous even when current row matches one',()=>{
  const one=R.browserDelta([],native('42','A','https://a.example/'),{namespace:nsA}).tree;
  const second=R.appendTree(one,native('42','B','https://b.example/'),'浏览器书签',nsA);
  const delta=R.browserDelta(second,native('42','A','https://a.example/'),{namespace:nsA});
  A.equal(delta.added,0);A.equal(delta.duplicate,0);A.equal(delta.changed,1);A.equal(delta.ambiguous,1);A.equal(delta.tree,second);
 });
 await t('legacy ambiguous source IDs are not silently deduplicated',()=>{
  const one=R.browserDelta([],native('42','A','https://a.example/')).tree;
  const second=R.appendTree(one,native('42','B','https://b.example/'),'浏览器书签');
  const delta=R.browserDelta(second,native('42','A','https://a.example/'),{namespace:nsA});
  A.equal(delta.added,0);A.equal(delta.unscoped,1);A.equal(delta.ambiguous,1);A.equal(delta.tree,second);
 });
 await t('audit aggregates profile and legacy identities across repeated snapshots',()=>{
  const one=R.browserDelta([],native('42','A','https://a.example/'),{namespace:nsA}).tree;
  const other=R.browserDelta(one,native('42','B','https://b.example/'),{namespace:nsB}).tree;
  const repeated=R.appendTree(other,native('42','B','https://b.example/'),'浏览器书签',nsB);
  const legacy=R.appendTree(repeated,native('legacy','L','https://legacy.example/'),'浏览器书签');
  const legacyAgain=R.appendTree(legacy,native('legacy','L','https://legacy.example/'),'浏览器书签');
  const audit=R.browserAudit(legacyAgain,native('42','A','https://a.example/'),{namespace:nsA});
  A.equal(audit.otherProfiles,1);A.equal(audit.legacyUnscoped,1);A.equal(audit.unchanged,1);
 });
 await t('portable resource archive preserves profile namespace without mixing resource rules',()=>{
  const Catalog=require('../resource/catalog');
  const tree=R.browserDelta([],native('42','A','https://a.example/'),{namespace:nsA}).tree;
  const archived={format:'jingsou-resource-hub',version:1,data:{tree,rules:{},collectRules:{},collection:null}};
  const restored=Catalog.archive(archived,R,require('../resource/collector'));
  A.equal(restored.tree[0].sourceNamespace,nsA);A.equal(restored.tree[0].children[0].children[0].browserId,'42');
 });
 await t('browser source identity resolves search, collection and pending evidence links',()=>{
  const tree=R.browserDelta([],native('42','A','https://a.example/'),{namespace:nsA}).tree,site=R.flatten(tree)[0];
  const evidence=R.browserEvidence(tree,nsA,'42',{rules:{[site.id]:'https://a.example/?q={query}'},collectRules:{[site.id]:{card:'.card'}},collection:{batches:[{siteId:site.id,items:[{title:'one'},{title:'two'}]}]},pending:{plan:[{id:site.id}]},historyTasks:[{id:'history-1',snapshot:{batches:[{siteId:site.id,items:[{title:'old-1',url:'https://a.example/old-1'},{title:'old-2',url:'https://a.example/old-2'},{title:'old-3',url:'https://a.example/old-3'}]}]}}]});
  A.equal(evidence.matches,1);A.equal(evidence.ambiguous,false);A.deepEqual(evidence.sites[0],{id:site.id,searchRule:true,collectRule:true,collectionBatches:1,collectionItems:2,pendingPlan:1,historyTasks:0,historyBatches:0,historyItems:0,legacyHistoryTasks:1,legacyHistoryBatches:1,legacyHistoryItems:3,legacyHistoryOtherOriginTasks:0,legacyHistoryOtherOriginBatches:0,legacyHistoryOtherOriginItems:0,legacyHistoryUnscopedTasks:0,legacyHistoryUnscopedBatches:0,legacyHistoryUnscopedItems:0});
 });
 await t('duplicate active-profile resource identities are surfaced as ambiguous links',()=>{
  const first=R.browserDelta([],native('42','A','https://a.example/'),{namespace:nsA}).tree;
  const second=R.appendTree(first,native('42','A','https://a.example/'),'浏览器书签',nsA);
  const evidence=R.browserEvidence(second,nsA,'42');A.equal(evidence.matches,2);A.equal(evidence.ambiguous,true);
 });
 await t('legacy callers without namespace cannot merge or audit a namespaced library',()=>{
  const scoped=R.browserDelta([],native('42','A','https://a.example/'),{namespace:nsA}).tree;
  A.throws(()=>R.browserDelta(scoped,native('42','A','https://a.example/')),/必须提供当前配置身份/);
  A.throws(()=>R.browserAudit(scoped,native('42','A','https://a.example/')),/必须提供当前配置身份/);
 });
 await t('resource evidence never crosses browser profile namespaces',()=>{
  const scoped=R.browserDelta([],native('42','A','https://a.example/'),{namespace:nsA}).tree;
  const other=R.browserDelta(scoped,native('42','B','https://b.example/'),{namespace:nsB}).tree;
  A.equal(R.browserEvidence(other,nsA,'42').matches,1);
  A.equal(R.browserEvidence(other,nsB,'42').matches,1);
  A.equal(R.browserEvidence(other,'33333333-3333-4333-8333-333333333333','42').matches,0);
 });
 await t('captured history provenance survives positional ID change and separates legacy candidates',()=>{
  const Catalog=require('../resource/catalog'),History=require('../research/history-store');
  const tree=R.browserDelta([],native('42','A','https://a.example/'),{namespace:nsA}).tree,site=R.flatten(tree)[0];
  const raw={query:'fixture',requested:1,errors:[],createdAt:new Date(0).toISOString(),batches:[{siteId:'old.position',site:'A',items:[{title:'item',url:'https://a.example/item'}],sourceIdentity:{namespace:nsA,browserId:'42',origin:'https://a.example'}}]};
  const snapshot=History.prepare('history-1',raw,Catalog).task.snapshot;A.deepEqual(snapshot.batches[0].sourceIdentity,raw.batches[0].sourceIdentity);A.deepEqual(Catalog.aggregate(snapshot.batches)[0].sources[0].sourceIdentity,raw.batches[0].sourceIdentity);
  const legacy={id:'legacy',snapshot:{batches:[{siteId:site.id,items:[{title:'unrelated',url:'https://other.example/item'}]}]}};
  const other={id:'other',snapshot:{batches:[{...snapshot.batches[0],siteId:site.id,sourceIdentity:{...raw.batches[0].sourceIdentity,namespace:nsB}}]}};
  const sameOriginLegacy={id:'legacy-match',snapshot:{batches:[{siteId:site.id,items:[{title:'same-origin',url:'https://a.example/legacy'}]}]}};
  const mixedOriginLegacy={id:'legacy-mixed',snapshot:{batches:[{siteId:site.id,items:[{title:'a',url:'https://a.example/a'},{title:'b',url:'https://cdn.example/b'}]}]}};
  const e=R.browserEvidence(tree,nsA,'42',{historyTasks:[{id:'history-1',snapshot},legacy,other,sameOriginLegacy,mixedOriginLegacy]}).sites[0];
  A.equal(e.historyTasks,1);A.equal(e.historyItems,1);A.equal(e.legacyHistoryTasks,1);A.equal(e.legacyHistoryOtherOriginTasks,1);A.equal(e.legacyHistoryUnscopedTasks,1);
  for(const identity of [null,{...raw.batches[0].sourceIdentity,origin:'https://other.example'},{...raw.batches[0].sourceIdentity,unexpected:true}]){const bad=structuredClone(raw);bad.batches[0].sourceIdentity=identity;A.equal(Catalog.restore(bad),null);}
  const current=structuredClone(raw);current.batches[0].siteId=site.id;
  const d={tree,rules:{},collectRules:{},collection:current};A.ok(Catalog.library(d,R,require('../resource/collector')).collection);
  current.batches[0].sourceIdentity.namespace=nsB;A.throws(()=>Catalog.library(d,R,require('../resource/collector')),/来源与书签不一致/);
 });
 console.log('TOTAL',n,'PASS');
})().catch(e=>{console.error(e);process.exitCode=1;});
