import os
from playwright.sync_api import sync_playwright
from pathlib import Path
import tempfile
root=Path(os.environ.get('RUNTIME',str(Path(__file__).resolve().parents[2])))
with sync_playwright() as p:
 try:
  with tempfile.TemporaryDirectory() as d:
   c=p.chromium.launch_persistent_context(d,executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox',f'--disable-extensions-except={root}',f'--load-extension={root}'])
   workers=c.service_workers
   if not workers:
    try: workers=[c.wait_for_event('serviceworker',timeout=8000)]
    except Exception as e: print('NO_EXTENSION_WORKER',str(e).splitlines()[0])
   print('workers',[w.url for w in workers]);
   if workers:
    w=workers[0];print('manifest',w.evaluate('chrome.runtime.getManifest().version'));page=c.new_page();
    try:
     page.goto(w.url.rsplit('/',1)[0]+'/popup.html',timeout=5000);print('POPUP',page.title(),page.locator('body').inner_text(timeout=3000)[:200])
    except Exception as e: print('NAVIGATION_BLOCKED',str(e).splitlines()[0]);
   c.close()
 except Exception as e: print('HOST_PROBE_BLOCKED',str(e).splitlines()[0])
