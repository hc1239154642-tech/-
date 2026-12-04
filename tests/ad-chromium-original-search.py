"""Exercise the unpacked extension in real Chromium; public provider requests are intercepted.
This tests file selection, popup-to-worker dispatch, actual tabs/storage and gallery startup,
not the live provider's upload or extraction accuracy. No user profile or live search traffic.
"""
import base64, json, tempfile, time, struct, zlib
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
    context=p.chromium.launch_persistent_context(profile,channel='chromium',headless=True,args=['--disable-extensions-except='+str(ROOT),'--load-extension='+str(ROOT),'--no-sandbox','--proxy-server=http://127.0.0.1:9','--proxy-bypass-list=<-loopback>','--disable-quic','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'])
    errors=[]
    intercepted=[]
    phase='single'
    def watch(page):
        def on_error(e):
            row={'phase':phase,'page':page.url,'message':str(e),'stack':e.stack}
            errors.append(row)
            print('PAGE_ERROR '+json.dumps(row,ensure_ascii=False),flush=True)
        page.on('pageerror',on_error)
    context.on('page',watch)
    # Deny external traffic or fulfill controlled pages; do not send an actual photo.
    def route(r):
        intercepted.append((r.request.url,r.request.resource_type))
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
    # Observe native Chrome tab creation before triggering search. The offline
    # proxy may replace a provider URL with a browser error page.
    worker.evaluate("""()=>{globalThis.adCreatedTabs=[];chrome.tabs.onCreated.addListener(t=>adCreatedTabs.push({id:t.id,windowId:t.windowId,url:t.url||'',pendingUrl:t.pendingUrl||''}));}""")
    popup.locator('#searchButton').click()
    gallery=until(context,lambda:next((x for x in context.pages if x.url.startswith(origin+'/gallery.html?task=')),None),'click Search did not open real gallery tab')
    gallery.wait_for_function("()=>document.querySelector('#sourcePreview')?.getAttribute('src')?.startsWith('data:image/png')",timeout=20000)
    taskid=gallery.url.split('task=',1)[1]
    snapshot=worker.evaluate("async id=>await readGalleryTask(id)",taskid)
    assert snapshot['sourceImage']==DATA and snapshot['searchValue']==DATA
    assert {'google-lens','bing-visual'}==set(snapshot['engineStatuses']),snapshot['engineStatuses']
    print('PASS actual Chromium extension: local file selection -> actual runtime message -> gallery tab -> exact source image readback',flush=True)
    # Require a native onCreated event plus the worker's actual task owner map
    # and a real tab group; no successful external navigation is required.
    def collector_receipts():
        return worker.evaluate("""async id=>{
          const rows=[];
          for(const [tabId,owner] of collectorTabOwners){
            if(owner.taskId!==id||!['google-lens','bing-visual'].includes(owner.engineId))continue;
            const created=adCreatedTabs.find(t=>t.id===tabId);
            if(!created)continue;
            const tab=await chrome.tabs.get(tabId).catch(()=>null);
            if(!tab||!Number.isInteger(tab.groupId)||tab.groupId<0)continue;
            const group=await chrome.tabGroups.get(tab.groupId).catch(()=>null);
            if(!group)continue;
            rows.push({engineId:owner.engineId,tabId,groupId:group.id,windowId:tab.windowId});
          }
          return new Set(rows.map(r=>r.engineId)).size===2&&new Set(rows.map(r=>r.groupId)).size===1?rows:null;
        }""",taskid)
    receipts=until(context,collector_receipts,'two native collector tabs not bound to the same real group')
    assert len({r['tabId'] for r in receipts})==2,receipts
    assert not any('is not defined' in e['message'] for e in errors),errors
    print('PASS actual collector tab launch and group ownership:',json.dumps(receipts),flush=True)
    # The same actual popup must accept multi-file picker and drag/drop input.
    # Use a second valid PNG, not two identical images.
    def chunk(kind, payload):
        return struct.pack('>I',len(payload))+kind+payload+struct.pack('>I',zlib.crc32(kind+payload)&0xffffffff)
    png2=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',2,2,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b'\x00'+bytes([255,0,0])*2+b'\x00'+bytes([0,255,0])*2))+chunk(b'IEND',b'')
    data2='data:image/png;base64,'+base64.b64encode(png2).decode()
    phase='multi-picker'
    multi_popup=context.new_page()
    multi_popup.goto(origin+'/popup.html')
    multi_popup.wait_for_function("""()=>JSON.stringify([...document.querySelectorAll('#engineList input:checked')].map(x=>x.value).sort())===JSON.stringify(['bing-visual','google-lens'])""")
    multi_popup.locator('#fileInput').set_input_files([{'name':'first.png','mimeType':'image/png','buffer':PNG},{'name':'second.png','mimeType':'image/png','buffer':png2}])
    multi_popup.wait_for_function("(expected)=>!state.loadingImage&&JSON.stringify(state.batchFiles.map(x=>x.dataUrl))===JSON.stringify(expected)",arg=[DATA,data2])
    assert multi_popup.locator('#batchRotationIndex option').count()==2
    print('PASS actual Chromium multi-file picker retains two distinct reference images in order',flush=True)
    # Browser DOM drag/drop event (not a claim of an OS-level Windows drag).
    phase='multi-drop'
    multi_popup.evaluate("""([first,second])=>{const dt=new DataTransfer();for(const [url,name] of [[second,'drag-second.png'],[first,'drag-first.png']]){const data=Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0));dt.items.add(new File([data],name,{type:'image/png'}));}document.querySelector('#dropZone').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));}""",[DATA,data2])
    multi_popup.wait_for_function("(expected)=>!state.loadingImage&&JSON.stringify(state.batchFiles.map(x=>x.dataUrl))===JSON.stringify(expected)",arg=[data2,DATA])
    phase='batch-start'
    multi_popup.locator('#searchButton').click()
    batch=until(context,lambda:next((x for x in context.pages if x.url.startswith(origin+'/batch.html?task=')),None),'multi-image search did not open batch gallery')
    bid=batch.url.split('task=',1)[1]
    task=worker.evaluate("async id=>await JingsouTaskDB.get(id)",bid)
    assert task['total']==2 and [x['sourceImage'] for x in task['results']]==[data2,DATA],task
    batch.wait_for_function("()=>document.querySelectorAll('.task .source img').length===2")
    assert batch.locator('.task .source img').evaluate_all('(nodes)=>nodes.map(x=>x.getAttribute("src"))')==[data2,DATA]
    known={x.url for x in context.pages if '/gallery.html?task=' in x.url}
    phase='batch-snapshot'
    batch.get_by_role('button',name='查看此图搜索图集（快照）').first.click()
    snapshot_page=until(context,lambda:next((x for x in context.pages if x.url.startswith(origin+'/gallery.html?task=') and x.url not in known),None),'batch reference snapshot did not open')
    snapshot_page.wait_for_function("(expected)=>document.querySelector('#sourcePreview')?.getAttribute('src')===expected",arg=data2)
    print('PASS actual Chromium DOM drop -> batch task -> two durable distinct references -> ordinary gallery snapshot',flush=True)
    # Check that the fixture itself cannot reach an un-intercepted public host.
    # An explicit failing request through the proxy is required, not a claim based on route alone.
    context.unroute_all(behavior='wait')
    probe=context.new_page()
    try:
        probe.goto('https://www.bing.com/images',timeout=10000)
    except Exception as e:
        assert 'ERR_PROXY_CONNECTION_FAILED' in str(e) or 'ERR_NAME_NOT_RESOLVED' in str(e),str(e)
    else:
        raise AssertionError('offline egress guard did not block un-intercepted public navigation')
    print('PASS fail-closed offline egress guard; intercepted requests:',len(intercepted),flush=True)
    context.close()
    assert not errors,errors
