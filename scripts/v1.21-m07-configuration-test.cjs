const {test}=require("node:test"),assert=require("node:assert/strict");
const G=require("../group-settings-transfer.js");
const base=()=>({keywordGroups:[],keywordBuiltinGroups:{},customEngines:[],reverseEngineOrder:[],enabled:{keyword:[],design:[],reverse:[]}});
test("M07 merge capacity preserves existing settings and rejects unexportable union",()=>{
 const fixtures=[["keywordGroups",300,i=>"g"+i,"MERGED_GROUP_LIMIT"],["customEngines",300,i=>({id:"custom-"+i,category:"design"}),"MERGED_CUSTOM_ENGINE_LIMIT"],["reverseEngineOrder",500,i=>"engine-"+i,"MERGED_REVERSE_ORDER_LIMIT"],["keywordBuiltinGroups",500,i=>"group-"+i,"MERGED_BUILTIN_GROUP_LIMIT"],["enabled",600,i=>"engine-"+i,"MERGED_ENABLED_LIMIT"]];
 const make=(field,n,fn,offset=0)=>{const x=base(),arr=Array.from({length:n},(_,i)=>fn(i+offset));if(field==="keywordBuiltinGroups")x[field]=Object.fromEntries(arr.map((v,i)=>["builtin-"+(i+offset),v]));else if(field==="enabled")x.enabled.keyword=arr;else x[field]=arr;return x;};
 for(const [field,cap,fn,code] of fixtures)for(const delta of [-1,0,1]){
  const prior=make(field,cap,fn),inc={...make(field,1,fn,cap+delta-1),includesReverse:true};
  const before=JSON.stringify(prior),incoming=JSON.stringify(inc);
  if(delta===1)assert.throws(()=>G.mergeSettings(prior,inc),new RegExp(code));else assert.ok(G.mergeSettings(prior,inc));
  assert.ok(G.mergeSettings(prior,inc,{replace:true}));assert.equal(JSON.stringify(prior),before);assert.equal(JSON.stringify(inc),incoming);
 }
});

test("M07 pretty JSON UTF-8 byte length rejects oversized merged backup",()=>{
 assert.equal(G.backupByteLength("汉😀"),9);
 const baseData=base(),make=(start,n)=>Array.from({length:n},(_,i)=>({id:"custom-"+(start+i),category:"design",name:"汉".repeat(120),template:"https://example.org/"+"汉".repeat(1900)+"{query}"}));
 const a={...baseData,customEngines:make(0,100)},b={...baseData,includesReverse:true,customEngines:make(100,100)};
 assert.ok(G.backupByteLength(a)<G.MAX_FILE_BYTES&&G.backupByteLength(b)<G.MAX_FILE_BYTES);
 assert.throws(()=>G.mergeSettings(a,b),/MERGED_BACKUP_FILE_LIMIT/);
 assert.ok(G.mergeSettings(a,b,{replace:true}));
});
test("M07 actual options import binds approved file and reverse order uses shared lock",()=>{
 const s=require("node:fs").readFileSync("options.js","utf8");
 assert.ok(s.includes("const approvedImport=pendingGroupSettings"));
 assert.ok(s.includes("if(pendingGroupSettings!==approvedImport)throw Error"));
 assert.ok(s.includes("mergeSettings(current,approvedImport,"));
 const part=s.slice(s.indexOf("async function saveReverseOrder("),s.indexOf("function renderReverseOrder("));
 assert.ok(part.includes('navigator.locks.request("jingsou-custom-engines"'));
 assert.ok(part.includes("JingSouReverseOrder.same(expected,actual)"));
});
