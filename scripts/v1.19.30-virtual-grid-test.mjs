import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const source=fs.readFileSync("background.js","utf8");
const start=source.indexOf("async function collectImagesWithStability(");
const end=source.indexOf("\nasync function getActiveTab(",start);
assert.ok(start>=0&&end>start);
const frames=[
  [{url:"https://preview.example.net/a.jpg",originalUrl:"https://source.example.net/a.jpg"}],
  [{url:"https://preview.example.net/b.jpg",originalUrl:"https://source.example.net/b.jpg"}],
  [{url:"https://preview.example.net/b.jpg",originalUrl:"https://source.example.net/b.jpg"}]
];
let framesRead=0,primes=[];
const context=vm.createContext({
  Promise,Map,Error,
  setTimeout(fn){fn();return 1;},
  JingSouSearchContinuation:{identity:r=>r.originalUrl||r.url},
  async collectImagesFromTab(_tab,_engine,opts){
    primes.push(opts.primeScroll);
    return frames[Math.min(framesRead++,frames.length-1)];
  }
});
vm.runInContext(source.slice(start,end),context);
const records=await context.collectImagesWithStability(1,{id:"sogou-visual"},{primeScroll:true});
assert.equal(records.length,2,"virtualized cards observed in earlier frames must remain in aggregate");
assert.equal(framesRead,3);
assert.deepEqual(primes,[true,false,false]);
const freshContext=vm.createContext({
  Promise,Map,Error,setTimeout(fn){fn();},
  JingSouSearchContinuation:{identity:r=>r.originalUrl||r.url},
  async collectImagesFromTab(_tab,_engine,opts){
    assert.equal(opts.primeScroll,false,"dynamic batch must not prime or reset scroll");
    return [{url:"https://source.example.net/c.jpg"}];
  }
});
vm.runInContext(source.slice(start,end),freshContext);
const dynamic=await freshContext.collectImagesWithStability(1,{id:"sogou-visual"},{primeScroll:false});
assert.equal(dynamic.length,1);
console.log("PASS v1.19.30 virtual-grid union and no repeated dynamic scroll reset");
