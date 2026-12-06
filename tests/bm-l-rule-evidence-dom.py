"""Actual resource workbench UI; offline Chrome APIs and handoff query adapter.
No external requests, production storage, or browser host claims."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,re,json
root=Path(os.environ.get('JINGSOU_TEST_ROOT',Path(__file__).resolve().parents[1]));n=0;fail=[]
def ck(ok,label):
 global n
 n+=1;print(('PASS' if ok else 'FAIL'),n,label,flush=True)
 if not ok:fail.append(label)
html=re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',(root/'resource/hub.html').read_text(),flags=re.S)
token='01234567-0123-4123-8123-0123456789ab'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 def setup():
  page=b.new_page();page.set_default_timeout(5000);page.route('**/*',lambda r:r.abort());page.set_content(html)
  page.evaluate('''()=>{window.mode='ok';window.allowed=true;window.writes=0;window.removes=0;window.scans=0;window.mutateAt=0;window.removeEdit=false;window.lockEdit=false;window.confirm=()=>true;window.fixture={resourceHubAlphaV1:{tree:[{title:'A',url:'https://example.org/'},{title:'B',url:'https://else.example/'}],rules:{0:'https://example.org/search?q={query}&page=1',1:'https://else.example/search?q={query}&page=1'},collectRules:{0:{card:'article.old',title:'h2',link:'a'}}}};window.session={};const tab=(id,q,page=1,host='example.org')=>({id,url:`https://${host}/search?q=${q}&page=${page}`,status:'complete'});window.tabs=[tab(1,'a'),tab(2,'b'),tab(3,'a',2),tab(4,'a',1,'else.example'),tab(5,'b',1,'else.example')];Object.defineProperty(navigator,'locks',{value:{request:async(k,f)=>{if(lockEdit&&k==='resourceLearnerHandoffV1'){lockEdit=false;document.querySelector('#collectRules input[placeholder="card"]').value='article.user-edit';}return f()}},configurable:true});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{writes++;Object.assign(fixture,structuredClone(o))}},session:{get:async k=>({[k]:structuredClone(session[k])}),remove:async k=>{removes++;delete session[k];if(removeEdit)document.querySelector('#collectRules input[placeholder="card"]').value='article.user-edit';}}},permissions:{request:async()=>allowed,contains:async()=>allowed},tabs:{query:async()=>tabs,get:async id=>tabs.find(t=>t.id===id)},scripting:{executeScript:async o=>{const t=tabs.find(t=>t.id===o.target.tabId),u=new URL(t.url);const d=mode==='same-doc'?'same':'doc'+t.id;if(o.target.documentIds&&o.target.documentIds[0]!==d)throw Error('wrong document');let result=t.url;if(o.func.name==='extract'){scans++;let q=u.searchParams.get('q')+u.searchParams.get('page');if(mode==='same-results')q='same';if(mode==='page-duplicate'&&t.id===3)q='a1';if(mutateAt&&scans>=mutateAt&&t.id===1)q='changed';result=Array.from({length:2},(_,i)=>({title:q+i,url:u.origin+'/item/'+q+i}));if(mode==='reverse')result.reverse();}return [{frameId:0,documentId:d,result}]}}}}''')
  for f in ['bookmark-import.js','resource/core.js','resource/collector.js','resource/catalog.js','research/history-store.js','resource/history-outbox.js','resource/adaptive.js','search-continuation.js','export-names.js','resource/hub.js']:
   src=(root/f).read_text()
   if f=='resource/hub.js':
    # about:blank cannot set an extension URL; substitute only the URL-query input.
    assert src.count("new URLSearchParams(location.search).get('handoff')")==1
    src=src.replace("new URLSearchParams(location.search).get('handoff')",json.dumps(token))
   page.add_script_tag(content=src)
  page.wait_for_function('loaded===true&&!busy');page.locator('#tree input[type=checkbox]').first.check();page.fill('#keyword','a');page.get_by_placeholder('第二个关键词（需已打开对应搜索页）').fill('b')
  return page
 def prepare(page):
  page.evaluate('''t=>{const pack=ResourceAdaptive.makeDraftPack('https://example.org',{card:'article.new',title:'h2',link:'a',cover:'',type:'other'});session[ResourceAdaptive.HANDOFF_KEY]={token:t,at:Date.now(),pack}}''',token)
 def receive(page):
  page.get_by_role('button',name='接收学习器草稿（仅填入本站）').click();page.wait_for_function('!busy');print('STATUS',page.locator('#status').inner_text(),flush=True);return page.locator('#status').inner_text()
 def verify(page):
  page.get_by_role('button',name='双页面采集规则核验（只读）').click();page.wait_for_function('!busy');print('STATUS',page.locator('#status').inner_text(),flush=True);return page.locator('#status').inner_text()
 def save(page):
  page.get_by_role('button',name='保存采集规则').click();page.wait_for_function('!busy');print('STATUS',page.locator('#status').inner_text(),flush=True);return page.locator('#status').inner_text()
 page=setup();prepare(page);ck('已接收草稿' in receive(page) and page.evaluate('writes===0&&removes===1&&Object.keys(session).length===0') and page.get_by_placeholder('card',exact=True).input_value()=='article.new','receiver fills draft only and consumes exact token')
 ck('未保存' in save(page) and page.evaluate('writes===0'),'unverified draft cannot save')
 ck('双页面采集核验通过' in verify(page),'two independent documents verified')
 page.evaluate('mutateAt=scans+1');ck('核验样本内容已变化' in save(page) and page.evaluate('writes===0&&fixture.resourceHubAlphaV1.collectRules[0].card==="article.old"'),'same-document SPA result mutation blocks save')
 page.evaluate('mutateAt=0');ck('双页面采集核验通过' in verify(page),'fresh proof after recheck')
 page.evaluate('mode="reverse"');ck('采集规则已保存' in save(page) and page.evaluate('fixture.resourceHubAlphaV1.collectRules[0].card==="article.new"&&fixture.resourceHubAlphaV1Backup.collectRules[0].card==="article.old"'),'order-only changes accepted; explicit save retains prior rule')
 ck('草稿交接失败' in receive(page) and page.evaluate('removes===1'),'cannot replay consumed handoff');page.close()
 page=setup();prepare(page);page.evaluate('lockEdit=true');ck('草稿交接失败' in receive(page) and page.evaluate('removes===0&&Object.keys(session).length===1') and page.get_by_placeholder('card',exact=True).input_value()=='article.user-edit','edit during lock acquisition preserves input and token');page.close()
 page=setup();prepare(page);page.evaluate('fixture.resourceHubAlphaV1.tree[0].title="Other window"');ck('草稿交接失败' in receive(page) and page.evaluate('removes===0&&Object.keys(session).length===1'),'stale resource snapshot refuses consumption');page.close()
 page=setup();prepare(page);page.evaluate('removeEdit=true');ck('草稿交接失败' in receive(page) and page.evaluate('removes===1&&Object.keys(session).length===0') and page.get_by_placeholder('card',exact=True).input_value()=='article.user-edit','edit after consume is explicitly reported; never overwrites');page.close()
 page=setup();prepare(page);receive(page);page.evaluate('mode="same-doc"');ck('双页面核验失败' in verify(page) and page.evaluate('writes===0'),'same document identity cannot count as two samples');page.close()
 page=setup();prepare(page);receive(page);page.evaluate('mutateAt=3');ck('双页面核验失败' in verify(page) and page.evaluate('writes===0'),'result mutation during verification rejects proof');page.close()
 page=setup();prepare(page);receive(page);verify(page);page.evaluate('allowed=false');ck('RESULT_CONTEXT_CHANGED' in save(page) and page.evaluate('writes===0'),'revoked permission blocks save');page.close()
 page=setup();prepare(page);receive(page);verify(page);page.evaluate('''()=>{const r=ResourceCollector.rule({card:'article.new',title:'h2',link:'a',cover:''});fixture[ResourceAdaptive.KEY]=ResourceAdaptive.append({version:1,entries:[]},{site:'https://example.org',candidate:r,rule:r,decision:'rejected'})}''');ck('人工反例' in save(page) and page.evaluate('writes===0'),'negative evidence with implicit other type prevents formal deployment');page.close()
 # Actual multi-site import entry: extra numeric page is required and rechecked.
 page=setup();page.evaluate("document.querySelector('#multiRuleSecond').value='b'");pack=page.evaluate("ResourceAdaptive.upgradePack([{site:'https://example.org',template:rules['0'],previousRule:collectRules['0'],rule:{card:'article.new',title:'h2',link:'a',pagination:{param:'page',pages:2}}}])")
 def deploy():
  page.locator('#multiRuleImport').set_input_files({'name':'pack.json','mimeType':'application/json','buffer':json.dumps(pack).encode()});page.wait_for_function("!busy && /部署未确认|已提交并回读|规则均已存在/.test(document.querySelector('#multiRuleStatus').textContent)");print('MULTI',page.locator('#multiRuleStatus').text_content(),page.evaluate('writes'),page.evaluate('scans'),flush=True);return page.locator('#multiRuleStatus').text_content()
 page.evaluate('mode="page-duplicate"');ck('部署未确认' in deploy() and page.evaluate('writes===0'),'multi-site pagination must expose new resources');page.close()
 page=setup();page.evaluate("document.querySelector('#multiRuleSecond').value='b';tabs=tabs.filter(t=>t.id!==3)");ck('部署未确认' in deploy() and page.evaluate('writes===0'),'multi-site missing extra page prevents deployment');page.close()
 page=setup();page.evaluate("document.querySelector('#multiRuleSecond').value='b';mutateAt=4");ck('部署未确认' in deploy() and page.evaluate('writes===0'),'multi-site sample mutation before commit aborts all changes');page.close()
 page=setup();page.evaluate("document.querySelector('#multiRuleSecond').value='b'");ck('升级 1' in deploy() and page.evaluate('fixture.resourceHubAlphaV1.collectRules[0].pagination.pages===2&&scans===6'),'multi-site full pagination proof rechecked at commit');page.close();b.close()
print('TOTAL',n-len(fail),'/',n,'PASS; offline UI, simulated extension APIs',flush=True)
if fail:raise SystemExit(1)
