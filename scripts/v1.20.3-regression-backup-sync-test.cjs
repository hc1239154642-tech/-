const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const options=fs.readFileSync("options.js","utf8");
const popup=fs.readFileSync("popup.js","utf8");
function backupWaitFixture(){
 const from=options.indexOf("async function waitForGroupBackupCompletion(");
 const until=options.indexOf("function bindGroupSettingsTransfer(",from);
 assert.ok(from>=0&&until>from);
 return options.slice(from,until);
}
async function simulateDownload(state){
 let callback=null;
 const chrome={downloads:{
  onChanged:{
   addListener(cb){callback=cb},
   removeListener(cb){if(callback===cb)callback=null}
  },
  search:async()=>[{id:19,state:"in_progress"}]
 }};
 const wait=new Function("chrome","setTimeout","clearTimeout",
   backupWaitFixture()+"\nreturn waitForGroupBackupCompletion;")(chrome,setTimeout,clearTimeout);
 const pending=wait(19,1000).then(()=>({ok:true})).catch(error=>({ok:false,error:error.message}));
 await Promise.resolve();await Promise.resolve();
 assert.equal(typeof callback,"function");
 callback({id:19,state:{current:state}});
 const result=await pending;
 assert.equal(callback,null,"download listener must be cleaned");
 return result;
}
test("backup complete confirms the download before import",async()=>{
 assert.deepEqual(await simulateDownload("complete"),{ok:true});
});
test("interrupted backup is rejected; import must be cancelled",async()=>{
 const result=await simulateDownload("interrupted");
 assert.equal(result.ok,false);
 assert.match(result.error,/导入已取消/);
});
test("backup must be completed, not merely requested",()=>{
 assert.match(options,/if\(requireComplete\)await waitForGroupBackupCompletion\(downloadId\)/);
 assert.match(options,/await exportGroupConfiguration\(snapshot,[\s\S]*?,true\)/);
});
test("save dialog does not hold group lock, concurrent mutations fail closed",()=>{
 const start=options.indexOf("const snapshot=await chrome.storage.local.get(keys)");
 const backup=options.indexOf("await exportGroupConfiguration(snapshot",start);
 const lock=options.indexOf('await navigator.locks.request("jingsou-custom-engines"',start);
 const verify=options.indexOf("JSON.stringify(current)!==JSON.stringify(snapshot)",lock);
 const save=options.indexOf("await chrome.storage.local.set(next)",verify);
 assert.ok(start>=0&&start<backup&&backup<lock&&lock<verify&&verify<save);
});
test("external group import refreshes open popup selections and preserves categories",()=>{
 assert.match(popup,/if\(area==="local"&&changes.enabled\)/);
 assert.match(popup,/state.enabled=next&&typeof next==="object"\?next:structuredClone\(DEFAULT_ENABLED\)/);
 assert.match(popup,/renderEngines\(\)/);
 assert.match(popup,/const next=structuredClone\(saved\.enabled\|\|DEFAULT_ENABLED\)/);
});
