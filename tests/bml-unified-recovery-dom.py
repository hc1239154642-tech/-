from pathlib import Path
from playwright.sync_api import sync_playwright
import re
root=Path(__file__).resolve().parents[1]
html=re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',(root/'tasks.html').read_text(),flags=re.S)
K='resourceLearnerUploadIntentsV1'; H='resourceHubAlphaV1HistoryOutboxV1'; Q='jingsouPersistentTaskQueueV1'
valid={K:[{'origin':'https://example.test','at':1700000000000,'token':'12345678-1234-4234-8234-123456789abc'}], H:{'state':'ready','snapshot':{'query':'private-search-term'}},Q:{'version':1,'entries':[]}}
n=0; failures=[]
def ck(ok,label):
 global n
 n+=1;print(('PASS' if ok else 'FAIL'),n,label,flush=True)
 if not ok:failures.append(label)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 def load(data,dbfail=False,storagefail=None):
  page=b.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.route('**/*',lambda r:r.abort());page.set_content(html)
  page.evaluate('''({data,dbfail,storagefail})=>{window.data=data;window.opens=[];window.writes=0;window.JingsouTaskDB={list:async()=>{if(dbfail)throw Error('DB unavailable');return []}};window.chrome={storage:{local:{get:async k=>{if(k===storagefail&&storagefail!==null)throw Error('storage unavailable');return k===null?structuredClone(data):{[k]:structuredClone(data[k])}},set:async()=>{writes++;throw Error('unexpected write')}}},runtime:{getURL:p=>'chrome-extension://fixture/'+p},tabs:{create:async o=>opens.push(o.url)}}}''',{'data':data,'dbfail':dbfail,'storagefail':storagefail})
  for f in ['persistent-task-queue.js','resource/collector.js','resource/adaptive.js','resource/history-outbox.js','tasks.js']:page.add_script_tag(content=(root/f).read_text())
  page.wait_for_function("document.querySelector('#recoveryStatus').textContent.includes('仅导航')");page.wait_for_timeout(50);return page,errors
 page,errors=load(valid,True);grid=page.locator('#recoveryGrid');ck('批量任务库不可读取' in page.locator('#summary').inner_text(),'batch DB failure visible');ck(not errors,'no uncaught exception');ck(page.locator('#cleanTasks').is_disabled(),'cleanup disabled without batch database');ck('上传待核对' in grid.inner_text() and 'https://example.test' in grid.inner_text(),'pending upload visible');ck('历史归档待核对' in grid.inner_text(),'history outbox presence visible');ck('未核验' in grid.inner_text(),'history presence is not certification');ck('private-search-term' not in grid.inner_text() and '12345678' not in grid.inner_text(),'no private payload or token exposed');ck(page.evaluate('writes===0&&opens.length===0'),'read only; no automatic navigation');
 if grid.get_by_role('button',name='打开原工作台').count()==2:
  grid.get_by_role('button',name='打开原工作台').first.click();grid.get_by_role('button',name='打开原工作台').last.click()
 ck(set(page.evaluate('opens'))=={'chrome-extension://fixture/resource/learner.html','chrome-extension://fixture/resource/hub.html'},'explicit navigation to owning workspace only');page.close()
 page,errors=load({**valid,K:[{'origin':'https://example.test/path','at':0,'token':'wrong'}]},False);ck('历史归档待核对' in page.locator('#recoveryGrid').inner_text(),'corrupt learner does not hide history');ck('未确认或损坏' in page.locator('#recoveryStatus').inner_text(),'corrupt record reported');ck(page.evaluate('writes===0'),'corrupt record never overwritten');page.close()
 page,errors=load(valid,False,H);ck('上传待核对' in page.locator('#recoveryGrid').inner_text(),'history read failure does not hide upload');ck('未确认或损坏' in page.locator('#recoveryStatus').inner_text(),'storage failure visible');page.close()
 page,errors=load({**valid,Q:{'version':1,'entries':[{'bad':True}]}});ck('未确认或损坏' in page.locator('#recoveryStatus').inner_text(),'invalid task index reported independently');ck('上传待核对' in page.locator('#recoveryGrid').inner_text(),'invalid task index does not hide authoritative record');page.click('#refreshRecovery');page.wait_for_function("!document.querySelector('#refreshRecovery').disabled");ck(page.locator('#recoveryGrid article').count()==2 and page.evaluate('writes===0&&opens.length===0'),'refresh idempotent; never writes or navigates');page.close()
 T='resourceAdaptiveWorkflowTrialV1';record={'version':1,'site':'https://example.test','digest':'a'*64,'at':1700000000000,'total':3,'completed':1,'phase':'pages','state':'running','scroll':False,'recovered':False}
 page,errors=load({**valid,T:record});grid=page.locator('#recoveryGrid');ck('行为链试运行待核对' in grid.inner_text() and '1/3 页' in grid.inner_text(),'interrupted workflow visible in task center');ck('a'*64 not in grid.inner_text() and page.evaluate('writes===0&&opens.length===0'),'trial fingerprint hidden; recovery overview read only');page.close()
 page,errors=load({**valid,T:{**record,'state':'verified','phase':'done','completed':3}});ck('行为链试运行待核对' not in page.locator('#recoveryGrid').inner_text(),'completed historical trial not a pending task');page.close()
 page,errors=load({**valid,T:{'version':9}});ck('未确认或损坏' in page.locator('#recoveryStatus').inner_text() and '上传待核对' in page.locator('#recoveryGrid').inner_text(),'damaged trial does not hide other recovery sources');page.close()
 page,errors=load({});ck('0 个可定位记录' in page.locator('#recoveryStatus').inner_text(),'empty storage not misreported');ck(not errors,'empty page no errors');page.close();b.close()
print('TOTAL',n-len(failures),'/',n,'PASS');raise SystemExit(bool(failures))
