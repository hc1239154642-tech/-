"""V4 actual workbench deployment and normal open, mocked Chrome APIs; no provider traffic."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import re,json,hashlib,os
post=os.getenv("WF_POST")=="1"
root=Path(__file__).resolve().parents[1]
html=re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',(root/'resource/hub.html').read_text(),flags=re.S|re.I)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(7000);page.route('**/*',lambda r:r.abort());page.set_content(html)
 page.evaluate('''()=>{window.fixture={resourceHubAlphaV1:{tree:[{title:'A',url:'https://example.org/'}],rules:{0:'https://example.org/search?q={query}'},collectRules:{}}};window.tabs=[];window.writes=[];window.scans=0;window.created=0;window.allow=true;window.allowContains=true;window.revokeOnCheckpoint=false;window.confirm=()=>true;Object.defineProperty(crypto,'randomUUID',{value:()=> '11111111-1111-4111-8111-111111111111',configurable:true});Object.defineProperty(navigator,'locks',{value:{request:async(k,opts,f)=>typeof opts==='function'?opts({name:k}):f({name:k})},configurable:true});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{writes.push(...Object.keys(o));Object.assign(fixture,structuredClone(o));if(window.revokeOnCheckpoint&&o.resourceHubAlphaV1Pending?.completed?.length){window.allowContains=false;window.revokeOnCheckpoint=false}}}},permissions:{request:async()=>allow,contains:async()=>allow&&allowContains},tabs:{query:async()=>structuredClone(tabs),get:async id=>structuredClone(tabs.find(t=>t.id===id)),create:async({url})=>{const t={id:++created,url,status:'complete'};tabs.push(t);return t}},scripting:{executeScript:async o=>{const t=tabs.find(x=>x.id===o.target.tabId);if(o.func.name==='extract'&&scans+1===window.faultAt&&window.fault==='document')t.replaced=true;if(o.func.name==='extract'&&scans+1===window.faultAt&&window.fault==='permission')window.allowContains=false;const d='doc-'+t.id+(t.submitted?'-result':'')+(t.replaced?'-replaced':'');if(o.target.documentIds&&o.target.documentIds[0]!==d)throw Error('wrong document');if(o.func.name==='submitWorkflowGetForm'){window.submits=(window.submits||0)+1;if(window.uncertain)return [];t.url=o.args[4];t.submitted=true;return [{frameId:0,documentId:d,result:{status:o.args[5]?'native-post-dispatched':'native-get-dispatched'}}];}if(o.func.name==='extract'&&window.revokeOnExtract){window.allowContains=false;window.revokeOnExtract=false;}const result=o.func.name==='extract'?(scans++,Array.from({length:2},(_,i)=>({title:'Sample '+i,url:'https://example.org/item/'+t.id+'/'+i+(window.fault==='content'&&scans===window.faultAt?'-changed':'')}))):t.url;return [{frameId:0,documentId:d,result}]}},runtime:{getManifest:()=>({version:'4.0.0.24'})}}}''')
 for f in ['bookmark-import.js','resource/core.js','resource/collector.js','resource/catalog.js','research/history-store.js','resource/history-outbox.js','resource/adaptive.js','search-continuation.js','export-names.js','network-admission.js','resource/hub.js']:page.add_script_tag(content=(root/f).read_text())
 page.wait_for_function('loaded&&!busy');page.evaluate("document.querySelector('#keyword').value='wood';document.querySelector('#multiRuleSecond').value='stone'")
 # Actual handler integration: Python SHA-256 bridge for insecure about:blank.
 page.expose_function('fixtureSha256',lambda data:list(hashlib.sha256(bytes(data)).digest()))
 page.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_alg,data)=>Uint8Array.from(await fixtureSha256(Array.from(new Uint8Array(data)))).buffer}})}''')
 pack=page.evaluate('''()=>{const A=ResourceAdaptive,C=ResourceCollector,at=Date.now()-100,site='https://example.org',id=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),n=(i,role,features,from,transition)=>({id:id(i),at:at+i,revisionHash:String(i).repeat(64),role,features:features.sort(),nodeCount:10,truncated:false,from,transition,sameUrlAsPrevious:false,transitionEvidenceVersion:1}),refs=[{feature:'search',selector:'body > form:nth-of-type(1) > input:nth-of-type(1)'},{feature:'results',selector:'body > main:nth-of-type(1)'}],snap=i=>({node:id(i+1),at:at+i+1,refs:[refs[i]],receipt:{modal:false,busy:false,alert:false,controls:[{feature:refs[i].feature,state:'structural-match'}]}});return {format:A.WORKFLOW_FORMAT,version:4,site,mode:'keyword',template:rules['0'],rule:C.rule({card:'article',title:'h2',link:'a'}),previousRule:null,evidence:{format:'jingsou-page-chain-evidence',version:1,origin:site,exportedAt:at+10,nodeCount:2,nodes:[n(1,'home',['search'],null,'start'),n(2,'search',['results'],id(1),'search-submit-observed')]},terminal:id(2),notes:Object.fromEntries(A.WORKFLOW_STAGES.map(k=>[k,''])),bindings:refs.map((r,i)=>({node:id(i+1),...r})),observations:[{before:snap(0),after:snap(1),verdict:'expected'}],formReplay:{entryUrl:site+'/',node:id(1)}}}''')
 if post:
  pack["version"]=5;pack["formReplay"].update(method="POST",actionUrl="https://example.org/query")
 def deploy(p):
  page.locator('#multiRuleImport').set_input_files({'name':'workflow.json','mimeType':'application/json','buffer':json.dumps(p).encode()});page.wait_for_function('!busy&&/部署未确认|已提交并回读|未修改/.test(document.querySelector("#multiRuleStatus").textContent)');return page.locator('#multiRuleStatus').text_content()
 def save(p,token=None):
  return page.evaluate('''([p,token])=>ResourceAdaptive.saveWorkflowRevision(chrome.storage.local,navigator.locks,JSON.stringify(p),token,p.site)''',[p,token])['token']
 def run(q):
  page.evaluate('''q=>{selected=new Set(['0']);$('keyword').value=q;}''',q);page.evaluate("$('open').click()");page.wait_for_function('!busy');return page.locator('#status').text_content()
 def collect(q,button='collect'):
  page.evaluate('''q=>{selected=new Set(['0']);$('keyword').value=q;}''',q);page.evaluate(f"$('"+button+"').click()");page.wait_for_function('!busy');return page.locator('#status').text_content()
 assert '必须先保存' in deploy(pack) and page.evaluate('created===0');print('PASS untracked import refuses replay deployment')
 token=save(pack)
 assert '已提交并回读' in deploy(pack),page.locator('#multiRuleStatus').text_content()
 assert page.evaluate('''submits===2&&created===2&&scans===6&&fixture[ResourceAdaptive.JOURNAL_KEY].entries[0].formReplay===true''');print('PASS deployment executes two actual-handler form submissions and persists marker')
 assert '打开 1/1' in run('glass'),page.locator('#status').text_content();assert page.evaluate('submits===3&&created===3');print('PASS normal search uses deployed form, not direct template')
 assert '打开 0/1' in run('glass') and page.evaluate('submits===3&&created===3');print('PASS duplicate result not submitted')
 if not post:
  assert '打开 0/1' in run('two words') and page.evaluate('submits===3&&created===3');print('PASS incompatible encoding refused without navigation')
 else:
  assert page.evaluate('''async()=>{const a=await ResourceAdaptive.formalWorkflowForm(chrome.storage.local,{id:'0',url:'https://example.org/search?q=two%20words'},rules['0'],collectRules['0'],'two words');return a.method==='POST'&&a.actionUrl==='https://example.org/query'}''');print('PASS POST supports multiword result URL encoding')
 newer=json.loads(json.dumps(pack));newer['notes']['entry']='修订';token2=save(newer,token)
 assert '来源修订已变化' in run('brick') and page.evaluate('submits===3&&created===3');print('PASS changed draft blocks normal search without GET fallback')
 page.evaluate('tabs=[]');page.evaluate("$('keyword').value='wood'")
 assert '已提交并回读' in deploy(newer),page.locator('#multiRuleStatus').text_content();assert page.evaluate('''fixture[ResourceAdaptive.JOURNAL_KEY].entries[1].action==='reverify'&&submits===5''');print('PASS unchanged collection selectors allow action revalidation')
 assert '打开 1/1' in run('brick') and page.evaluate('submits===6');print('PASS revised rule runs from new head')
 page.evaluate('allow=false');assert '打开 0/1' in run('steel') and page.evaluate('submits===6');print('PASS revoked permission blocks action')
 page.evaluate('allow=true;window.uncertain=true');assert '打开 0/1' in run('steel') and page.evaluate('submits===7');print('PASS uncertain submission never retried or downgraded')
 assert page.evaluate('''async()=>{const A=ResourceAdaptive,b=await A.journalBackup(fixture[A.JOURNAL_KEY]);try{await A.journalRestorePlan(undefined,b);return false}catch(e){return /不能导入/.test(e.message)}}''');print('PASS backup cannot authorize new form replay')
 if post:
  assert page.evaluate('fixture[ResourceAdaptive.WORKFLOW_TRIAL_KEY].state==="failed"&&fixture[ResourceAdaptive.WORKFLOW_TRIAL_KEY].total===1')
  page.evaluate('window.uncertain=false');assert '打开 0/1' in run('different') and page.evaluate('submits===7');print('PASS formal POST pending intent blocks a fresh dispatch after uncertain receipt')
  page.evaluate("$('workflowTrialCheckpointAck').click()");page.wait_for_function('!busy');assert page.evaluate('fixture[ResourceAdaptive.WORKFLOW_TRIAL_KEY].state==="acknowledged"');print('PASS existing manual acknowledgement releases POST pending state without replay')
 # New source-fence cases exercise the real collection/resume handlers.
 page.evaluate('allow=true;window.uncertain=false')
 assert '已保存本次结果' in collect('brick'),page.locator('#status').text_content()
 assert page.evaluate("JSON.parse(fixture.resourceHubAlphaV1.collection.plan[0].ruleKey).workflow.revision===2&&submits===7")
 print('PASS collection stores deployed revision; never submits a new form')
 assert page.evaluate("""async()=>{try{await ResourceAdaptive.formalWorkflowForm(chrome.storage.local,{id:'99',url:'https://example.org/search?q=brick'},rules['0'],collectRules['0'],'brick');return false}catch(e){return /站点身份已变化/.test(e.message)}}""")
 print('PASS moved/duplicate bookmark cannot bypass form action')
 old=page.evaluate('structuredClone(fixture.resourceHubAlphaV1)');before=page.evaluate('scans');page.evaluate('allowContains=false')
 assert '未替换旧结果' in collect('brick'),page.locator('#status').text_content()
 assert page.evaluate('scans')==before and page.evaluate('fixture.resourceHubAlphaV1')==old
 print('PASS revoked permission rejects collection before extraction')
 page.evaluate('allowContains=true;window.revokeOnExtract=true');before=page.evaluate('scans')
 assert '未替换旧结果' in collect('brick'),page.locator('#status').text_content()
 assert page.evaluate('scans')==before+1 and page.evaluate('fixture.resourceHubAlphaV1')==old
 print('PASS permission drift during extraction discards returned rows')
 page.evaluate('allowContains=true;window.revokeOnCheckpoint=true');before=page.evaluate('scans')
 assert '授权已变化' in collect('brick'),page.locator('#status').text_content()
 assert page.evaluate('scans')==before+1 and page.evaluate('fixture.resourceHubAlphaV1')==old
 assert page.evaluate('fixture.resourceHubAlphaV1Pending.completed.length===1')
 print('PASS permission drift before final commit preserves prior library and pending evidence')
 page.evaluate('allowContains=true');before=page.evaluate('scans')
 assert '已保存本次结果' in collect('brick','resumeTask'),page.locator('#status').text_content()
 assert page.evaluate('scans')==before and page.evaluate('fixture.resourceHubAlphaV1Pending===null')
 print('PASS fully staged current revision resumes without new extraction or form submission')
 old=page.evaluate('structuredClone(fixture.resourceHubAlphaV1)');page.evaluate('window.revokeOnCheckpoint=true')
 assert '授权已变化' in collect('brick'),page.locator('#status').text_content()
 page.evaluate('allowContains=true');third=json.loads(json.dumps(newer));third['notes']['entry']='第三次修订';save(third,token2)
 before=page.evaluate('scans')
 assert '来源修订已变化' in collect('brick','resumeTask'),page.locator('#status').text_content()
 assert page.evaluate('scans')==before and page.evaluate('fixture.resourceHubAlphaV1')==old and page.evaluate('fixture.resourceHubAlphaV1Pending.completed.length===1')
 print('PASS stale source blocks fully staged recovery and final commit without re-extraction')
 page.evaluate("$('discardTask').click()");page.wait_for_function('!busy&&pendingTask===null')
 before=page.evaluate('scans')
 assert '来源修订已变化' in collect('brick'),page.locator('#status').text_content()
 assert page.evaluate('scans')==before and page.evaluate('fixture.resourceHubAlphaV1')==old
 print('PASS stale source rejects fresh collection without altering previous results')
 # Re-deploy the latest draft and exercise the actual normal search handler.
 page.evaluate('tabs=[];allowContains=true;window.fault=null');page.evaluate("$('keyword').value='wood'")
 assert '已提交并回读' in deploy(third),page.locator('#multiRuleStatus').text_content()
 before=page.evaluate('({scans,submits})');assert '打开 1/1' in run('stable-readback')
 assert page.evaluate('scans')==before['scans']+2 and page.evaluate('submits')==before['submits']+1
 print('PASS formal search independently reads result twice')
 for fault in ['content','document','permission']:
  before=page.evaluate('({scans,submits})');page.evaluate('''f=>{window.fault=f;window.faultAt=scans+2;allowContains=true}''',fault)
  result=run('fault-'+fault)
  assert '打开 0/1' in result,(fault,result)
  assert page.evaluate('submits')==before['submits']+1,(fault,'replayed')
  if post:
   assert page.evaluate('fixture[ResourceAdaptive.WORKFLOW_TRIAL_KEY].state==="failed"'),fault
   page.evaluate('window.allowContains=true;$("workflowTrialCheckpointAck").click()');page.wait_for_function('!busy')
  page.evaluate('window.allowContains=true;window.fault=null')
  print('PASS formal search rejects second-read '+fault+' without replay')
 b.close()
print('TOTAL '+('25/25' if post else '23/23')+' PASS; actual offline Chromium, simulated navigation and Chrome APIs')
