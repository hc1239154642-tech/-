from pathlib import Path
from playwright.sync_api import sync_playwright
import json,re
root=Path(__file__).resolve().parents[1];n=0

def ck(v,label):
 global n
 assert v,label
 n+=1;print('PASS',n,label,flush=True)

html=re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',(root/'resource/hub.html').read_text(encoding='utf-8'),flags=re.S|re.I)
manifest=json.loads((root/'manifest.json').read_text(encoding='utf-8'))
initial={'resourceHubAlphaV1':{'tree':[{'id':'0','title':'Existing','url':'https://existing.example/','disabled':False}],'rules':{'0':'https://existing.example/?q={query}'},'collectRules':{},'collection':None}}
bookmarks=[{'id':'0','title':'Bookmarks bar','children':[{'id':'1','title':'Design','children':[{'id':'2','title':'A','url':'https://a.example/a'},{'id':'3','title':'B','url':'https://b.example/'}]},{'id':'4','title':'Life','children':[{'id':'5','title':'C','url':'https://c.example/'}]},{'id':'6','title':'Unsafe','url':'javascript:alert(1)'}]}]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.route('**/*',lambda r:r.abort());page.set_content(html)
 page.evaluate('''s=>{window.fixture=structuredClone(s);window.permissionGrant=true;window.permissionCalls=0;window.treeCalls=0;window.bookmarkEvents={};window.confirm=()=>true;Object.defineProperty(navigator,'locks',{value:{request:async(k,fn)=>fn()},configurable:true});window.chrome={storage:{local:{get:async k=>structuredClone(fixture),set:async o=>Object.assign(fixture,structuredClone(o))}},permissions:{request:async()=>{permissionCalls++;return permissionGrant}},bookmarks:{onChanged:{addListener:fn=>bookmarkEvents.changed=fn},onMoved:{addListener:fn=>bookmarkEvents.moved=fn},getTree:async()=>{treeCalls++;return structuredClone(window.bookmarkFixture)}},tabs:{create:async()=>({id:1})},runtime:{sendMessage:async()=>({ok:true})}};}''',initial)
 page.evaluate('b=>window.bookmarkFixture=b',bookmarks)
 page.evaluate('v=>{chrome.runtime.getManifest=()=>({version:v})}',manifest['version'])
 for f in ['bookmark-import.js','resource/core.js','resource/collector.js','resource/catalog.js','research/history-store.js','resource/history-outbox.js','resource/adaptive.js','export-names.js','resource/hub.js']:
  page.add_script_tag(content=(root/f).read_text(encoding='utf-8'))
 page.wait_for_function('loaded&&!busy',timeout=30000)
 # Directory preview reads the tree but does not persist anything.
 page.locator('#browserPreview').click();page.wait_for_function('!document.querySelector("#browserImportPanel").hidden')
 ck(page.evaluate('permissionCalls===1&&treeCalls===1'),'folder preview requests optional permission and reads tree once')
 ck(page.evaluate('fixture.resourceHubAlphaV1.tree.length===1&&document.querySelectorAll("#browserFolders option").length===4'),'preview does not write; root and nested folders listed')
 page.locator('#browserFolders').select_option('0.0');page.locator('#browserImportSelected').click();page.wait_for_function('!busy&&document.querySelector("#status").textContent.includes("已追加 2 条")')
 ck(page.evaluate('ResourceHub.flatten(tree).filter(x=>!x.disabled).length===3&&rules["0"]==="https://existing.example/?q={query}"'),'selected folder import preserves existing resource and search rule')
 ck(page.evaluate('ResourceHub.flatten(tree).some(x=>x.path.join(" / ")==="浏览器书签 / Bookmarks bar / Design"&&x.url==="https://a.example/a")'),'selected folder path retained in resource library')
 # Reimport same folder is a no-op, not a duplicate append.
 before=page.evaluate('JSON.stringify(tree)');page.locator('#browserPreview').click();page.wait_for_function('!document.querySelector("#browserImportPanel").hidden');page.locator('#browserFolders').select_option('0.0');page.locator('#browserImportSelected').click();page.wait_for_function('!busy&&document.querySelector("#status").textContent.includes("没有新的浏览器书签")')
 ck(page.evaluate('value=>JSON.stringify(tree)===value',before),'reimporting identical folder is deduplicated without a write')
 # Direct full-tree read appends only new links and retains prior data.
 page.locator('#browser').click();page.wait_for_function('!busy&&document.querySelector("#status").textContent.includes("已追加 1 条")')
 ck(page.evaluate('ResourceHub.flatten(tree).filter(x=>!x.disabled).length===4&&rules["0"]==="https://existing.example/?q={query}"'),'direct browser read appends new bookmark only, keeps existing rules')
 ck(page.evaluate('ResourceHub.flatten(tree).some(x=>x.url==="https://c.example/")&&!ResourceHub.flatten(tree).some(x=>x.url.startsWith("javascript:"))'),'unsafe bookmark schemes are excluded')
 # Event invalidates a displayed preview without reading or writing any records.
 page.locator('#browserPreview').click();page.wait_for_function('!document.querySelector("#browserImportPanel").hidden');before=page.evaluate('JSON.stringify(tree)');page.evaluate('bookmarkEvents.changed()');ck(page.evaluate('document.querySelector("#browserImportPanel").hidden&&document.querySelector("#browserChangeStatus").textContent.includes("可能已变化")'),'change event invalidates pending folder preview')
 ck(page.evaluate('value=>JSON.stringify(tree)===value',before),'event never changes resource records')
 # A missed event still cannot commit a stale folder tree.
 page.locator('#browserPreview').click();page.wait_for_function('!document.querySelector("#browserImportPanel").hidden');page.locator('#browserFolders').select_option('0.0');page.evaluate('bookmarkFixture[0].children[0].children[0].title="A changed"');page.locator('#browserImportSelected').click();page.wait_for_function('!busy&&document.querySelector("#status").textContent.includes("预览已失效")');ck(page.evaluate('value=>JSON.stringify(tree)===value',before),'fresh snapshot comparison rejects missed event without write')
 page.locator('#browserAudit').click();page.wait_for_function('!busy&&document.querySelector("#browserChangeStatus").textContent.includes("地址/名称/目录变化 1")');ck(page.evaluate('value=>JSON.stringify(tree)===value',before),'full audit reports changed source and preserves old rules')
 ck(page.evaluate('!document.querySelector("#browserConflictDetails").hidden&&document.querySelector("#browserConflictDetails").textContent.includes("A changed")&&document.querySelector("#browserConflictDetails").textContent.includes("旧：")'),'read-only conflict preview displays old and new names')
 page.evaluate('bookmarkEvents.changed()');ck(page.evaluate('document.querySelector("#browserConflictDetails").hidden&&!document.querySelector("#browserConflictDetails").textContent'),'event clears stale conflict details')
 # Permission denial never reads or writes the browser tree.
 saved=page.evaluate('JSON.stringify(tree)');page.evaluate('window.permissionGrant=false;window.treeCalls=0;');page.locator('#browserPreview').click();page.wait_for_function('document.querySelector("#status").textContent.includes("未授权")')
 ck(page.evaluate('value=>treeCalls===0&&JSON.stringify(tree)===value',saved),'permission refusal prevents tree read and preserves resources')
 # Duplicate native IDs fail closed before any write.
 page.evaluate('window.permissionGrant=true;window.treeCalls=0;window.bookmarkFixture=[{id:"dup",title:"A",url:"https://a.example/"},{id:"dup",title:"B",url:"https://b.example/"}]')
 saved=page.evaluate('JSON.stringify(tree)');page.locator('#browser').click();page.wait_for_function('!busy&&document.querySelector("#status").textContent.includes("节点或容量无效")')
 ck(page.evaluate('value=>JSON.stringify(tree)===value',saved),'duplicate browser IDs fail closed without overwriting existing resources')
 b.close();print('TOTAL',n,'PASS; actual Resource Hub DOM with mocked Chrome bookmarks/permissions/storage',flush=True)
