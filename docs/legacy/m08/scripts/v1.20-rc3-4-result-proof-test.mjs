import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const require=createRequire(import.meta.url);
const Readiness=require("../search-result-readiness.js");
const Confirm=require("../adapters/result-confirmation.js");
const bg=readFileSync(new URL("../background.js",import.meta.url),"utf8");
const photo={url:"https://i.pinimg.com/originals/image.jpg",
 originalUrl:"https://cdn.publisher.test/photo-large.jpg",engineId:"pinterest-lens",
 sourcePage:"https://www.pinterest.com/pin/1234567890/"};
const cases=[
 ["https://www.pinterest.com/",false],["https://www.pinterest.com/search/",false],
 ["https://www.pinterest.com/search/?q=interior",false],
 ["https://www.pinterest.com/search/pins/?q=interior",false],
 ["https://www.pinterest.com/lens-search/",true],
 ["https://in.pinterest.com/visual-search/",true],
 ["https://www.pinterest.com/search/pins/?lens=1",true],
 ["https://www.pinterest.com/search/pins/?visual_search=1",true],
 ["https://evil.pinterest.com/lens-search/",false],
 ["http://www.pinterest.com/lens-search/",false]
];
for(const [url,expected] of cases)
 assert.equal(Readiness.resultRoute("pinterest-lens",url),expected,url);
assert.equal(Readiness.resultRoute("yandex-kz","https://yandex.kz/images/"),false);
assert.equal(Readiness.resultRoute("yandex-kz","https://yandex.kz/images/search?cbir_id=abc"),true);
assert.equal(Readiness.resultRoute("bing-visual","https://www.bing.com/images/search?q=cats"),false);
console.log("PASS RC3.4 route identity: 13 cases exclude Pinterest feeds, Yandex homepage and Bing ordinary search");

assert.equal(Confirm.check({engineId:"pinterest-lens",route:false,images:[photo]}).confirmed,false);
assert.equal(Confirm.check({engineId:"pinterest-lens",route:true,images:[]}).confirmed,false);
assert.equal(Confirm.check({engineId:"pinterest-lens",route:true,images:[photo],uploadInputAccepted:false}).confirmed,false);
assert.equal(Confirm.check({engineId:"pinterest-lens",route:true,images:[photo],
 siteError:true}).confirmed,false);
const success=Confirm.check({engineId:"pinterest-lens",route:true,images:[photo]});
assert.equal(success.confirmed,true);assert.equal(success.count,1);
assert.equal(Confirm.check({route:true,images:[
 {url:"data:image/png;base64,PRIVATE"},{isSuggestion:true,url:"https://example.com/thumb.png"},
 {url:"javascript:alert(1)"},{url:"https://name:password@photo.test/a.jpg"}
]}).count,0);
console.log("PASS RC3.4 real matching evidence: reject suggestions, non-http, credentials, empty and unconfirmed uploads");

const begin=bg.indexOf('if(rule.parser==="pinterest"');
const end=bg.indexOf("\n    // Reuse original ImgScope",begin);
assert.ok(begin>0&&end>begin);
const parser=bg.slice(begin,end);
assert.ok(parser.includes("lens-search"));
assert.ok(parser.includes("visual_search"));
assert.ok(!parser.includes("|^\\/search\\/?$/"));
assert.ok(bg.includes('JingSouResultReadiness.resultRoute("pinterest-lens",tab.url||"")'));
assert.ok(bg.includes("const confirmed=JingSouResultConfirmation.check({"));
assert.ok(bg.includes("const validated=JingSouResultConfirmation.check({"));
const safeStart=bg.indexOf("async function waitForPinterestLensResults(");
const safeEnd=bg.indexOf("\nconst activeLiveSearches",safeStart);
assert.ok(safeStart>=0&&safeEnd>safeStart);
assert.ok(!bg.slice(safeStart,safeEnd).includes('if (images.length) return'));
console.log("PASS RC3.4 production Pinterest/Yandex collector: only valid image record on verified result page counts");
