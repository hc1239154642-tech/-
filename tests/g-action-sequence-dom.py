"""Actual offline Chromium user actions. Injected location is a test fixture, not real extension or site."""
import json, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1]
fn=subprocess.check_output(['node','-e',"console.log(require('./resource/collector').observeActionTrace.toString())"],cwd=R,text=True).strip()
url='https://example.test/search';token='00000000-0000-4000-8000-000000000001'
html='''<button id="open" type="button">Camera</button><dialog id="panel"><form id="form"><input type="search" name="q" id="q"><select id="choice" name="mode"><option>A</option><option>B</option></select><input type="file" id="file"><button type="submit" id="submit">Search</button></form></dialog><a href="#x" rel="next" id="next">Next</a>'''
n=0
def ck(label,x):
 global n
 n+=1;print('PASS' if x else 'FAIL',n,label,flush=True);assert x
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content(html)
 page.evaluate('''({fn,url})=>{window.trace=new Function('location','return ('+fn+')')(new URL(url));document.querySelector('#open').onclick=()=>document.querySelector('dialog').showModal();document.querySelector('form').onsubmit=e=>{e.preventDefault();document.querySelector('dialog').close()};document.querySelector('#next').onclick=e=>e.preventDefault()}''',{'fn':fn,'url':url})
 start=lambda:page.evaluate('([url,t])=>trace(url,t,"start")',[url,token]);stop=lambda:page.evaluate('([url,t])=>trace(url,t,"stop")',[url,token]);
 ck('explicit start',start()['state']=='recording');page.evaluate('document.querySelector("#open").dispatchEvent(new Event("click",{bubbles:true}))');page.evaluate('document.querySelector("dialog").close()')
 page.locator('#open').click();page.locator('#q').fill('PRIVATE_QUERY_123');page.locator('#choice').focus();page.locator('#choice').press('ArrowDown');page.locator('#choice').press('Tab');page.locator('#file').set_input_files({'name':'PRIVATE_FILE.png','mimeType':'image/png','buffer':b'fake'});page.locator('#submit').click();page.locator('#next').click();r=stop(); kinds=[e['kind'] for e in r['events']];print(kinds)
 ck('real click and submit observed',kinds.count('click')==1 and 'submit' in kinds and 'submit-trigger' in kinds);ck('field choice pagination observed',all(k in kinds for k in ['field','choice','pagination']));ck('automation file injection does not certify a user file action','file' not in kinds);ck('no query or file metadata',all(x not in json.dumps(r) for x in ['PRIVATE_QUERY','PRIVATE_FILE','example.test','#q']));ck('ordered structural selectors',all(e['selector'].startswith('body > ') for e in r['events']));ck('modal signal recorded',any(e['signals']['modal'] for e in r['events']));ck('stop removes indicator',page.get_by_text('镜搜：只读操作记录中（最多2分钟）').count()==0)
 start();page.evaluate('document.body.insertAdjacentHTML("beforeend",\'<input type="password">\')');page.wait_for_timeout(300);ck('password stops indicator',page.get_by_text('镜搜：只读操作记录中（最多2分钟）').count()==0);page.evaluate('document.querySelector("input[type=password]").remove()');r=stop();ck('context change clears evidence',r['state']=='context-changed' and r['events']==[])
 start();page.evaluate('window.dispatchEvent(new PageTransitionEvent("pagehide"))');r=stop();ck('pagehide clears evidence',r['state']=='context-changed' and r['events']==[])
 start();page.evaluate('document.querySelector("#next").dispatchEvent(new MouseEvent("click",{bubbles:true}))');ck('script event ignored',stop()['events']==[])
 start();
 try:start();raise AssertionError('duplicate allowed')
 except Exception as e:ck('duplicate recording blocked','已有操作记录' in str(e))
 stop();b.close()
print('TOTAL',n,'PASS')
