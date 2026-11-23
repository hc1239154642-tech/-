import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const guide=require("../search-guide.js");
const basic=guide.compile({keywords:"景观 方案",exclude:"招聘 广告"});
assert.equal(basic.query,"景观 方案 -招聘 -广告");
assert.equal(basic.googleOnly,false);
assert.equal(guide.compile({keywords:"景观方案",exact:true,mode:"basic",site:"github.com"}).query,'"景观方案"');
const advanced=guide.compile({mode:"google",keywords:"景观设计",exact:true,site:"gov.cn",filetype:"pdf",
 after:"2026-01-01",before:"2026-11-01",exclude:"招聘",title:"设计导则",intext:"雨水花园",inurl:"design",alternatives:"landscape architecture"});
for(const token of ['"景观设计"','site:gov.cn','filetype:pdf','after:2026-01-01','before:2026-11-01','-招聘','intitle:"设计导则"','intext:"雨水花园"','inurl:design',' OR "landscape architecture"']){
 assert.ok(advanced.query.includes(token),token);
}
assert.equal(advanced.googleOnly,true);
assert.throws(()=>guide.compile({mode:"google",keywords:"x",site:"https://example.com"}),/域名/);
assert.throws(()=>guide.compile({mode:"google",keywords:"x",after:"2026-02-31"}),/日期/);
assert.throws(()=>guide.compile({mode:"google",keywords:"x",after:"2026-11-01",before:"2026-01-01"}),/早于/);
assert.throws(()=>guide.compile({mode:"google",keywords:"x",filetype:"exe"}),/文件格式/);
assert.throws(()=>guide.compile({keywords:""}),/请输入/);
assert.equal(guide.isGoogleSearchEngine({id:"google-images",category:"keyword",template:"https://www.google.com/search?tbm=isch&q={query}"}),true);
assert.equal(guide.isGoogleSearchEngine({id:"custom-1",category:"keyword",template:"https://www.google.com/search?q={query}"}),false);
assert.equal(guide.isGoogleSearchEngine({id:"bing-images",category:"keyword",template:"https://www.bing.com/images/search?q={query}"}),false);
const js=readFileSync(new URL("../popup.js",import.meta.url),"utf8");
const html=readFileSync(new URL("../popup.html",import.meta.url),"utf8");
const css=readFileSync(new URL("../popup.css",import.meta.url),"utf8");
for(const id of ["openSearchGuide","searchGuideOverlay","guideKeywords","guideMode","guideSite","guideFiletype","guideAfter","guideBefore","guideExclude","guideExact","guideGenerated","guideApply","guideCancel"]){
 assert.ok(html.includes('id="'+id+'"'),"Missing dialog control "+id);
}
assert.match(html,/search-guide\.js/);
assert.match(js,/function openSearchGuide/);
assert.match(js,/function applySearchGuide/);
assert.match(js,/guideSignature!==guideFingerprint/);
assert.match(js,/isGoogleSearchEngine/);
assert.match(js,/if \(state\.tab === "keyword" && !state\.guidePlan\)/);
assert.match(css,/\.guide-overlay\[hidden\]/);
console.log("PASS guided search: query composition, operator safety and Google compatibility guard, dialog wiring. Browser acceptance still required.");
