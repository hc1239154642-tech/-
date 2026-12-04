"""Exercise the existing unified manager in BOTH actual settings entry pages.
Offline Chromium, mock Chrome storage/tabs; no native host acceptance claim.
"""
from pathlib import Path
import os,re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
js=(root/'options.js').read_text()
files=['engines.js','research/v4-visual-lab/catalog.js','research/v4-visual-lab/expansion.js','visual-v4/candidates.js','engine-registry.js','visual-v4/manual-handoff.js','visual-v4/api-review.js']
source=js[js.index('function builtinManagementCatalog(){'):js.index('function filteredReverseEngines(){')]
count=0
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('JINGSOU_CHROMIUM') or None,args=['--no-sandbox'])
 for name in ['options.html','group-management.html']:
  html=Path(os.environ['JINGSOU_BEFORE_GROUP']).read_text() if name=='group-management.html' and os.environ.get('JINGSOU_BEFORE_GROUP') else (root/name).read_text()
  scripts=re.findall(r'<script src="([^"]+)"',html)
  assert all(x in scripts for x in files), (name,'missing registry dependencies')
  assert [scripts.index(x) for x in files]==sorted(scripts.index(x) for x in files) and scripts.index(files[-1])<scripts.index('options.js'),name
  g=b.new_page();errors=[];g.on('pageerror',lambda e:errors.append(str(e)));g.route('**/*',lambda r:r.abort());g.set_content(re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',html,flags=re.S|re.I))
  for f in files:g.add_script_tag(content=(root/f).read_text())
  g.add_script_tag(content='''const $=s=>document.querySelector(s);let hiddenEngineKeys=[],builtinManageBusy=false;const builtinManageSelected=new Set();let stored=[],writes=0;window.confirm=()=>true;window.chrome={runtime:{getURL:p=>'chrome-extension://abcdefghijklmnopabcdefghijklmnop/'+p},storage:{local:{get:async()=>({hiddenEngineKeys:[...stored]}),set:async o=>{stored=[...o.hiddenEngineKeys];writes++}}}};Object.defineProperty(navigator,'locks',{value:{request:async(n,f)=>f()}});function makeSiteIcon(){return document.createElement('span')}function renderReverseOrder(){}function renderSitePalette(){}'''+source+'\nbindBuiltinManager();renderBuiltinManager();')
  g.locator('#builtinEngineManager summary').click(); rows=g.locator('#builtinManageList > div'); assert rows.count()==144
  assert g.evaluate("new Set([...document.querySelectorAll('#builtinManageList > div')].map(e=>e.dataset.engineId)).size") == 144
  assert g.locator('[data-registry-status="formal"]').count()==104 and g.locator('[data-registry-status="pending-review"]').count()==40
  assert g.evaluate('JingSouEngineRegistry.pendingCandidates.every(e=>e.executable===false&&e.enabled===false)')
  g.locator('#builtinManageFilter').select_option('pending');assert rows.count()==40
  g.locator('#builtinManageSearch').fill('v4-copyseeker');assert rows.count()==1
  rows.get_by_role('button',name='删除',exact=True).click();g.wait_for_function("stored.includes('deleted:v4-copyseeker')");assert rows.count()==0
  g.locator('#builtinManageFilter').select_option('deleted');assert rows.count()==1
  rows.get_by_role('button',name='恢复',exact=True).click();g.wait_for_function('stored.length===0');assert rows.count()==0
  assert g.evaluate("!JingSouEngineRegistry.isExecutable('v4-copyseeker')&&writes===2")
  assert not errors,errors
  print('PASS',name,'144 independent IDs, 104/40 separation, candidate filter/delete/restore without execution',flush=True);count+=1;g.close()
 b.close()
assert count==2
print('TOTAL 2 actual management entry pages PASS')
