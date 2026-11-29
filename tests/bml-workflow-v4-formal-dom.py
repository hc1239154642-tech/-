"""V4 actual workbench deployment and normal open, mocked Chrome APIs; no provider traffic."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import re,json,hashlib
root=Path(__file__).resolve().parents[1]
html=re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',(root/'resource/hub.html').read_text(),flags=re.S|re.I)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(7000);page.route('**/*',lambda r:r.abort());page.set_content(html)
 page.evaluate('''()=>{window.fixture={resourceHubAlphaV1:{tree:[{title:'A',url:'https://example.org/'}],rules:{0:'https://example.org/search?q={query}'},collectRules:{}}};window.tabs=[];window.writes=[];window.scans=0;window.created=0;window.allow=true;window.confirm=()=>true;Object.defineProperty(crypto,'randomUUID',{value:()=> '11111111-1111-4111-8111-111111111111',configurable:true});Object.defineProperty(navigator,'locks',{value:{request:async(k,opts,f)=>typeof opts==='function'?opts({name:k}):f({name:k})},configurable:true});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{writes.push(...Object.keys(o));Object.assign(fixture,structuredClone(o))}}},permissions:{request:async()=>allow,contains:async()=>allow},tabs:{query:async()=>structuredClone(tabs),get:async id=>structuredClone(tabs.find(t=>t.id===id)),create:async({url})=>{const t={id:++created,url,status:'complete'};tabs.push(t);return t}},scripting:{executeScript:async o=>{const t=tabs.find(x=>x.id===o.target.tabId),d='doc-'+t.id+(t.submitted?'-result':'');if(o.target.documentIds&&o.target.documentIds[0]!==d)throw Error('wrong document');if(o.func.name==='submitWorkflowGetForm'){window.submits=(window.submits||0)+1;if(window.uncertain)return [];t.url=o.args[4];t.submitted=true;return [{frameId:0,documentId:d,result:{status:'native-get-dispatched'}}];}const result=o.func.name==='extract'?(scans++,Array.from({length:2},(_,i)=>({title:'Sample '+i,url:'https://example.org/item/'+t.id+'/'+i}))):t.url;return [{frameId:0,documentId:d,result}]}},runtime:{getManifest:()=>({version:'4.0.0.24'})}}}''')
 for f in ['bookmark-import.js','resource/core.js','resource/collector.js','resource/catalog.js','research/history-store.js','resource/history-outbox.js','resource/adaptive.js','search-continuation.js','export-names.js','network-admission.js','resource/hub.js']:page.add_script_tag(content=(root/f).read_text())
 page.wait_for_function('loaded&&!busy');page.evaluate("document.querySelector('#keyword').value='wood';document.querySelector('#multiRuleSecond').value='stone'")
 # Actual handler integration: Python SHA-256 bridge for insecure about:blank.
 page.expose_function('fixtureSha256',lambda data:list(hashlib.sha256(bytes(data)).digest()))
 page.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_alg,data)=>Uint8Array.from(await fixtureSha256(Array.from(new Uint8Array(data)))).buffer}})}''')
 pack=page.evaluate('''()=>{const A=ResourceAdaptive,C=ResourceCollector,at=Date.now()-100,site='https://example.org',id=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),n=(i,role,features,from,transition)=>({id:id(i),at:at+i,revisionHash:String(i).repeat(64),role,features:features.sort(),nodeCount:10,truncated:false,from,transition,sameUrlAsPrevious:false,transitionEvidenceVersion:1}),refs=[{feature:'search',selector:'body > form:nth-of-type(1) > input:nth-of-type(1)'},{feature:'results',selector:'body > main:nth-of-type(1)'}],snap=i=>({node:id(i+1),at:at+i+1,refs:[refs[i]],receipt:{modal:false,busy:false,alert:false,controls:[{feature:refs[i].feature,state:'structural-match'}]}});return {format:A.WORKFLOW_FORMAT,version:4,site,mode:'keyword',template:rules['0'],rule:C.rule({card:'article',title:'h2',link:'a'}),previousRule:null,evidence:{format:'jingsou-page-chain-evidence',version:1,origin:site,exportedAt:at+10,nodeCount:2,nodes:[n(1,'home',['search'],null,'start'),n(2,'search',['results'],id(1),'search-submit-observed')]},terminal:id(2),notes:Object.fromEntries(A.WORKFLOW_STAGES.map(k=>[k,''])),bindings:refs.map((r,i)=>({node:id(i+1),...r})),observations:[{before:snap(0),after:snap(1),verdict:'expected'}],formReplay:{entryUrl:site+'/',node:id(1)}}}''')
 def deploy(p):
  page.locator('#multiRuleImport').set_input_files({'name':'workflow.json','mimeType':'application/json','buffer':json.dumps(p).encode()});page.wait_for_function('!busy&&/部署未确认|已提交并回读|未修改/.test(document.querySelector("#multiRuleStatus").textContent)');return page.locator('#multiRuleStatus').text_content()
 def save(p,token=None):
  return page.evaluate('''([p,token])=>ResourceAdaptive.saveWorkflowRevision(chrome.storage.local,navigator.locks,JSON.stringify(p),token,p.site)''',[p,token])['token']
 def run(q):
  page.evaluate('''q=>{selected=new Set(['0']);$('keyword').value=q;}''',q);page.evaluate("$('open').click()");page.wait_for_function('!busy');return page.locator('#status').text_content()
 assert '必须先保存' in deploy(pack) and page.evaluate('created===0');print('PASS untracked import refuses replay deployment')
 token=save(pack)
 assert '已提交并回读' in deploy(pack),page.locator('#multiRuleStatus').text_content()
 assert page.evaluate('''submits===2&&created===2&&scans===6&&fixture[ResourceAdaptive.JOURNAL_KEY].entries[0].formReplay===true''');print('PASS deployment executes two actual-handler form submissions and persists marker')
 assert '打开 1/1' in run('glass'),page.locator('#status').text_content();assert page.evaluate('submits===3&&created===3');print('PASS normal search uses deployed form, not direct template')
 assert '打开 0/1' in run('glass') and page.evaluate('submits===3&&created===3');print('PASS duplicate result not submitted')
 assert '打开 0/1' in run('two words') and page.evaluate('submits===3&&created===3');print('PASS incompatible encoding refused without navigation')
 newer=json.loads(json.dumps(pack));newer['notes']['entry']='修订';token2=save(newer,token)
 assert '来源修订已变化' in run('brick') and page.evaluate('submits===3&&created===3');print('PASS changed draft blocks normal search without GET fallback')
 page.evaluate('tabs=[]');page.evaluate("$('keyword').value='wood'")
 assert '已提交并回读' in deploy(newer),page.locator('#multiRuleStatus').text_content();assert page.evaluate('''fixture[ResourceAdaptive.JOURNAL_KEY].entries[1].action==='reverify'&&submits===5''');print('PASS unchanged collection selectors allow action revalidation')
 assert '打开 1/1' in run('brick') and page.evaluate('submits===6');print('PASS revised rule runs from new head')
 page.evaluate('allow=false');assert '打开 0/1' in run('steel') and page.evaluate('submits===6');print('PASS revoked permission blocks action')
 page.evaluate('allow=true;window.uncertain=true');assert '打开 0/1' in run('steel') and page.evaluate('submits===7');print('PASS uncertain submission never retried or downgraded')
 assert page.evaluate('''async()=>{const A=ResourceAdaptive,b=await A.journalBackup(fixture[A.JOURNAL_KEY]);try{await A.journalRestorePlan(undefined,b);return false}catch(e){return /不能导入/.test(e.message)}}''');print('PASS backup cannot authorize new form replay')
 b.close()
print('TOTAL 11/11 PASS; actual offline Chromium, simulated navigation and Chrome APIs')
