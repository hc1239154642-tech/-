from pathlib import Path
from playwright.sync_api import sync_playwright
import re

ROOT=Path(__file__).resolve().parents[1]
RESOURCE=ROOT/'resource'
SOURCE=(RESOURCE/'hub.html').read_text(encoding='utf-8')
SCRIPT_SRCS=re.findall(r'<script[^>]+src=["\']([^"\']+)["\'][^>]*></script>',SOURCE,re.I)
HTML=re.sub(r'<script[^>]*></script>|<link[^>]*>','',SOURCE,flags=re.I)

SAVED={
 'resourceHubAlphaV1':{
  'tree':[
   {'title':'A 原生站','url':'https://a.example/'},
   {'title':'B 备用站','url':'https://b.example/'},
   {'title':'C 原生站','url':'https://c.example/'},
   {'title':'D 不支持站','url':'http://localhost:8080/'}
  ],
  'rules':{'0':'https://a.example/search?q={query}','2':'https://c.example/search?q={query}'},
  'collectRules':{},'collection':None
 }
}

def boot(browser):
 page=browser.new_page()
 page.route('**/*',lambda route:route.abort())
 page.set_content(HTML)
 page.evaluate('''saved=>{
  window.fixture=structuredClone(saved);window.tabs=[];window.created=[];window.writes=[];window.nextTab=0;window.seq=0;
  window.confirm=()=>true;
  Object.defineProperty(navigator,'locks',{configurable:true,value:{request:async(k,a,b)=>typeof a==='function'?a():b({name:k})}});
  Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=> '00000000-0000-4000-8000-'+String(++seq).padStart(12,'0')});
  const get=async keys=>{
   if(typeof keys==='string')return {[keys]:structuredClone(fixture[keys])};
   if(Array.isArray(keys))return Object.fromEntries(keys.map(k=>[k,structuredClone(fixture[k])]));
   if(keys&&typeof keys==='object')return Object.fromEntries(Object.keys(keys).map(k=>[k,structuredClone(fixture[k]??keys[k])]));
   return structuredClone(fixture);
  };
  window.chrome={
   storage:{local:{get,set:async values=>{writes.push(...Object.keys(values));Object.assign(fixture,structuredClone(values));}}},
   permissions:{request:async()=>true,contains:async()=>true},
   tabs:{query:async()=>structuredClone(tabs),create:async options=>{const row={id:++nextTab,url:options.url,status:'complete',active:!!options.active};tabs.push(row);created.push(structuredClone(options));return structuredClone(row);},get:async id=>structuredClone(tabs.find(x=>x.id===id))},
   runtime:{sendMessage:async()=>({disabled:true}),getManifest:()=>({version:'4.0.0.25'}),getURL:p=>'chrome-extension://jingsou-test/'+p}
  };
  chrome.storage.local.get=get;
 }''',SAVED)
 for src in SCRIPT_SRCS:
  path=(RESOURCE/src).resolve()
  if path.is_file(): page.add_script_tag(content=path.read_text(encoding='utf-8'))
 page.wait_for_function('loaded===true&&!busy',timeout=30000)
 return page

with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 # Case A: two explicitly selected native bookmark sites become a two-row
 # keyword plan; deselecting one plan row dispatches only the remaining site.
 page=boot(browser)
 tree_checks=page.locator('#tree input[type=checkbox]')
 assert tree_checks.count()==4,'fixture should render four individual bookmark checkboxes'
 tree_checks.nth(0).check()
 tree_checks.nth(2).check()
 page.fill('#keyword','庭院')
 page.click('#plan')
 rows=page.locator('#results .search-plan-row')
 assert rows.count()==2,'only the two checked bookmark sites may enter the plan'
 text=rows.all_inner_texts()
 assert any('A 原生站' in x for x in text) and any('C 原生站' in x for x in text),text
 assert page.locator('#searchScopeStatus').inner_text().find('当前勾选 2 个')>=0
 plan_checks=page.locator('#results .search-plan-row input[type=checkbox]')
 plan_checks.nth(1).uncheck()
 assert '当前勾选 1 个' in page.locator('#searchScopeStatus').inner_text()
 assert page.locator('#open').is_enabled()
 # Changing the keyword invalidates the old plan; it cannot dispatch stale URLs.
 page.fill('#keyword','改过的关键词')
 assert page.locator('#open').is_disabled()
 assert page.locator('#results .search-plan-row').count()==0
 page.click('#plan')
 assert page.locator('#results .search-plan-row').count()==2
 page.locator('#results .search-plan-row input[type=checkbox]').nth(1).uncheck()
 page.click('#open')
 page.wait_for_function("document.querySelector('#status').textContent.includes('1/1 项已派发')",timeout=10000)
 assert page.evaluate("created.map(x=>x.url)") == ['https://a.example/search?q=%E6%94%B9%E8%BF%87%E7%9A%84%E5%85%B3%E9%94%AE%E8%AF%8D']
 task=page.evaluate("fixture.resourceHubBookmarkSearchTaskV1")
 assert [x['id'] for x in task['targets']]==['0']
 assert page.evaluate("selected.size===1&&selected.has('0')"),'post-dispatch collection scope must match dispatched bookmark targets'
 assert '未选网站不会派发' in page.evaluate("document.querySelector('#status').textContent") or '1/1 项已派发' in page.evaluate("document.querySelector('#status').textContent")
 print('PASS actual bookmark tree checkboxes -> native keyword plan -> per-site exclusion -> one-site dispatch')

 # Case B: an unconfigured public bookmark gets an isolated Google site: fallback;
 # a local/unsupported bookmark remains disabled and is never dispatched.
 page2=boot(browser)
 checks=page2.locator('#tree input[type=checkbox]')
 checks.nth(1).check();checks.nth(3).check()
 page2.fill('#keyword','铺装')
 page2.click('#plan')
 rows=page2.locator('#results .search-plan-row')
 assert rows.count()==2
 b_row=rows.nth(0)
 assert b_row.get_attribute('data-status')=='fallback'
 assert 'site%3Ab.example' in b_row.locator('a').get_attribute('href')
 d_row=rows.nth(1)
 assert d_row.get_attribute('data-status')=='unconfigured'
 assert d_row.locator('input[type=checkbox]').is_disabled()
 assert '当前勾选 1 个' in page2.locator('#searchScopeStatus').inner_text()
 assert page2.locator('#open').is_enabled()
 page2.click('#open')
 page2.wait_for_function("document.querySelector('#status').textContent.includes('1/1 项已派发')",timeout=10000)
 created=page2.evaluate('created.map(x=>x.url)')
 assert len(created)==1 and 'site%3Ab.example' in created[0] and '铺装' in created[0],created
 task=page2.evaluate("fixture.resourceHubBookmarkSearchTaskV1")
 assert [x['id'] for x in task['targets']]==['1']
 assert task['targets'][0]['searchMode']=='google-site'
 assert '仅打开网页 1 项' in page2.locator('#status').inner_text(),'Google site: navigation must not be misreported as a verified site search'
 print('PASS actual bookmark tree -> Google site-scoped keyword fallback; unsupported local site blocked')

 browser.close()
 print('TOTAL 2 actual Chromium UI workflows PASS; mock Chrome APIs only; no external site navigation')
