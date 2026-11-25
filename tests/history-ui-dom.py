from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content((root/'research/history.html').read_text());
 for name in ['resource/catalog.js','research/history-store.js']:page.add_script_tag(content=(root/name).read_text())
 page.evaluate('''()=>{const H=ResourceHistory,C=ResourceCatalog;const make=(id,title,url)=>H.prepare(id,{query:id,requested:1,createdAt:'2026-11-25T00:00:00Z',errors:[],batches:[{siteId:'s',site:'来源',items:[{title,url,type:'book'}]}]},C).task;const tasks=[make('task-a','Design','https://example.org/a'),make('task-b','Other','https://example.org/b')];const ann=new Map();H.open=async()=>({close(){}});H.list=async()=>structuredClone(tasks);H.annotations=async()=>structuredClone([...ann.values()]);H.annotate=async(db,key,raw,expected)=>{if(window.failWrite)throw Error('注入写入失败');const a={...H.annotation(key,raw),revision:(expected?.revision??0)+1};ann.set(key,a);return structuredClone(a)};H.append=async(db,id,raw,c)=>{if(tasks.some(t=>t.id===id))throw Error('重复任务');tasks.push(H.prepare(id,raw,c).task)};window.raw=tasks[0].snapshot;window.confirm=()=>true;}''')
 page.add_script_tag(content=(root/'research/history-ui.js').read_text());page.wait_for_function("document.querySelector('#status').textContent.includes('已打开')")
 assert page.locator('#resources article').count()==2
 page.get_by_role('button',name='task-a · 1 条 · task-a').click();assert page.locator('#resources article').count()==1
 page.get_by_role('button',name='全部历史任务').click();page.locator('#query').fill('Other');assert page.locator('#resources article').count()==1
 page.locator('#query').fill('');page.locator('#type').select_option('film');assert page.locator('#resources article').count()==0
 page.locator('#type').select_option('all');card=page.locator('#resources article').first;card.get_by_role('checkbox').check();card.locator('input[placeholder="标签 JSON 数组"]').fill('["景观；设计"]');card.locator('input[placeholder="项目路径 JSON 数组"]').fill('["工程/一期"]');card.get_by_role('button').click();page.wait_for_function("document.querySelector('#status').textContent.includes('已保存')")
 page.locator('#favorite').check();assert page.locator('#resources article').count()==1
 page.locator('#project').fill('工程');assert page.locator('#resources article').count()==1
 page.locator('#tag').fill('不存在');assert page.locator('#resources article').count()==0
 page.locator('#tag').fill('景观；设计');assert page.locator('#resources article').count()==1
 page.evaluate('window.failWrite=true');page.locator('#resources article').get_by_role('checkbox').uncheck();page.locator('#resources article').get_by_role('button').click();page.wait_for_function("document.querySelector('#status').textContent.includes('注入写入失败')");assert page.locator('#resources article').get_by_role('checkbox').is_checked()
 page.evaluate('window.failWrite=false');page.locator('#reload').click();page.wait_for_function("document.querySelector('#status').textContent==='已刷新'");assert page.locator('#resources article').get_by_role('checkbox').is_checked()
 page.locator('#favorite').uncheck();page.locator('#tag').fill('');page.locator('#project').fill('');page.locator('#taskId').fill('task-c');import json
 page.locator('#snapshot').set_input_files({'name':'snapshot.json','mimeType':'application/json','buffer':json.dumps(page.evaluate('raw')).encode()});page.wait_for_function("document.querySelector('#status').textContent==='历史任务已追加'");assert page.get_by_role('button',name='task-a · 1 条 · task-c').count()==1
 assert page.locator('#resources article').count()==2
 print('13 history workbench DOM checks PASS (mock storage adapter, no native IndexedDB)');b.close()
