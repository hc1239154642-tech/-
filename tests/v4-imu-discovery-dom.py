from pathlib import Path
from playwright.sync_api import sync_playwright
import re,os
root=Path(__file__).resolve().parents[1];n=0
s=(root/'popup.js').read_text()
def ck(ok,label):
 global n
 assert ok,label
 n+=1;print('PASS',n,label,flush=True)
def markup(name):return re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',(root/name).read_text(),flags=re.S|re.I)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('JINGSOU_CHROMIUM') or None,args=['--no-sandbox']);g=b.new_page();g.route('**/*',lambda r:r.abort());g.set_default_timeout(6000);g.set_content(markup('popup.html'));errors=[];g.on('pageerror',lambda e:errors.append(str(e)))
 for f in ['engines.js','research/v4-visual-lab/catalog.js','research/v4-visual-lab/expansion.js','visual-v4/candidates.js','site-template-candidates.js','engine-registry.js','candidate-integration.js','imu-discovery.js']:g.add_script_tag(content=(root/f).read_text())
 g.add_script_tag(content='''const $=s=>document.querySelector(s);const state={tab:'lab',hiddenEngineKeys:[]};window.fixture={customEngines:[],keywordGroups:[],enabled:{}};window.tabs=[];window.grant=true;window.accept=true;window.writes=0;window.opened=[];window.permissionCalls=0;window.stale=false;window.confirm=()=>accept;Object.defineProperty(navigator,'locks',{value:{request:async(k,f)=>f()}});window.chrome={tabs:{query:async()=>tabs,create:async o=>opened.push(o)},permissions:{request:async()=>{permissionCalls++;if(stale)tabs=tabs.slice(0,1);return grant}},storage:{local:{get:async()=>structuredClone(fixture),set:async o=>{writes++;Object.assign(fixture,structuredClone(o))}}}};'''+s[s.index('let candidateEpoch='):]+'''\nbindCandidatePicker();renderCandidatePicker();''')
 g.wait_for_function('candidateEpoch>0');ck(g.evaluate('candidateRows().filter(r=>r.evidence===JingSouIMUDiscovery.SOURCE).length')>=8,'expanded curated candidate rows visible in lab candidate registration')
 g.evaluate("document.querySelector('#candidateMode').value='reverse';renderCandidatePicker()")
 ck(g.evaluate('candidateRows().length===50'),'reverse list stays original 50 leads; IMU candidates excluded')
 g.evaluate("document.querySelector('#candidateMode').value='keyword';document.querySelector('#candidateQuery').value='cdn.pixabay.com';renderCandidatePicker()")
 g.wait_for_function("document.querySelector('#candidateStatus').textContent.includes('35393')")
 ck(g.evaluate("document.querySelector('#candidateSelect').options.length===1&&document.querySelector('#candidateAdd').disabled&&opened.length===0&&permissionCalls===0"),'CDN search finds platform candidate without network or permission')
 g.evaluate("document.querySelector('#candidateOpen').click()")
 g.wait_for_function('opened.length===1');ck(g.evaluate("opened[0].url==='https://pixabay.com/'"),'explicit open uses mapped platform, never CDN')
 g.evaluate("tabs=[{id:1,status:'complete',url:'https://pixabay.com/search?q=wood&page=1'}];prepareCandidate()")
 ck(g.evaluate("document.querySelector('#candidateAdd').disabled"),'single sample cannot register')
 g.evaluate("tabs.push({id:2,status:'complete',url:'https://pixabay.com/search?q=stone&page=1'});prepareCandidate()")
 ck(g.evaluate("!document.querySelector('#candidateAdd').disabled && writes===0"),'two samples offer registration, no auto write')
 g.evaluate("grant=false;document.querySelector('#candidateAdd').click()")
 g.wait_for_function("document.querySelector('#candidateStatus').textContent.includes('未授权')");ck(g.evaluate('writes===0'),'permission denial protects storage')
 g.evaluate("grant=true;stale=true;document.querySelector('#candidateAdd').click()")
 g.wait_for_function("document.querySelector('#candidateStatus').textContent.includes('双样本或当前候选已变化')");ck(g.evaluate('writes===0'),'permission-window stale sample rejected')
 g.evaluate("stale=false;tabs.push({id:2,status:'complete',url:'https://pixabay.com/search?q=stone&page=1'});prepareCandidate()")
 g.evaluate("document.querySelector('#candidateAdd').click()")
 g.wait_for_function('writes===1');ck(g.evaluate("fixture.customEngines.length===1&&fixture.customEngines[0].category==='keyword'&&fixture.customEngines[0].template==='https://pixabay.com/search?q={query}&page=1'&&Object.keys(fixture.enabled).length===0"),'explicit registration writes template only, no auto enable')
 g.evaluate("document.querySelector('#candidateAdd').click()")
 g.wait_for_function("document.querySelector('#candidateStatus').textContent.includes('相同搜索模板已存在')");ck(g.evaluate('writes===1'),'repeat registration rejected')
 engine=g.evaluate('fixture.customEngines[0]')
 # New R6 batch and path-mode UI (actual event handlers, mocked tab and storage APIs).
 g.evaluate("window.tabs=[{id:11,status:'complete',url:'https://www.pexels.com/search/wood/?page=1'},{id:12,status:'complete',url:'https://www.pexels.com/search/stone/?page=1'},{id:13,status:'complete',url:'https://www.behance.net/search?q=wood'},{id:14,status:'complete',url:'https://www.behance.net/search?q=stone'}];document.querySelector('#candidateQuery').value='images.pexels.com';renderCandidatePicker()")
 g.wait_for_function("!document.querySelector('#candidateAdd').disabled");ck(g.evaluate("candidateReady.template==='https://www.pexels.com/search/{query}/?page=1'"),'R6 path template visible as actual candidate')
 g.evaluate("accept=false;document.querySelector('#imuBatchAdd').click()");g.wait_for_timeout(100);ck(g.evaluate('writes===1'),'R6 user cancels whole batch')
 g.evaluate("accept=true;grant=false;document.querySelector('#imuBatchAdd').click()");g.wait_for_function("document.querySelector('#candidateStatus').textContent.includes('未授权')");ck(g.evaluate('writes===1'),'R6 batch permission denial')
 g.evaluate("grant=true;stale=true;window.savedTabs=tabs.slice();document.querySelector('#imuBatchAdd').click()");g.wait_for_function("document.querySelector('#candidateStatus').textContent.includes('整批未写入')");ck(g.evaluate('writes===1'),'R6 batch re-observation rejects stale samples')
 g.evaluate("stale=false;tabs=savedTabs.slice();document.querySelector('#imuBatchAdd').click()");g.wait_for_function('writes===2');ck(g.evaluate("fixture.customEngines.length===3&&Object.keys(fixture.enabled).length===0&&fixture.customEngines.some(e=>e.template.includes('/search/{query}/'))"),'R6 two-site batch registration, disabled, readback')
 g.evaluate("document.querySelector('#imuBatchAdd').click()");g.wait_for_function("document.querySelector('#candidateStatus').textContent.includes('无新的')");ck(g.evaluate('writes===2'),'R6 repeat batch no duplicate write')
 # Form observation handler: tab identity must remain exactly the same.
 g.evaluate("window.tabs=[{id:11,status:'complete',url:'https://www.pexels.com/search/wood/?page=1'}];chrome.tabs.get=async id=>tabs.find(t=>t.id===id);window.changedDoc=false;chrome.scripting={executeScript:async o=>[{frameId:0,documentId:changedDoc&&o.func.name!=='inspectForms'?'doc2':'doc1',result:o.func.name==='inspectForms'?['https://www.pexels.com/search?q={query}']:tabs[0].url}]};document.querySelector('#imuFormHints').click()")
 g.wait_for_function("document.querySelector('#candidateStatus').textContent.includes('只读表单线索')");ck(g.evaluate('writes===2'),'R6 form hints do not write or register')
 g.evaluate("changedDoc=true;document.querySelector('#imuFormHints').click()");g.wait_for_function("document.querySelector('#candidateStatus').textContent.includes('页面身份未确认')");ck(g.evaluate('writes===2'),'R6 same-URL document replacement rejected')
 ck(not errors,'popup no browser errors');g.close()
 # Execute actual serialized form scanner on real DOM without any navigation or provider traffic.
 f=b.new_page();f.route('**/*',lambda r:r.abort());f.set_content('''<base href="https://www.pexels.com/"><form action="/search"><input type="search" name="q" value="private-value"></form><form action="https://evil.example/"><input name="q"></form><form action="/post" method="post"><input name="q"></form><form action="/token"><input name="q"><input type="hidden" name="token" value="secret"></form><form action="/hidden" hidden><input name="q"></form>''');f.add_script_tag(content=(root/'imu-discovery.js').read_text());ck(f.evaluate("new Function('location','document','return ('+JingSouIMUDiscovery.inspectForms.toString()+')(' + JSON.stringify('https://www.pexels.com/') + ')')({href:'https://www.pexels.com/'},document)")==['https://www.pexels.com/search?q={query}'],'R6 real DOM form scan rejects cross-origin, POST, hidden fields; values never returned');f.close()
 h=b.new_page();h.route('**/*',lambda r:r.abort());h.set_default_timeout(6000);h.set_content(markup('resource/hub.html'));errors=[];h.on('pageerror',lambda e:errors.append(str(e)))
 h.evaluate('''e=>{window.fixture={customEngines:[e],resourceHubAlphaV1:{tree:[{title:'A',url:'https://a.example/'}],rules:{0:'https://a.example/search?q={query}'},collectRules:{},sentinel:'preserve'}};window.writes=0;window.accept=false;window.confirm=()=>accept;window.networkCalls=0;Object.defineProperty(navigator,'locks',{value:{request:async(k,f)=>f()}});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{writes++;Object.assign(fixture,structuredClone(o))}}},permissions:{request:async()=>{networkCalls++;return true}},tabs:{query:async()=>{networkCalls++;return []},create:async()=>{networkCalls++}}}}''',engine)
 # Load the exact runtime dependency prefix rather than a stale hand-picked subset.
 for f in re.findall(r'<script src="([^"]+)"', (root/'resource/hub.html').read_text()):
  if f=='workspace-registry-status.js' or f=='../workspace-registry-status.js':continue
  h.add_script_tag(content=(root/'resource'/f).read_text())
  if f=='hub.js':
   h.add_script_tag(content=(root/'resource/workspace-mode.js').read_text())
   break
 h.wait_for_function('loaded===true&&!busy')
 h.click('#toggleAdvancedMode')
 h.click('[data-workspace-tab="sites"]')
 h.click('#importImuSites');h.wait_for_function('!busy');ck(h.evaluate('writes===0&&networkCalls===0'),'resource user cancels without mutation or network')
 h.evaluate('accept=true');h.click('#importImuSites');h.wait_for_function("!busy && document.querySelector('#status').textContent.includes('模板已回读')")
 ck(h.evaluate("fixture.resourceHubAlphaV1.rules['1.0']==='https://pixabay.com/search?q={query}&page=1'&&fixture.resourceHubAlphaV1.rules['0']==='https://a.example/search?q={query}'&&fixture.resourceHubAlphaV1.sentinel==='preserve'&&Object.keys(fixture.resourceHubAlphaV1.collectRules).length===0&&networkCalls===0"),'resource append preserves IDs, fields and old rules, no collection approval or network')
 writes=h.evaluate('writes');h.click('#importImuSites');h.wait_for_function("!busy && document.querySelector('#status').textContent.includes('没有新的')");ck(h.evaluate('writes')==writes,'resource repeated import no write');ck(not errors,'resource no browser errors');b.close()
print('TOTAL',n,'PASS; offline actual DOM and event handlers, mocked extension APIs; no provider traffic')
