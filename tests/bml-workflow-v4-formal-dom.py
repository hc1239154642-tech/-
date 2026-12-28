"""V4 actual workbench deployment and normal open, mocked Chrome APIs; no provider traffic."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import re,json,hashlib,os
post=os.getenv("WF_POST")=="1"
paged=os.getenv("WF_PAGE")=="1"
root=Path(__file__).resolve().parents[1]
html=re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',(root/'resource/hub.html').read_text(),flags=re.S|re.I)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(7000);page.route('**/*',lambda r:r.abort());page.set_content(html)
 page_errors=[];console_errors=[];page.on('pageerror',lambda e:page_errors.append(str(e)));page.on('console',lambda m:console_errors.append(m.text) if m.type=='error' else None)
 page.evaluate('''()=>{window.fixture={resourceHubAlphaV1:{tree:[{title:'A',url:'https://example.org/'}],rules:{0:'https://example.org/search?q={query}'},collectRules:{}},historyEnabled:false};window.tabs=[];window.writes=[];window.scans=0;window.created=0;window.allow=true;window.allowContains=true;window.revokeOnCheckpoint=false;window.confirm=()=>true;Object.defineProperty(crypto,'randomUUID',{value:()=> '11111111-1111-4111-8111-111111111111',configurable:true});Object.defineProperty(navigator,'locks',{value:{request:async(k,opts,f)=>typeof opts==='function'?opts({name:k}):f({name:k})},configurable:true});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{writes.push(...Object.keys(o));Object.assign(fixture,structuredClone(o));if(window.revokeOnCheckpoint&&o.resourceHubAlphaV1Pending?.completed?.length){window.allowContains=false;window.revokeOnCheckpoint=false}}}},permissions:{request:async()=>allow,contains:async()=>allow&&allowContains},tabs:{query:async()=>structuredClone(tabs),get:async id=>structuredClone(tabs.find(t=>t.id===id)),create:async({url})=>{const t={id:++created,url,status:'complete'};tabs.push(t);return t}},scripting:{executeScript:async o=>{const t=tabs.find(x=>x.id===o.target.tabId);if(o.func.name==='extract'&&scans+1===window.faultAt&&window.fault==='document')t.replaced=true;if(o.func.name==='extract'&&scans+1===window.faultAt&&window.fault==='permission')window.allowContains=false;const d='doc-'+t.id+(t.submitted?'-result':'')+(t.replaced?'-replaced':'');if(o.target.documentIds&&o.target.documentIds[0]!==d)throw Error('wrong document');if(o.func.name==='submitWorkflowGetForm'){window.submits=(window.submits||0)+1;if(window.uncertain)return [];t.url=o.args[4];t.submitted=true;return [{frameId:0,documentId:d,result:{status:o.args[5]?'native-post-dispatched':'native-get-dispatched'}}];}if(o.func.name==='extract'&&window.revokeOnExtract){window.allowContains=false;window.revokeOnExtract=false;}const result=o.func.name==='extract'?(scans++,Array.from({length:2},(_,i)=>({title:'Sample '+i,url:'https://example.org/item/'+t.id+'/'+i+(window.fault==='content'&&scans===window.faultAt?'-changed':'')}))):t.url;return [{frameId:0,documentId:d,result}]}},runtime:{getManifest:()=>({version:'4.0.0.24'}),sendMessage:async message=>message?.type==='bookmarkSearchHistoryStart'&&fixture.historyEnabled===false?{ok:true,recorded:false,historyDisabled:true}:{ok:false,error:'unexpected history message'}}}}''')
 if paged:page.evaluate("fixture.resourceHubAlphaV1.rules['0']+='&page=1'")
 for f in ['bookmark-import.js','resource/core.js','resource/search-scope.js','resource/identity.js','resource/identity-migration.js','resource/bookmark-dispatch.js','resource/collector.js','resource/catalog.js','visual-score.js','resource/visual.js','research/history-store.js','resource/history-bridge.js','resource/history-outbox.js','resource/adaptive.js','search-continuation.js','export-names.js','network-admission.js','resource/hub.js','resource/workspace-mode.js']:page.add_script_tag(content=(root/f).read_text())
 missing=page.evaluate('''()=>Object.fromEntries(['ResourceHub','ResourceCatalog','ResourceCollector','ResourceAdaptive','ResourceHistoryOutbox','ResourceHistory','ResourceHistoryBridge','JingSouIdentity','JingSouNetworkAdmission','JingSouExportNames','JingSouSearchContinuation','JingSouBookmarks'].map(k=>[k,typeof globalThis[k]]))''')
 if any(v!='object' for v in missing.values()):
  print('WORKFLOW_FORMAL_DEPENDENCY_DIAGNOSTICS',json.dumps(missing,ensure_ascii=False),flush=True);raise AssertionError('formal DOM fixture missing production dependencies')
 try: page.wait_for_function('loaded&&!busy')
 except Exception:
  diagnostic=page.evaluate('''()=>({loaded:typeof loaded==='undefined'?null:loaded,busy:typeof busy==='undefined'?null:busy,status:document.querySelector('#status')?.textContent,historyStatus:document.querySelector('#historyStatus')?.textContent,outboxStatus:document.querySelector('#outboxStatus')?.textContent,multiRuleStatus:document.querySelector('#multiRuleStatus')?.textContent,globals:Object.fromEntries(['ResourceHub','ResourceCatalog','ResourceCollector','ResourceAdaptive','ResourceHistoryOutbox','ResourceHistory','ResourceHistoryBridge','JingSouIdentity','JingSouImageCandidateHandoff','JingSouNetworkAdmission','JingSouExportNames','JingSouSearchContinuation','JingSouBookmarks'].map(k=>[k,typeof globalThis[k]])),fixtureRule:fixture?.resourceHubAlphaV1?.rules?.['0'],scripts:[...document.scripts].map(x=>x.getAttribute('src')||'inline')})''')
  print('WORKFLOW_FORMAL_INIT_DIAGNOSTICS',json.dumps({'pageErrors':page_errors,'consoleErrors':console_errors,'state':diagnostic},ensure_ascii=False),flush=True);raise
 page.evaluate("document.querySelector('#keyword').value='wood';document.querySelector('#multiRuleSecond').value='stone'")
 # Actual handler integration: Python SHA-256 bridge for insecure about:blank.
 page.expose_function('fixtureSha256',lambda data:list(hashlib.sha256(bytes(data)).digest()))
 page.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_alg,data)=>Uint8Array.from(await fixtureSha256(Array.from(new Uint8Array(data)))).buffer}})}''')
 pack=page.evaluate('''()=>{const A=ResourceAdaptive,C=ResourceCollector,at=Date.now()-100,site='https://example.org',id=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),n=(i,role,features,from,transition)=>({id:id(i),at:at+i,revisionHash:String(i).repeat(64),role,features:features.sort(),nodeCount:10,truncated:false,from,transition,sameUrlAsPrevious:false,transitionEvidenceVersion:1}),refs=[{feature:'search',selector:'body > form:nth-of-type(1) > input:nth-of-type(1)'},{feature:'results',selector:'body > main:nth-of-type(1)'}],snap=i=>({node:id(i+1),at:at+i+1,refs:[refs[i]],receipt:{modal:false,busy:false,alert:false,controls:[{feature:refs[i].feature,state:'structural-match'}]}});return {format:A.WORKFLOW_FORMAT,version:4,site,mode:'keyword',template:rules['0'],rule:C.rule({card:'article',title:'h2',link:'a'}),previousRule:null,evidence:{format:'jingsou-page-chain-evidence',version:1,origin:site,exportedAt:at+10,nodeCount:2,nodes:[n(1,'home',['search'],null,'start'),n(2,'search',['results'],id(1),'search-submit-observed')]},terminal:id(2),notes:Object.fromEntries(A.WORKFLOW_STAGES.map(k=>[k,''])),bindings:refs.map((r,i)=>({node:id(i+1),...r})),observations:[{before:snap(0),after:snap(1),verdict:'expected'}],formReplay:{entryUrl:site+'/',node:id(1)}}}''')
 if post:
  pack["version"]=5;pack["formReplay"].update(method="POST",actionUrl="https://example.org/query")
 def deploy(p):
  page.locator('#multiRuleImport').set_input_files({'name':'workflow.json','mimeType':'application/json','buffer':json.dumps(p).encode()});page.wait_for_function('!busy&&/部署未确认|已提交并回读|未修改/.test(document.querySelector("#multiRuleStatus").textContent)');return page.locator('#multiRuleStatus').text_content()
 def deploy_saved():
  page.evaluate("selected=new Set(['0']);$('deploySavedWorkflow').click()")
  page.wait_for_function('!busy')
  return page.locator('#multiRuleStatus').text_content()
 def save(p,token=None):
  return page.evaluate('''([p,token])=>ResourceAdaptive.saveWorkflowRevision(chrome.storage.local,navigator.locks,JSON.stringify(p),token,p.site)''',[p,token])['token']
 def run(q):
  page.evaluate('''q=>{selected=new Set(['0']);$('keyword').value=q;$('keyword').dispatchEvent(new Event('input',{bubbles:true}));if(searchPlan.length!==0||searchTargets.size!==0||!$('open').disabled)throw Error('keyword input must invalidate the prior search plan');$('plan').click();}''',q)
  page.wait_for_function("searchPlan.length===1&&searchTargets.size===1&&!$('open').disabled")
  plan_status=page.locator('#status').text_content();assert '已生成 1 个网站的搜索计划' in plan_status,plan_status
  page.evaluate("$('open').click()");page.wait_for_function('!busy');return page.locator('#status').text_content()
 def expect_search(q,completed,opened,failed):
  result=run(q);expected=f'已验证 {completed}，仅打开 {opened}，失败 {failed} / 1'
  assert expected in result,(expected,result)
  return result
 def recover(q):
  page.evaluate('''q=>{selected=new Set(['0']);$('keyword').value=q;}''',q)
  page.evaluate("$('recoverFormalSearch').click()");page.wait_for_function('!busy');return page.locator('#status').text_content()
 def collect(q,button='collect'):
  page.evaluate('''q=>{selected=new Set(['0']);$('keyword').value=q;}''',q);page.evaluate(f"$('"+button+"').click()");page.wait_for_function('!busy');return page.locator('#status').text_content()
 if paged:
  prev=pack['evidence']['nodes'][1]
  prev['features']=['pagination','results']
  next_id='00000000-0000-4000-8000-000000000003'
  pack['evidence']['nodes'].append(dict(prev,id=next_id,at=prev['at']+1,revisionHash='3'*64,transition='pagination-observed',**{'from':prev['id']}))
  pack['evidence']['nodeCount']=3
  pack['terminal']=next_id
  pack['rule']['pagination']={'param':'page','pages':3,'nextSelector':'a[rel=next]'}
  page.evaluate('''()=>{const original=chrome.scripting.executeScript;window.pageFields=[];window.repeatSecondKeyword=true;window.changedPageReads=0;
   chrome.scripting.executeScript=async o=>{
    if(o.func.name==='submitWorkflowGetForm')pageFields.push(o.args[6]);
    if(o.func.name==='verifyNextPageLink'){
     const tab=tabs.find(t=>t.id===o.target.tabId);
     return [{frameId:0,documentId:o.target.documentIds[0],result:tab.url===o.args[0]&&!tab.url.includes('q=wrong-link')&&o.args[2]==='a[rel=next]'}];
    }
    const rows=await original(o);
    if(repeatSecondKeyword&&o.func.name==='extract'&&o.args[0].endsWith('q=stone&page=3')){
     const prior=tabs.find(t=>t.url.endsWith('q=stone&page=2'));
     rows[0].result.forEach((item,index)=>item.url='https://example.org/item/'+prior.id+'/'+index);
    }
    if(o.func.name==='extract'&&o.args[0].endsWith('q=changed&page=2')&&++changedPageReads===2)rows[0].result[0].title='Changed after capture';
    if(o.func.name==='extract'&&o.args[0].endsWith('q=replaced&page=3'))tabs.find(t=>t.url.endsWith('q=replaced&page=2')).replaced=true;
    return rows;
   };
  }''')
  assert '没有已保存' in deploy_saved() and page.evaluate('created===0')
  first_token=save(pack)
  assert '分页未发现新增独立资源' in deploy(pack),page.locator('#multiRuleStatus').text_content()
  assert page.evaluate("submits===2&&fixture[ResourceAdaptive.WORKFLOW_TRIAL_KEY].total===6&&!fixture.resourceHubAlphaV1.collectRules['0']")
  print('PASS deployment rejects a repeated third page for the second keyword')
  page.evaluate("repeatSecondKeyword=false;tabs=[];pageFields=[];$('workflowTrialCheckpointAck').click()")
  page.wait_for_function('!busy')
  page.evaluate("window.confirm=()=>{selected.clear();return true}")
  assert '所选部署站点已变化' in deploy_saved()
  assert page.evaluate('submits===2&&tabs.length===0')
  page.evaluate("window.confirm=()=>true")
  assert '已提交并回读' in deploy_saved(),page.locator('#multiRuleStatus').text_content()
  assert page.evaluate("submits===4&&pageFields.join(',')==='page,page'&&['wood','stone'].every(q=>[1,2,3].every(n=>tabs.some(t=>t.url.endsWith('q='+q+'&page='+n))))")
  assert '已保存本次结果' in collect('garden','collectFormalSearch')
  assert page.evaluate("submits===5&&pageFields.at(-1)==='page'&&tabs.some(t=>t.url==='https://example.org/search?q=garden&page=3')&&fixture.resourceHubAlphaV1.collection.batches[0].items.length===6")
  print('PASS local saved rule deploys without a file and checks both three-page sequences; collection submits once')
  old=page.evaluate('structuredClone(fixture.resourceHubAlphaV1)')
  assert '核验样本内容已变化' in collect('changed','collectFormalSearch'),page.locator('#status').text_content()
  assert page.evaluate('changedPageReads===2&&submits===6&&fixture.resourceHubAlphaV1Pending===null')
  assert page.evaluate('fixture.resourceHubAlphaV1')==old
  print('PASS changed second page is rejected before collection staging without a resubmit')
  assert '搜索并采集未确认' in collect('replaced','collectFormalSearch')
  assert page.evaluate('submits===7&&fixture.resourceHubAlphaV1Pending===null')
  assert page.evaluate('fixture.resourceHubAlphaV1')==old
  print('PASS same-URL replacement document cannot be staged')
  assert '下一页链接与已审核分页目标不一致' in collect('wrong-link','collectFormalSearch')
  assert page.evaluate("submits===8&&!tabs.some(t=>t.url.endsWith('q=wrong-link&page=2'))")
  assert page.evaluate('fixture.resourceHubAlphaV1')==old
  print('PASS mismatched next link fails before opening page two')
  page.evaluate("$('scrollCollect').checked=true")
  assert '取消滚动采集' in collect('ambiguous','collectFormalSearch')
  assert page.evaluate('submits')==8
  print('PASS conflicting scrolling is refused before submitting a numeric-page rule')
  page.evaluate('''()=>{window.exportedBlob=null;URL.createObjectURL=blob=>(exportedBlob=blob,'blob:fixture');URL.revokeObjectURL=()=>{};HTMLAnchorElement.prototype.click=function(){};}''')
  page.evaluate("$('multiRuleExport').click()");page.wait_for_function('!busy')
  assert page.evaluate("async()=>{const p=JSON.parse(await exportedBlob.text());return p.format===ResourceAdaptive.WORKFLOW_FORMAT&&p.rule.pagination.nextSelector==='a[rel=next]'&&!!p.formReplay;}")
  changed=json.loads(json.dumps(pack));changed['notes']['entry']='更新待核验';save(changed,first_token)
  page.evaluate("exportedBlob=null;$('multiRuleExport').click()");page.wait_for_function('!busy')
  assert '来源修订已变化' in page.locator('#multiRuleStatus').text_content()
  assert page.evaluate('exportedBlob===null')
  print('PASS formal export keeps the paging guard and refuses a stale source revision')
  page.evaluate("window.beforeTrialSubmits=submits;$('keyword').value='trial-wood';$('multiRuleSecond').value='trial-stone';window.confirm=text=>{window.trialPlanText=text;return false};$('trialSavedWorkflow').click()")
  page.wait_for_function('!busy')
  assert '已取消试运行' in page.locator('#workflowTrialStatus').text_content()
  assert page.evaluate("submits===beforeTrialSubmits&&trialPlanText.includes('trial-stone&page=3')")
  page.evaluate("window.confirm=()=>true;$('trialSavedWorkflow').click()");page.wait_for_function('!busy')
  assert '样本核验通过' in page.locator('#workflowTrialStatus').text_content()
  assert page.evaluate("submits===beforeTrialSubmits+2&&fixture[ResourceAdaptive.WORKFLOW_TRIAL_KEY].total===6&&fixture[ResourceAdaptive.JOURNAL_KEY].entries.length===1")
  print('PASS saved trial previews all planned pages, then runs without deploying')
  print('TOTAL 8 POST/pagination groups PASS; actual offline Chromium, simulated navigation and Chrome APIs')
  b.close()
  raise SystemExit
 assert '必须先保存' in deploy(pack) and page.evaluate('created===0');print('PASS untracked import refuses replay deployment')
 token=save(pack)
 assert '已提交并回读' in deploy(pack),page.locator('#multiRuleStatus').text_content()
 assert page.evaluate('''submits===2&&created===2&&scans===6&&fixture[ResourceAdaptive.JOURNAL_KEY].entries[0].formReplay===true''');print('PASS deployment executes two actual-handler form submissions and persists marker')
 expect_search('glass',1,0,0);assert page.evaluate('submits===3&&created===3');print('PASS normal search uses deployed form, not direct template')
 expect_search('glass',0,0,1);assert page.evaluate('submits===3&&created===3');print('PASS duplicate result not submitted')
 if not post:
  expect_search('two words',0,0,1);assert page.evaluate('submits===3&&created===3');print('PASS incompatible encoding refused without navigation')
 else:
  assert page.evaluate('''async()=>{const a=await ResourceAdaptive.formalWorkflowForm(chrome.storage.local,{id:'0',url:'https://example.org/search?q=two%20words'},rules['0'],collectRules['0'],'two words');return a.method==='POST'&&a.actionUrl==='https://example.org/query'}''');print('PASS POST supports multiword result URL encoding')
 newer=json.loads(json.dumps(pack));newer['notes']['entry']='修订';token2=save(newer,token)
 changed_result=expect_search('brick',0,0,1);assert '来源修订已变化' in changed_result and page.evaluate('submits===3&&created===3');print('PASS changed draft blocks normal search without GET fallback')
 page.evaluate('tabs=[]');page.evaluate("$('keyword').value='wood'")
 assert '已提交并回读' in deploy(newer),page.locator('#multiRuleStatus').text_content();assert page.evaluate('''fixture[ResourceAdaptive.JOURNAL_KEY].entries[1].action==='reverify'&&submits===5''');print('PASS unchanged collection selectors allow action revalidation')
 expect_search('brick',1,0,0);assert page.evaluate('submits===6');print('PASS revised rule runs from new head')
 page.evaluate('allow=false');expect_search('steel',0,0,1);assert page.evaluate('submits===6');print('PASS revoked permission blocks action')
 page.evaluate('allow=true;window.uncertain=true');expect_search('steel',0,0,1);assert page.evaluate('submits===7');print('PASS uncertain submission never retried or downgraded')
 assert page.evaluate('''async()=>{const A=ResourceAdaptive,b=await A.journalBackup(fixture[A.JOURNAL_KEY]);try{await A.journalRestorePlan(undefined,b);return false}catch(e){return /不能导入/.test(e.message)}}''');print('PASS backup cannot authorize new form replay')
 if post:
  assert page.evaluate('fixture[ResourceAdaptive.formalWorkflowCheckpointKey(\'https://example.org\')].state==="failed"&&fixture[ResourceAdaptive.formalWorkflowCheckpointKey(\'https://example.org\')].total===1')
  page.evaluate('window.uncertain=false');expect_search('different',0,0,1);assert page.evaluate('submits===7');print('PASS formal POST pending intent blocks a fresh dispatch after uncertain receipt')
  page.evaluate("$('workflowTrialCheckpointAck').click()");page.wait_for_function('!busy');assert page.evaluate('fixture[ResourceAdaptive.formalWorkflowCheckpointKey(\'https://example.org\')].state==="acknowledged"');print('PASS existing manual acknowledgement releases POST pending state without replay')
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
 page.evaluate('allowContains=true');third=json.loads(json.dumps(newer));third['notes']['entry']='第三次修订';token3=save(third,token2)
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
 before=page.evaluate('({scans,submits})');expect_search('stable-readback',1,0,0)
 assert page.evaluate('scans')==before['scans']+2 and page.evaluate('submits')==before['submits']+1
 print('PASS formal search independently reads result twice')
 for fault in ['content','document','permission']:
  before=page.evaluate('({scans,submits})');page.evaluate('''f=>{window.fault=f;window.faultAt=scans+2;allowContains=true}''',fault)
  result=expect_search('fault-'+fault,0,0,1)
  assert page.evaluate('submits')==before['submits']+1,(fault,'replayed')
  if post:
   assert page.evaluate('fixture[ResourceAdaptive.formalWorkflowCheckpointKey(\'https://example.org\')].state==="failed"'),fault
   page.evaluate('window.allowContains=true;window.fault=null')
   checkpoint=page.evaluate('structuredClone(fixture[ResourceAdaptive.formalWorkflowCheckpointKey(\'https://example.org\')])')
   before_recovery=page.evaluate('({scans,submits,created})')
   assert '复核 0/1' in recover('wrong-query')
   assert page.evaluate('({scans,submits,created})')==before_recovery
   assert page.evaluate('fixture[ResourceAdaptive.formalWorkflowCheckpointKey(\'https://example.org\')]')==checkpoint
   result=recover('fault-'+fault)
   if fault=='document':
    assert '复核 0/1' in result,result
    assert page.evaluate('fixture[ResourceAdaptive.formalWorkflowCheckpointKey(\'https://example.org\')].state==="failed"')
    page.evaluate('$("workflowTrialCheckpointAck").click()');page.wait_for_function('!busy')
   else:
    assert '复核 1/1' in result,result
    assert page.evaluate('fixture[ResourceAdaptive.formalWorkflowCheckpointKey(\'https://example.org\')].state==="verified"')
   after_recovery=page.evaluate('({scans,submits,created})')
   assert after_recovery['submits']==before_recovery['submits'] and after_recovery['created']==before_recovery['created']
   print('PASS formal POST read-only recovery for '+fault+' retains submission and document identity')
  page.evaluate('window.allowContains=true;window.fault=null')
  print('PASS formal search rejects second-read '+fault+' without replay')
 before=page.evaluate('({scans,submits,created})')
 assert '已保存本次结果' in collect('unified','collectFormalSearch'),page.locator('#status').text_content()
 assert page.evaluate('({scans,submits,created})')=={key:before[key]+delta for key,delta in [('scans',3),('submits',1),('created',1)]}
 assert page.evaluate('fixture.resourceHubAlphaV1.collection.query==="unified"&&fixture.resourceHubAlphaV1.collection.batches[0].items.length===2')
 print('PASS unified UI submits once and stages verified result rows')
 old=page.evaluate('structuredClone(fixture.resourceHubAlphaV1)')
 before=page.evaluate('({scans,submits})')
 page.evaluate("window.fault='document';window.faultAt=scans+3")
 assert '搜索并采集未确认' in collect('replaced-before-collection','collectFormalSearch')
 assert page.evaluate('submits')==before['submits']+1
 assert page.evaluate('fixture.resourceHubAlphaV1')==old
 assert page.evaluate('fixture.resourceHubAlphaV1Pending===null')
 print('PASS unified collection refuses replacement document and keeps previous saved rows')
 page.evaluate('window.fault=null;window.revokeOnCheckpoint=true')
 assert '授权已变化' in collect('checkpoint-unified','collectFormalSearch')
 assert page.evaluate('fixture.resourceHubAlphaV1')==old
 assert page.evaluate('fixture.resourceHubAlphaV1Pending.completed.length===1')
 page.evaluate('allowContains=true')
 before=page.evaluate('({scans,submits,created})')
 assert '已保存本次结果' in collect('checkpoint-unified','resumeTask')
 assert page.evaluate('({scans,submits,created})')==before
 print('PASS unified staged batch resumes without navigation, extraction or resubmission')
 for failed_read in [2,3]:
  query='resume-collection-'+str(failed_read)
  page.evaluate("n=>{window.fault='content';window.faultAt=scans+n}",failed_read)
  assert '搜索并采集未确认' in collect(query,'collectFormalSearch')
  expected='failed' if failed_read==2 else 'verified'
  assert page.evaluate('fixture[ResourceAdaptive.formalWorkflowCheckpointKey(\'https://example.org\')].state')==expected
  page.evaluate('window.fault=null')
  before=page.evaluate('({submits,created})')
  assert '复核并采集未确认' in collect('wrong-recovery-query','recoverFormalCollection')
  assert page.evaluate('fixture[ResourceAdaptive.formalWorkflowCheckpointKey(\'https://example.org\')].state')==expected
  assert '已保存本次结果' in collect(query,'recoverFormalCollection'),page.locator('#status').text_content()
  assert page.evaluate('({submits,created})')==before
  assert page.evaluate('fixture.resourceHubAlphaV1.collection.query')==query
  print('PASS formal recovery can collect from '+expected+' checkpoint without a new search')
 scroll=json.loads(json.dumps(third))
 scroll['previousRule']=third['rule']
 scroll['rule']['scrollPlan']={'steps':1,'delay':100}
 token4=save(scroll,token3)
 page.evaluate('''()=>{const original=chrome.scripting.executeScript;window.scrollAdvances=[];window.blockSecondScroll=true;
 chrome.scripting.executeScript=async o=>{
  const t=tabs.find(x=>x.id===o.target.tabId);
  if(o.func.name==='scrollBoundStep'){
   const [url,operation]=o.args,documentId='doc-'+t.id+'-result';
   if(t.url!==url||o.target.documentIds[0]!==documentId)throw Error('wrong scroll target');
   if(operation==='advance'){scrollAdvances.push(t.id);if(!(blockSecondScroll&&scrollAdvances.length===2))t.grown=true;}
   return [{frameId:0,documentId,result:operation==='position'?{x:0,y:0}:true}];
  }
  const rows=await original(o);
  if(o.func.name==='extract'&&t.grown)rows[0].result.push({title:'New',url:'https://example.org/new/'+t.id});
  return rows;
 };tabs=[];$('keyword').value='wood';}''')
 old=page.evaluate('structuredClone(fixture.resourceHubAlphaV1)')
 assert '滚动未发现独立新增资源' in deploy(scroll),page.locator('#multiRuleStatus').text_content()
 assert page.evaluate('fixture.resourceHubAlphaV1')==old
 assert page.evaluate('new Set(scrollAdvances).size===2')
 print('PASS deployment refuses if the second independent search does not grow')
 page.evaluate('''()=>{blockSecondScroll=false;tabs=[];scrollAdvances=[];$('workflowTrialCheckpointAck').click();}''')
 page.wait_for_function('!busy')
 assert '已提交并回读' in deploy(scroll),page.locator('#multiRuleStatus').text_content()
 assert page.evaluate('new Set(scrollAdvances).size===2&&collectRules["0"].scrollPlan.steps===1')
 print('PASS workflow deployment persists scroll only after both result documents grow')
 page.evaluate("$('scrollCollect').checked=true")
 before=page.evaluate('submits')
 assert '已保存本次结果' in collect('unified-scroll','collectFormalSearch'),page.locator('#status').text_content()
 assert page.evaluate('fixture.resourceHubAlphaV1.collection.batches[0].items.length===3&&scrollAdvances.length===3')
 assert page.evaluate('submits')==before+1
 print('PASS formal collection runs the deployed scroll on the current result document')
 for f in ['gallery-quality.js','gallery-hd-rules.js','gallery-hd-background.js','resource/scoped-learning.js']:
  page.add_script_tag(content=(root/f).read_text())
 page.evaluate('''()=>{const original=chrome.scripting.executeScript;window.imageReads=0;window.changeClaim=false;window.changeClaimAfter=1;window.declarationReads=0;window.changeDeclarationAt=Infinity;
 chrome.scripting.executeScript=async o=>{
  if(o.func.name!=='inspectPublisherImageDeclaration')return original(o);
  const sourcePage=o.args[0],documentId=o.target.documentIds[0];
  return [{frameId:0,documentId,result:{sourcePage,url:'https://example.org/'+(++declarationReads>=changeDeclarationAt||changeClaim&&imageReads>=changeClaimAfter?'changed':'image')+'.png',claims:['image-src'],authorityVerified:false}}];
 };
 JingSouHDBackground.descriptor=async()=>{imageReads++;return {width:640,height:480,sha256:'a'.repeat(64)};};renderCatalog();
 }''')
 page.locator('[data-workspace-tab="library"]').click()
 assert page.locator('#workspaceLibraryPanel').is_visible()
 assert page.locator('#resources article').count()>=1
 assert page.get_by_role('button',name='核验来源图片').count()>=1
 button=page.get_by_role('button',name='核验来源图片').first
 button_context=button.evaluate("b=>({articleText:b.closest('article')?.innerText,links:[...(b.closest('article')?.querySelectorAll('a')||[])].map(a=>a.href)})")
 before_created=page.evaluate('created')
 before=page.evaluate('submits')
 button.click();page.wait_for_function('!busy')
 assert page.get_by_role('link',name='查看来源声明图片').count()==1
 assert page.locator('#resources article').get_by_text('原图身份未确认',exact=False).count()==1
 diagnostic=page.evaluate('(expected)=>({imageReads,submits,expected,created,tabs:tabs.map(t=>({id:t.id,url:t.url})),status:document.querySelector("#status")?.textContent,articleCount:document.querySelectorAll("#resources article").length})',before)
 print('SOURCE_IMAGE_VERIFY_DIAGNOSTICS',json.dumps({'button':button_context,'state':diagnostic},ensure_ascii=False),flush=True)
 # Two byte reads for the initial proof, then two more for the commit-time recheck.
 assert diagnostic['imageReads']==4 and diagnostic['submits']==before,diagnostic
 assert diagnostic['created']==before_created+1 and diagnostic['tabs'][-1]['url']==button_context['links'][0],diagnostic
 assert page.evaluate('''()=>{const saved=fixture.resourceHubAlphaV1.collection,b=saved.batches[0],x=b.items[0],e=x.publisherImage;
  if(e?.sourcePage!==x.url||e.sha256!=='a'.repeat(64)||e.originalVerified!==false||b.items.slice(1).some(i=>i.publisherImage))return false;
  const corrupt=structuredClone(saved);corrupt.batches[0].items[0].publisherImage.sourcePage='https://example.org/other';
  if(ResourceCatalog.restore(corrupt).batches[0].items[0].publisherImage)return false;
  collection=ResourceCatalog.restore(structuredClone(saved));catalog=ResourceCatalog.aggregate(collection.batches);renderCatalog();return true;
 }''')
 assert page.get_by_role('link',name='查看来源声明图片').count()==1
 print('PASS source evidence survives storage restore and stays bound to the original item')
 page.evaluate('imageReads=0;changeClaim=true')
 button.click();page.wait_for_function('!busy')
 assert page.get_by_role('link',name='查看来源声明图片').count()==1
 assert page.get_by_text('本次来源图片未确认',exact=False).count()==1
 assert page.evaluate('imageReads===1&&submits')==before
 print('PASS declaration change preserves saved evidence and stops new verification')
 image_rule=json.loads(json.dumps(scroll))
 image_rule['previousRule']=scroll['rule']
 image_rule['rule']['publisherImageLimit']=2
 token5=save(image_rule,token4)
 page.evaluate("changeClaim=true;changeClaimAfter=3;imageReads=0;tabs=[];$('keyword').value='wood'")
 old=page.evaluate('structuredClone(fixture.resourceHubAlphaV1)')
 assert '部署未确认' in deploy(image_rule)
 assert page.evaluate('fixture.resourceHubAlphaV1')==old
 assert page.evaluate('imageReads')==3
 assert page.evaluate('fixture[ResourceAdaptive.WORKFLOW_TRIAL_KEY].state')=='failed'
 page.evaluate("changeClaim=false;changeClaimAfter=1;imageReads=0;tabs=[];$('keyword').value='wood';$('workflowTrialCheckpointAck').click()")
 page.wait_for_function('!busy')
 page.evaluate('declarationReads=0;changeDeclarationAt=11')
 assert '部署前文档身份已变化或样本失效' in deploy(image_rule),page.locator('#multiRuleStatus').text_content()
 assert page.evaluate('imageReads')==4 and page.evaluate('fixture.resourceHubAlphaV1')==old
 print('PASS a declaration change after both byte checks prevents deployment commit')
 page.evaluate("changeDeclarationAt=Infinity;imageReads=0;tabs=[];$('keyword').value='wood'")
 before_collection=page.evaluate('JSON.stringify(fixture.resourceHubAlphaV1.collection)')
 assert '已提交并回读' in deploy(image_rule),page.locator('#multiRuleStatus').text_content()
 assert page.evaluate('imageReads')==8  # two distinct images x (initial two reads + commit-time two-read recheck)
 assert page.evaluate('(before)=>JSON.stringify(fixture.resourceHubAlphaV1.collection)===before',before_collection)
 assert page.evaluate("fixture.resourceHubAlphaV1.collectRules['0'].publisherImageLimit===2")
 print('PASS image rule deployment verifies both sample details and preserves old revision on failure')
 page.evaluate('imageReads=0')
 before=page.evaluate('submits')
 assert '已保存本次结果' in collect('formal-image','collectFormalSearch')
 assert page.evaluate('imageReads')==8 and page.evaluate('submits')==before+1  # two images, each initial proof + precommit recheck
 assert page.evaluate('fixture.resourceHubAlphaV1.collection.batches[0].items.map(i=>!!i.publisherImage)')==[True,True,False]
 print('PASS deployed image rule verifies bounded detail items during formal collection')
 old=page.evaluate('structuredClone(fixture.resourceHubAlphaV1)')
 page.evaluate('imageReads=0;changeClaim=true')
 assert '搜索并采集未确认' in collect('formal-image-changed','collectFormalSearch')
 assert page.evaluate('fixture.resourceHubAlphaV1')==old
 assert page.evaluate('fixture.resourceHubAlphaV1Pending===null')
 print('PASS formal image failure does not stage or replace previous collection')
 page.evaluate("changeClaim=false;imageReads=0;$('keyword').value='verify-image-one';$('multiRuleSecond').value='verify-image-two';$('workflowTrialScroll').checked=false;$('trialSavedWorkflow').click()")
 page.wait_for_function('!busy')
 trial_status=page.locator('#workflowTrialStatus').text_content()
 assert '两个关键词的窗口滚动核验通过' in trial_status and '来源图片核验 2 个详情页' in trial_status,trial_status
 assert page.evaluate('imageReads===8&&fixture[ResourceAdaptive.WORKFLOW_TRIAL_KEY].phase==="done"')  # trial rechecks both images
 assert page.evaluate('fixture.resourceHubAlphaV1')==old
 print('PASS local trial checks declared scroll and images without changing the resource library')
 page.evaluate("changeClaim=true;imageReads=0;$('keyword').value='verify-failure-one';$('multiRuleSecond').value='verify-failure-two';$('trialSavedWorkflow').click()")
 page.wait_for_function('!busy')
 assert '试运行未确认' in page.locator('#workflowTrialStatus').text_content()
 before=page.evaluate('({submits,created,imageReads,scrolls:scrollAdvances.length})')
 page.evaluate("$('workflowTrialRecover').checked=true;$('trialSavedWorkflow').click()");page.wait_for_function('!busy')
 assert '恢复只读复核仅覆盖结果页' in page.locator('#workflowTrialStatus').text_content()
 assert page.evaluate('({submits,created,imageReads,scrolls:scrollAdvances.length})')==before
 print('PASS declared trial recovery never resubmits, scrolls or rereads images')
 chain=json.loads(json.dumps(image_rule))
 disclosure='body > details:nth-of-type(1)'
 start=chain['evidence']['nodes'][0]
 before_id='00000000-0000-4000-8000-000000000004'
 before_node=dict(start,id=before_id,at=start['at']-1,revisionHash='4'*64)
 start.update(transition='spa-state-observed',sameUrlAsPrevious=True,**{'from':before_id})
 chain['evidence']['nodes'].insert(0,before_node)
 chain['evidence']['nodeCount']=3
 search_ref={'feature':'search','selector':disclosure+' > form:nth-of-type(1) > input:nth-of-type(1)'}
 before_ref={'feature':'search','selector':disclosure+' > summary:nth-of-type(1)'}
 chain['bindings'][0].update(search_ref)
 chain['bindings'].insert(0,dict(before_ref,node=before_id))
 snapshot=chain['observations'][0]['before']
 snapshot['refs']=[search_ref]
 before_snapshot=dict(snapshot,node=before_id,at=before_node['at'],refs=[before_ref])
 chain['observations'].insert(0,dict(before=before_snapshot,after=snapshot,verdict='expected'))
 chain['formReplay']['disclosure']=disclosure
 chain['rule']['searchReceipt']={'path':'/receipts/{operationId}','operationSelector':'main[data-operation-id]','idField':'id','statusField':'status','expectedStatus':'complete'}
 chain['previousRule']=image_rule['rule']
 save(chain,token5)
 page.evaluate('''()=>{const original=chrome.scripting.executeScript;window.disclosures=0;window.blockDisclosure=false;window.badReceipt=false;window.receiptReads=0;
 window.fetch=async (url,opts)=>{
  if(!url.startsWith('https://example.org/receipts/')||opts.credentials!=='omit')throw Error('unexpected receipt request');
  receiptReads++;return new Response(JSON.stringify({id:badReceipt?'wrong-operation':url.split('/').at(-1),status:'complete'}),{headers:{'Content-Type':'application/json'}});
 };
 chrome.scripting.executeScript=async o=>{
  const tab=tabs.find(t=>t.id===o.target.tabId);
  if(o.func.name==='readSearchOperationId')return [{frameId:0,documentId:o.target.documentIds[0],result:(tab.grown&&tab.url.includes('q=receipt-drift')?'replaced-op-':'search-op-')+tab.id}];
  if(o.func.name==='openWorkflowSearchDetails'){
   if(blockDisclosure)return [{frameId:0,documentId:o.target.documentIds[0],result:false}];
   if(o.args[0]!==tab.url||!o.args[2].startsWith(o.args[1]+' > '))throw Error('bad disclosure plan');
   tab.disclosed=true;disclosures++;return [{frameId:0,documentId:o.target.documentIds[0],result:true}];
  }
  if(o.func.name==='submitWorkflowGetForm'&&!tab.disclosed)throw Error('search control has not been exposed');
  return original(o);
 };
 tabs=[];changeClaim=false;imageReads=0;$('workflowTrialRecover').checked=false;
 $('keyword').value='entry-test-one';$('multiRuleSecond').value='entry-test-two';
 }''')
 assert '已提交并回读' in deploy_saved(),page.locator('#multiRuleStatus').text_content()
 assert page.evaluate('disclosures===2&&imageReads===8&&receiptReads===8')  # each of two images and two receipts: initial double read + precommit double read
 page.evaluate('window.blockDisclosure=true')
 before=page.evaluate('submits')
 assert '搜索展开未确认' in collect('entry-closed','collectFormalSearch')
 assert page.evaluate('submits')==before
 assert '未记录本次提交' in collect('entry-closed','recoverFormalCollection')
 assert page.evaluate('submits')==before
 page.evaluate("$('workflowTrialCheckpointAck').click()");page.wait_for_function('!busy')
 page.evaluate('blockDisclosure=false;imageReads=0')
 assert '已保存本次结果' in collect('entry-full','collectFormalSearch')
 assert page.evaluate('submits')==before+1
 assert page.evaluate('disclosures===3&&imageReads===8&&fixture.resourceHubAlphaV1.collection.batches[0].items.length===3')  # two images x initial proof + precommit recheck
 print('PASS saved workflow opens the reviewed search disclosure, submits, verifies results, collects, scrolls and saves images')
 page.evaluate("window.fault='content';window.faultAt=scans+2;imageReads=0")
 assert '搜索并采集未确认' in collect('entry-recover','collectFormalSearch')
 # Fault occurs during result readback, before any durable image batch exists.
 failed=page.evaluate('({imageReads,pending:fixture.resourceHubAlphaV1Pending??null})')
 assert failed=={'imageReads':0,'pending':None},failed
 page.evaluate('window.fault=null')
 before=page.evaluate('({submits,disclosures,receiptReads})')
 assert '已保存本次结果' in collect('entry-recover','recoverFormalCollection'),page.locator('#status').text_content()
 recovered=page.evaluate('''()=>({submits,disclosures,receiptReads,imageReads,query:fixture.resourceHubAlphaV1.collection.query,items:fixture.resourceHubAlphaV1.collection.batches[0].items})''')
 assert recovered['submits']==before['submits'] and recovered['disclosures']==before['disclosures'],recovered
 assert recovered['imageReads']==8 and recovered['receiptReads']==before['receiptReads']+4,recovered
 assert recovered['query']=='entry-recover' and len(recovered['items'])==3,recovered
 assert [bool(x.get('publisherImage')) for x in recovered['items']]==[True,True,False],recovered
 assert all(x['publisherImage']['sourcePage']==x['url'] and x['publisherImage']['sha256']=='a'*64 for x in recovered['items'][:2]),recovered
 print('PASS the same saved rule recovers the result and finishes collection without reopening the entry or resubmitting')
 old=page.evaluate('structuredClone(fixture.resourceHubAlphaV1)')
 before=page.evaluate('({submits,receiptReads})')
 assert '搜索操作标识在写入前已变化' in collect('receipt-drift','collectFormalSearch')
 assert page.evaluate('submits')==before['submits']+1 and page.evaluate('receiptReads')==before['receiptReads']+2
 assert page.evaluate('fixture.resourceHubAlphaV1')==old and page.evaluate('fixture.resourceHubAlphaV1Pending===null')
 print('PASS an operation ID changed by scrolling blocks staging after both original receipt reads')
 page.evaluate('window.badReceipt=true')
 assert '搜索回执与当前结果文档不匹配' in collect('receipt-mismatch','collectFormalSearch')
 assert page.evaluate('fixture.resourceHubAlphaV1')==old
 assert page.evaluate('fixture.resourceHubAlphaV1Pending===null')
 print('PASS mismatched business receipt blocks formal collection before staging')
 b.close()
print('TOTAL '+('49/49' if post else '43/43')+' PASS; actual offline Chromium, simulated navigation and Chrome APIs')
