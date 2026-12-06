'use strict';
const A=require('node:assert/strict'),R=require('../resource/adaptive'),fs=require('node:fs');
const url='https://example.test/upload',rule={card:'.result',title:'h2',link:'a',cover:'img'};
(async()=>{let raw,called=0,held=false;const store={get:async()=>({[R.KEY]:raw})},locks={request:async(k,fn)=>{A.equal(k,R.KEY);held=true;try{return await fn()}finally{held=false}}};const commit=async()=>{A.equal(held,true);called++;return 'ok'};
A.equal(await R.withCandidateReview(store,locks,url,rule,commit),'ok');raw=R.append({version:1,entries:[]},{site:url,candidate:rule,rule,decision:'rejected'});await A.rejects(R.withCandidateReview(store,locks,url,rule,commit),/人工反例/);A.equal(called,1);raw=R.append(raw,{site:url,candidate:rule,rule,decision:'accepted'});A.equal(await R.withCandidateReview(store,locks,url,rule,commit),'ok');raw={version:99};await A.rejects(R.withCandidateReview(store,locks,url,rule,commit));A.equal(called,2);const learner=fs.readFileSync('resource/learner.js','utf8'),handler=learner.slice(learner.indexOf("$('registerUpload').onclick"),learner.indexOf("if($('startScopedLearning'))"));
A.match(handler,/ResourceAdaptive\.withCandidateReview\([\s\S]*?return jingsouRegisterLearnedUpload/);
A.match(handler,/workflowSource=saved\.token/);
A.match(handler,/imageExecutionCandidate/);console.log('PASS negative veto, latest correction, corrupt DB refusal, lock and production registration wiring');})().catch(e=>{console.error(e);process.exitCode=1});
