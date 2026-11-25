/* M01.7: generate and validate real-host acceptance record structure.
 * A filled report is a claim, not proof. Review the linked logs/video/screens
 * and actual CI/PR review separately. Never synthesize passing host evidence.
 */
const fs=require("node:fs"),path=require("node:path");
function catalog(){return new Function(fs.readFileSync(path.join(__dirname,"..","engines.js"),"utf8")+"\nreturn ENGINE_CATALOG;")();}
function family(e){
 if(/^google-lens(?:-|$)|^google(?:-[a-z]+)?-images$/.test(e.id))return "google";
 if(/^bing-(?:visual|images)(?:-|$)/.test(e.id))return "bing";
 if(/^pinterest(?:-|$)/.test(e.id))return "pinterest";
 if(/^yandex(?:-|$)/.test(e.id))return "yandex";
 return null;
}
function matrix(entries=catalog()){
 const cases=[];
 const add=(e,operation,checks)=>cases.push({id:e.id+":"+operation,engineId:e.id,family:family(e),category:e.category,regionCandidate:e.regionCandidate===true,operation,checks});
 for(const e of entries.filter(e=>family(e)&&["reverse","keyword"].includes(e.category))){
  const common=["taskAndEngineBound","recognizedResultRoute","noUnrelatedImages"];
  if(e.category==="reverse"){
   add(e,"local-initial",[...common,"fileHandoffObserved","noDuplicateUpload","actualImages"]);
   add(e,"local-retry",[...common,"fileHandoffObserved","noDuplicateUpload","actualImages","sameGalleryAndGroup","otherEnginesPreserved"]);
   if(e.mode==="url")add(e,"url-initial",[...common,"actualImages","noLocalFileUpload"]);
  }else{
   add(e,"keyword-initial",[...common,"exactQuery","actualImages","noLocalFileUpload"]);
   add(e,"keyword-retry",[...common,"exactQuery","actualImages","sameGalleryAndGroup","otherEnginesPreserved","noLocalFileUpload"]);
  }
  add(e,"continue",[...common,"existingResultsPreserved","noLocalFileUpload","actualPageOrEndEvidence"]);
 }
 return cases;
}
function template(sourceCommit){
 if(!/^[0-9a-f]{40}$/.test(sourceCommit))throw Error("SOURCE_COMMIT_REQUIRED");
 return {schema:"jingsou-m01-host-v1",sourceCommit,host:{browser:"",version:"",os:"",networkRegion:""},cases:matrix().map(c=>({...c,status:"NOT_RUN",observedChecks:{},evidenceRef:"",marketEvidence:"UNKNOWN"}))};
}
function validate(report,expectedSource){
 const expected=template(expectedSource),issues=[];
 if(report?.schema!==expected.schema||report?.sourceCommit!==expectedSource)issues.push("SOURCE_OR_SCHEMA_MISMATCH");
 const h=report?.host;
 if(!h||!["browser","version","os","networkRegion"].every(k=>typeof h[k]==="string"&&h[k].trim()))issues.push("HOST_ENVIRONMENT_MISSING");
 const rows=Array.isArray(report?.cases)?report.cases:[];
 const ids=new Set();for(const row of rows){if(ids.has(row?.id))issues.push("DUPLICATE_CASE:"+row?.id);ids.add(row?.id);}
 const wanted=new Set(expected.cases.map(c=>c.id));
 for(const row of rows)if(!wanted.has(row?.id))issues.push("UNEXPECTED_CASE:"+row?.id);
 const counts={PASS:0,FAIL:0,BLOCKED:0,NOT_RUN:0};
 let invalidStatusCount=0;
 for(const c of expected.cases){
  const row=rows.find(r=>r?.id===c.id);
  if(!row){issues.push("MISSING_CASE:"+c.id);counts.NOT_RUN++;continue;}
  for(const key of ["engineId","family","category","operation","regionCandidate"]){
   if(row[key]!==c[key])issues.push("CASE_IDENTITY_MISMATCH:"+c.id+":"+key);
  }
  if(!Array.isArray(row.checks)||row.checks.length!==c.checks.length||new Set(row.checks).size!==c.checks.length||!c.checks.every(k=>row.checks.includes(k)))issues.push("CASE_CHECKS_MISMATCH:"+c.id);
  if(typeof row.status!=="string"||!Object.hasOwn(counts,row.status)){issues.push("INVALID_STATUS:"+c.id);invalidStatusCount++;continue;}
  counts[row.status]++;
  if(row.status!=="PASS"){issues.push("UNPASSED:"+c.id);continue;}
  if(typeof row.evidenceRef!=="string"||!row.evidenceRef.trim()||!c.checks.every(k=>row.observedChecks?.[k]===true))
   issues.push("EVIDENCE_INCOMPLETE:"+c.id);
  if(c.regionCandidate&&row.marketEvidence!=="OBSERVED")issues.push("REGIONAL_EFFECT_UNVERIFIED:"+c.id);
 }
 return {status:issues.length?"BLOCKED":"EVIDENCE_STRUCTURE_COMPLETE",counts,invalidStatusCount,total:expected.cases.length,issues,
  independentReview:"NOT_VERIFIED_BY_THIS_SCRIPT",releaseApproved:false};
}
if(require.main===module){
 const [mode,source,file]=process.argv.slice(2);
 if(mode==="template")console.log(JSON.stringify(template(source),null,2));
 else if(mode==="verify"){
  const result=validate(JSON.parse(fs.readFileSync(file,"utf8")),source);
  console.log(JSON.stringify(result,null,2));process.exitCode=result.issues.length?1:0;
 }else{console.error("Usage: node scripts/m01-host-evidence.cjs template <commit> | verify <commit> <report.json>");process.exitCode=2;}
}
module.exports={matrix,template,validate};
