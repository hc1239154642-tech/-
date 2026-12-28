'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('resource/learner.js','utf8');
const part=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
const element={value:'12',textContent:''},uploadFlow={value:'keep-draft'};
const sandbox={
  URL, Number, Error, String, Map,
  $:id=>id==='tabChoice'?element:id==='uploadFlow'?uploadFlow:null,
  chrome:{tabs:{get:async id=>({id,url:id===12?'https://other.example/page':'https://official.example/next',status:'complete'})}},
  actionChain:null, actionTraceToken:null, actionTrace:null, actionTraceDoc:null,
  listed:new Map([[12,{id:12,url:'https://other.example/page'}],[11,{id:11,url:'https://official.example/next'}]]),
  manualGrantContext:null, resourceSiteScope:null,
  manualCandidatePending:false,
  manualCandidateContext:{officialTabId:11,targetOrigin:'https://official.example',formalExecutorEligible:false},
  target:{id:11,origin:'https://official.example'},
  controls(){}, busy:false
};
vm.createContext(sandbox);
vm.runInContext(part('function assertManualCandidateAutomationAllowed(', '// Two distinct documents'),sandbox);
vm.runInContext(part('function safe(tab)', 'async function run(fn)'),sandbox);
vm.runInContext(part('async function bind()', 'async function read('),sandbox);
vm.runInContext(part('async function runProbe(', 'function rule()'),sandbox);
vm.runInContext(part('async function learnFromSeed(', "function clearForms()"),sandbox);
(async()=>{
 await assert.rejects(sandbox.bind(),/原官网标签及来源/);
 assert.equal(uploadFlow.value,'keep-draft');
 element.value='11';
 sandbox.listed.set(11,{id:11,url:'https://other.example/page'});
 sandbox.chrome.tabs.get=async id=>({id,url:'https://other.example/page',status:'complete'});
 await assert.rejects(sandbox.bind(),/原官网标签及来源/);
 assert.equal(uploadFlow.value,'keep-draft');
 sandbox.manualCandidateContext=null;
 sandbox.resourceSiteScope={origin:'https://official.example'};
 await assert.rejects(sandbox.bind(),/离开本站学习范围/);
 assert.equal(uploadFlow.value,'keep-draft');
 sandbox.resourceSiteScope={invalid:true};
 await assert.rejects(sandbox.bind(),/有效的同站网页/);
 sandbox.resourceSiteScope=null;
 sandbox.manualCandidateContext={officialTabId:11,targetOrigin:'https://official.example',formalExecutorEligible:false};
 await assert.rejects(sandbox.runProbe({}),/仅允许人工操作观察/);
 await assert.rejects(sandbox.learnFromSeed({}),/仅允许人工操作观察/);
 console.log('PASS manual candidate rejects another tab and blocks automatic seed probing and learning');
})().catch(error=>{console.error(error);process.exitCode=1;});
