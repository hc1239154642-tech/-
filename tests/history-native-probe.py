from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=browser.new_page()
  try:
   page.goto(f'http://127.0.0.1:{server.server_port}/tests/history-native-idb.html',timeout=8000)
   page.click('#run',timeout=3000);page.wait_for_function("document.querySelector('#log').textContent.includes('NATIVE ')",timeout=120000);page.wait_for_function("!document.querySelector('#run').disabled",timeout=30000)
   log=page.locator('#log').inner_text();print(log);assert 'NATIVE PASS 15/15' in log and 'CLEANUP FAILED' not in log
  finally:browser.close()
finally:server.shutdown();server.server_close()
