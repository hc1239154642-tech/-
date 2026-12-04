"""Offline Chromium: real collector pause/resume UI and observation boundaries."""
from pathlib import Path
import os,subprocess
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
source=Path(os.environ.get('JINGSOU_COLLECTOR_SOURCE',root/'resource/collector.js'))
fn=subprocess.check_output(['node','-e',"console.log(require(process.argv[1]).observeActionTrace.toString())",str(source)],text=True).strip()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('JINGSOU_CHROMIUM') or None,args=['--no-sandbox']);page=b.new_page(viewport={'width':1200,'height':800});page.set_default_timeout(5000)
 page.set_content('<main style="margin-top:160px"><button id="site" type="button">Website action</button></main>')
 page.evaluate('''({fn})=>{window.messages=[];window.clicked=0;document.querySelector('main').onclick=()=>clicked++;window.fakeLocation=new URL('https://example.test/search');window.trace=new Function('location','return ('+fn+')')(fakeLocation);const attach=Element.prototype.attachShadow;Element.prototype.attachShadow=function(opts){const r=attach.call(this,opts);if(this.hasAttribute('data-jingsou-action-tools'))window.toolsRoot=r;return r;};window.chrome={runtime:{sendMessage:async m=>{messages.push(structuredClone(m));if(m.type!=='jingsouActionChainControl')return;if(m.kind==='stop'){trace(fakeLocation.href,m.token,'stop');return {ok:true};}const r=trace(fakeLocation.href,m.token,m.kind==='pause'?'pause-chain':'resume-chain');return {ok:r.state==='recording',paused:r.paused};}}};}''',{'fn':fn})
 token='00000000-0000-4000-8000-000000000001'
 assert page.evaluate('t=>trace(fakeLocation.href,t,"start-chain",120000,true)',token)['state']=='recording'
 def click(label):
  point=page.evaluate('''label=>{const e=[...toolsRoot.querySelectorAll('button')].find(b=>b.textContent===label);if(!e)return null;const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}''',label);assert point,label;page.mouse.click(*point)
 def events():return page.evaluate("messages.filter(m=>m.kind==='event').map(m=>m.event.kind)")
 page.locator('#site').click();assert events().count('open-trigger')==1
 click('暂停录制');page.wait_for_function("__jingsouActionTraceV1.paused===true");assert events()[-1]=='pause-gap'
 before=events();page.locator('#site').click();page.evaluate("document.querySelector('main').insertAdjacentHTML('beforeend','<p role=alert>not recorded</p>')");page.wait_for_timeout(650);assert events()==before and page.evaluate('clicked')==2
 print('PASS paused actions and structure not recorded; site still works',flush=True)
 click('继续录制');page.wait_for_function("__jingsouActionTraceV1.paused===false");assert events().count('pause-gap')==2
 page.locator('#site').click();assert events().count('open-trigger')==2
 click('结束录制');page.wait_for_selector('[data-jingsou-action-tools]',state='detached');assert page.evaluate("messages.at(-1).kind==='stopped'")
 print('PASS resume and stop reuse the same recorder',flush=True)
 page.evaluate("messages=[];document.querySelector('[role=alert]').remove()")
 assert page.evaluate('t=>trace(fakeLocation.href,t,"start-chain",120000,true,true)',token)['state']=='recording'
 assert events()==['pause-gap']
 page.locator('#site').click();page.wait_for_timeout(600);assert events()==['pause-gap']
 click('继续录制');page.wait_for_function("__jingsouActionTraceV1.paused===false");page.locator('#site').click();assert events().count('open-trigger')==1
 click('结束录制');page.wait_for_selector('[data-jingsou-action-tools]',state='detached')
 print('PASS paused state carries into new document observer without recording before explicit resume',flush=True)
 b.close()
print('TOTAL 3 browser interaction groups PASS; mocked transport, no native site acceptance')
