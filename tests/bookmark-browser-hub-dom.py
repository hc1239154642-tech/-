from pathlib import Path
from playwright.sync_api import sync_playwright
import json,re,os
root=Path(__file__).resolve().parents[1];n=0

# Offline fixture screenshots are evidence for review, never host acceptance.
# No network images, user data, or production browser profile is loaded.
def capture_ui(page,ui,fixture):
 out=os.environ.get('JINGSOU_UI_EVIDENCE')
 if not out:return
 dest=Path(out);dest.mkdir(parents=True,exist_ok=True)
 original=page.viewport_size
 scroll=page.evaluate('()=>[scrollX,scrollY]')
 try:
  for label,width,height in [('desktop',1440,900),('narrow',390,844)]:
   page.set_viewport_size({'width':width,'height':height})
   page.evaluate('()=>scrollTo(0,0)')
   page.screenshot(path=str(dest/f'{ui}-{label}.png'),animations='disabled',timeout=15000)
  (dest/f'{ui}.json').write_text(json.dumps({'ui':ui,'fixture':fixture,'scope':'offline-chromium-mocked-extension','testedMergeSha':os.environ.get('GITHUB_SHA'),'sourceHeadSha':os.environ.get('JINGSOU_PR_HEAD'),'manifest':manifest['version'],'visualAcceptance':'NOT_RUN','viewports':[[1440,900],[390,844]]},ensure_ascii=False,indent=2),encoding='utf-8')
 finally:
  page.set_viewport_size(original)
  page.evaluate('v=>scrollTo(v[0],v[1])',scroll)

def ck(v,label):
 global n
 assert v,label
 n+=1;print('PASS',n,label,flush=True)

html=re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',(root/'resource/hub.html').read_text(encoding='utf-8'),flags=re.S|re.I)
manifest=json.loads((root/'manifest.json').read_text(encoding='utf-8'))
initial={'resourceHubAlphaV1':{'tree':[{'id':'0','title':'Existing','url':'https://existing.example/','disabled':False}],'rules':{'0':'https://existing.example/?q={query}'},'collectRules':{},'collection':None}}
bookmarks=[{'id':'0','title':'Bookmarks bar','children':[{'id':'1','title':'Design','children':[{'id':'2','title':'A','url':'https://a.example/a'},{'id':'3','title':'B','url':'https://b.example/'}]},{'id':'4','title':'Life','children':[{'id':'5','title':'C','url':'https://c.example/'}]},{'id':'6','title':'Unsafe','url':'javascript:alert(1)'}]}]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.route('**/*',lambda r:r.abort());page.set_content(html)
 page.add_style_tag(content=(root/'resource/hub.css').read_text(encoding='utf-8'))
 page.evaluate('''s=>{window.fixture=structuredClone(s);window.permissionGrant=true;window.permissionCalls=0;window.treeCalls=0;window.bookmarkEvents={};window.confirm=()=>true;Object.defineProperty(crypto,'randomUUID',{value:()=> '11111111-1111-4111-8111-111111111111',configurable:true});Object.defineProperty(navigator,'locks',{value:{request:async(k,fn)=>fn()},configurable:true});const event=()=>({addListener(){},removeListener(){}});window.chrome={storage:{onChanged:event(),local:{get:async k=>structuredClone(fixture),set:async o=>Object.assign(fixture,structuredClone(o))}},permissions:{request:async()=>{permissionCalls++;return permissionGrant}},bookmarks:{onChanged:{addListener:fn=>bookmarkEvents.changed=fn},onMoved:{addListener:fn=>bookmarkEvents.moved=fn},onCreated:event(),onRemoved:event(),getTree:async()=>{treeCalls++;return structuredClone(window.bookmarkFixture)}},tabs:{query:async()=>[],get:async id=>({id,url:'https://example.com/'}),create:async()=>({id:1}),onUpdated:event(),onRemoved:event(),onActivated:event()},runtime:{id:'abcdefghijklmnopabcdefghijklmnop',getURL:p=>'chrome-extension://abcdefghijklmnopabcdefghijklmnop/'+p,getManifest:()=>({version:'4.0.0.28'}),onMessage:event(),sendMessage:async()=>({ok:true})}};}''',initial)
 page.evaluate('b=>window.bookmarkFixture=b',bookmarks)
 page.evaluate('v=>{chrome.runtime.getManifest=()=>({version:v})}',manifest['version'])
 for f in re.findall(r'<script src="([^"]+)"', (root/'resource/hub.html').read_text(encoding='utf-8')):
  if f in ('workspace-registry-status.js','../workspace-registry-status.js'):continue
  page.add_script_tag(content=(root/'resource'/f).read_text(encoding='utf-8'))
  if f=='hub.js':break
 page.add_script_tag(content=(root/'resource/workspace-mode.js').read_text(encoding='utf-8'))
 page.evaluate('''()=>{Object.defineProperty(indexedDB,'databases',{configurable:true,value:async()=>[{name:ResourceHistory.DB}]});ResourceHistory.open=async()=>({close(){}});ResourceHistory.auditedRead=async()=>({tasks:[{id:'history-fixture',snapshot:{batches:[{siteId:window.auditBrowserSiteId,items:[{title:'history-1',url:'https://a.example/history-1'},{title:'history-2',url:'https://a.example/history-2'}]}]}}],count:2});}''')
 try:
  page.wait_for_function('loaded&&!busy',timeout=30000)
 except Exception as error:
  state=page.evaluate('''()=>({loaded:typeof loaded==='undefined'?null:loaded,busy:typeof busy==='undefined'?null:busy,status:document.querySelector('#status')?.textContent||'',body:document.body.innerText.slice(0,1200)})''')
  raise AssertionError(f'Resource Hub initialization timed out: {error}; pageErrors={errors}; state={state}') from error
 ck(not errors,'resource hub initializes without JavaScript errors')
 # The default surface is a short three-step search. Rules, collection selectors,
 # photo evidence and backup tools are not mixed into the ordinary view.
 ck(page.evaluate('document.body.dataset.workspaceTab==="search"&&!document.querySelector("#bookmarkPanel").hidden&&!document.querySelector("#workspaceSearchPanel").hidden&&document.querySelector("#workspaceLibraryPanel").hidden&&document.querySelector("#workspaceSitesPanel").hidden&&document.querySelector("#workspaceAdvancedPanel").hidden'),'default mode opens the three-step search panel and hides other work areas')
 ck(page.evaluate('document.querySelector("#keyword").isConnected&&document.querySelector("#plan").isConnected&&document.querySelector("#open").isConnected&&getComputedStyle(document.querySelector("#bookmarkManagementAdvanced")).display==="none"'),'keyword, site tree and search actions remain; advanced bookmark import tools stay hidden')
 capture_ui(page,'UI-01','default resource search and bookmark tree')
 page.locator('[data-workspace-tab="library"]').click()
 ck(page.evaluate('document.body.dataset.workspaceTab==="library"&&document.querySelector("#bookmarkPanel").hidden&&!document.querySelector("#workspaceLibraryPanel").hidden&&!document.querySelector("#resources").closest("[data-workspace-panel]").hidden'),'resource library is a separate tab without the bookmark sidebar')
 page.locator('[data-workspace-tab="history"]').click()
 ck(page.evaluate('document.body.dataset.workspaceTab==="history"&&!document.querySelector("#workspaceHistoryPanel").hidden&&!document.querySelector("#historyArchivePanel").closest("[data-workspace-panel]").hidden'),'history archive is separated from daily search')
 page.locator('#toggleAdvancedMode').click()
 ck(page.evaluate('document.body.classList.contains("advanced-mode")&&document.querySelector("#toggleAdvancedMode").getAttribute("aria-pressed")==="true"&&!document.querySelector("[data-workspace-tab=sites]").hidden&&!document.querySelector("[data-workspace-tab=advanced]").hidden'),'advanced mode explicitly reveals rule and diagnostic tabs')
 page.locator('[data-workspace-tab="sites"]').click()
 ck(page.evaluate('document.body.dataset.workspaceTab==="sites"&&!document.querySelector("#rules").closest("[data-workspace-panel]").hidden'),'site search templates are isolated in website management')
 page.locator('[data-workspace-tab="advanced"]').click()
 ck(page.evaluate('document.body.dataset.workspaceTab==="advanced"&&!document.querySelector("#collectRules").closest("[data-workspace-panel]").hidden&&!document.querySelector("#photoEvidencePanel").closest("[data-workspace-panel]").hidden'),'collector selectors and photo evidence are isolated in advanced tools')
 page.locator('#toggleAdvancedMode').click()
 ck(page.evaluate('document.body.dataset.workspaceTab==="search"&&!document.body.classList.contains("advanced-mode")&&document.querySelector("[data-workspace-tab=sites]").hidden&&document.querySelector("[data-workspace-tab=advanced]").hidden'),'hiding advanced mode returns safely to the simple search surface')
 page.locator('#toggleAdvancedMode').click()
 page.locator('#bookmarkManagementAdvanced').evaluate('e=>{e.open=true}')
 # Directory preview reads the tree but does not persist anything.
 page.locator('#browserPreview').click();page.wait_for_function('!document.querySelector("#browserImportPanel").hidden')
 ck(page.evaluate('permissionCalls===1&&treeCalls===1'),'folder preview requests optional permission and reads tree once')
 ck(page.evaluate('fixture.resourceHubAlphaV1.tree.length===1&&document.querySelectorAll("#browserFolders option").length===4'),'preview does not write; root and nested folders listed')
 page.locator('#browserFolders').select_option('0.0');page.locator('#browserImportSelected').click();page.wait_for_function('!busy&&document.querySelector("#status").textContent.includes("已追加 2 条")')
 ck(page.evaluate('ResourceHub.flatten(tree).filter(x=>!x.disabled).length===3&&rules["0"]==="https://existing.example/?q={query}"&&tree.some(x=>x.title==="浏览器书签"&&x.sourceNamespace===fixture[ResourceHub.BROWSER_NAMESPACE_KEY])'),'selected folder import preserves existing resource, search rule and profile namespace')
 ck(page.evaluate('ResourceHub.flatten(tree).some(x=>x.path.join(" / ")==="浏览器书签 / Bookmarks bar / Design"&&x.url==="https://a.example/a")'),'selected folder path retained in resource library')
 # Reimport same folder is a no-op, not a duplicate append.
 before=page.evaluate('JSON.stringify(tree)');page.locator('#browserPreview').click();page.wait_for_function('!document.querySelector("#browserImportPanel").hidden');page.locator('#browserFolders').select_option('0.0');page.locator('#browserImportSelected').click();page.wait_for_function('!busy&&document.querySelector("#status").textContent.includes("没有新的浏览器书签")')
 ck(page.evaluate('value=>JSON.stringify(tree)===value',before),'reimporting identical folder is deduplicated without a write')
 # Direct full-tree read appends only new links and retains prior data.
 page.locator('#browser').click();page.wait_for_function('!busy&&document.querySelector("#status").textContent.includes("已追加 1 条")')
 ck(page.evaluate('ResourceHub.flatten(tree).filter(x=>!x.disabled).length===4&&rules["0"]==="https://existing.example/?q={query}"'),'direct browser read appends new bookmark only, keeps existing rules')
 ck(page.evaluate('ResourceHub.flatten(tree).some(x=>x.url==="https://c.example/")&&!ResourceHub.flatten(tree).some(x=>x.url.startsWith("javascript:"))&&tree.filter(x=>x.title==="浏览器书签").every(x=>x.sourceNamespace===fixture[ResourceHub.BROWSER_NAMESPACE_KEY])'),'unsafe bookmark schemes are excluded and imports retain one profile namespace')
 # Event invalidates a displayed preview without reading or writing any records.
 page.locator('#browserPreview').click();page.wait_for_function('!document.querySelector("#browserImportPanel").hidden');before=page.evaluate('JSON.stringify(tree)');page.evaluate('bookmarkEvents.changed()');ck(page.evaluate('document.querySelector("#browserImportPanel").hidden&&document.querySelector("#browserChangeStatus").textContent.includes("可能已变化")'),'change event invalidates pending folder preview')
 ck(page.evaluate('value=>JSON.stringify(tree)===value',before),'event never changes resource records')
 # Bind the source ID to existing search/collection evidence; audit must show read-only links.
 page.evaluate('''()=>{const site=ResourceHub.flatten(tree).find(x=>x.browserId==='2');window.auditBrowserSiteId=site.id;rules[site.id]='https://a.example/?q={query}';collectRules[site.id]={card:'.card',title:'h2',link:'a'};collection={...(collection||{}),batches:[...(collection?.batches||[]),{siteId:site.id,site:'A',items:[{title:'fixture',url:'https://a.example/item'}]}]};pendingTask={plan:[{id:site.id}]};}''')
 # A missed event still cannot commit a stale folder tree.
 page.locator('#browserPreview').click();page.wait_for_function('!document.querySelector("#browserImportPanel").hidden');page.locator('#browserFolders').select_option('0.0');page.evaluate('bookmarkFixture[0].children[0].children[0].title="A changed"');page.locator('#browserImportSelected').click();page.wait_for_function('!busy&&document.querySelector("#status").textContent.includes("预览已失效")');ck(page.evaluate('value=>JSON.stringify(tree)===value',before),'fresh snapshot comparison rejects missed event without write')
 page.locator('#browserAudit').click();page.wait_for_function('!busy&&document.querySelector("#browserChangeStatus").textContent.includes("变化 1")');ck(page.evaluate('value=>JSON.stringify(tree)===value',before),'full audit reports changed source and preserves old rules')
 ck(page.evaluate('!document.querySelector("#browserConflictDetails").hidden&&document.querySelector("#browserConflictDetails").textContent.includes("A changed")&&document.querySelector("#browserConflictDetails").textContent.includes("旧：")'),'read-only conflict preview displays old and new names')
 ck(page.evaluate('const t=document.querySelector("#browserConflictDetails").textContent;t.includes("关联资源")&&t.includes("搜索规则 有")&&t.includes("采集规则 有")&&t.includes("当前采集 1 批/1 条")&&t.includes("已绑定来源历史 0 任务/0 批/0 条")&&t.includes("旧编号同源候选（未确认身份） 1 任务/1 批/2 条")&&t.includes("同编号异源历史（不关联） 0 任务/0 批")&&t.includes("来源缺失/混杂历史（不关联） 0 任务/0 批")&&t.includes("待恢复计划 1")'),'source conflict is linked to search, collection, pending and audited history without migration')
 ck(page.evaluate('document.querySelector("#browserChangeStatus").textContent.includes("历史数据库：已校验 1 个历史任务")'),'bookmark audit reports the independently audited history database state')
 page.evaluate('''()=>{ResourceHistory.auditedRead=async()=>{throw Error("fixture corrupt")};return true}''');page.locator('#browserAudit').click();page.wait_for_function('!busy&&document.querySelector("#browserChangeStatus").textContent.includes("历史数据库：读取失败")');ck(page.evaluate('!document.querySelector("#browserConflictDetails").hidden&&document.querySelector("#browserConflictDetails").textContent.includes("当前配置变化")&&document.querySelector("#browserChangeStatus").textContent.includes("未修复或修改")'),'history database failure is isolated; bookmark conflict audit still completes read-only')
 page.evaluate('bookmarkEvents.changed()');ck(page.evaluate('document.querySelector("#browserConflictDetails").hidden&&!document.querySelector("#browserConflictDetails").textContent'),'event clears stale conflict details')
 # Permission denial never reads or writes the browser tree.
 saved=page.evaluate('JSON.stringify(tree)');page.evaluate('window.permissionGrant=false;window.treeCalls=0;');page.locator('#browserPreview').click();page.wait_for_function('document.querySelector("#status").textContent.includes("未授权")')
 ck(page.evaluate('value=>treeCalls===0&&JSON.stringify(tree)===value',saved),'permission refusal prevents tree read and preserves resources')
 # Duplicate native IDs fail closed before any write.
 page.evaluate('window.permissionGrant=true;window.treeCalls=0;window.bookmarkFixture=[{id:"dup",title:"A",url:"https://a.example/"},{id:"dup",title:"B",url:"https://b.example/"}]')
 saved=page.evaluate('JSON.stringify(tree)');page.locator('#browser').click();page.wait_for_function('!busy&&document.querySelector("#status").textContent.includes("节点或容量无效")')
 ck(page.evaluate('value=>JSON.stringify(tree)===value',saved),'duplicate browser IDs fail closed without overwriting existing resources')
 # Actual result-panel DOM: task identity, type/source filters, independent favorites.
 page.evaluate("""()=>{const d={searchTaskId:'aggregate-fixture',query:'garden',targets:[{id:'a',title:'A',searchMode:'google-site'},{id:'b',title:'B',searchMode:'native'}]};beginAggregate(d);updateAggregate(d.searchTaskId,'a','preview',[{url:'https://a.example/item.pdf',title:'PDF A',type:'other',identifier:'',cover:null,metadata:{format:'PDF'}}]);updateAggregate(d.searchTaskId,'b','verified',[{url:'https://b.example/image',title:'Image B',type:'image',identifier:'',cover:null}]);updateAggregate('obsolete-task','a','preview',[{url:'https://a.example/obsolete',title:'OBSOLETE',type:'other'}]);}""")
 ck(page.evaluate('document.body.dataset.workspaceTab==="results"&&!document.querySelector("#workspaceResultsPanel").hidden&&document.querySelector("#workspaceLibraryPanel").hidden&&document.querySelectorAll("#aggregateCards article").length===2&&!document.querySelector("#aggregateCards").textContent.includes("OBSOLETE")'),'aggregate shows current task, rejects stale task callback')
 capture_ui(page,'UI-02','mixed native and directed preview fixture')
 page.locator('#aggregateTypes button[data-type="pdf"]').click()
 ck(page.locator('#aggregateCards article').count()==1 and 'PDF A' in page.locator('#aggregateCards').inner_text(),'PDF filter displays only actual PDF metadata')
 page.locator('#aggregateTypes button[data-type="all"]').click();page.locator('#aggregateSource').select_option('b')
 ck(page.locator('#aggregateCards article').count()==1 and 'Image B' in page.locator('#aggregateCards').inner_text(),'source filter is bound to actual site identity')
 page.locator('#aggregateLayout').select_option('list')
 ck(page.locator('#aggregateCards').get_attribute('data-layout')=='list','card/list switch changes actual layout')
 page.locator('#aggregateCards button').filter(has_text='收藏').click()
 page.wait_for_function('fixture.resourceHubAlphaV1FavoritesV1?.length===1')
 ck(page.evaluate('fixture.resourceHubAlphaV1FavoritesV1[0].url==="https://b.example/image"&&fixture.resourceHubAlphaV1.collection===null'),'favorite saved separately without overwriting resource collection')
 page.locator('[data-workspace-tab="library"]').click()
 ck(page.locator('#favoriteCards article').count()==1 and 'Image B' in page.locator('#favoriteCards').inner_text(),'favorite reappears in independent library')
 page.evaluate("beginAggregate({searchTaskId:'new-task',query:'new',targets:[{id:'a',title:'A',searchMode:'google-site'}]})")
 ck(page.locator('#aggregateCards article').count()==0 and page.evaluate('fixture.resourceHubAlphaV1FavoritesV1.length===1'),'new task starts empty and preserves favorites')
 # Actual library controls: classification, type, view and selected batch changes.
 page.locator('[data-workspace-tab="library"]').click()
 page.locator('#favoriteTypes button[data-type="book"]').click()
 ck(page.locator('#favoriteCards article').count()==0,'favorite type filter excludes nonmatching records')
 page.locator('#favoriteTypes button[data-type="image"]').click()
 ck(page.locator('#favoriteCards article').count()==1,'favorite type filter finds saved image')
 page.locator('#favoriteLayout').select_option('list')
 ck(page.locator('#favoriteCards').get_attribute('data-layout')=='list','favorite list layout switches')
 capture_ui(page,'UI-03','saved favorite list and category controls')
 # Actual rendered library: generic label styling must not reveal a second category selector.
 ck(page.locator('#favoriteFolderList').is_visible() and not page.locator('.favorite-mobile-folder').is_visible(),'desktop category rail has no duplicate mobile selector')
 ck(page.locator('.favorite-search').evaluate("e=>getComputedStyle(e).flexDirection==='row'") and page.locator('#favoriteCards .favorite-pick').evaluate("e=>getComputedStyle(e).flexDirection==='row'"),'library search and selection labels remain horizontal')
 desktop_viewport=page.viewport_size
 page.set_viewport_size({'width':390,'height':844})
 ck(not page.locator('#favoriteFolderList').is_visible() and page.locator('.favorite-mobile-folder').is_visible(),'narrow library switches to exactly one category selector')
 ck(page.locator('#favoriteCards .favorite-pick').is_visible(),'narrow library keeps selection operable')
 page.set_viewport_size(desktop_viewport)

 page.locator('#favoriteSelectAll').click()
 page.locator('#favoriteMoveFolder').fill('景观案例')
 page.locator('#favoriteBatchMove').click()
 page.wait_for_function('fixture.resourceHubAlphaV1FavoritesV1[0].folder==="景观案例"')
 ck('已移动 1 条' in page.locator('#favoriteStatus').inner_text(),'batch move updates only selected record')
 page.locator('#favoriteFolderList button').filter(has_text='景观案例').click()
 ck(page.locator('#favoriteCards article').count()==1,'category rail filters real saved records')
 page.locator('#favoriteSelectAll').click()
 page.evaluate('fixture.resourceHubAlphaV1FavoritesV1[0].folder="外部变化"')
 page.locator('#favoriteBatchRemove').click()
 page.wait_for_function('document.querySelector("#favoriteStatus").textContent.includes("其他窗口变化")')
 ck(page.evaluate('fixture.resourceHubAlphaV1FavoritesV1.length===1&&fixture.resourceHubAlphaV1FavoritesV1[0].folder==="外部变化"'),'stale selected revision cannot delete a concurrently changed favorite')
 page.evaluate('fixture.resourceHubAlphaV1FavoritesV1[0].folder="景观案例"')
 page.locator('#favoriteClearSelection').click()
 # Read a real normalized historical snapshot through the audited reader; do not create a new search.
 page.evaluate("""()=>{const snapshot={query:'archived garden',createdAt:'2026-12-07T00:00:00Z',requested:1,errors:[],batches:[{siteId:'a',site:'A',items:[{url:'https://a.example/archived',title:'Archived A',type:'other',identifier:'',cover:null}]}]};window.historyFixture={id:'archive-a',query:snapshot.query,createdAt:snapshot.createdAt,count:1,snapshot};ResourceHistory.auditedRead=async()=>({tasks:[structuredClone(historyFixture)],count:1});}""")
 page.locator('[data-workspace-tab="history"]').click()
 page.wait_for_function('document.querySelectorAll("#historyTaskRows article").length===1')
 ck('archived garden' in page.locator('#historyTaskRows').inner_text(),'history task list uses audited snapshot')
 capture_ui(page,'UI-04','audited archive fixture')
 page.locator('#historyTaskQuery').fill('not-present')
 ck(page.locator('#historyTaskRows article').count()==0,'history keyword filter hides nonmatching task')
 page.locator('#historyTaskQuery').fill('')
 ck(page.evaluate("""()=>{const b=[...document.querySelectorAll('#historyTaskRows .history-task-actions button')].map(x=>x.getBoundingClientRect());return b.length===2&&b[0].bottom<=b[1].top&&b.every(x=>x.width>0&&x.height>0)}"""),'history open and replay actions do not overlap')
 ck(page.locator('#historyTaskRows .history-task-actions .history-replay-hint').is_visible() and page.locator('#historyTaskRows .history-task-actions button').nth(1).is_disabled(),'legacy history explains disabled replay without inventing a search plan')
 page.set_viewport_size({'width':390,'height':844})
 ck(page.locator('#historyTaskRows .history-task-thumb').is_visible(),'narrow history keeps its thumbnail or explicit resource placeholder')
 ck(page.locator('#historyTaskRows .history-task-actions').evaluate("""e=>{const row=e.closest('article').getBoundingClientRect(),actions=e.getBoundingClientRect(),title=e.closest('article').querySelector('strong').getBoundingClientRect();return actions.left>=row.left&&actions.right<=row.right+1&&actions.top>=title.bottom}"""),'narrow history actions stay within the row below metadata')
 page.set_viewport_size(desktop_viewport)

 page.locator('#historyTaskRows').get_by_role('button',name='打开结果',exact=True).click()
 page.wait_for_function('document.body.dataset.workspaceTab==="results"')
 ck(page.locator('#aggregateCards article').count()==1 and 'Archived A' in page.locator('#aggregateCards').inner_text() and '只读回看' in page.locator('#aggregateStatus').inner_text(),'archived snapshot opens read-only in same result panel')
 ck(page.evaluate('fixture.resourceHubAlphaV1.collection===null&&fixture.resourceHubAlphaV1FavoritesV1.length===1'),'history reopen preserves original resource and favorite storage')
 # Product history management: selected IDs, filter and a mocked write receipt.
 page.locator('[data-workspace-tab="history"]').click()
 page.wait_for_function('document.querySelectorAll("#historyTaskRows article").length===1')
 page.locator('#historyTaskType').select_option('book')
 ck(page.locator('#historyTaskRows article').count()==0,'history resource type filter')
 page.locator('#historyTaskType').select_option('all')
 page.locator('#historySelectAll').click()
 ck('已选 1 项' in page.locator('#historySelectionCount').inner_text(),'history selection captures original task')
 page.locator('#historyClearSelection').click()
 ck(page.locator('#historyDeleteTasks').is_disabled(),'empty deletion selection disabled')
 # R2 terminal history admission failure.
 page.evaluate("""()=>{beginAggregate({searchTaskId:'r2-terminal-test',query:'garden',targets:[{id:'a',title:'A',searchMode:'google-site'},{id:'b',title:'B',searchMode:'native'}]});finishAggregate('r2-terminal-test','history admission failed',{terminal:true});}""")
 ck(page.locator('#aggregateSiteStatus [data-state=failed]').count()==2 and '正在等待' not in page.locator('#aggregateEmpty').inner_text(),'history admission failure terminates all waiting targets')
 # Rule overview and diagnostic dashboard retain actual data from existing stores.
 page.locator('#toggleAdvancedMode').click() if page.locator('#toggleAdvancedMode').get_attribute('aria-pressed')=='false' else None
 page.locator('[data-workspace-tab="sites"]').click()
 ck(page.locator('#siteRuleList table tr').count()>1,'site rules show actual bookmark configuration rows')
 ck(page.locator('#siteRuleList th').filter(has_text='封面（非原图）').count()==1,'cover configuration is not presented as original-image verification')
 ck(page.locator('#siteRuleList th').filter(has_text='来源图核验配置').count()==1,'publisher image configuration separate from cover')
 ck(page.locator('#siteRuleList .site-rule-actions').count()>0,'site rule controls stay in a grouped operation area')
 capture_ui(page,'UI-05','existing bookmark rule rows')
 ck(page.locator('#siteRuleList .site-rule-menu[open]').count()==0,'rule action groups are compact by default')
 ck(page.locator('#siteRuleList th').first.evaluate("e=>e.getBoundingClientRect().width/e.closest('table').getBoundingClientRect().width<0.4"),'rule name column consumes less than forty percent')
 # The earlier conflict-audit fixture intentionally mutates in-memory rules/collection
 # without persistence. Restore the real saved baseline through the same validator
 # as initialization, rather than disabling the production stale-snapshot fence.
 page.evaluate("""()=>{const saved=structuredClone(fixture.resourceHubAlphaV1);const checked=ResourceCatalog.library(saved,ResourceHub,ResourceCollector,true);({tree,rules,collectRules,collection}=checked);snapshot=structuredClone(saved);pendingTask=null;render();window.siteLearningTabs=[];window.priorSiteCreate=chrome.tabs.create;chrome.tabs.create=async o=>{siteLearningTabs.push(o);return {id:91}};}""")
 ck(page.evaluate('loaded&&!busy&&same(snapshot,fixture.resourceHubAlphaV1)'),'site learning fixture restores authoritative stored baseline')
 # Simulate another window changing persisted state; refusal must precede tab creation.
 page.evaluate("""()=>{window.siteLearningSaved=structuredClone(fixture.resourceHubAlphaV1);fixture.resourceHubAlphaV1.tree[0].title+=' external';}""")
 page.locator('#siteRuleList tr').filter(has_text='a.example').first.locator('.site-rule-menu summary').click()
 page.locator('#siteRuleList tr').filter(has_text='a.example').first.get_by_role('button',name='学习本站',exact=True).click()
 page.wait_for_function("document.querySelector('#siteRuleStatus').textContent.includes('资源库已在其他窗口修改')",timeout=5000)
 ck(page.evaluate('siteLearningTabs.length===0'),'stale storage refuses site learning handoff')
 page.evaluate("()=>{fixture.resourceHubAlphaV1=siteLearningSaved;renderSiteRuleList()}")
 page.locator('#siteRuleList tr').filter(has_text='a.example').first.locator('.site-rule-menu summary').click()
 page.locator('#siteRuleList tr').filter(has_text='a.example').first.get_by_role('button',name='学习本站',exact=True).click()
 try:
  page.wait_for_function('siteLearningTabs.length===1',timeout=5000)
 except Exception as error:
  state=page.evaluate("()=>({busy,loaded,baseMatches:same(snapshot,fixture.resourceHubAlphaV1),status:document.querySelector('#siteRuleStatus').textContent,opened:siteLearningTabs})")
  raise AssertionError(f'Site learning handoff failed: {state}; pageErrors={errors}') from error
 ck(page.evaluate("()=>{const u=new URL(siteLearningTabs[0].url);return u.protocol==='chrome-extension:'&&u.pathname.endsWith('/resource/learner.html')&&u.searchParams.get('resourceSiteOrigin')==='https://a.example'}"),'site learning opens only the extension page with exact origin scope')
 page.evaluate('()=>{chrome.tabs.create=priorSiteCreate}')
 page.set_viewport_size({'width':390,'height':844})
 ck(page.locator('#siteRuleList').evaluate("e=>e.scrollWidth>e.clientWidth && getComputedStyle(e).overflowX==='auto'"),'narrow rule table scrolls in its own region')
 page.set_viewport_size(desktop_viewport)
 page.locator('#siteRuleQuery').fill('not-present')
 ck(page.locator('#siteRuleList table tr').count()==1,'site rule search filters actual rows')
 page.locator('#siteRuleQuery').fill('')
 page.locator('[data-workspace-tab="advanced"]').click()
 ck(page.locator('#diagnosticSummary strong').count()==3 and '历史快照' not in page.locator('#diagnosticTasks').inner_text(),'diagnostic dashboard shows actual current task states')
 ck(page.locator('#diagnosticRecoveryHint').is_visible() and bool(page.locator('#diagnosticRecoveryHint').inner_text().strip()),'diagnostic recovery has an accessible visible reason')
 ck(page.locator('#diagnosticRecover').get_attribute('title')==page.locator('#diagnosticRecoveryHint').inner_text(),'visible recovery reason matches control state')
 # Use actual current task transition code, then inspect the generated local JSON blob.
 page.evaluate("""()=>{beginAggregate({searchTaskId:'diagnostic-export-00000001',query:'private query',targets:[{id:'a',title:'Private A',searchMode:'native'}]});updateAggregate('diagnostic-export-00000001','a','searching');updateAggregate('diagnostic-export-00000001','a','failed',null,'private error https://example.com');}""")
 page.locator('[data-workspace-tab="advanced"]').click()
 ck(page.locator('#diagnosticTasks details').count()==1,'observed task transitions accessible in diagnostics')
 capture_ui(page,'UI-06','observed failure transition fixture')
 page.evaluate("""()=>{window.originalObjectUrl=URL.createObjectURL;window.originalAnchorClick=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{b.text().then(t=>window.diagnosticExportFixture=JSON.parse(t));return 'blob:fixture';};HTMLAnchorElement.prototype.click=function(){};}""")
 page.locator('#diagnosticExport').click()
 page.wait_for_function('window.diagnosticExportFixture!==undefined')
 ck(page.evaluate("""()=>{const e=diagnosticExportFixture;return e.taskId==='diagnostic-export-00000001'&&e.targets[0].transitions.map(x=>x.state).join(',')==='waiting,searching,failed'&&!JSON.stringify(e).includes('private')}"""),'diagnostic export requests observed task-only JSON with no private text')
 page.evaluate("()=>{URL.createObjectURL=originalObjectUrl;HTMLAnchorElement.prototype.click=originalAnchorClick}")

 # Mixed readback through production projection: no cross-mode relabeling.
 page.evaluate("""()=>{const id='mixed-history-00000000001',native='a',fallback='b',rid=s=>JingSouIdentity.bookmarkTargetRunId(id,s),query='mixed garden',createdAt='2026-12-07T00:00:00Z',snapshot={query,requested:1,createdAt,errors:[],searchTaskId:id,plan:[{id:native,url:'https://a.example/search?q=mixed',ruleKey:'{}',targetRunId:rid(native)}],batches:[{siteId:native,site:'Native A',items:[{url:'https://a.example/one',title:'Native result',type:'other',identifier:'',cover:null}],searchTaskId:id,targetRunId:rid(native)}]};window.historyFixture={id:'archive-mixed',query,createdAt,count:1,snapshot};const record={id,taskId:id,searchTaskId:id,bookmarkSearch:true,status:'partial',value:query,completedAt:Date.parse(createdAt),bookmarkTargets:[{bookmarkId:native,title:'Native A',searchMode:'native',status:'completed',targetRunId:rid(native)},{bookmarkId:fallback,title:'Preview B',searchMode:'google-site',status:'opened',sourceOrigin:'https://b.example',targetRunId:rid(fallback)}]};record.bookmarkPreview=ResourceBookmarkDispatch.previewSnapshot(record,[{id:fallback,targetRunId:rid(fallback),sourceOrigin:'https://b.example',items:[{url:'https://b.example/one.pdf',title:'Preview result'}]}]);fixture.searchHistory=[record];}""")
 page.locator('[data-workspace-tab="history"]').click()
 page.wait_for_function('document.querySelector("#historyTaskRows").textContent.includes("mixed garden")')
 page.wait_for_function('document.querySelectorAll("#previewHistoryRows .history-task-actions button").length===2')
 ck(page.evaluate("""()=>{const b=[...document.querySelectorAll('#previewHistoryRows .history-task-actions button')].map(x=>x.getBoundingClientRect());return b.length===2&&b[0].bottom<=b[1].top&&b.every(x=>x.width>0&&x.height>0)}"""),'preview history actions do not overlap')
 page.locator('#historyTaskRows').get_by_role('button',name='打开结果',exact=True).click()
 page.wait_for_function('document.body.dataset.workspaceTab==="results"')
 ck(page.locator('#aggregateCards article').count()==2 and '混合历史快照' in page.locator('#aggregateStatus').inner_text(),'mixed history readback preserves native and preview in the original task')
 ck(page.locator('#aggregateSiteStatus [data-state="saved"]').count()==1 and page.locator('#aggregateSiteStatus [data-state="preview"]').count()==1,'mixed native and preview state distinct')
 # Large aggregate page is bounded; count reflects all results, not rendered cards.
 page.evaluate("""()=>{beginAggregate({searchTaskId:'large-aggregate-0000000001',query:'garden',targets:[{id:'a',title:'A',searchMode:'google-site'}]});updateAggregate('large-aggregate-0000000001','a','preview',Array.from({length:101},(_,i)=>({url:'https://a.example/item/'+i,title:'Item '+i,type:'other',identifier:'',cover:null})));}""")
 ck(page.locator('#aggregateCards article').count()==100 and '101 条' in page.locator('#aggregateCount').inner_text(),'large aggregate results bounded at 100 cards per page')
 page.locator('#aggregatePages button').filter(has_text='下一页').click()
 ck(page.locator('#aggregateCards article').count()==1,'second aggregate page preserves remaining result')
 previous_aggregate_layout=page.locator('#aggregateLayout').input_value()
 page.locator('#aggregateLayout').select_option('cards')
 ck(page.locator('#aggregateCards').evaluate("""e=>{const old=e.style.width;e.style.width='190px';const fits=e.scrollWidth<=e.clientWidth+1;e.style.width=old;return fits}"""),'aggregate grid minimum adapts to a constrained container without clipping')
 page.locator('#aggregateLayout').select_option(previous_aggregate_layout)

 # Explicit reference-image transfer reaches the existing popup route without network dispatch.
 page.evaluate("""()=>{window.sessionFixture={};chrome.storage.session={get:async k=>({[k]:sessionFixture[k]}),set:async o=>Object.assign(sessionFixture,structuredClone(o)),remove:async k=>delete sessionFixture[k]};window.openedReference=[];chrome.tabs.create=async o=>{openedReference.push(o);return {id:7}};}""")
 page.locator('#aggregateReferenceImage').set_input_files({'name':'reference.png','mimeType':'image/png','buffer':b'\x89PNG\r\n\x1a\n'})
 page.locator('#aggregateReverseReference').click()
 page.wait_for_function('openedReference.length===1')
 ck(page.evaluate("""openedReference[0].url.includes('popup.html?tab=reverse&resourceReference=')&&Object.values(sessionFixture)[0].mode==='reverse'"""),'explicit reference image uses scoped session and original reverse-search entry')
 ck(page.evaluate('fixture.keywordSearchSeed===undefined'),'reference handoff does not overwrite global keyword seed')
 # Only eligible same-origin image records expose an actual download action.
 page.evaluate("""()=>{beginAggregate({searchTaskId:'download-preview-0000000001',query:'garden',targets:[{id:'a',title:'A',searchMode:'google-site'}]});updateAggregate('download-preview-0000000001','a','preview',[{url:'https://a.example/photo.jpg',title:'Image',type:'image',cover:null,identifier:''},{url:'https://a.example/book.pdf',title:'PDF',type:'other',cover:null,identifier:''}]);}""")
 ck(page.locator('#aggregateCards button').filter(has_text='下载图片（非原图）').count()==1,'download control only on eligible direct image')
 # Execute the production Google DOM extractor against an offline public-result fixture.
 google=b.new_page()
 google.route('**/*',lambda route:route.fulfill(status=200,content_type='text/html',body='<div id="search"><a href="https://a.example/book.pdf"><h3>Book A</h3></a><a href="https://evil.example/b"><h3>Foreign</h3></a><div data-text-ad="1"><a href="https://a.example/ad"><h3>Advertisement</h3></a></div><a href="https://a.example/book.pdf"><h3>Duplicate</h3></a><a href="/url?q=https%3A%2F%2Fa.example%2Fsecond"><h3>Second</h3></a></div>'))
 google.goto('https://www.google.com/search?q=site%3Aa.example+garden')
 src=(root/'resource/hub.js').read_text(encoding='utf-8');start=src.index('function extractGoogleSiteLinks(');end=src.index('async function readGoogleSitePreview(',start)
 google.add_script_tag(content=src[start:end])
 links=google.evaluate('extractGoogleSiteLinks(location.href,"https://a.example")')
 ck([x['url'] for x in links]==['https://a.example/book.pdf','https://a.example/second'] and links[0]['metadata']['format']=='PDF','Google DOM extractor accepts same-origin result links and excludes ads, duplicates and foreign links')
 google.close()
 # Scale fixture: use the actual UI and DOM, not a pagination formula alone.
 page.evaluate("""()=>{tree=ResourceHub.normalize(Array.from({length:13896},(_,i)=>({title:'Scale '+String(i).padStart(5,'0'),url:'https://scale.example/item/'+i})));rules={};collectRules={};selected=new Set();bookmarkShown.clear();bookmarkOpen.clear();siteRulePage=0;document.querySelector('#siteRuleQuery').value='';document.querySelector('#bookmarkFilter').value='';const start=performance.now();render();window.scaleRenderMs=performance.now()-start;}""")
 ck(page.locator('#tree input[data-bookmark-id]').count()==100,'13896 bookmark tree mounts only first 100 leaves')
 ck(page.locator('#siteRuleList table tr').count()==201,'13896 website rules mount 200 rows plus header')
 page.evaluate("""()=>{siteRulePage=68;renderSiteRuleList();}""")
 page.locator('[data-workspace-tab="sites"]').click()
 page.locator('#siteRuleList .site-rule-pages button').filter(has_text='下一页').click()
 ck(page.locator('#siteRuleList table tr').count()==97 and '第 70 / 70 页' in page.locator('#siteRuleList .site-rule-pages').inner_text(),'last rule page exposes all remaining 96 rows')
 page.locator('#siteRuleList table input[type=checkbox]').last.check()
 ck(page.evaluate("selected.has('13895')"),'last rule page updates shared bookmark selection')
 page.locator('#siteRuleQuery').fill('Scale 00000')
 ck(page.locator('#siteRuleList table tr').count()==2 and page.evaluate("selected.has('13895')"),'filter preserves selection outside visible page')
 page.locator('#siteRuleSelectVisible').click()
 ck(page.evaluate("selected.has('0')&&selected.has('13895')"),'filtered select all preserves hidden selection')
 page.locator('#siteRuleInvertVisible').click()
 ck(page.evaluate("!selected.has('0')&&selected.has('13895')"),'filtered invert preserves hidden selection')
 print('SCALE 13896 actual offline DOM initial render ms:',page.evaluate('scaleRenderMs'),flush=True)
 # Resize in the existing workspace, including embedded mode. No new storage writes.
 page.set_viewport_size({'width':1440,'height':900})
 page.locator('[data-workspace-tab="search"]').click()
 width=page.locator('#bookmarkPaneWidth')
 width.press('Home')
 small=page.locator('#bookmarkPanel').bounding_box()['width']
 width.press('End')
 large=page.locator('#bookmarkPanel').bounding_box()['width']
 ck(abs(small-230)<2 and abs(large-520)<2 and '520 px' in page.locator('#bookmarkPaneWidthValue').inner_text(),'desktop bookmark width keyboard control changes actual grid')
 ck(page.evaluate("selected.has('13895')"),'resizing preserves existing selection')
 page.add_style_tag(content=(root/'embedded-workspace.css').read_text(encoding='utf-8'))
 page.evaluate("document.body.dataset.embedded='hub'")
 ck(abs(page.locator('#bookmarkPanel').bounding_box()['width']-520)<2,'embedded desktop honors same width control')
 page.locator('[data-workspace-tab="results"]').click()
 ck(page.locator('#bookmarkPanel').is_hidden() and page.evaluate("document.querySelector('.resource-workspace').getBoundingClientRect().width-document.querySelector('.resource-content').getBoundingClientRect().width<30"),'embedded results use full width without phantom bookmark column')
 page.locator('[data-workspace-tab="search"]').click()
 page.set_viewport_size({'width':600,'height':800})
 ck(width.is_hidden() and page.evaluate("document.querySelector('#bookmarkPanel').getBoundingClientRect().right<=600&&document.querySelector('.resource-content').getBoundingClientRect().right<=600"),'narrow embedded workspace stacks and hides desktop width control')
 page.set_viewport_size({'width':1440,'height':900})
 ck(abs(page.locator('#bookmarkPanel').bounding_box()['width']-520)<2,'desktop width restored on return from narrow mode')
 b.close();print('TOTAL',n,'PASS; actual Resource Hub DOM with mocked Chrome bookmarks/permissions/storage',flush=True)
