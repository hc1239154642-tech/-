'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('resource/learner.js','utf8'),html=fs.readFileSync('resource/learner.html','utf8');
const a=s.indexOf('function recordingControlsExplanation('),b=s.indexOf('function controls(){',a);A.ok(a>=0&&b>a);const ctx=vm.createContext({});vm.runInContext(s.slice(a,b),ctx);
const msg=x=>ctx.recordingControlsExplanation(x);
A.match(msg({}),/选择标签页.*确认目标/);A.match(msg({target:{}}),/开始统一动作录制/);A.match(msg({target:{},actionChain:{}}),/正在录制/);A.match(msg({target:{},actionTraceToken:'t'}),/另一项录制/);A.match(msg({busy:true}),/等待/);A.match(msg({target:{},actionChainResult:{}}),/上次候选/);
A.match(html,/<p id="recordingControlsHint" role="status"><\/p>/);A.match(s,/recordingControlsHint'\)\.textContent=recordingControlsExplanation/);
console.log('PASS recording control guidance for target, active recording, competing recording, busy and previous result');
