"""Actual Resource Hub DOM, offline fixtures and mocked Chrome storage/tab APIs."""
from pathlib import Path
import json,re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',(root/'resource/hub.html').read_text(),flags=re.S|re.I)
task='bookmark-task-1234567890123456'; target=json.dumps([task,'bookmark-target','0'],separators=(',',':'))
key='resourceHubAlphaV1'; named='galleryTask:'+task
collection={'query':'tree','requested':1,'createdAt':'2026-12-04T00:00:00.000Z','errors':[],'searchTaskId':task,'plan':[{'id':'0','url':'https://example.com/search?q=tree','ruleKey':'{}','targetRunId':target}],'batches':[{'siteId':'0','site':'Example','searchTaskId':task,'targetRunId':target,'items':[{'title':'A','url':'https://example.com/a','cover':'https://example.com/cover.png','type':'image','identifier':''}]}]}
initial={key:{'tree':[{'id':'0','title':'Example','url':'https://example.com/','disabled':False}],'rules':{'0':'https://example.com/search?q={query}'},'collectRules':{},'collection':collection},'searchHistory':[{'id':task,'taskId':task,'searchTaskId':task,'bookmarkSearch':True,'value':'tree','status':'completed','bookmarkTargets':[{'bookmarkId':'0','targetRunId':target,'host':'example.com','searchMode':'native','status':'completed','collectionStatus':'collected','collectedCount':1}]}],'extractedImages':{'taskId':'other','images':[]}}
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=browser.new_page()
 page.route('**/*',lambda r:r.abort());page.set_content(html)
 page.evaluate('''s=>{window.fixture=structuredClone(s);window.opened=[];window.confirmed=true;window.writes=0;window.confirm=()=>confirmed;if(!crypto.subtle)Object.defineProperty(crypto,'subtle',{value:{digest:async()=>new Uint8Array(32).buffer}});Object.defineProperty(navigator,'locks',{value:{request:async(k,fn)=>fn()},configurable:true});window.chrome={storage:{local:{get:async()=>structuredClone(fixture),set:async o=>{writes++;Object.assign(fixture,structuredClone(o));}}},permissions:{request:async()=>false},bookmarks:{onChanged:{addListener(){}},onMoved:{addListener(){}}},tabs:{create:async o=>{opened.push(o);return {id:1};}},runtime:{getManifest:()=>({version:'4.0.0.28'}),getURL:p=>'chrome-extension://abcdefghijklmnopabcdefghijklmnop/'+p,sendMessage:async()=>({ok:true})}};}''',initial)
 for name in ['bookmark-import.js','resource/core.js','resource/identity.js','resource/identity-migration.js','resource/search-scope.js','resource/collector.js','resource/catalog.js','research/history-store.js','resource/history-outbox.js','resource/adaptive.js','export-names.js','gallery-quality.js','resource/photo-evidence-reconcile.js','resource/hub.js','resource/workspace-mode.js']:
  page.add_script_tag(content=(root/name).read_text())
 page.wait_for_function('loaded&&!busy',timeout=10000)
 page.locator('#toggleAdvancedMode').click()
 page.locator('[data-workspace-tab="advanced"]').click()
 assert page.locator('#photoEvidencePanel').count()==1
 assert page.locator('#photoEvidenceAudit').count()==1 and page.locator('#photoEvidenceAuditStatus').count()==1
 assert page.locator('#photoEvidenceRefresh').is_enabled() and page.locator('#photoEvidenceAudit').is_enabled()
 # The real workbench must combine task and asset identity filters without writes.
 page.evaluate("""()=>{const Q=JingSouGalleryQuality,taskId='asset-filter-task',createdAt=100,image={resultId:'r',engineId:'bing',url:'https://cdn.example.com/preview.png',originalUrl:'https://cdn.example.com/full.png',sourcePage:'https://site.example.com/item'},checked={status:'verified-large',url:image.originalUrl,width:2400,height:1800,byteEvidence:{byteLength:2048,finalUrl:image.originalUrl,mimeType:'image/png',method:'fetched-bytes-sha256-v1',sha256:'a'.repeat(64)}};const a=Q.photoEvidenceRecord(image,checked,{taskId,createdAt}),b=Q.photoEvidenceRecord(image,{...checked,byteEvidence:{...checked.byteEvidence,sha256:'b'.repeat(64)}},{taskId,createdAt});fixture[Q.PHOTO_EVIDENCE_KEY]={schema:1,records:[a,b]};}""")
 page.locator('#photoEvidenceTaskFilter').fill('asset-filter-task')
 page.locator('#photoEvidenceAssetFilter').fill('asset:sha256:'+'b'*64)
 page.locator('#photoEvidenceRefresh').click()
 page.wait_for_function('document.querySelector("#photoEvidenceStatus").textContent.includes("证据记录 1 条")')
 assert page.locator('#photoEvidenceRows article').count()==1
 assert 'image/png' in page.locator('#photoEvidenceRows article h3').inner_text()
 assert 'b'*64 in page.locator('#photoEvidenceRows article').inner_text()
 assert page.evaluate('writes===0')
 page.locator('#photoEvidenceAssetFilter').fill('sha256:bad')
 page.locator('#photoEvidenceRefresh').click()
 page.wait_for_function('document.querySelector("#photoEvidenceStatus").textContent.includes("资产筛选无效")')
 assert page.evaluate('writes===0')
 page.locator('#photoEvidenceTaskFilter').fill('')
 page.locator('#photoEvidenceAssetFilter').fill('')
 page.evaluate('delete fixture[JingSouGalleryQuality.PHOTO_EVIDENCE_KEY]')
 assert page.locator('#photoEvidenceMigrationPlan').is_enabled() and page.locator('#photoEvidenceMigrationCommit').is_disabled()
 page.locator('#photoEvidenceAudit').click();page.wait_for_function('document.querySelector("#photoEvidenceAuditStatus").textContent.includes("双读")')
 page.locator('#photoEvidencePanel details summary').click()
 page.locator('#photoEvidenceMigrationPlan').click();page.wait_for_function('document.querySelector("#photoEvidenceMigrationStatus").textContent.includes("身份迁移预览")')
 assert page.locator('#photoEvidenceMigrationCommit').is_disabled()
 page.locator('[data-workspace-tab="library"]').click()
 assert not page.locator('#workspaceLibraryPanel').is_hidden()
 button=page.locator('#openBookmarkGallery');assert button.is_enabled()
 page.evaluate('confirmed=false');button.click();assert page.evaluate('opened.length===0&&writes===0')
 page.evaluate('confirmed=true');button.click();page.wait_for_function('!busy&&opened.length===1')
 assert page.evaluate('k=>fixture[k].images.length===1&&fixture[k].images[0].originalVerified===false&&fixture.extractedImages.taskId==="other"&&writes===1',named)
 assert page.evaluate('t=>opened[0].url.endsWith("gallery.html?task="+t)',task)
 button.click();page.wait_for_function('!busy&&opened.length===2');assert page.evaluate('writes===1')
 page.evaluate('fixture.searchHistory=[]');button.click();page.wait_for_function('!busy&&document.querySelector("#status").textContent.includes("HISTORY_UNCONFIRMED")');assert page.evaluate('opened.length===2&&writes===1')
 browser.close()
print('PASS actual Hub button: confirmation, named gallery, no alias overwrite, reopen, missing history; offline mocked storage')
