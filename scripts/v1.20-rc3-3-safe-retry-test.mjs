import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const Confirm=require("../adapters/upload-confirmation.js");
function check(arg,mode,allowed){
 const v=Confirm.retry(arg);
 assert.equal(v.allowed,allowed,JSON.stringify(arg));
 assert.equal(v.mode,mode,JSON.stringify(arg));
 assert.ok(!JSON.stringify(v).includes("https://"));
}
check({errorCode:"UPLOAD_CONTROL_NOT_FOUND",phase:"ENTRY_FOUND"}, "none",false);
check({errorCode:"UPLOAD_INPUT_EMPTY",phase:"INPUT_READY"},"none",false);
check({errorCode:"YANDEX_UPLOAD_NOT_CONFIRMED",phase:"FILE_SET"},"none",false);
check({errorCode:"LOGIN_REQUIRED",phase:"FILE_SET"},"none",false);
check({errorCode:"PINTEREST_SITE_RESULT_ERROR",phase:"FILE_SET"},"none",false);
check({errorCode:"SITE_REQUIRES_VERIFICATION",phase:"INPUT_REPLACED"},"none",false);
check({errorCode:"YANDEX_FIRST_RESULTS_TIMEOUT",phase:"FILE_SET",attempt:0},"read-only",true);
check({errorCode:"PAGE_COLLECTION_FAILED",phase:"RESULT_ROUTE",attempt:0},"read-only",true);
check({errorCode:"RESULT_PARSE_EMPTY",phase:"INPUT_REPLACED",attempt:0},"read-only",true);
check({errorCode:"YANDEX_FIRST_RESULTS_TIMEOUT",phase:"FILE_SET",attempt:1},"none",false);
check({errorCode:"RESULT_PARSE_EMPTY",phase:"FILE_SET",hasResults:true},"none",false);
check({errorCode:"RESULT_PARSE_EMPTY",phase:"FILE_SET",taskCurrent:false},"none",false);
console.log("PASS RC3.3 retry policy: 12 cases no auto re-upload, one bounded read-only re-collection, existing photos preserved");

const bg=readFileSync(new URL("../background.js",import.meta.url),"utf8");
assert.ok(bg.includes("const retryPolicy=JingSouUploadConfirmation.retry({"));
assert.ok(bg.includes('retryPolicy.allowed&&retryPolicy.mode==="read-only"'));
assert.ok(bg.includes('stage:"AUTO_RETRY_SKIPPED"'));
const begin=bg.indexOf("async function collectYandexAfterInitialFailure(");
const end=bg.indexOf("\nasync function waitForPinterestLensResults(",begin);
assert.ok(begin>=0&&end>begin);
const block=bg.slice(begin,end);
assert.ok(!block.includes("uploadSearchImage("));
assert.ok(!block.includes("handoffTrustedUpload("));
assert.ok(!block.includes("chrome.debugger"));
assert.ok(block.includes("collectImagesFromTab("));
console.log("PASS RC3.3 production recovery: no file reupload, debugger or untrusted page interaction");
const pickerBegin=bg.indexOf('async function openVisualUploadPicker(');
const pickerEnd=bg.indexOf('  try{\\n    let result;',pickerBegin);
assert.ok(pickerBegin>0&&pickerEnd>pickerBegin);
const picker=bg.slice(pickerBegin,pickerEnd);
assert.ok(picker.includes("let injected=false;"));
assert.ok(picker.includes("if(!injected){"));
assert.ok(picker.includes("ENTRY_RUNTIME_REPLACED"));
assert.ok(picker.includes("injected=false;"));
console.log("PASS RC3.1 picker: preserves single-click state across polling and only reinjects after navigation");

