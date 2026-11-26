from pathlib import Path
from playwright.sync_api import sync_playwright
import re
root=Path(__file__).resolve().parents[1];n=0
s=(root/'popup.js').read_text()
def ck(ok,label):
 global n
 assert ok,label
 n+=1;print('PASS',n,label,flush=True)
def markup(name):return re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',(root/name).read_text(),flags=re.S|re.I)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);g=b.new_page();g.route('**/*',lambda r:r.abort());g.set_default_timeout(6000);g.set_content(markup('popup.html'));errors=[];g.on('pageerror',lambda e:errors.append(str(e)))
 for f in ['engines.js','research/v4-visual-lab/catalog.js','research/v4-visual-lab/expansion.js','visual-v4/candidates.js','site-template-candidates.js','candidate-integration.js','imu-discovery.js']:g.add_script_tag(content=(root/f).read_text())
 g.add_script_tag(content='''const $=s=>document.querySelector(s);const state={tab:'keyword'};window.fixture={customEngines:[],keywordGroups:[],enabled:{}};window.tabs=[];window.grant=true;window.accept=true;window.writes=0;window.opened=[];window.permissionCalls=0;window.stale=false;window.confirm=()=>accept;Object.defineProperty(navigator,'locks',{value:{request:async(k,f)=>f()}});window.chrome={tabs:{query:async()=>tabs,create:async o=>opened.push(o)},permissions:{request:async()=>{permissionCalls++;if(stale)tabs=tabs.slice(0,1);return grant}},storage:{local:{get:async()=>structuredClone(fixture),set:async o=>{writes++;Object.assign(fixture,structuredClone(o))}}}};'''+s[s.index('let candidateEpoch='):]+'''\nbindCandidatePicker();renderCandidatePicker();''')
 g.wait_for_function('candidateEpoch>0');ck(g.evaluate('candidateRows().filter(r=>r.evidence===JingSouIMUDiscovery.SOURCE).length')==8,'8 curated candidate rows visible in design/keyword panel')
 g.evaluate("state.tab='reverse';renderCandidatePicker()")
 ck(g.evaluate('candidateRows().length===50'),'reverse list stays original 50 leads; IMU candidates excluded')
 g.evaluate("state.tab='keyword';document.querySelector('#candidateQuery').value='cdn.pixabay.com';renderCandidatePicker()")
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
 g.wait_for_function('writes===1');ck(g.evaluate("fixture.customEngines.length===1&&fixture.customEngines[0].category==='design'&&fixture.customEngines[0].template==='https://pixabay.com/search?q={query}&page=1'&&Object.keys(fixture.enabled).length===0"),'explicit registration writes template only, no auto enable')
 g.evaluate("document.querySelector('#candidateAdd').click()")
 g.wait_for_function("document.querySelector('#candidateStatus').textContent.includes('相同搜索模板已存在')");ck(g.evaluate('writes===1'),'repeat registration rejected')
 ck(not errors,'popup no browser errors');engine=g.evaluate('fixture.customEngines[0]');g.close()
 h=b.new_page();h.route('**/*',lambda r:r.abort());h.set_default_timeout(6000);h.set_content(markup('resource/hub.html'));errors=[];h.on('pageerror',lambda e:errors.append(str(e)))
 h.evaluate('''e=>{window.fixture={customEngines:[e],resourceHubAlphaV1:{tree:[{title:'A',url:'https://a.example/'}],rules:{0:'https://a.example/search?q={query}'},collectRules:{},sentinel:'preserve'}};window.writes=0;window.accept=false;window.confirm=()=>accept;window.networkCalls=0;Object.defineProperty(navigator,'locks',{value:{request:async(k,f)=>f()}});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{writes++;Object.assign(fixture,structuredClone(o))}}},permissions:{request:async()=>{networkCalls++;return true}},tabs:{query:async()=>{networkCalls++;return []},create:async()=>{networkCalls++}}}}''',engine)
 for f in ['bookmark-import.js','resource/core.js','resource/collector.js','resource/catalog.js','research/history-store.js','resource/history-outbox.js','resource/adaptive.js','search-continuation.js','imu-discovery.js','resource/hub.js']:h.add_script_tag(content=(root/f).read_text())
 h.wait_for_function('loaded===true&&!busy');h.click('#importImuSites');h.wait_for_function('!busy');ck(h.evaluate('writes===0&&networkCalls===0'),'resource user cancels without mutation or network')
 h.evaluate('accept=true');h.click('#importImuSites');h.wait_for_function("!busy && document.querySelector('#status').textContent.includes('模板已回读')")
 ck(h.evaluate("fixture.resourceHubAlphaV1.rules['1.0']==='https://pixabay.com/search?q={query}&page=1'&&fixture.resourceHubAlphaV1.rules['0']==='https://a.example/search?q={query}'&&fixture.resourceHubAlphaV1.sentinel==='preserve'&&Object.keys(fixture.resourceHubAlphaV1.collectRules).length===0&&networkCalls===0"),'resource append preserves IDs, fields and old rules, no collection approval or network')
 writes=h.evaluate('writes');h.click('#importImuSites');h.wait_for_function("!busy && document.querySelector('#status').textContent.includes('没有新的')");ck(h.evaluate('writes')==writes,'resource repeated import no write');ck(not errors,'resource no browser errors');b.close()
print('TOTAL',n,'PASS; offline actual DOM and event handlers, mocked extension APIs; no provider traffic')
