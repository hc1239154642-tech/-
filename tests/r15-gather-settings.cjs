const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('background.js','utf8');const start=s.indexOf('function normalizeGatherSetting(');A.ok(start>=0,'missing normalizer');const c={};vm.createContext(c);vm.runInContext(s.slice(start,s.indexOf('async function gatherAllPages(',start)),c);
for(const [v,w] of [[0,0],['0',0],[-1,0],[30001,30000],[1.9,1],[null,500],['',500],[undefined,500],[NaN,500],[Infinity,500],[false,500]])A.equal(c.normalizeGatherSetting(v,0,30000,500),w);
for(const [v,w] of [[0,1],[201,200],[2.9,2],[null,30],['bad',30]])A.equal(c.normalizeGatherSetting(v,1,200,30),w);
A.ok(s.includes('Math.min(maxPages, normalizeGatherSetting(rule?.pageLimit, 1, 200, maxPages))'));
console.log('17 PASS: zero delay, bounds, invalid values, rule cannot exceed global cap');
