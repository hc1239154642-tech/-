from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content((root/'research/history.html').read_text());
 for name in ['resource/catalog.js','research/history-store.js']:page.add_script_tag(content=(root/name).read_text())
 page.evaluate('''()=>{const H=ResourceHistory,C=ResourceCatalog;const make=(id,title,url)=>H.prepare(id,{query:id,requested:1,createdAt:'2026-11-25T00:00:00Z',errors:[],batches:[{siteId:'s',site:'来源',items:[{title,url,type:'book'}]}]},C).task;const tasks=[make('task-a','Design','https://example.org/a'),make('task-b','Other','https://example.org/b')];const ann=new Map();H.open=async()=>({close(){}});H.list=async()=>structuredClone(tasks);H.annotations=async()=>structuredClone([...ann.values()]);H.recoverRead=async(...args)=>({data:await H.auditedRead(...args),added:0,completed:0});H.auditedRead=async()=>{if(window.failAudit)throw Error("注入审计失败");return H.audit(structuredClone(tasks),tasks.flatMap(t=>H.prepare(t.id,t.snapshot,C).items),structuredClone([...ann.values()]),C)};H.restoreEmpty=async(db,raw,c)=>{const data=H.backup(raw,c);if(tasks.length||ann.size)throw Error("History restore requires an empty database");tasks.push(...data.tasks);for(const a of data.annotations)ann.set(a.key,a)};window.clearFixture=()=>{tasks.length=0;ann.clear()};H.annotate=async(db,key,raw,expected)=>{if(window.failWrite)throw Error('注入写入失败');const a={...H.annotation(key,raw),revision:(expected?.revision??0)+1};ann.set(key,a);return structuredClone(a)};H.append=async(db,id,raw,c)=>{if(tasks.some(t=>t.id===id))throw Error('重复任务');tasks.push(H.prepare(id,raw,c).task)};H.moveProject=async(db,plan,c)=>{if(window.failMove)throw Error('注入移动失败');const actual=H.planProjectMove([...ann.values()],plan.source,plan.destination);if(JSON.stringify(actual)!==JSON.stringify(plan))throw Error('冲突');for(const a of actual.after)ann.set(a.key,a);return {count:actual.after.length,destination:actual.destination}};window.raw=tasks[0].snapshot;window.confirm=()=>true;}''')
 page.add_script_tag(content=(root/'research/history-ui.js').read_text());page.wait_for_function("document.querySelector('#status').textContent.includes('已打开')")
 assert page.locator('#resources article').count()==2
 assert page.locator('#resources article button').first.is_enabled()
 page.get_by_role('button',name='task-a · 1 条 · task-a').click();assert page.locator('#resources article').count()==1
 page.get_by_role('button',name='全部历史任务').click();page.locator('#query').fill('Other');assert page.locator('#resources article').count()==1
 page.locator('#query').fill('');page.locator('#type').select_option('film');assert page.locator('#resources article').count()==0
 page.locator('#type').select_option('all');card=page.locator('#resources article').first;card.get_by_role('checkbox',name='收藏',exact=True).check();card.locator('input[placeholder="标签 JSON 数组"]').fill('["景观；设计"]');card.locator('input[placeholder="项目路径 JSON 数组"]').fill('["工程/一期"]');card.get_by_role('button').click();page.wait_for_function("document.querySelector('#status').textContent.includes('已保存')")
 assert page.locator('#projectsTree button[data-project-path="工程"]').inner_text()=='工程 · 1 条'
 page.locator('#projectsTree button[data-project-path="工程/一期"]').click();assert page.locator('#resources article').count()==1
 page.locator('#projectsTree').get_by_role('button',name='全部项目').click();assert page.locator('#resources article').count()==2
 page.locator('#favorite').check();assert page.locator('#resources article').count()==1
 page.locator('#project').fill('工程');assert page.locator('#resources article').count()==1
 page.locator('#tag').fill('不存在');assert page.locator('#resources article').count()==0
 page.locator('#tag').fill('景观；设计');assert page.locator('#resources article').count()==1
 page.evaluate('window.failWrite=true');page.locator('#resources article').get_by_role('checkbox',name='收藏',exact=True).uncheck();page.locator('#resources article').get_by_role('button').click();page.wait_for_function("document.querySelector('#status').textContent.includes('注入写入失败')");assert page.locator('#resources article').get_by_role('checkbox',name='收藏',exact=True).is_checked()
 page.evaluate('window.failWrite=false');page.locator('#reload').click();page.wait_for_function("document.querySelector('#status').textContent==='已刷新'");assert page.locator('#resources article').get_by_role('checkbox',name='收藏',exact=True).is_checked()
 page.locator('#favorite').uncheck();page.locator('#tag').fill('');page.locator('#project').fill('');page.locator('#taskId').fill('task-c');import json
 page.locator('#snapshot').set_input_files({'name':'snapshot.json','mimeType':'application/json','buffer':json.dumps(page.evaluate('raw')).encode()});page.wait_for_function("document.querySelector('#status').textContent==='历史任务已追加'");assert page.get_by_role('button',name='task-a · 1 条 · task-c').count()==1
 assert page.locator('#resources article').count()==2
 with page.expect_download() as download:
  page.locator('#backup').click()
 backup=json.loads(Path(download.value.path()).read_text());assert backup['format']=='jingsou-history' and len(backup['tasks'])==3
 assert len(backup['annotations'])==1 and backup['annotations'][0]['favorite'] is True
 page.locator('#restore').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':json.dumps(backup).encode()});page.wait_for_function("document.querySelector('#status').textContent.includes('empty database')");assert page.locator('#restore').is_disabled()
 page.locator('#reload').click();page.wait_for_function("document.querySelector('#status').textContent==='已刷新'");assert page.locator('#resources article').count()==2
 page.evaluate('window.clearFixture()');page.locator('#reload').click();page.wait_for_function("document.querySelector('#status').textContent==='已刷新'");assert page.locator('#resources article').count()==0
 page.locator('#restore').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':json.dumps(backup).encode()});page.wait_for_function("document.querySelector('#status').textContent==='历史备份已恢复'");assert page.locator('#resources article').count()==2
 page.evaluate('window.failAudit=true');page.locator('#reload').click();page.wait_for_function("document.querySelector('#status').textContent.includes('注入审计失败')");assert page.locator('#backup').is_disabled() and page.locator('#resources article button').first.is_disabled()
 page.evaluate('window.failAudit=false');page.locator('#reload').click();page.wait_for_function("document.querySelector('#status').textContent==='已刷新'");assert page.locator('#backup').is_enabled()
 # Actual UI click path with mock transaction adapter; native transaction is separate.
 page.locator('#projectsTree button[data-project-path="工程"]').click();assert page.locator('#moveProject').is_enabled()
 page.locator('#projectDestination').fill('工程/子项');page.locator('#moveProject').click();assert '预览失败' in page.locator('#status').inner_text()
 page.locator('#projectDestination').fill('新工程');page.evaluate('window.confirm=()=>false');page.locator('#moveProject').click();assert page.locator('#projectsTree button[data-project-path="工程"]').count()==1
 page.evaluate('window.confirm=()=>true;window.failMove=true');page.locator('#moveProject').click();page.wait_for_function("document.querySelector('#status').textContent.includes('注入移动失败')");assert page.locator('#moveProject').is_disabled()
 page.evaluate('window.failMove=false');page.locator('#reload').click();page.wait_for_function("document.querySelector('#status').textContent==='已刷新'");page.locator('#moveProject').click();page.wait_for_function("document.querySelector('#status').textContent==='项目分类已移动'");assert page.locator('#projectsTree button[data-project-path="新工程/一期"]').count()==1 and page.locator('#projectsTree button[data-project-path="工程"]').count()==0
 assert page.locator('#project').input_value()=='新工程' and page.locator('#resources article').count()==1
 page.evaluate('''()=>{const H=ResourceHistory;H.batchAnnotations=async(db,entries,patch,C)=>{if(window.failBatch)throw Error('注入批量失败');window.batchSeen={entries,patch};return {count:entries.length}}}''')
 page.locator('#projectsTree').get_by_role('button',name='全部项目').click();page.locator('#selectPage').click();assert page.locator('#selectionCount').inner_text()=='已选 2 条'
 page.locator('#query').fill('Other');assert page.locator('#selectionCount').inner_text()=='已选 0 条'
 page.locator('#query').fill('');page.locator('#resources .batch-pick').first.check();assert page.locator('#selectionCount').inner_text()=='已选 1 条'
 page.locator('#clearSelection').click();assert page.locator('#batchApply').is_disabled()
 page.locator('#selectPage').click();page.locator('#batchAction').select_option('addTags');page.locator('#batchApply').click();assert '请输入' in page.locator('#status').inner_text()
 page.locator('#batchValue').fill('批量标签');page.evaluate('window.confirm=()=>false');page.locator('#batchApply').click();assert page.evaluate('window.batchSeen===undefined')
 page.evaluate('window.confirm=()=>true;window.failBatch=true');page.locator('#batchApply').click();page.wait_for_function("document.querySelector('#status').textContent.includes('注入批量失败')");assert page.locator('#batchApply').is_disabled()
 page.evaluate('window.failBatch=false');page.locator('#reload').click();page.wait_for_function("document.querySelector('#status').textContent==='已刷新'");assert page.locator('#selectionCount').inner_text()=='已选 0 条'
 page.locator('#selectPage').click();page.locator('#batchApply').click();page.wait_for_function("document.querySelector('#status').textContent.includes('批量分类已保存')");assert page.evaluate('batchSeen.entries.length')==2 and page.evaluate('batchSeen.patch.addTags[0]')=='批量标签';assert page.locator('#selectionCount').inner_text()=='已选 0 条'
 print('40 history workbench DOM checks PASS (mock storage adapter, no native IndexedDB)');b.close()
