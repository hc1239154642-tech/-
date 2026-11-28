'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const manifest=require('../manifest.json');
const B=require('../bookmark-import.js');
const R=require('../resource/core.js');
const G=require('../keyword-result-route-guard.js');
let passed=0;function test(name,fn){fn();passed++;console.log('PASS',name);}

test('Chrome %s and OpenSearch {searchTerms} normalize to one local token',()=>{
 assert.equal(B.normalizeSearchTemplate('https://example.com/search?q=%s'),'https://example.com/search?q={query}');
 assert.equal(B.normalizeSearchTemplate('https://example.com/search?q={searchTerms}'),'https://example.com/search?q={query}');
 assert.equal(B.normalizeSearchTemplate('https://example.com/search?q={query}'),'https://example.com/search?q={query}');
});
test('unsafe, ambiguous, credential-bearing and non-HTTPS templates are rejected',()=>{
 for(const value of ['http://example.com/?q=%s','https://u:p@example.com/?q=%s','https://example.com:8443/?q=%s','https://example.com/?q=%s&x=%s','https://example.com/?api_key=secret&q=%s','https://example.com/#%s','https://%s.example.com/search'])assert.throws(()=>B.normalizeSearchTemplate(value));
});
test('browser tree retains folders and HTTP(S) only while rejecting duplicate IDs',()=>{
 const tree=B.browserTree([{id:'0',title:'Bookmarks',children:[{id:'1',title:'Design',children:[{id:'2',title:'A',url:'https://a.example/a'},{id:'3',title:'Bad',url:'javascript:alert(1)'},{id:'4',title:'B',url:'http://b.example/'}]}]}]);
 assert.equal(tree[0].title,'Bookmarks');assert.equal(tree[0].children[0].title,'Design');assert.equal(tree[0].children[0].children.length,2);
 assert.throws(()=>B.browserTree([{id:'x',title:'A',url:'https://a.example'},{id:'x',title:'B',url:'https://b.example'}]));
});
test('ContextSearch export imports GET engines through its actual nodeTree/searchEngines split',()=>{
 const raw={nodeTree:{type:'folder',id:'root',title:'Root',children:[{type:'folder',id:'f',title:'Design',children:[{type:'searchEngine',id:'one'},{type:'siteSearchFolder',id:'two'},{type:'searchEngine',id:'post'},{type:'searchEngine',id:'params'},{type:'searchEngine',id:'hidden'}]}]},searchEngines:[
  {id:'one',title:'Engine One',method:'GET',params:[],template:'https://one.example/search?q={searchTerms}'},
  {id:'two',title:'Engine Two',method:'GET',params:[],template:'https://two.example/find?term=%s'},
  {id:'post',title:'POST engine',method:'POST',params:[],template:'https://post.example/search?q=%s'},
  {id:'params',title:'Parameterized GET',method:'GET',params:[{name:'x',value:'1'}],template:'https://params.example/search?q=%s'},
  {id:'hidden',title:'Hidden',method:'GET',params:[],template:'https://hidden.example/search?q=%s',hidden:true}
 ]};
 const got=B.contextSearchEntries(raw);assert.equal(got.entries.length,3);assert.equal(got.skipped,2);assert.equal(got.entries[2].template,'https://params.example/search?q={query}&x=1');assert.equal(got.entries[0].groupPath,'Root / Design');assert.equal(got.entries[1].name,'Engine Two');assert.equal(got.entries[1].template,'https://two.example/find?term={query}');
});
test('ContextSearch exportedNodes and standalone searchEngines forms are accepted',()=>{
 const a=B.contextSearchEntries({exportedNodes:[{type:'folder',title:'Imported',children:[{type:'searchEngine',title:'Direct',method:'GET',params:[],template:'https://direct.example/?q=%s'}]}]});assert.equal(a.entries.length,1);
 const b=B.contextSearchEntries({searchEngines:[{id:'solo',title:'Solo',method:'GET',params:[],template:'https://solo.example/?q=%s'}]});assert.equal(b.entries.length,1);
});
test('Google site candidates mirror domain and subsite scopes without treating a page as a folder',()=>{
 const got=B.scopedGoogleCandidates('https://www.example.com/design/landscape/project-1?ref=bookmark');
 assert.deepEqual(got.map(x=>x.scope),['www.example.com/design/landscape/','www.example.com/design/','www.example.com']);
 assert.ok(got.every(x=>x.template.startsWith('https://www.google.com/search?tbm=isch&q=site%3A')));
 assert.equal(B.scopedGoogleCandidates('https://example.local/a/page').length,0);
 assert.equal(B.scopedGoogleCandidates('https://user:pass@example.com/a/page').length,0);
 assert.ok(!B.scopedGoogleCandidates('https://foo.co.uk/a/page').some(x=>x.scope==='co.uk'),'public suffix must never become a search scope');
 assert.ok(!B.scopedGoogleCandidates('https://sub.example.com/a/page').some(x=>x.scope==='example.com'),'do not infer registrant boundary without PSL');
 assert.deepEqual(B.scopedGoogleCandidates('https://www.school.k12.ca.us/design/page').map(x=>x.scope),['www.school.k12.ca.us/design/','www.school.k12.ca.us']);
});
test('Google scoped route accepts exact scope and rejects broadened or redirected routes',()=>{
 const candidate=B.scopedGoogleCandidates('https://www.example.com/design/page')[0],query='下沉庭院';
 const engine={id:'custom-google-site',category:'keyword',template:candidate.template,discovery:{source:'google-site-fallback',scope:candidate.scope}};
 const url=candidate.template.replace('{query}',encodeURIComponent(query));
 assert.equal(G.check(engine,url,query).valid,true);
 assert.equal(G.check(engine,url.replace(encodeURIComponent(candidate.scope),'evil.example'),query).valid,false);
 assert.equal(G.check(engine,url.replace('www.google.com','evil.example.com'),query).valid,false);
 assert.equal(G.check(engine,url.replace(encodeURIComponent(query),'other'),query).valid,false);
});
test('bookmarks permission is optional and extension never mutates browser bookmarks',()=>{
 assert.ok(manifest.optional_permissions.includes('bookmarks'));assert.ok(!manifest.permissions.includes('bookmarks'));
 const source=fs.readFileSync(require.resolve('../resource/hub.js'),'utf8')+fs.readFileSync(require.resolve('../options.js'),'utf8');
 assert.match(source,/chrome\.bookmarks\.getTree\(/);assert.doesNotMatch(source,/chrome\.bookmarks\.(?:create|update|remove|move)\(/);
});
test('13,860-link browser tree keeps hierarchy and repeated import is a no-op',()=>{
 const raw=[];let id=0;for(let f=0;f<291;f++){const children=[];for(let i=0;i<Math.floor(13860/291)+(f<13860%291?1:0);i++)children.push({id:String(++id),title:'Resource '+f+'-'+i,url:`https://site${f}.example/resource/${i}`});raw.push({id:String(++id),title:'Folder '+f,children});}
 const tree=R.normalize(B.browserTree(raw));assert.equal(R.treeStats(tree).links,13860);assert.equal(R.treeStats(tree).folders,291);
 const first=R.browserDelta([],tree);assert.equal(first.added,13860);assert.equal(first.duplicate,0);
 const second=R.browserDelta(first.tree,tree);assert.equal(second.added,0);assert.equal(second.duplicate,13860);assert.equal(second.tree,first.tree);
});
test('browser folder selection and append-only multiplicity dedupe preserve prior data',()=>{
 const incoming=R.normalize(B.browserTree([{id:'0',title:'Bookmarks',children:[{id:'1',title:'Design',children:[{id:'2',title:'A',url:'https://a.example/'},{id:'3',title:'B',url:'https://b.example/'}]},{id:'4',title:'Life',children:[{id:'5',title:'C',url:'https://c.example/'}]}]}]));
 const design=incoming[0].children[0];const selected=R.selectBrowserFolders(incoming,new Set([design.id]));assert.equal(R.flatten(selected).length,2);assert.ok(R.flatten(selected).every(x=>x.path.includes('Design')));
 const previous=R.appendTree([],selected,'浏览器书签');const delta=R.browserDelta(previous,incoming);assert.equal(delta.added,1);assert.equal(delta.duplicate,2);assert.equal(R.flatten(delta.tree).length,3);
 const again=R.browserDelta(delta.tree,incoming);assert.equal(again.added,0);assert.equal(again.duplicate,3);assert.equal(again.tree,delta.tree);
});
test('ContextSearch GET route accepts arbitrary query keys and rejects same-domain nonsearch routes',()=>{
 const e={id:'custom-cs',category:'keyword',template:'https://example.com/find?term={query}',discovery:{source:'contextsearch-get'}};
 assert.equal(G.check(e,'https://example.com/find?term=garden','garden').valid,true);
 for(const url of ['https://example.com/login?term=garden','https://example.com/find?term=garden&term=other','https://example.com/find?term=garden&x=1','https://evil.example/find?term=garden','https://example.com:8443/find?term=garden'])assert.equal(G.check(e,url,'garden').valid,false,url);
 assert.equal(G.check({...e,template:'https://example.com/find?q={query}'},'https://example.com/login?q=garden','garden').valid,false);
 assert.equal(G.check({...e,template:'https://example.com/find/{query}'},'https://example.com/','..').valid,false);
});
test('ContextSearch hidden tree nodes and non UTF-8 templates remain unsupported',()=>{
 const template='https://example.com/?q=%s';const got=B.contextSearchEntries({nodeTree:{type:'folder',children:[{type:'searchEngine',id:'a',hidden:true},{type:'searchEngine',id:'b'}]},searchEngines:[{id:'a',template},{id:'b',template,queryCharset:'GBK'}]});assert.equal(got.entries.length,0);assert.equal(got.skipped,2);
});
console.log(`TOTAL ${passed} PASS`);
