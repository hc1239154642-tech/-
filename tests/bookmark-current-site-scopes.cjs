'use strict';
const A=require('node:assert/strict');
const B=require('../bookmark-import');
let n=0;
function ck(ok,label){A.ok(ok,label);n++;console.log('PASS',n,label);}
const tabs=[
 {id:1,title:'景观页面',url:'https://www.example.com/design/landscape/page.html?token=secret#part'},
 {id:2,title:'英国网站',url:'https://www.example.co.uk/guide/'},
 {id:3,title:'相似后缀但不同域名',url:'https://notexample.com/gallery'},
 {id:4,title:'HTTP不安全',url:'http://insecure.example.com/path'},
 {id:5,title:'内部页面',url:'chrome://settings/'},
 {id:6,title:'带凭据',url:'https://user:pass@credential.example.com/path'},
 {id:7,title:'非标准端口',url:'https://port.example.com:8443/path'},
 {id:8,title:'无效域',url:'https://localhost/path'},
 {id:9,title:'重复主机',url:'https://www.example.com/design/landscape/other.html'}
];
const r=B.collectGoogleSiteScopes(tabs);
ck(r.entries.length===6,'multi-tab extraction creates six unique observed host/path scopes');
ck(r.entries.every(x=>x.selected===false&&x.source==='google-site-fallback'&&x.originSource==='current-tabs'),'all current-tab candidates are opt-in and retain provenance');
ck(r.entries.some(x=>x.scope==='www.example.com/design/landscape/')&&r.entries.some(x=>x.scope==='www.example.com/design/'),'deep path prefixes are offered from observed URL');
ck(r.entries.some(x=>x.scope==='www.example.co.uk')&&!r.entries.some(x=>x.scope==='co.uk'),'public-suffix-like parent co.uk is never guessed');
ck(r.entries.some(x=>x.scope==='notexample.com')&&r.entries.some(x=>x.scope==='www.example.com'),'similar hostname suffixes remain independent scopes');
ck(r.entries.every(x=>!/[?#]/.test(x.url)),'source URL provenance omits query and fragment tokens');
ck(r.skipped===5,'HTTP, internal, credential, non-standard-port and localhost tabs are skipped');
ck(r.entries.length===6,'duplicate current-host/path templates are deduplicated');
const limited=B.collectGoogleSiteScopes(tabs,{maxTabs:2});
ck(limited.processedTabs===2&&limited.truncated===true,'tab count limit is explicit and reports truncation');
const capped=B.collectGoogleSiteScopes(tabs,{maxCandidates:2});
ck(capped.entries.length===2&&capped.truncated===true,'candidate cap is enforced');
let bad=false;try{B.collectGoogleSiteScopes(tabs,{maxTabs:101});}catch{bad=true;}
ck(bad,'invalid resource limits are rejected');
console.log(`TOTAL ${n} PASS`);
