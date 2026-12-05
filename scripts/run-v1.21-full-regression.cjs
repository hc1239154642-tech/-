#!/usr/bin/env node
"use strict";
// Fail-open for evidence collection, fail-closed for release. No dynamic shell.
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),cp=require("node:child_process");
const root=path.resolve(__dirname,"..");
const inventory=JSON.parse(fs.readFileSync(path.join(__dirname,"v1.21-full-regression-inventory.json"),"utf8"));
const out=path.resolve(process.env.JINGSOU_TEST_REPORT_DIR||path.join(root,"dist","integration-evidence"));
fs.mkdirSync(out,{recursive:true});
const rows=[],start=Date.now(),maxOutput=100000;
const entries=inventory.commands;
if(!Array.isArray(entries)||entries.length<40||new Set(entries).size!==entries.length){
 console.error("Invalid or duplicate regression inventory");process.exit(2);
}
for(let i=0;i<entries.length;i++){
 const command=entries[i];
 const args=String(command).trim().split(/\s+/);
 if(!/^(node|python)$/.test(args[0])||!args.slice(1).every(a=>/^[A-Za-z0-9_./-]+$/.test(a))
  ||!args.some(a=>a.startsWith("scripts/")&&!a.includes(".."))){
  rows.push({index:i+1,command,status:"INVALID_COMMAND",exitCode:null,durationMs:0});
  continue;
 }
 const executable=args.shift()==="node"?process.execPath:(process.env.PYTHON||"python");
 const started=Date.now();
 const run=cp.spawnSync(executable,args,{cwd:root,encoding:"utf8",timeout:120000,maxBuffer:8*1024*1024,env:process.env});
 const durationMs=Date.now()-started;
 const status=run.error?"ERROR":run.status===0?"PASS":"FAIL";
 const log=["$ "+command,"status="+status,"exit="+String(run.status),"signal="+String(run.signal),
  "duration_ms="+durationMs,run.stdout||"",run.stderr||"",run.error?String(run.error):""].join("\n");
 fs.writeFileSync(path.join(out,String(i+1).padStart(2,"0")+".log"),log.slice(0,maxOutput),"utf8");
 rows.push({index:i+1,command,status,exitCode:run.status,durationMs,log:String(i+1).padStart(2,"0")+".log"});
 console.log("["+String(i+1).padStart(2,"0")+"/"+entries.length+"] "+status+" "+command+" ("+durationMs+" ms)");
}
const failures=rows.filter(x=>x.status!=="PASS");
const report={schemaVersion:1,sourceCommit:process.env.GITHUB_SHA||null,generatedAt:new Date().toISOString(),
 host:os.platform(),node:process.version,tests:rows.length,passed:rows.length-failures.length,
 failed:failures.length,result:failures.length?"FAIL":"PASS",rows};
fs.writeFileSync(path.join(out,"REGRESSION-RESULT.json"),JSON.stringify(report,null,2)+"\n","utf8");
console.log(JSON.stringify({result:report.result,passed:report.passed,failed:report.failed,report:out}));
process.exitCode=failures.length?1:0;
