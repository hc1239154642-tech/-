'use strict';
const A=require('node:assert/strict');require('../engines');require('../adapters/result-rules');require('../adapters/upload-rules');require('../adapters/visual-entry');require('../adapters/upload-confirmation');require('../search-engine-capabilities');const S=global.JingSouEngineRuleSeeds=require('../resource/engine-rule-seeds'),X=require('../resource/reverse-rule-extractor');
const lib=X.build(S.current()),row=lib.rows.find(r=>r.id==='bing-images');let n=0;const ck=s=>console.log('PASS',++n,s);
async function main(){let raw,entered=false,writes=0;const storage={get:async k=>({[k]:raw})},locks={request:async(k,fn)=>{A.equal(k,X.FEEDBACK_KEY);entered=true;try{return await fn();}finally{entered=false;}}};const use=r=>X.withTemplateReference(storage,locks,r,async exact=>{A.ok(entered);A.equal(exact.id,row.id);writes++;return 'saved';});
A.equal(await use(row),'saved');ck('current text template allowed under same feedback lock');
for(const facet of ['entry','keyword']){raw=X.appendFeedback(undefined,lib,row,{facet,decision:'reject',at:1});await A.rejects(use(row),/反例/);A.equal(writes,1);ck('latest '+facet+' negative evidence blocks template save');}
raw=X.appendFeedback(raw,lib,row,{facet:'keyword',decision:'useful',at:2});A.equal(await use(row),'saved');ck('latest explicit human correction allows same template');
raw={bad:true};await A.rejects(use(row));A.equal(writes,2);ck('corrupt feedback fails closed');
raw=undefined;await A.rejects(use({...row,template:'https://www.bing.com/images?q={query}&changed=1'}));await A.rejects(use(lib.rows.find(r=>r.id==='bing-visual')));A.equal(writes,2);ck('changed or non-keyword reference refused');
await A.rejects(X.withTemplateReference(storage,null,row,()=>{writes++;}));A.equal(writes,2);ck('missing lock cannot save');
console.log('TOTAL',n,'PASS');}main().catch(e=>{console.error(e);process.exitCode=1;});
