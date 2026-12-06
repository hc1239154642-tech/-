from playwright.sync_api import sync_playwright
from pathlib import Path
import re,json
root=Path(__file__).resolve().parents[1]/'resource'
html=re.sub(r'<script[^>]*></script>|<link[^>]*>','',(root/'hub.html').read_text());K='resourceHubAlphaV1';P=K+'Pending';B=K+'Backup'
saved={'tree':[{'title':'A','url':'https://a.example/'},{'title':'B','url':'https://b.example/'}],'rules':{'0':'https://a.example/?q={query}','1':'https://b.example/?q={query}'},'collectRules':{i:{'card':'.card','title':'h2','link':'a'} for i in ['0','1']},'collection':{'query':'old','requested':1,'batches':[{'siteId':'0','site':'A','items':[{'title':'Old','url':'https://a.example/old'}]}],'errors':[],'createdAt':'2026-01-01T00:00:00Z'}}
n=0
def ck(x):
 global n
 assert x;n+=1
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=None
 def load(storage,invalid=False):
  global page
  if page:page.close()
  page=b.new_page();page.set_content(html)
  page.evaluate('''s=>{window.fixture=structuredClone(s);window.calls=[];window.requests=[];window.failAt=0;window.failCommit=false;window.badReadback=false;window.approve=true;window.reorder=false;window.confirm=()=>approve;const K='resourceHubAlphaV1',P=K+'Pending';const reverse=v=>v&&typeof v==='object'?(Array.isArray(v)?v.map(reverse):Object.fromEntries(Object.keys(v).reverse().map(k=>[k,reverse(v[k])]))):v;Object.defineProperty(navigator,'locks',{value:{request:async(k,a,b)=>typeof a==='function'?a():b({name:k})}});if(!crypto.randomUUID){let seq=0;Object.defineProperty(crypto,'randomUUID',{value:()=>`fixture-${++seq}`})}window.chrome={storage:{local:{get:async k=>({[k]:reorder?reverse(structuredClone(fixture[k])):structuredClone(fixture[k])}),set:async o=>{if(failAt&&o[P]?.completed?.length===failAt)throw Error('checkpoint disk full');if(failCommit&&o[K])throw Error('final disk full');Object.assign(fixture,structuredClone(o));if(badReadback&&o[P])fixture[P]={...fixture[P],query:'different'};}}},permissions:{request:async o=>{requests.push(o);return true;}},tabs:{query:async()=>['a','b'].map((x,i)=>({id:i+1,url:'https://'+x+'.example/?q=book',status:'complete'})),get:async id=>({url:'https://'+(id===1?'a':'b')+'.example/?q=book',status:'complete'})},scripting:{executeScript:async o=>{const id=o.target.tabId,documentId='doc-'+id;if(!o.args?.length)return [{frameId:0,documentId,result:'https://'+(id===1?'a':'b')+'.example/?q=book'}];calls.push(id);return [{frameId:0,documentId,result:[{title:'Book '+id,url:'https://'+(id===1?'a':'b')+'.example/item'}]}]}}};}''',storage)
  for f in ['core.js','collector.js','catalog.js','../research/history-store.js','history-outbox.js','../network-admission.js','hub.js']:page.add_script_tag(content=(root/f).read_text())
  if invalid:page.wait_for_function("document.querySelector('#status').textContent.includes('已禁止写入')")
  else:page.wait_for_selector('#tree input')
 def run():page.click('#all');page.fill('#keyword','book');page.click('#collect')
 def wait(s):page.wait_for_function('(s)=>document.querySelector("#status").textContent.includes(s)',arg=s)
 load({K:saved});page.evaluate('failAt=2');run();wait('checkpoint disk full');interrupted=page.evaluate('fixture')
 ck(interrupted[K]==saved);ck(len(interrupted[P]['completed'])==1);ck(interrupted[P]['completed'][0]['id']=='0');ck(page.evaluate('calls')==[1,2]);ck(page.locator('#resources article strong').all_text_contents()==['Old'])
 # While checkpoint exists, library edits cannot silently overwrite it.
 page.fill('#rules input','https://a.example/?q=new{query}') if page.locator('#rules input').count()==1 else page.locator('#rules input').first.fill('https://a.example/?q=new{query}')
 page.locator('#rules input').first.press('Tab');wait('存在未完成');ck(page.evaluate('fixture')==interrupted)
 load(interrupted);page.evaluate('reorder=true');ck('1/2' in page.locator('#pendingContext').inner_text());page.click('#resumeTask');wait('已保存本次结果');done=page.evaluate('fixture');ck(page.evaluate('calls')==[2]);ck(done[P] is None);ck(done[B]==saved);ck(len(done[K]['collection']['batches'])==2);ck(page.locator('#keyword').input_value()=='book');ck(page.locator('#resources article strong').all_text_contents()==['Book 1','Book 2'])
 # A fully staged task can commit after reopening without fetching anything again.
 load({K:saved});page.evaluate('failCommit=true');run();wait('final disk full');staged=page.evaluate('fixture');ck(staged[K]==saved);ck(len(staged[P]['completed'])==2)
 load(staged);page.click('#resumeTask');wait('已保存本次结果');ck(page.evaluate('calls')==[]);ck(page.evaluate('requests')==[]);ck(page.evaluate('fixture.resourceHubAlphaV1Pending') is None)
 # Corrupt source and stale-base journal cannot be resumed, but explicit discard is safe.
 bad=json.loads(json.dumps(interrupted));bad[P]['completed'][0]['batch']['items'][0]['url']='https://evil.invalid/item';load(bad);ck(page.locator('#resumeTask').is_disabled());ck('损坏' in page.locator('#pendingContext').inner_text());page.evaluate('approve=false');page.click('#discardTask');ck(page.evaluate('fixture')==bad);page.evaluate('approve=true');page.click('#discardTask');wait('已放弃');discarded=page.evaluate('fixture');ck(discarded[K]==saved);ck(discarded[P] is None);ck(discarded[P+'Discarded']==bad[P]);
 stale=json.loads(json.dumps(interrupted));stale[P]['base']='null';load(stale);ck(page.locator('#resumeTask').is_disabled());ck('不一致' in page.locator('#pendingContext').inner_text())
 # Storage readback mismatch must NOT be described as a successful save.
 load({K:saved});page.evaluate('badReadback=true');run();wait('回读未确认');ck(page.evaluate('loaded') is False);ck(page.evaluate('snapshotKnown') is False);ck(page.evaluate('calls')==[]);ck(page.evaluate('fixture.resourceHubAlphaV1')==saved)
 # Invalid persisted library: recover from a valid portable archive, retaining the corrupt raw data and prior backup.
 corrupt={**saved,'collection':{'query':'broken'}};load({K:corrupt,B:saved},invalid=True);valid=page.evaluate('''s=>({format:'jingsou-resource-hub',version:1,data:{...s,tree:ResourceHub.normalize(s.tree)}})''',saved)
 page.locator('#importArchive').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':json.dumps(valid).encode()});wait('备份已导入');rec=page.evaluate('fixture');ck(rec[K]['collection']['query']=='old');ck(rec[K+'RecoveryBackup']=={'corrupt':corrupt,'previousBackup':saved});ck(rec[B]==corrupt);ck(page.evaluate('loaded') is True)
 # New namespaced collection captures provenance in checkpoints and after reload.
 ns='11111111-1111-4111-8111-111111111111';scoped={'tree':[{'title':'浏览器书签','sourceNamespace':ns,'children':[{'title':'A','url':'https://a.example/','browserId':'42'},{'title':'B','url':'https://b.example/','browserId':'43'}]}],'rules':{'0.0':'https://a.example/?q={query}','0.1':'https://b.example/?q={query}'},'collectRules':{i:{'card':'.card','title':'h2','link':'a'} for i in ['0.0','0.1']},'collection':None}
 load({K:scoped});page.evaluate('failCommit=true');run();wait('final disk full');tagged=page.evaluate('fixture');ck(tagged[P]['completed'][0]['batch']['sourceIdentity']=={'namespace':ns,'browserId':'42','origin':'https://a.example'});ck(tagged[P]['completed'][1]['batch']['sourceIdentity']['browserId']=='43')
 # A mismatched namespace must not trigger network or commit, even with a valid same-origin URL.
 forged=json.loads(json.dumps(tagged));forged[P]['completed'][0]['batch']['sourceIdentity']['namespace']='22222222-2222-4222-8222-222222222222';load(forged);page.click('#resumeTask');wait('采集来源与书签不一致');ck(page.evaluate('calls')==[]);ck(page.evaluate('requests')==[]);ck(page.evaluate('fixture')==forged)
 load(tagged);page.click('#resumeTask');wait('已保存本次结果');ck(page.evaluate('calls')==[]);ck(page.evaluate('fixture.resourceHubAlphaV1.collection.batches[0].sourceIdentity.namespace')==ns);ck(page.evaluate('fixture.resourceHubAlphaV1Pending') is None)
 print(f'{n} durable task and recovery DOM checks PASS (mock storage/tabs, real page reloads)');b.close()
