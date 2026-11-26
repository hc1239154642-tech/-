from playwright.sync_api import sync_playwright
from pathlib import Path
import tempfile
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(prefix='jingsou-recovery-profile-') as profile, sync_playwright() as p:
 context=p.chromium.launch_persistent_context(profile,executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox',f'--disable-extensions-except={root}',f'--load-extension={root}'])
 try:
  workers=context.service_workers
  worker=next((x for x in workers if x.url.startswith('chrome-extension://')),None) or context.wait_for_event('serviceworker',predicate=lambda w:w.url.startswith('chrome-extension://'),timeout=7000)
  print('worker registered:',worker.url,flush=True)
  page=context.new_page();page.goto(worker.url.rsplit('/',1)[0]+'/resource/learner.html',timeout=7000);page.wait_for_selector('#tabChoice',timeout=5000)
  print('learner page loaded:',page.title(),flush=True)
 finally:context.close()
