from pathlib import Path
import argparse, sys
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
from host_browser import browser_options, launch_options
args=browser_options(argparse.ArgumentParser(description='Native IndexedDB isolated localhost test')).parse_args()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(**launch_options(args));page=browser.new_page()
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  try:
   page.goto(f'http://127.0.0.1:{server.server_port}/tests/history-native-idb.html',timeout=8000)
   assert not errors, 'Native fixture initialization: '+str(errors)
   assert page.evaluate("typeof JingSouIdentity==='object' && typeof ResourceCatalog==='object' && typeof ResourceHistory==='object' && typeof document.querySelector('#run').onclick==='function'"), 'Native fixture dependencies/handler missing'
   page.click('#run',timeout=3000)
   try:
    page.wait_for_function("document.querySelector('#log').textContent.includes('NATIVE ')",timeout=120000)
    page.wait_for_function("!document.querySelector('#run').disabled",timeout=30000)
   except Exception:
    print('Native fixture progress:',page.locator('#log').inner_text(), 'page errors:',errors,flush=True)
    raise
   log=page.locator('#log').inner_text();print(log);assert 'NATIVE PASS 22/22' in log and 'CLEANUP FAILED' not in log
  finally:browser.close()
finally:server.shutdown();server.server_close()
