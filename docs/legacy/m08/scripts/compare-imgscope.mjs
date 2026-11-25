import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const metrics=require("../metrics/ab-comparison.js");
const source=process.argv[2];
if(!source||process.argv.length!==3){
 console.error("Usage: node scripts/compare-imgscope.mjs <local-private-observations.json>");
 process.exit(2);
}
try{
 const raw=JSON.parse(readFileSync(source,"utf8"));
 const observations=Array.isArray(raw)?raw:raw?.observations;
 if(!Array.isArray(observations))throw Error("Expected observations array");
 const report=metrics.compare(observations,{minPairs:5});
 // Only aggregates, never print URLs, search queries, source image bytes or
 // raw input records to the console.
 console.log(JSON.stringify(report,null,2));
 if(!report.groups.some(g=>g.status==="paired-observations-only")){
   console.error("INSUFFICIENT_PAIRED_EVIDENCE: >=5 matching trials per engine/environment required");
   process.exitCode=3;
 }
}catch{
 console.error("INPUT_INVALID: local data is unreadable or not valid comparison records");
 process.exitCode=2;
}
