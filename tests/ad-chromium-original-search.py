"""Exercise the unpacked extension in real Chromium; public provider requests are intercepted.
This tests file selection, popup-to-worker dispatch, actual tabs/storage and gallery startup,
not the live provider's upload or extraction accuracy. No user profile or live search traffic.
"""
import base64, json, tempfile, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
PNG=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0e0AAAAASUVORK5CYII=')
DATA='data:image/png;base64,'+base64.b64encode(PNG).decode()
def until(context, fn, description, seconds=25):
    deadline=time.monotonic()+seconds
    while time.monotonic()<deadline:
        result=fn()
        if result: return result
        # Playwright event loop must be pumped.
        if context.pages: context.pages[0].wait_for_timeout(150)
    raise AssertionError(description)
with tempfile.TemporaryDirectory() as profile, sync_playwright() as p:
    context=p.chromium.launch_persistent_context(profile,channel='chromium',headless=True,args=['--disable-extensions-except='+str(ROOT),'--load-extension='+str(ROOT),'--no-sandbox'])
    errors=[]
    def watch(page): page.on('pageerror',lambda e:errors.append(str(e)))
    context.on('page',watch)
    # Deny external traffic or fulfill controlled pages; do not send an actual photo.
    def route(r):
        if r.request.resource_type=='document':
            r.fulfill(status=200,content_type='text/html',body='<!doctype html><title>Offline test</title><input type="file" accept="image/*"><p>Offline provider fixture</p>')
        else: r.abort()
    context.route('http://**/*',route)
    context.route('https://**/*',route)
    worker=until(context,lambda:next((x for x in context.service_workers if x.url.endswith('/background.js')),None),'extension service worker did not start')
    worker.on('console',lambda msg: print('WORKER',msg.type,msg.text[:300],flush=True) if msg.type=='error' else None)
    origin=worker.url.rsplit('/',1)[0]
    # Wait for first-install profile before setting fixture selections.
    until(context,lambda:worker.evaluate("""async()=>{const s=await chrome.storage.local.get(['enabled','reverseEngineOrder','settingsSchemaVersion','shortcutEnabled']);return !!(s.enabled&&s.reverseEngineOrder&&s.settingsSchemaVersion>=4&&typeof s.shortcutEnabled==='boolean')}"""),'initial install profile not committed')
    worker.evaluate("""async()=>{await recoveryStartup;await chrome.storage.local.set({enabled:{reverse:['google-lens','bing-visual'],keyword:['google-images'],design:[]},historyEnabled:true,openAllEngines:true,searchByImageEnabled:true});}""")
    # Ensure the actual globals exist in the loaded worker, without injecting any mocks.
    assert worker.evaluate("()=>[collectorWindows,collectorGroups,collectorGroupQueue,collectorTabOwners].every(x=>x instanceof Map)&&typeof recordBugTraceBatch==='function'&&typeof safeRotationMetrics==='function'")
    popup=context.new_page()
    popup.goto(origin+'/popup.html')
    popup.wait_for_function("()=>document.querySelector('#searchButton')&&!document.querySelector('#searchButton').disabled")
    popup.wait_for_function("""()=>JSON.stringify([...document.querySelectorAll('#engineList input:checked')].map(x=>x.value).sort())===JSON.stringify(['bing-visual','google-lens'])""")
    assert sorted(popup.locator('#engineList input:checked').evaluate_all('(nodes)=>nodes.map(x=>x.value)'))==['bing-visual','google-lens']
    popup.locator('#fileInput').set_input_files({'name':'fixture.png','mimeType':'image/png','buffer':PNG})
    popup.wait_for_function("()=>document.querySelector('#preview').hidden===false&&document.querySelector('#preview').src.startsWith('data:image/png')")
    popup.locator('#searchButton').click()
    gallery=until(context,lambda:next((x for x in context.pages if x.url.startswith(origin+'/gallery.html?task=')),None),'click Search did not open real gallery tab')
    gallery.wait_for_function("()=>document.querySelector('#sourcePreview')?.getAttribute('src')?.startsWith('data:image/png')",timeout=20000)
    taskid=gallery.url.split('task=',1)[1]
    snapshot=worker.evaluate("async id=>await readGalleryTask(id)",taskid)
    assert snapshot['sourceImage']==DATA and snapshot['searchValue']==DATA
    assert {'google-lens','bing-visual'}==set(snapshot['engineStatuses']),snapshot['engineStatuses']
    print('PASS actual Chromium extension: local file selection -> actual runtime message -> gallery tab -> exact source image readback',flush=True)
    # At least one actual collector tab is created through the original grouping path.
    until(context,lambda:any(x.url.startswith(('https://www.google.com/','https://www.bing.com/','https://lens.google.com/')) for x in context.pages),'collector tabs not created')
    assert not any('is not defined' in e for e in errors),errors
    print('PASS actual collector tab launch; page errors:',json.dumps(errors,ensure_ascii=False),flush=True)
    context.close()
