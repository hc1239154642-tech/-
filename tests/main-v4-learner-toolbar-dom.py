"""Actual closed-shadow recording toolbar + old read-only picker; offline mock transport."""
from pathlib import Path
import json,os,re,subprocess
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
learner_css=(root/'resource/learner.css').read_text()
hub_css=(root/'resource/hub.css').read_text()
hub_js=(root/'resource/hub.js').read_text()
assert "const d=elem('details'),title=elem('summary',site.title)" in hub_js, 'collector rules must be collapsed per site by default'
assert "const d=elem('details'),summary=elem('summary',n.title)" in hub_js, 'search URL rules must be collapsed per site by default'
assert re.search(r'\.resource-workspace\{display:grid;grid-template-columns:minmax\(230px,280px\) minmax\(0,1fr\)',hub_css), 'resource hub must use bounded responsive two-pane layout'
assert re.search(r'\.learner-workspace\{display:block;grid-template-columns:minmax\(0,1fr\)',learner_css), 'learner workspace must override inherited hub main grid'
source=Path(os.environ.get('JINGSOU_COLLECTOR_SOURCE',root/'resource/collector.js'))
fn=subprocess.check_output(['node','-e',"console.log(require(process.argv[1]).observeActionTrace.toString())",str(source)],text=True).strip()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('JINGSOU_CHROMIUM') or None,args=['--no-sandbox']);page=b.new_page(viewport={'width':1200,'height':800});page.set_default_timeout(5000)
 page.set_content('<main style="margin-top:160px"><input type="search" style="width:250px;height:40px" value="PRIVATE_VALUE"><button id="site" type="button">Website action</button><article><a href="/private?token=SECRET">Detail</a></article></main>')
 page.add_script_tag(content=source.read_text())
 page.evaluate('''({fn})=>{window.messages=[];window.picks=[];window.clicked=0;document.querySelector('main').onclick=()=>clicked++;window.fakeLocation=new URL('https://example.test/search');window.trace=new Function('location','return ('+fn+')')(fakeLocation);const attach=Element.prototype.attachShadow;Element.prototype.attachShadow=function(opts){const r=attach.call(this,opts);if(this.hasAttribute('data-jingsou-action-tools'))window.toolsRoot=r;return r;};window.chrome={runtime:{sendMessage:async m=>{messages.push(structuredClone(m));if(m.type!=='jingsouActionChainControl')return;if(m.kind==='stop'){trace(fakeLocation.href,m.token,'stop');return {ok:true};}const token='01234567-0123-4123-8123-'+String(picks.length+1).padStart(12,'0');const r=await ResourceCollector.markPageFeature(location.href,m.kind,token,'pick',4000);picks.push({kind:m.kind,token,...r});return {ok:r.status==='selected'};}}};}''',{'fn':fn})
 token='00000000-0000-4000-8000-000000000001'
 assert page.evaluate('t=>trace(fakeLocation.href,t,"start-chain",120000,true)',token)['state']=='recording'
 assert page.locator('[data-jingsou-action-tools]').count()==1 and page.evaluate('toolsRoot.mode')=='closed'
 assert page.evaluate("document.querySelector('[data-jingsou-action-tools]').style.top==='auto'&&document.querySelector('[data-jingsou-action-tools]').style.bottom==='12px'&&document.querySelector('[data-jingsou-action-tools]').style.left==='auto'")
 def button(label):
  box=page.evaluate('''label=>{const e=[...toolsRoot.querySelectorAll('button')].find(b=>b.textContent===label),r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}''',label);page.mouse.click(*box)
 def count():return page.evaluate("messages.filter(m=>m.type==='jingsouActionChainControl').length")
 page.evaluate("toolsRoot.querySelector('button').click()");assert count()==0
 assert page.evaluate("toolsRoot.querySelector('button').getAttribute('aria-expanded')==='false'&&toolsRoot.querySelector('div[hidden]')!==null")
 button('人工标记');assert page.evaluate("toolsRoot.querySelector('button').getAttribute('aria-expanded')==='true'")
 button('人工标记');assert page.evaluate("toolsRoot.querySelector('button').getAttribute('aria-expanded')==='false'")
 assert count()==0
 button('人工标记')
 print('PASS trusted controls only, closed shadow, default recording and optional marker palette',flush=True)
 button('搜索入口');page.wait_for_selector('[data-jingsou-feature-picker]',state='attached');r=page.locator('input[type=search]').bounding_box();page.mouse.click(r['x']+10,r['y']+10);page.wait_for_function('picks.length===1');assert page.evaluate("picks[0].status==='selected'&&ResourceCollector.markPageFeature(location.href,'search',picks[0].token,'verify').status==='current'&&clicked===0")
 button('详情');page.wait_for_selector('[data-jingsou-feature-picker]',state='attached');r=page.locator('article a').bounding_box();page.mouse.click(r['x']+3,r['y']+3);page.wait_for_function('picks.length===2');assert page.evaluate("picks[1].status==='selected'&&clicked===0")
 print('PASS two consecutive actual read-only marks in the same recording',flush=True)
 button('搜索入口');page.wait_for_selector('[data-jingsou-feature-picker]',state='attached');page.keyboard.press('Escape');page.wait_for_function('picks.length===3');assert page.evaluate("picks[2].status==='cancelled'&&clicked===0&&ResourceCollector.markPageFeature(location.href,'search',picks[0].token,'verify').status==='current'")
 page.locator('#site').click();assert page.evaluate('clicked')==1
 print('PASS cancel returns to ordinary site operation',flush=True)
 button('结束录制');page.wait_for_selector('[data-jingsou-action-tools]',state='detached');m=page.evaluate('messages');events=[x['event'] for x in m if x.get('kind')=='event'];assert sum(x['kind']=='open-trigger' for x in events)==1 and not any('PRIVATE_VALUE' in json.dumps(x) or 'SECRET' in json.dumps(x) for x in events);assert m[-1]['kind']=='stopped'
 print('PASS toolbar actions not recorded as site actions, stop uses same recorder',flush=True)
 # Scoped recorder reuses the actual closed-shadow toolbar and picker.
 page.evaluate('''()=>{messages.length=0;picks.length=0;clicked=0;chrome.runtime.sendMessage=async m=>{messages.push(structuredClone(m));if(m.type!=='jingsouScopedActionControl')return;if(m.kind==='pause'||m.kind==='resume'){const r=trace(fakeLocation.href,m.token,m.kind==='pause'?'pause-scoped':'resume-scoped');return {ok:true,paused:r.paused};}if(m.kind==='stop'){trace(fakeLocation.href,m.token,'stop-scoped');return {ok:true};}const token='01234567-0123-4123-8123-'+String(picks.length+11).padStart(12,'0');const r=await ResourceCollector.markPageFeature(location.href,m.kind,token,'pick',4000);picks.push({kind:m.kind,token,...r});return {ok:r.status==='selected'};};}''')
 assert page.evaluate('t=>trace(fakeLocation.href,t,"start-scoped",120000,true)',token)['state']=='recording'
 assert page.locator('[data-jingsou-action-tools]').count()==1 and page.evaluate('toolsRoot.mode')=='closed'
 button('暂停录制')
 page.wait_for_function("toolsRoot.querySelector('span').textContent.includes('已暂停')")
 page.locator('#site').click()
 assert page.evaluate("clicked===1&&!messages.some(m=>m.type==='jingsouScopedAction'&&m.kind==='event'&&m.event?.kind==='click')")
 button('人工标记')
 before=page.evaluate("messages.filter(m=>m.type==='jingsouScopedActionControl').length")
 button('搜索入口')
 assert page.evaluate("messages.filter(m=>m.type==='jingsouScopedActionControl').length")==before
 assert page.locator('[data-jingsou-feature-picker]').count()==0
 button('继续录制')
 page.wait_for_function("toolsRoot.querySelector('span').textContent.includes('录制中')")
 print('PASS scoped pause/resume and paused marker suppression in real DOM',flush=True)
 button('搜索入口')
 page.wait_for_selector('[data-jingsou-feature-picker]',state='attached')
 r=page.locator('input[type=search]').bounding_box()
 page.mouse.click(r['x']+10,r['y']+10)
 page.wait_for_function('picks.length===1')
 assert page.evaluate("picks[0].status==='selected'&&ResourceCollector.markPageFeature(location.href,'search',picks[0].token,'verify').status==='current'&&clicked===1")
 button('结束录制')
 page.wait_for_selector('[data-jingsou-action-tools]',state='detached')
 m=page.evaluate('messages')
 events=[x['event'] for x in m if x.get('type')=='jingsouScopedAction' and x.get('kind')=='event']
 assert sum(x['kind']=='pause-gap' for x in events)==2 and not any('PRIVATE_VALUE' in json.dumps(x) or 'SECRET' in json.dumps(x) for x in events)
 assert any(x.get('type')=='jingsouScopedAction' and x.get('kind')=='stopped' for x in m)
 print('PASS scoped explicit read-only marker and stop reuse the same recorder',flush=True)
 b.close()
print('TOTAL 6 browser interaction groups PASS; mock transport, not native extension acceptance')
