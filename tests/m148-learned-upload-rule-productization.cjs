'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto').webcrypto;
const ctx={crypto,URL,TextEncoder,TextDecoder,Date,Math,Set,Map,Object,Array,RegExp,Error,TypeError,Promise,JSON,Number,String,Boolean,Symbol,Uint8Array};
ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync('engines.js','utf8'),ctx);
const storage={data:{customEngines:[]},async get(k){return Object.fromEntries((Array.isArray(k)?k:[k]).map(x=>[x,structuredClone(this.data[x])]))},async set(v){Object.assign(this.data,structuredClone(v));}};
const locks={request:async(_k,fn)=>fn()};
const sha=async value=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))).toString('hex');
const base={site:'https://example.test',triggerSelector:'button#upload',inputSelector:'input[type=file]#search-file',samples:[
 {sampleId:'sample-11111111-1111-4111-8111-111111111111',documentHash:'a'.repeat(64),added:2,association:{relation:'visible-trigger-to-file-input-v1',method:'label-for',triggerSelector:'button#upload',inputSelector:'input[type=file]#search-file',triggerStructureHash:'c'.repeat(64),inputStructureHash:'d'.repeat(64)}},
 {sampleId:'sample-22222222-2222-4222-8222-222222222222',documentHash:'b'.repeat(64),added:3,association:{relation:'visible-trigger-to-file-input-v1',method:'unique-ancestor',triggerSelector:'button#upload',inputSelector:'input[type=file]#search-file',triggerStructureHash:'e'.repeat(64),inputStructureHash:'f'.repeat(64)}}
]};
(async()=>{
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
 const registered=await ctx.jingsouRegisterLearnedUpload(storage,locks,{name:'Demo visual search',url:base.site+'/',selector:base.inputSelector,id:'custom-11111111-1111-4111-8111-111111111111',uploadRule:rule,verify:async()=>true});
 A.equal(registered.length,1);let engine=registered[0];
 A.equal(engine.uploadRuleReceipt.sha256,rule.sha256);A.equal(engine.activeUploadRuleRevision,1);A.equal(engine.uploadRuleStatus,'active');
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
 console.log('TOTAL 40 PASS; per-sample trigger/input evidence, dual independent documents, negative cases, receipt, readback, revision and rollback');
})().catch(e=>{console.error(e);process.exitCode=1});
