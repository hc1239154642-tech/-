const {test}=require("node:test"),assert=require("node:assert/strict");
const A=require("../adaptive-search-scheduler.js");
test("invalid initial limits never stall or skip engines",{timeout:5000},async()=>{
 for(const value of [NaN,Infinity,-Infinity,undefined,null,"2",0,-1,1,1.5,2,2.9,3,100])for(const method of ["runWaves","runProgressive"]){
  const x=await A[method]([{id:"a"},{id:"b"},{id:"c"}],{initialLimit:value,onWave:async()=>({outcome:"neutral"})});
  assert.equal(x.completed.length,3);assert.ok(Number.isInteger(x.finalLimit)&&x.finalLimit>=1&&x.finalLimit<=3);
 }
});
