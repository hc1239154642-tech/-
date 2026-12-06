'use strict';
const A=require('node:assert/strict'),path=require('node:path');
require('../engines');const G=require(process.env.ROUTE_GUARD_BASELINE||'../keyword-result-route-guard');
const engines=global.ENGINE_CATALOG.filter(e=>/^google(?:-(hk|jp|uk|de|fr|ca|au))?-images$/.test(e.id));A.equal(engines.length,8);
let pass=0,fail=0;
for(const e of engines)for(const [flags,expected] of [['',false],['&tbm=isch',true],['&udm=2',true],['&tbm=isch&udm=2',true],['&tbm=nws',false],['&udm=14',false],['&tbm=isch&udm=14',false],['&tbm=nws&udm=2',false],['&tbm=isch&tbm=isch',false],['&udm=2&udm=14',false],['&tbm=&udm=2',false],['&udm=2&start=20',true]]){
 const u=new URL(e.template.replace('{query}','oak'));u.search='?q=oak'+flags;
 try{A.equal(G.check(e,u.href,'oak').valid,expected);A.equal(G.existing(e,u.href,'oak'),expected);A.equal(G.existing(e,u.href),expected);pass++;}catch(err){console.log('FAIL',e.id,flags||'(none)',err.message);fail++;}
}
console.log('TOTAL',pass,'PASS',fail,'FAIL');if(fail)process.exitCode=1;
