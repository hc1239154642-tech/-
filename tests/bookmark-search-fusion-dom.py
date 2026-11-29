from pathlib import Path
from playwright.sync_api import sync_playwright
import json
root=Path(__file__).resolve().parents[1];n=0

def ck(v,label):
 global n
 assert v,label
 n+=1;print('PASS',n,label,flush=True)

src=(root/'options.js').read_text(encoding='utf-8')
a=src.index('function renderBookmarkPreview(){')
b=src.index('\n$("#reverseMode")',a)
block=src[a:b]
cs=src.index('async function addKeywordSites(entries, category) {')
ce=src.index('\nasync function submitKeywordSites',cs)
add_fn=src[cs:ce]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=browser.new_page();page.route('**/*',lambda r:r.abort())
 page.set_content('''<input id="bookmarkBrowser" type="button"><input id="bookmarkContextJson" type="file"><input id="bookmarkPseXml" type="file" multiple><input id="bookmarkScopedGoogle" type="button"><input id="bookmarkCurrentSiteGoogle" type="button"><input id="bookmarkCurrentTabsGoogle" type="button"><input id="bookmarkFile" type="file"><select id="bookmarkCategory"><option value="keyword">关键词找图</option><option value="design">设计素材</option></select><button id="saveBookmarkSites" disabled>保存</button><div id="bookmarkStatus" role="status"></div><div id="bookmarkPreview"></div>''')
 page.add_script_tag(content=(root/'bookmark-import.js').read_text(encoding='utf-8'))
 prefix='''const $=s=>document.querySelector(s);let pendingBookmarkEntries=[];const keywordTemplateKey=x=>new URL(x).origin+new URL(x).pathname+new URL(x).search;const ENGINE_CATALOG=[];let savedEngines=[];const crypto={randomUUID:(()=>{let i=0;return()=>String(++i).padStart(12,'0')})()};async function updateCustomEngines(update){savedEngines=await update(savedEngines);}window.permissionGrant=true;window.permissionCalls=0;window.treeCalls=0;window.tabCalls=0;window.tabFixture=[{id:11,title:'Landscape',url:'https://www.example.com/design/architecture/courtyard.html?token=secret'},{id:12,title:'UK Guide',url:'https://www.example.co.uk/guide/'},{id:13,title:'Similar suffix',url:'https://notexample.com/gallery'},{id:14,title:'HTTP',url:'http://insecure.example.com/path'},{id:15,title:'Internal',url:'chrome://settings/'}];async function websiteTabs(single=false){tabCalls++;return single?tabFixture.slice(0,1):tabFixture;}window.chrome={permissions:{request:async()=>{permissionCalls++;return permissionGrant}},bookmarks:{getTree:async()=>{treeCalls++;return [{id:'0',title:'Bookmarks',children:[{id:'1',title:'Design',children:[{id:'2',title:'Search',url:'https://search.example/search?q=old'},{id:'3',title:'Article',url:'https://www.example.com/design/landscape/page'}]}]}]}}};'''
 page.add_script_tag(content=prefix+add_fn+block)
 # Browser bookmarks are read only after explicit permission; tree/folders remain visible.
 page.locator('#bookmarkBrowser').click();page.wait_for_function('pendingBookmarkEntries.length===2')
 ck(page.evaluate('permissionCalls===1&&treeCalls===1'),'browser read requests optional bookmarks permission exactly once')
 ck(page.evaluate('pendingBookmarkEntries[0].groupPath==="Bookmarks / Design"&&pendingBookmarkEntries[0].template.includes("{query}")'),'browser tree preserves folder path and infers a real query template')
 # Site search fallback generates path and domain choices, all unchecked.
 page.locator('#bookmarkScopedGoogle').click();page.wait_for_function('pendingBookmarkEntries.length>=4')
 ck(page.evaluate('pendingBookmarkEntries.filter(x=>x.source==="google-site-fallback").length===3'),'Google fallback generates domain and subsite candidates')
 ck(page.evaluate('pendingBookmarkEntries.filter(x=>x.source==="google-site-fallback").every(x=>!x.selected&&x.template.includes("site%3A"))'),'Google candidates remain opt-in and use site: operator')
 ck(page.evaluate('pendingBookmarkEntries.some(x=>x.scope==="www.example.com/design/landscape/")'),'deepest subsite scope is available')
 row=page.locator('.bookmark-row').filter(has_text='Google 定向')
 row.first.locator('input[type=checkbox]').check()
 page.locator('#saveBookmarkSites').click();page.wait_for_function('savedEngines.length===2')
 ck(page.evaluate('savedEngines.some(x=>x.discovery?.source==="google-site-fallback"&&x.discovery.scope==="www.example.com/design/landscape/")'),'saved Google engine retains discovery provenance and immutable scope')
 # Search-the-current-site 10.7 workflow: one recent tab and a bounded set of open tabs.
 page.locator('#bookmarkCurrentSiteGoogle').click();page.wait_for_function('pendingBookmarkEntries.length===6')
 ck(page.evaluate('tabCalls===1&&pendingBookmarkEntries.filter(x=>x.originSource==="current-tabs").every(x=>!x.selected)'),'single current-site action reads URL-only candidates and keeps them opt-in')
 ck(page.evaluate('pendingBookmarkEntries.some(x=>x.scope==="www.example.com/design/architecture/")'),'current-site candidate includes the deepest observed directory')
 page.locator('#bookmarkCurrentTabsGoogle').click();page.wait_for_function('pendingBookmarkEntries.length===9')
 ck(page.evaluate('pendingBookmarkEntries.some(x=>x.scope==="www.example.co.uk")&&!pendingBookmarkEntries.some(x=>x.scope==="co.uk")'),'multi-tab search does not inherit Search the current site public-suffix overreach')
 ck(page.evaluate('pendingBookmarkEntries.some(x=>x.scope==="notexample.com")&&pendingBookmarkEntries.some(x=>x.scope==="www.example.com")'),'multi-tab search keeps unrelated suffix-like hosts distinct')
 ck(page.evaluate('permissionCalls===1&&pendingBookmarkEntries.filter(x=>x.originSource==="current-tabs").every(x=>x.selected===false)'),'current-site scope discovery needs no new permission prompt and saves nothing automatically')
 page.locator('.bookmark-row input[type=checkbox]').nth(5).check();page.locator('#saveBookmarkSites').click();page.wait_for_function('savedEngines.length===3')
 ck(page.evaluate('savedEngines.some(x=>x.discovery?.originSource==="current-tabs"&&x.discovery.scope==="www.example.com/design/architecture/")'),'saved current-tab scope keeps provenance and exact scope')
 # ContextSearch real export shape: searchEngines array + nodeTree references.
 payload={'nodeTree':{'type':'folder','id':'root','title':'Root','children':[{'type':'folder','id':'f','title':'Design','children':[{'type':'searchEngine','id':'one'},{'type':'siteSearchFolder','id':'two'},{'type':'searchEngine','id':'post'}]}]},'searchEngines':[{'id':'one','title':'One','method':'GET','params':[],'template':'https://one.example/search?q={searchTerms}'},{'id':'two','title':'Two','method':'GET','params':[],'template':'https://two.example/find?term=%s'},{'id':'post','title':'POST','method':'POST','params':[],'template':'https://post.example/search?q=%s'}]}
 page.locator('#bookmarkContextJson').set_input_files({'name':'contextsearch.json','mimeType':'application/json','buffer':json.dumps(payload).encode()});page.wait_for_function('pendingBookmarkEntries.length===2')
 ck(page.evaluate('pendingBookmarkEntries.every(x=>x.source==="contextsearch-get"&&!x.selected)&&document.querySelector("#bookmarkStatus").textContent.includes("跳过 1")'),'ContextSearch GET-only import retains group and rejects POST')
 ck(page.evaluate('pendingBookmarkEntries[0].groupPath==="Root / Design"&&pendingBookmarkEntries[1].template.endsWith("{query}")'),'ContextSearch node references and folder hierarchy resolve correctly')
 page.locator('.bookmark-row input[type=checkbox]').first.check();page.locator('#saveBookmarkSites').click();page.wait_for_function('savedEngines.length===4')
 ck(page.evaluate('savedEngines.some(x=>x.discovery?.source==="contextsearch-get")'),'ContextSearch provenance survives save into registry')
 # Google PSE annotations + context XML: only FILTER sites become exact-scope candidates.
 context='''<CustomSearchEngine><Context><BackgroundLabels><Label name="_include_" mode="FILTER"/><Label name="_exclude_" mode="ELIMINATE"/><Label name="preferred" mode="BOOST"/></BackgroundLabels></Context></CustomSearchEngine>'''
 annotations='''<Annotations><Annotation about="www.example.com/hw/*" score="0.5"><Label name="_include_"/></Annotation><Annotation about="www.example.com/hw/cancer/*"><Label name="_exclude_"/></Annotation><Annotation about="boost.example.com/*" score="0.7"><Label name="preferred"/></Annotation><Annotation about="*.example.net/*"><Label name="_include_"/></Annotation><Annotation about="*.edu/*"><Label name="_include_"/></Annotation><Annotation about="http://user:pass@evil.com/*"><Label name="_include_"/></Annotation><Annotation about="www.zero.example/*" score="0"><Label name="_include_"/></Annotation></Annotations>'''
 page.locator('#bookmarkPseXml').set_input_files([{'name':'context.xml','mimeType':'application/xml','buffer':context.encode()},{'name':'annotations.xml','mimeType':'application/xml','buffer':annotations.encode()}]);page.wait_for_function('pendingBookmarkEntries.length===2')
 ck(page.evaluate('pendingBookmarkEntries.every(x=>x.source==="google-pse-filter"&&x.pseMode==="FILTER")&&document.querySelector("#bookmarkStatus").textContent.includes("跳过 5")'),'Google PSE parser maps FILTER only and reports excluded/boost/invalid entries')
 ck(page.evaluate('pendingBookmarkEntries[0].scope==="www.example.com/hw/"&&pendingBookmarkEntries[0].pseScore===0.5'),'Google PSE preserves exact path scope and annotation score')
 ck(page.evaluate('document.querySelector("#bookmarkStatus").textContent.includes("BOOST 1")&&document.querySelector("#bookmarkStatus").textContent.includes("ELIMINATE 1")&&document.querySelector("#bookmarkStatus").textContent.includes("不等于 Google 实际排名")&&document.querySelector(".bookmark-row label").textContent.includes("FILTER 权重 0.5")'),'PSE preview exposes source weight and FILTER/BOOST/ELIMINATE counts without claiming runtime ranking')
 ck(page.evaluate('pendingBookmarkEntries[1].scope==="example.net"&&pendingBookmarkEntries[1].scopeApproximate===true'),'wildcard subdomain scope is marked approximate, not silently exact')
 page.locator('#bookmarkScopedGoogle').click();page.wait_for_function('document.querySelector("#bookmarkStatus").textContent.includes("生成 0")')
 ck(page.evaluate('pendingBookmarkEntries.length===2&&pendingBookmarkEntries.every(x=>x.scopeBlocked)&&Array.from(document.querySelectorAll(".bookmark-row input")).every(x=>x.disabled)'),'PSE exclusion blocks approximate scope conversion, prevents silent widening')
 # An independent import without an exclusion can generate a site: candidate.
 annotations=annotations.replace('<Annotation about="www.example.com/hw/cancer/*"><Label name="_exclude_"/></Annotation>','')
 page.locator('#bookmarkPseXml').set_input_files([{'name':'context.xml','mimeType':'application/xml','buffer':context.encode()},{'name':'annotations.xml','mimeType':'application/xml','buffer':annotations.encode()}]);page.wait_for_function('pendingBookmarkEntries.length===2&&!pendingBookmarkEntries[0].scopeBlocked')
 page.locator('#bookmarkScopedGoogle').click();page.wait_for_function('pendingBookmarkEntries.length===4')
 ck(page.evaluate('pendingBookmarkEntries.slice(2).every(x=>x.source==="google-site-fallback"&&x.originSource==="google-pse-filter")&&pendingBookmarkEntries[2].template.includes("www.example.com%2Fhw%2F")'),'PSE FILTER converts to site: path candidate without broadening to host root when exclusions absent')
 page.locator('.bookmark-row input[type=checkbox]').nth(2).check();page.locator('#saveBookmarkSites').click();page.wait_for_function('savedEngines.length===5')
 ck(page.evaluate('savedEngines.some(x=>x.discovery?.originSource==="google-pse-filter"&&x.discovery.pseScore===0.5&&x.discovery.scope==="www.example.com/hw/")'),'saved PSE-derived engine retains labels, score and exact scope provenance')
 ck(page.evaluate('''()=>{const r=JingSouBookmarks.googlePseEntries([{name:'annotations.xml',text:'<Annotations><Annotation about="example.com/*"><Label name="_include_"/></Annotation><Annotation about="other.example.com/*"><Label name="custom_unknown"/></Annotation></Annotations>'}]);return r.entries.length===1&&r.entries[0].scope==='example.com'&&r.skipped===1}'''),'PSE default include label works without context; unknown custom labels stay skipped')
 ck(page.evaluate('''()=>{try{JingSouBookmarks.googlePseEntries([{name:'bad.xml',text:'<!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><Annotations/>'}]);return false}catch(e){return e.message.includes('DTD/ENTITY')}}'''),'PSE XML DTD and external entity declarations rejected')
 ck(page.evaluate('''()=>{try{JingSouBookmarks.googlePseEntries([{name:'c1.xml',text:'<CustomSearchEngine><Context><BackgroundLabels><Label name="x" mode="FILTER"/></BackgroundLabels></Context></CustomSearchEngine>'},{name:'c2.xml',text:'<CustomSearchEngine><Context><BackgroundLabels><Label name="x" mode="ELIMINATE"/></BackgroundLabels></Context></CustomSearchEngine>'},{name:'a.xml',text:'<Annotations><Annotation about="example.com/*"><Label name="x"/></Annotation></Annotations>'}]);return false}catch(e){return e.message.includes('标签模式冲突')}}'''),'conflicting PSE context labels fail closed')
 # Unknown labels may hide restrictions: real XML parser + actual UI conversion must fail closed.
 unknown='<Annotations><Annotation about="www.example.com/design/*"><Label name="_include_"/></Annotation><Annotation about="www.example.com/design/private/*"><Label name="unresolved"/></Annotation></Annotations>'
 page.locator('#bookmarkPseXml').set_input_files([{'name':'annotations.xml','mimeType':'application/xml','buffer':unknown.encode()}]);page.wait_for_function('pendingBookmarkEntries.length===1&&pendingBookmarkEntries[0].scopeBlocked===true')
 ck(page.evaluate('document.querySelector("#bookmarkStatus").textContent.includes("未解析 1")'),'unknown labels visible in PSE import summary')
 page.locator('#bookmarkScopedGoogle').click();page.wait_for_function('document.querySelector("#bookmarkStatus").textContent.includes("生成 0")')
 ck(page.evaluate('pendingBookmarkEntries.length===1&&pendingBookmarkEntries[0].scopeBlocked&&document.querySelector(".bookmark-row input[type=checkbox]").disabled'),'unknown labels prevent ordinary site fallback conversion in settings UI')
 # Permission refusal does not read bookmarks or alter stored candidates.
 page.evaluate('window.permissionGrant=false;window.treeCalls=0;')
 page.locator('#bookmarkBrowser').click();page.wait_for_function('document.querySelector("#bookmarkStatus").textContent.includes("未授权")')
 ck(page.evaluate('treeCalls===0&&pendingBookmarkEntries.length===0'),'permission denial prevents bookmark tree read')
 browser.close();print('TOTAL',n,'PASS; offline Chromium with mocked Chrome permissions/bookmarks/storage',flush=True)
