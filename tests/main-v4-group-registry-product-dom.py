"""Exercise the existing unified manager in BOTH actual settings entry pages.
Offline Chromium, mock Chrome storage/tabs; no native host acceptance claim.
"""
from pathlib import Path
import os,re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
js=Path(os.environ.get("JINGSOU_OPTIONS_SOURCE",root/"options.js")).read_text()
transfer=Path(os.environ.get("JINGSOU_TRANSFER_SOURCE",root/"group-settings-transfer.js")).read_text()
methods=js[js.index("function groupPathName("):js.index('$("#addKeywordGroup").addEventListener')]
ids=js[js.index("const groupBuiltinIds="):js.index("function groupStatus(")]
files=['engines.js','keyword-group-order.js','research/v4-visual-lab/catalog.js','research/v4-visual-lab/expansion.js','visual-v4/candidates.js','engine-registry.js','visual-v4/manual-handoff.js','reverse-engine-order.js','engine-health.js','reverse-brand-order.js','keyword-group-order.js','visual-v4/api-review.js']
source=js[js.index('function builtinManagementCatalog(){'):js.index('function filteredReverseEngines(){')]
count=0
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('JINGSOU_CHROMIUM') or None,args=['--no-sandbox'])
 for name in ['options.html','group-management.html']:
  html=Path(os.environ['JINGSOU_BEFORE_GROUP']).read_text() if name=='group-management.html' and os.environ.get('JINGSOU_BEFORE_GROUP') else (root/name).read_text()
  scripts=re.findall(r'<script src="([^"]+)"',html)
  assert all(x in scripts for x in files), (name,'missing registry dependencies')
  assert scripts.index('engine-health.js')<scripts.index('options.js') and scripts.index('reverse-brand-order.js')<scripts.index('options.js'), (name,'runtime dependencies must precede options.js')
  assert [scripts.index(x) for x in files]==sorted(scripts.index(x) for x in files) and scripts.index(files[-1])<scripts.index('options.js'),name
  g=b.new_page();errors=[];g.on('pageerror',lambda e:errors.append(str(e)));g.route('**/*',lambda r:r.abort());g.set_content(re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',html,flags=re.S|re.I))
  assert g.locator('#importRawGroupSettings').count()==1,(name,'raw backup import control missing')
  assert g.locator('#rawGroupSettingsFile').count()==1,(name,'raw backup file input missing')
  for f in files:g.add_script_tag(content=(root/f).read_text())
  g.add_script_tag(content=transfer)
  legacy_pair=re.search(r'function managedSitePairKey\(engine\)\{return jingsouManagedSiteKey\(engine\);\}',js)
  legacy_pair_source=legacy_pair.group(0)+'\n' if legacy_pair else ''
  g.add_script_tag(content='''const $=s=>document.querySelector(s);let hiddenEngineKeys=[],builtinManageBusy=false,customEngines=[],customEngineStorageHealthy=true,keywordGroups=['候选组','正式组'],keywordBuiltinGroups={};const builtinManageSelected=new Set();let stored=[],writes=0,groupWrites=0,db={customEngines:[],keywordGroups:[...keywordGroups],keywordBuiltinGroups:{},enabled:{reverse:['bing-visual'],keyword:[],design:[]},reverseEngineOrder:[]};window.confirm=()=>true;window.chrome={runtime:{getURL:p=>'chrome-extension://abcdefghijklmnopabcdefghijklmnop/'+p},storage:{local:{get:async()=>({...structuredClone(db),hiddenEngineKeys:[...stored]}),set:async o=>{if(o.hiddenEngineKeys){stored=[...o.hiddenEngineKeys];writes++}else{Object.assign(db,structuredClone(o));groupWrites++}}}}};Object.defineProperty(navigator,'locks',{value:{request:async(n,f)=>f()}});function makeSiteIcon(){return document.createElement('span')}function renderReverseOrder(){}function renderSitePalette(){}function render(){renderBuiltinManager()}'''+legacy_pair_source+ids+methods+source+'\nbindBuiltinManager();renderBuiltinManager();')
  g.locator('#builtinEngineManager > summary').click(); rows=g.locator('#builtinManageList > div'); assert rows.count()==145
  assert g.evaluate("new Set([...document.querySelectorAll('#builtinManageList > div')].map(e=>e.dataset.engineId)).size") == 145
  assert g.locator('[data-registry-status="formal"]').count()==105 and g.locator('[data-registry-status="pending-review"]').count()==40
  # Historical API governance must be independently reachable without adding a management row.
  api_section=g.locator('#builtinApiResearch');assert api_section.count()==1
  api_section.locator('summary').click()
  expected={'v4-adobe-stock-api':'adobe','v4-google-cloud-vision':'vision','v4-shutterstock-api':'shutterstock','v4-cloudinary':'cloudinary'}
  assert api_section.locator('a[data-api-research-id]').count()==4
  for engine,kind in expected.items():
   link=api_section.locator(f'a[data-api-research-id="{engine}"]')
   assert link.count()==1 and link.is_visible()
   assert link.get_attribute('href')=='chrome-extension://abcdefghijklmnopabcdefghijklmnop/visual-v4/live.html?embed=api&kind='+kind+'#apiReviewSection'
   assert link.get_attribute('target')=='_blank'
   assert g.evaluate("(id)=>JingSouEngineRegistry.get(id)===null&&!JingSouEngineRegistry.isExecutable(id)",engine)
  assert api_section.locator('input,select,button').count()==0 and rows.count()==145
  g.evaluate("renderBuiltinManager();renderBuiltinManager()")
  assert api_section.count()==1 and api_section.locator('a').count()==4 and api_section.evaluate('(e)=>e.open')
  assert g.evaluate('writes===0&&groupWrites===0')
  # Regional variants remain in the formal directory, but must not be
  # visually conflated with site-verified providers.
  g.locator('#builtinManageFilter').select_option('region')
  assert rows.count()==26
  assert g.locator('[data-region-candidate="true"]').count()==26
  assert g.locator('.builtin-manage-status', has_text='地区试验 · 未实测').count()==26
  assert g.locator('[data-registry-status="formal"]').count()==26
  g.locator('#builtinManageFilter').select_option('all')
  assert rows.count()==145
  assert g.evaluate('JingSouEngineRegistry.pendingCandidates.every(e=>e.executable===false&&e.enabled===false)')
  assert rows.locator('select').count()==145
  g.locator('#builtinManageFilter').select_option('pending');assert rows.count()==40
  g.locator('#builtinManageSearch').fill('v4-copyseeker');assert rows.count()==1
  rows.locator('select').select_option('候选组');rows.get_by_role('button',name='移动分组',exact=True).click()
  g.wait_for_function("db.keywordBuiltinGroups['v4-copyseeker']==='候选组'&&!builtinManageBusy")
  assert g.evaluate("groupWrites===1 && Object.keys(db.keywordBuiltinGroups).length===1 && !JingSouEngineRegistry.isExecutable('v4-copyseeker') && db.enabled.reverse.join()==='bing-visual'")
  assert rows.locator('select').input_value()=='候选组'
  # Reopen from stored values, then prove backup round trip and legacy import protection.
  assert g.evaluate("""()=>{const ids=groupBuiltinIds(),T=JingSouGroupTransfer,s=T.exportSettings(db,ids),n=T.normalize(s,ids);return ids.length===145&&n.keywordBuiltinGroups['v4-copyseeker']==='候选组'&&T.mergeSettings(db,n,{replace:true}).keywordBuiltinGroups['v4-copyseeker']==='候选组'&&T.mergeSettings(db,T.normalize({schema:'jingsou-group-settings-v1',data:{keywordGroups:[],keywordBuiltinGroups:{},customEngines:[],enabled:{}}},ids),{replace:true,preserveBuiltinIds:JingSouEngineRegistry.pendingCandidates.map(e=>e.id)}).keywordBuiltinGroups['v4-copyseeker']==='候选组'}""")
  rows.get_by_role('button',name='删除',exact=True).click();g.wait_for_function("stored.includes('deleted:v4-copyseeker')");assert rows.count()==0
  g.locator('#builtinManageFilter').select_option('deleted');assert rows.count()==1
  rows.get_by_role('button',name='恢复',exact=True).click();g.wait_for_function('stored.length===0');assert rows.count()==0
  assert g.evaluate("!JingSouEngineRegistry.isExecutable('v4-copyseeker')&&writes===2")
  assert g.evaluate("db.keywordBuiltinGroups['v4-copyseeker']==='候选组'")
  g.locator('#builtinManageFilter').select_option('formal');g.locator('#builtinManageSearch').fill('bing-visual');row=g.locator('[data-engine-id="bing-visual"]');assert row.count()==1
  row.locator('select').select_option('正式组');row.get_by_role('button',name='移动分组',exact=True).click();g.wait_for_function("db.keywordBuiltinGroups['bing-visual']==='正式组'&&!builtinManageBusy")
  assert g.evaluate("db.keywordBuiltinGroups['bing-images']==='正式组'&&db.keywordBuiltinGroups['v4-copyseeker']==='候选组'")
  g.evaluate("renameKeywordGroup('候选组','候选归档')");assert g.evaluate("db.keywordBuiltinGroups['v4-copyseeker']==='候选归档'")
  g.evaluate("removeKeywordGroup('候选归档')");assert g.evaluate("!Object.hasOwn(db.keywordBuiltinGroups,'v4-copyseeker')&&db.keywordBuiltinGroups['bing-images']==='正式组'&&!JingSouEngineRegistry.isExecutable('v4-copyseeker')")
  # Malformed custom-site storage must never be silently replaced with [] by a group mutation.
  if name in ('options.html','group-management.html'):
   assert g.locator('#restoreLastGroupImport').count()==1 and g.locator('#exportRawGroupSettings').count()==1
   assert g.locator('#exportRawGroupSettings').is_visible()
  g.evaluate("db.customEngines={corrupt:'preserve-me'}")
  before_bad=g.evaluate("({writes:groupWrites,raw:JSON.stringify(db.customEngines)})")
  error_text=g.evaluate("""async()=>{try{await moveBuiltinKeywordEngine('bing-visual','保护组');return 'NO_ERROR'}catch(e){return String(e.message||e)}}""")
  assert 'CUSTOM_ENGINE_STORAGE_INVALID' in error_text,error_text
  assert g.evaluate("(before)=>groupWrites===before.writes&&JSON.stringify(db.customEngines)===before.raw",before_bad)
  assert not errors,errors
  print('PASS',name,'145 independent IDs, 105/40 separation, group CRUD/backup/restore, malformed custom-site storage preservation',flush=True);count+=1;g.close()
 b.close()
assert count==2
print('TOTAL 2 actual management entry pages PASS')
