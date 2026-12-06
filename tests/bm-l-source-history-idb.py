"""Isolated native Chromium IndexedDB test; no extension or external website."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
root = Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
try:
  with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page()
    url=f'http://127.0.0.1:{server.server_port}/'
    page.route('**/*', lambda r: r.fulfill(status=200, content_type='text/html', body='<html><body>Local fixture</body></html>') if r.request.url == url else r.abort())
    page.goto(url)
    for file in ['resource/core.js','resource/catalog.js','research/history-store.js','resource/history-bridge.js']:
        page.add_script_tag(content=(root/file).read_text())
    result = page.evaluate('''async()=>{
      const H=ResourceHistory,C=ResourceCatalog,R=ResourceHub,ns='11111111-1111-4111-8111-111111111111',name='source-fixture-'+crypto.randomUUID(),factory={open:(_,v)=>indexedDB.open(name,v)};
      const identity={namespace:ns,browserId:'42',origin:'https://a.example'};
      const raw={query:'fixture',requested:1,createdAt:'2026-11-28T00:00:00Z',errors:[],batches:[{siteId:'old.position',site:'A',sourceIdentity:identity,items:[{title:'Image',url:'https://a.example/img'}]}]};
      const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);let n=0;const ck=(v,m)=>{if(!v)throw Error(m);n++};let db;
      try{
        const ctx={history:H,catalog:C,factory,crypto};const first=await ResourceHistoryBridge.archive(raw,ctx),repeat=await ResourceHistoryBridge.archive(raw,ctx);ck(first.id===repeat.id&&repeat.duplicate,'archive idempotency');
        db=await H.open(factory);let data=await H.auditedRead(db,C);ck(data.tasks.length===1&&data.count===1,'native audit');ck(eq(data.tasks[0].snapshot.batches[0].sourceIdentity,identity),'native identity persistence');ck(eq(H.search(data.tasks,{},C)[0].sources[0].sourceIdentity,identity),'history search provenance');db.close();db=await H.open(factory);data=await H.auditedRead(db,C);ck(eq(data.tasks[0].snapshot.batches[0].sourceIdentity,identity),'native reopen provenance');
        const tree=R.normalize([{title:'浏览器书签',sourceNamespace:ns,children:[{title:'A',url:'https://a.example',browserId:'42'}]}]);ck(R.browserEvidence(tree,ns,'42',{historyTasks:data.tasks}).sites[0].historyItems===1,'position changed, provenance still linked');
        const legacy=structuredClone(raw);delete legacy.batches[0].sourceIdentity;legacy.batches[0].siteId='0.0';await H.append(db,'legacy',legacy,C);data=await H.auditedRead(db,C);const e=R.browserEvidence(tree,ns,'42',{historyTasks:data.tasks}).sites[0];ck(e.historyItems===1&&e.legacyHistoryItems===1,'legacy separation');
        const bad=structuredClone(raw);bad.batches[0].sourceIdentity.origin='https://other.example';let rejected=false;try{await H.append(db,'bad',bad,C)}catch{rejected=true}ck(rejected&&(await H.auditedRead(db,C)).count===2,'mismatch isolated');return n;
      }finally{db?.close();await new Promise((ok,no)=>{const q=indexedDB.deleteDatabase(name);q.onsuccess=ok;q.onerror=()=>no(q.error);q.onblocked=()=>no(Error('fixture cleanup blocked'))})}
    }''')
    assert result == 8, result
    print(f'{result}/8 native Chromium IndexedDB provenance assertions PASS (isolated fixture origin, not extension host)')
    browser.close()
finally:
    server.shutdown();server.server_close()
