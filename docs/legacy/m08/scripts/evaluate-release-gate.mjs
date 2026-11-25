import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const gate=require("../release-gate.js");
const path=process.argv[2];
if(!path||process.argv.length!==3){
 console.error("Usage: node scripts/evaluate-release-gate.mjs <local-acceptance-summary.json>");
 process.exitCode=2;
}else{
 try{
  const input=JSON.parse(readFileSync(path,"utf8"));
  const result=gate.evaluateEvidence(input);
  // Print only expected requirement names and decisions, never secrets,
  // source image content, URLs or raw user observations.
  console.log(JSON.stringify(result,null,2));
  if(result.decision!=="manual-release-review-required")process.exitCode=3;
 }catch{
  console.error("INVALID_RELEASE_EVIDENCE: file must be readable JSON with the required aggregate fields");
  process.exitCode=2;
 }
}
