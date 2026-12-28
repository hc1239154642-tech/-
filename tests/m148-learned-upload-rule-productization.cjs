'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto').webcrypto;
const ctx={crypto,URL,TextEncoder,TextDecoder,Date,Math,Set,Map,Object,Array,RegExp,Error,TypeError,Promise,JSON,Number,String,Boolean,Symbol,Uint8Array};
ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync('engines.js','utf8'),ctx);
const catalog=ctx.ENGINE_CATALOG;
const kzCanonical=catalog.find(engine=>engine.id==='yandex-kz');
const kzAlias=catalog.find(engine=>engine.id==='yandex-kz-reverse-images');
A.ok(kzCanonical&&kzAlias,'KZ canonical Images entry and historical alias remain registered');
A.equal(kzCanonical.mode,'url');
A.equal(kzCanonical.home,'https://yandex.kz/images/');
A.equal(kzCanonical.template,'https://yandex.kz/images/search?rpt=imageview&img_url={imageUrl}');
A.equal(kzAlias.legacyAliasOf,'yandex-kz','old gallery identity is a hidden compatibility alias');
A.equal(ctx.buildEngineUrl(kzCanonical,'https://cdn.example/image.png'),'https://yandex.kz/images/search?rpt=imageview&img_url=https%3A%2F%2Fcdn.example%2Fimage.png','canonical KZ entry uses the exact remote result template');
A.equal(ctx.buildEngineUrl(kzAlias,'https://cdn.example/image.png'),'https://yandex.kz/images/search?rpt=imageview&img_url=https%3A%2F%2Fcdn.example%2Fimage.png','historical ID resolves to the same route');
A.equal(catalog.find(engine=>engine.id==='yandex-tr').template,'https://yandex.com.tr/gorsel/search?rpt=imageview&img_url={imageUrl}','Yandex TR retains the tested gorsel URL template');
const kzBackground=fs.readFileSync('background.js','utf8');
A.ok(!kzBackground.includes('runKzNativePickerHandoff')&&!kzBackground.includes('KZ_NATIVE_PRESELECTION_FALLBACK_CODES'),'KZ uploads do not use a Native Host or OS picker fallback');
A.ok(kzBackground.includes('resolveRetryGalleryWindow(taskId,sourceGalleryTabId)'),'Gallery retry recovers its exact task window when sender.tab is unavailable');
A.ok(!kzBackground.includes('engine.id==="yandex-kz"?await withUploadTabFocus(workerTab.id,galleryTab.id,runReadiness)'),'KZ no longer foregrounds a manual homepage picker');
vm.runInContext(fs.readFileSync('search-engine-capabilities.js','utf8'),ctx);
const autoUploadStart=kzBackground.indexOf('function shouldAutoUploadLocalImage(');
const autoUploadEnd=kzBackground.indexOf('\nfunction asLocalUploadEngine(',autoUploadStart);
A.ok(autoUploadStart>=0&&autoUploadEnd>autoUploadStart,'automatic upload gate is a named production policy');
vm.runInContext(kzBackground.slice(autoUploadStart,autoUploadEnd)+'\nglobalThis.shouldAutoUploadLocalImage=shouldAutoUploadLocalImage;',ctx);
A.equal(ctx.shouldAutoUploadLocalImage(kzCanonical,'data:image/png;base64,AA=='),true,'canonical KZ Images enters the automatic web file injector');
A.equal(ctx.shouldAutoUploadLocalImage(kzAlias,'data:image/png;base64,AA=='),true,'historical KZ ID retains compatibility through the same automatic route');
A.equal(ctx.shouldAutoUploadLocalImage({id:'lianty',category:'reverse'},'data:image/png;base64,AA=='),false,'desktop-only Lianty cannot enter the web file injector');
A.equal(ctx.shouldAutoUploadLocalImage({id:'yandex-ge',category:'reverse'},'data:image/png;base64,AA=='),false,'Yandex Georgia manual-only entry is blocked by preflight');
A.equal(ctx.shouldAutoUploadLocalImage({id:'custom-policy-test',category:'reverse'},'data:image/png;base64,AA=='),false,'custom reverse entries cannot inherit the formal uploader');
A.equal(ctx.shouldAutoUploadLocalImage({id:'bing-visual',category:'reverse'},'data:image/png;base64,AA=='),true,'supported formal reverse engines retain local-image upload');
A.equal(ctx.shouldAutoUploadLocalImage({id:'keyword-test',category:'keyword'},'data:image/png;base64,AA=='),false,'keyword engines never enter the local-image uploader');
for(const callsite of [
 'if (shouldAutoUploadLocalImage(engine,value))',
 'const localImage=shouldAutoUploadLocalImage(engine,value);',
 'const local=shouldAutoUploadLocalImage(engine,value);',
 'const localUpload=shouldAutoUploadLocalImage(engine,input);',
 'localUpload:shouldAutoUploadLocalImage(engine,input),',
 'const kind=message.engines.some(engine=>shouldAutoUploadLocalImage(engine,message.value))?',
 'const kind=shouldAutoUploadLocalImage(engine,value)?'
])A.ok(kzBackground.includes(callsite),'dispatch, batch, retry and scheduler share the upload gate: '+callsite);
const kzUploadRuntime=fs.readFileSync('adapters/upload-runtime.js','utf8');
A.ok(kzUploadRuntime.includes('target==="yandex-kz"||target==="yandex-kz-reverse-images"')&&kzUploadRuntime.includes('JingSouVisualEntry.scan(target)')&&kzUploadRuntime.includes('hit.button.click()'),'canonical KZ and historical alias share one controlled web-upload runtime');
A.ok(kzUploadRuntime.includes('hit.button.click()'),'Images entry may click its observed web camera control');
const kzVisual=fs.readFileSync('adapters/visual-entry.js','utf8');
A.ok(!kzVisual.includes('KZ_NATIVE_PICKER_MANUAL_ONLY')&&kzVisual.includes('KZ_RUNTIME_OWNS_ENTRY'),'both KZ identities use the same runtime-owned Images entry');
const kzGallery=fs.readFileSync('gallery.js','utf8');
A.ok(kzGallery.includes('id==="yandex-kz"||id==="yandex-kz-reverse-images"'),'Gallery retains one KZ regional identity for canonical and historical IDs');
const kzPopup=fs.readFileSync('popup.js','utf8');
A.ok(!kzPopup.includes('permissions.request({permissions:["nativeMessaging"]})'),'KZ search does not request Native Host permission at click time');
const kzInitial=fs.readFileSync('initial-site-config.js','utf8');
A.ok(kzInitial.includes('"yandex-kz"')&&kzInitial.includes('"yandex-kz-reverse-images"'),'first-install engine catalog preserves both KZ routes');

const storage={data:{customEngines:[]},async get(k){return Object.fromEntries((Array.isArray(k)?k:[k]).map(x=>[x,structuredClone(this.data[x])]))},async set(v){Object.assign(this.data,structuredClone(v));}};
const locks={request:async(_k,fn)=>fn()};
const sha=async value=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))).toString('hex');
const base={site:'https://example.test',triggerSelector:'button#upload',inputSelector:'input[type=file]#search-file',samples:[
 {sampleId:'sample-11111111-1111-4111-8111-111111111111',documentHash:'a'.repeat(64),added:2,association:{relation:'visible-trigger-to-file-input-v1',method:'label-for',triggerSelector:'button#upload',inputSelector:'input[type=file]#search-file',triggerStructureHash:'c'.repeat(64),inputStructureHash:'d'.repeat(64)}},
 {sampleId:'sample-22222222-2222-4222-8222-222222222222',documentHash:'b'.repeat(64),added:3,association:{relation:'visible-trigger-to-file-input-v1',method:'unique-ancestor',triggerSelector:'button#upload',inputSelector:'input[type=file]#search-file',triggerStructureHash:'e'.repeat(64),inputStructureHash:'f'.repeat(64)}}
]};
(async()=>{
 const readyKey='upload-trial-key',selector=base.inputSelector,readyRule={card:'.card',title:'h2',link:'a',cover:''};
 const association=(trigger,input)=>({relation:'visible-trigger-to-file-input-v1',method:'label-for',triggerSelector:base.triggerSelector,inputSelector:selector,triggerStructureHash:trigger,inputStructureHash:input});
 const currentAssociation=association('c'.repeat(64),'d'.repeat(64)),readyRows=[
  {key:readyKey,doc:'document-1',sample:{sampleId:'sample-ready-1',documentHash:'1'.repeat(64),added:2,association:association('a'.repeat(64),'b'.repeat(64))}},
  {key:readyKey,doc:'document-2',sample:{sampleId:'sample-ready-2',documentHash:'2'.repeat(64),added:3,association:currentAssociation}}
 ];
 const readyInput={key:readyKey,rows:readyRows,doc:'document-2',association:currentAssociation,markerDoc:'document-2',checked:{doc:'document-2',unique:2},observation:{doc:'document-2',status:'new-results-observed',added:2,selector,rule:readyRule},selector,rule:readyRule,uploadFlow:null};
 const complexFlow={version:1,steps:[{kind:'text',selector:'input#query',value:'architecture'}],submitSelector:'button#submit',resultRule:{card:'.result',title:'h2',link:'a',cover:''}};
 A.equal(ctx.jingsouLearnedUploadPromotionReady(readyInput),true,'simple two-document upload promotion remains supported');
 A.equal(ctx.jingsouLearnedUploadPromotionReady({...readyInput,uploadFlow:complexFlow}),true,'verified complex upload flows can reach promotion');
 A.equal(ctx.jingsouLearnedUploadPromotionReady({...readyInput,uploadFlow:{...complexFlow,resultRule:{...complexFlow.resultRule,unknown:true}}}),false,'unknown flow fields remain rejected');
 A.equal(ctx.jingsouLearnedUploadPromotionReady({...readyInput,rows:[readyRows[0],{...readyRows[1],sample:{...readyRows[1].sample,association:association('e'.repeat(64),'f'.repeat(64))}}]}),false,'current document structure must match its fresh observation');
 A.equal(ctx.jingsouLearnedUploadPromotionReady({...readyInput,rows:[readyRows[0],{...readyRows[1],doc:'document-1'}]}),false,'two samples from one document are not independent');
 A.equal(ctx.jingsouLearnedUploadPromotionReady({...readyInput,markerDoc:'document-1'}),false,'stale upload marker blocks promotion');
 A.equal(ctx.jingsouLearnedUploadPromotionReady({...readyInput,observation:{...readyInput.observation,added:1}}),false,'fewer than two new results blocks promotion');
 A.equal(ctx.jingsouLearnedUploadPromotionReady({...readyInput,observation:{...readyInput.observation,rule:{...readyRule,card:'.stale'}}}),false,'changed collection rule blocks promotion');
 const rule=await ctx.jingsouBuildLearnedUploadRule(base);
 A.equal(rule.schemaVersion,1);A.equal(rule.revision,1);A.equal(rule.relation,'visible-trigger-to-file-input-v1');
 A.equal((await ctx.jingsouVerifyLearnedUploadRule(rule,{site:base.site,inputSelector:base.inputSelector})).sha256,rule.sha256);
 await A.rejects(ctx.jingsouVerifyLearnedUploadRule({...rule,sha256:'0'.repeat(64)}),/哈希不一致/);
 await A.rejects(ctx.jingsouVerifyLearnedUploadRule({...rule,triggerSelector:'button#other'}),/关联结构证据/);
 await A.rejects(ctx.jingsouBuildLearnedUploadRule({...base,samples:[base.samples[0],{...base.samples[1],documentHash:base.samples[0].documentHash}]}),/双独立样本/);
 await A.rejects(ctx.jingsouBuildLearnedUploadRule({...base,samples:[base.samples[0],{...base.samples[1],sampleId:base.samples[0].sampleId}]}),/双独立样本/);
 await A.rejects(ctx.jingsouBuildLearnedUploadRule({...base,samples:base.samples.map(x=>({...x,association:{...x.association,inputSelector:'input[type=file]#other'}}))}),/关联结构证据/);
 await A.rejects(ctx.jingsouBuildLearnedUploadRule({...base,samples:base.samples.map(x=>({...x,association:{...x.association,triggerStructureHash:'bad'}}))}),/关联结构证据/);
 await A.rejects(ctx.jingsouBuildLearnedUploadRule({...base,triggerSelector:''}),/选择器/);
 await A.rejects(ctx.jingsouBuildLearnedUploadRule({...base,samples:[base.samples[0]]}),/两个独立文档/);
 await A.rejects(ctx.jingsouBuildLearnedUploadRule({...base,samples:base.samples.map(x=>({...x,association:{...x.association,triggerSelector:'button#wrong'}}))}),/关联结构证据/);
 await A.rejects(ctx.jingsouBuildLearnedUploadRule({...base,samples:base.samples.map(x=>({...x,association:{...x.association,method:'guessed'}}))}),/关联结构证据/);
 await A.rejects(ctx.jingsouBuildLearnedUploadRule({...base,samples:base.samples.map(x=>({...x,association:{...x.association,inputStructureHash:'not-a-hash'}}))}),/关联结构证据/);
 await A.rejects(ctx.jingsouVerifyLearnedUploadRule({...rule,negativeEvidence:{suite:'missing',cases:[]}}),/负例证据/);
 const workflowSource={rev:7,sha256:'b'.repeat(64)},uploadFlow={version:1,steps:[],submitSelector:'#submit',resultRule:{card:'.card',title:'h2',link:'a',cover:'img'}};
 const registered=await ctx.jingsouRegisterLearnedUpload(storage,locks,{name:'Demo visual search',url:base.site+'/',selector:base.inputSelector,id:'custom-11111111-1111-4111-8111-111111111111',uploadRule:rule,uploadFlow,workflowSource,verify:async()=>true});
 A.equal(registered.length,1);let engine=registered[0];A.equal(JSON.stringify(engine.workflowSource),JSON.stringify(workflowSource));A.equal(engine.uploadRuleReceipt.sha256,rule.sha256);A.equal(engine.activeUploadRuleRevision,1);A.equal(engine.uploadRuleStatus,'active');
 await A.rejects(ctx.jingsouRegisterLearnedUpload(storage,locks,{name:'Invalid workflow',url:base.site+'/',selector:base.inputSelector,id:'custom-33333333-3333-4333-8333-333333333333',uploadRule:rule,uploadFlow,workflowSource:{rev:0,sha256:'bad'},verify:async()=>true}),/图片行为链修订引用无效/);
 const next=await ctx.jingsouBuildLearnedUploadRule({...base,ruleId:'upload-rule-33333333-3333-4333-8333-333333333333',samples:[
 {...base.samples[0],sampleId:'sample-44444444-4444-4444-8444-444444444444'},
 {...base.samples[1],sampleId:'sample-55555555-5555-4555-8555-555555555555'}
 ]});
 const rev2={...next,revision:2};
 const core={...rev2};delete core.sha256;const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(core)));rev2.sha256=Buffer.from(digest).toString('hex');
 await ctx.jingsouAppendLearnedUploadRuleRevision(storage,locks,engine.id,rev2);
 engine=storage.data.customEngines[0];A.equal(engine.activeUploadRuleRevision,2);A.equal(engine.uploadRuleHistory.length,2);A.equal(engine.uploadRuleReceipt.revision,2);
 await ctx.jingsouRevokeLearnedUploadRule(storage,locks,engine.id);engine=storage.data.customEngines[0];A.equal(engine.uploadRuleStatus,'revoked');
 await ctx.jingsouRollbackLearnedUploadRule(storage,locks,engine.id,1);
 engine=storage.data.customEngines[0];A.equal(engine.activeUploadRuleRevision,1);A.equal(engine.uploadRule.revision,1);A.equal(engine.uploadRuleReceipt.rollback,true);A.equal(engine.uploadRuleStatus,'active');
 await A.rejects(ctx.jingsouRollbackLearnedUploadRule(storage,locks,engine.id,99),/不存在/);
 // Historic or tampered revisions must not be promoted merely by selecting their revision number.
 const original=structuredClone(engine),legacy=structuredClone(rule);
 legacy.samples=legacy.samples.map(({association,...sample})=>sample);
 delete legacy.sha256;legacy.sha256=await sha(JSON.stringify(legacy));
 for(const [label,patch,pattern] of [
  ['legacy without association',{uploadRuleHistory:[legacy]},/双独立样本/],
  ['tampered hash',{uploadRuleHistory:[{...rule,sha256:'0'.repeat(64)}]},/哈希不一致/],
  ['changed selector',{uploadSelector:'input[type=file]#other'},/不一致/],
  ['changed site',{home:'https://different.test/'},/不一致/],
  ['duplicate revision',{uploadRuleHistory:[rule,rule]},/不唯一/]
 ]){
  storage.data.customEngines=[{...structuredClone(original),...patch}];
  const before=JSON.stringify(storage.data.customEngines);
  await A.rejects(ctx.jingsouRollbackLearnedUploadRule(storage,locks,engine.id,1),pattern,label);
  A.equal(JSON.stringify(storage.data.customEngines),before,label+' leaves registry unchanged');
 }
 storage.data.customEngines=[structuredClone(original),structuredClone(original)];
 await A.rejects(ctx.jingsouRollbackLearnedUploadRule(storage,locks,engine.id,1),/不唯一/);
 storage.data.customEngines=[original];
 await A.rejects(ctx.jingsouRollbackLearnedUploadRule(storage,locks,'custom-missing',1),/不存在/);
 // Legacy unversioned registrations regain functionality under their original ID
 // only after the current explicit two-sample review; no duplicate or stale write.
 const oldEngine={id:'custom-legacy-fixture',name:'Old name',category:'reverse',mode:'assist',home:base.site+'/',uploadSelector:base.inputSelector,groupPath:'Saved/Research',uploadRuleStatus:'legacy-unversioned'};
 storage.data.customEngines=[structuredClone(oldEngine)];
 const upgradeExpected=await ctx.jingsouLegacyUploadUpgradeTarget(storage.data.customEngines,oldEngine.home,oldEngine.uploadSelector);
 A.equal(upgradeExpected.id,oldEngine.id);
 const upgrade={name:'Reviewed name',url:oldEngine.home,selector:oldEngine.uploadSelector,id:oldEngine.id,uploadRule:rule,upgradeExpected,verify:async()=>true};
 await A.rejects(ctx.jingsouRegisterLearnedUpload(storage,locks,{...upgrade,verify:async()=>false}),/未确认/);A.deepEqual(storage.data.customEngines,[oldEngine]);
 await A.rejects(ctx.jingsouRegisterLearnedUpload(storage,locks,{...upgrade,upgradeExpected:null}),/冲突/);A.deepEqual(storage.data.customEngines,[oldEngine]);
 storage.data.customEngines[0].name='changed elsewhere';await A.rejects(ctx.jingsouRegisterLearnedUpload(storage,locks,upgrade),/已变化/);A.equal(storage.data.customEngines[0].name,'changed elsewhere');
 storage.data.customEngines=[structuredClone(oldEngine)];const upgraded=await ctx.jingsouRegisterLearnedUpload(storage,locks,upgrade);
 A.equal(upgraded.length,1);A.equal(upgraded[0].id,oldEngine.id);A.equal(upgraded[0].groupPath,oldEngine.groupPath);A.equal(upgraded[0].uploadRuleStatus,'active');A.equal(upgraded[0].uploadRuleReceipt.sha256,rule.sha256);
 await A.rejects(ctx.jingsouRegisterLearnedUpload(storage,locks,upgrade),/已登记为版本规则/);
 await A.rejects(()=>ctx.jingsouLegacyUploadUpgradeTarget([oldEngine,oldEngine],oldEngine.home,oldEngine.uploadSelector),/不唯一/);
 await A.rejects(()=>ctx.jingsouLegacyUploadUpgradeTarget([oldEngine],oldEngine.home,'input#changed'),/不一致/);
 await A.rejects(()=>ctx.jingsouLegacyUploadUpgradeTarget([{...oldEngine,uploadRule:legacy}],oldEngine.home,oldEngine.uploadSelector), /旧版规则历史身份无效/);
 A.equal(await ctx.jingsouLegacyUploadUpgradeTarget([],oldEngine.home,oldEngine.uploadSelector),null);
 const oldVersion={...oldEngine,uploadRule:legacy,uploadRuleHistory:[legacy],activeUploadRuleRevision:1,uploadRuleStatus:'active',uploadRuleReceipt:{ruleId:legacy.ruleId,revision:1,sha256:legacy.sha256,acceptedAt:Date.now()}};
 storage.data.customEngines=[structuredClone(oldVersion)];const oldProof=await ctx.jingsouLegacyUploadUpgradeTarget(storage.data.customEngines,oldVersion.home,oldVersion.uploadSelector);A.equal(oldProof.revision,2);
 const oldBad={...oldVersion,uploadRule:{...legacy,sha256:'0'.repeat(64)},uploadRuleHistory:[{...legacy,sha256:'0'.repeat(64)}]};await A.rejects(ctx.jingsouLegacyUploadUpgradeTarget([oldBad],oldVersion.home,oldVersion.uploadSelector),/哈希不一致/);
 await A.rejects(ctx.jingsouVerifyLearnedUploadRule(legacy),/双独立样本/);
 const upgradedV2=await ctx.jingsouRegisterLearnedUpload(storage,locks,{...upgrade,upgradeExpected:oldProof,uploadRule:rev2});A.equal(upgradedV2[0].id,oldEngine.id);A.equal(upgradedV2[0].activeUploadRuleRevision,2);A.deepEqual(upgradedV2[0].uploadRuleHistory[0],legacy);A.equal(upgradedV2[0].uploadRuleHistory.length,2);
 const savedFlow={...oldEngine,uploadFlow};storage.data.customEngines=[savedFlow];const flowProof=await ctx.jingsouLegacyUploadUpgradeTarget([savedFlow],oldEngine.home,oldEngine.uploadSelector);await A.rejects(ctx.jingsouRegisterLearnedUpload(storage,locks,{...upgrade,upgradeExpected:flowProof}),/旧复杂上传流程/);A.deepEqual(storage.data.customEngines,[savedFlow]);

 for(const [label,rows,id] of [['missing',[],oldEngine.id],['duplicate',[upgraded[0],upgraded[0]],oldEngine.id],['selector',[{...upgraded[0],uploadSelector:'input#changed'}],oldEngine.id],['site',[{...upgraded[0],home:'https://different.test/'}],oldEngine.id]]){
  storage.data.customEngines=structuredClone(rows);const prior=JSON.stringify(rows);await A.rejects(ctx.jingsouAppendLearnedUploadRuleRevision(storage,locks,id,rev2),label==='site'||label==='selector'?/不一致/:/不存在或身份不唯一/);A.equal(JSON.stringify(storage.data.customEngines),prior);
 }
 storage.data.customEngines=[original];
 A.match(fs.readFileSync('resource/learner.js','utf8'),/upgradeExpected=await jingsouLegacyUploadUpgradeTarget/);


 const collector=fs.readFileSync('resource/collector.js','utf8'),bg=fs.readFileSync('background.js','utf8');
 const negativeDom=fs.readFileSync('tests/r15-s62-executable-upload-rules.py','utf8'),triggerDom=fs.readFileSync('tests/m148-upload-trigger-input-dom.py','utf8'),documentFence=fs.readFileSync('tests/r15-s57-s63-upload-bound.cjs','utf8');
 for(const marker of ['duplicate generic','avatar negative','capture','disabled','already populated'])A.ok(negativeDom.includes(marker),'missing negative sample '+marker);
 A.match(triggerDom,/replaceWith\(n\.cloneNode\(true\)\)/,'trigger replacement counterexample is executed');
 A.match(documentFence,/stale document|document changed/i,'cross-document handoff counterexample exists');
 A.match(collector,/executeUploadNavigationBound\(chrome,tabId,url,selector,imageData,flow,documentId,check,uploadRule\)/,'cross-document learned upload carries the same versioned trigger rule');
 A.match(collector,/triggerMatches\(input\)/,'actual upload runtime revalidates trigger-to-input association');
 A.match(bg,/readCurrentLearnedUploadRule\(engine,entry\.href\)/,'executor re-reads the current rule and receipt before upload');
 A.match(bg,/engine\.uploadRuleReceipt/,'executor requires rule acceptance receipt');
 A.match(bg,/current\.uploadRuleStatus!=='active'/,'executor refuses revoked rule versions');
 A.match(bg,/current\.activeUploadRuleRevision!==rule\.revision/,'executor fences stale rule revision');
 const background=fs.readFileSync('background.js','utf8'),start=background.indexOf('async function readCurrentLearnedUploadRule('),end=background.indexOf('\nasync function fillCustomReverseUpload(',start);
 A.ok(start>=0&&end>start);A.match(background,/resource\/adaptive\.js/);A.match(background,/ResourceAdaptive\.imageWorkflowExecutionFence/);
 const liveEngine=engine,liveEntry=liveEngine.home,liveRule=liveEngine.uploadRule,liveSource=liveEngine.workflowSource;let fenceCurrent=true,fenceCalls=0;
 const bgChrome={storage:{local:{get:async()=>({customEngines:[structuredClone(liveEngine)]})}}},adaptiveStub={imageWorkflowExecutionFence:async(_storage,site,source,current,verified)=>{fenceCalls++;A.equal(site,base.site);A.equal(JSON.stringify(source),JSON.stringify(liveSource));A.equal(current.id,liveEngine.id);A.equal(verified.sha256,liveRule.sha256);return {isCurrent:async()=>fenceCurrent};}};
 const reader=new Function('chrome','jingsouVerifyLearnedUploadRule','ResourceAdaptive','URL',background.slice(start,end)+';return readCurrentLearnedUploadRule;')(bgChrome,async()=>liveRule,adaptiveStub,URL);
 const accepted=await reader(liveEngine,liveEntry);A.equal(await accepted.isRuleCurrent(),true);A.equal(fenceCalls,1);fenceCurrent=false;A.equal(await accepted.isRuleCurrent(),false);
 await A.rejects(reader({...liveEngine,workflowSource:{rev:8,sha256:'c'.repeat(64)}},liveEntry),/STALE_SNAPSHOT/);
 console.log('TOTAL 57 prior checks + legacy upgrade and append identity checks PASS; per-sample upload proof, V8 workflow binding, runtime fence, negative cases, readback and rollback');
})().catch(e=>{console.error(e);process.exitCode=1});
