from playwright.sync_api import sync_playwright
from pathlib import Path
import argparse, json, sys, tempfile
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
from host_browser import browser_options, launch_options
parser=browser_options(argparse.ArgumentParser(description='Isolated MV3 registration and learner page smoke test'))
parser.add_argument('--extension',type=Path,default=root,help='Extracted TEST-ONLY package containing manifest.json')
parser.add_argument('--timeout',type=int,default=30000,help='Worker startup timeout in ms')
args=parser.parse_args()
root=args.extension.resolve(strict=True)
manifest=json.loads((root/'manifest.json').read_text(encoding='utf-8'))
assert manifest['manifest_version']==3 and (root/manifest['background']['service_worker']).is_file()
assert args.timeout>0
with tempfile.TemporaryDirectory(prefix='jingsou-recovery-profile-') as profile, sync_playwright() as p:
 context=p.chromium.launch_persistent_context(profile,**launch_options(args),args=[f'--disable-extensions-except={root}',f'--load-extension={root}'])
 try:
  def match(worker):
   return worker.url.startswith('chrome-extension://') and worker.url.endswith('/'+manifest['background']['service_worker'])
  worker=next((x for x in context.service_workers if match(x)),None) or context.wait_for_event('serviceworker',predicate=match,timeout=args.timeout)
  actual=worker.evaluate('chrome.runtime.getManifest()')
  assert actual['name']==manifest['name'] and actual['version']==manifest['version'] and actual['background']==manifest['background'], 'Wrong extension worker'
  print('worker registered:',worker.url,'version:',actual['version'],flush=True)
  page=context.new_page();page.goto(worker.url.rsplit('/',1)[0]+'/resource/learner.html',timeout=args.timeout);page.wait_for_selector('#tabChoice',timeout=args.timeout)
  print('learner page loaded:',page.title(),flush=True)
  print('NATIVE WORKER SMOKE PASS (registration and learner page only)')
 finally:context.close()
