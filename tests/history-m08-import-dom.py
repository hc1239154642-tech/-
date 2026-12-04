from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content((root/'research/history.html').read_text());
 for name in ['resource/catalog.js','research/history-store.js']:page.add_script_tag(content=(root/name).read_text())
 page.evaluate('''()=>{const H=ResourceHistory,C=ResourceCatalog;const make=(id,title,url)=>H.prepare(id,{query:id,requested:1,createdAt:'2026-11-25T00:00:00Z',errors:[],batches:[{siteId:'s',site:'来源',items:[{title,url,type:'book'}]}]},C).task;const tasks=[make('task-a','Design','https://example.org/a'),make('task-b','Other','https://example.org/b')];const ann=new Map();H.open=async()=>({close(){}});H.list=async()=>structuredClone(tasks);H.annotations=async()=>structuredClone([...ann.values()]);H.recoverRead=async(...args)=>({data:await H.auditedRead(...args),added:0,completed:0});H.auditedRead=async()=>{if(window.failAudit)throw Error("注入审计失败");return H.audit(structuredClone(tasks),tasks.flatMap(t=>H.prepare(t.id,t.snapshot,C).items),structuredClone([...ann.values()]),C)};H.restoreEmpty=async(db,raw,c)=>{const data=H.backup(raw,c);if(tasks.length||ann.size)throw Error("History restore requires an empty database");tasks.push(...data.tasks);for(const a of data.annotations)ann.set(a.key,a)};window.clearFixture=()=>{tasks.length=0;ann.clear()};H.annotate=async(db,key,raw,expected)=>{if(window.failWrite)throw Error('注入写入失败');const a={...H.annotation(key,raw),revision:(expected?.revision??0)+1};ann.set(key,a);return structuredClone(a)};H.append=async(db,id,raw,c)=>{if(tasks.some(t=>t.id===id))throw Error('重复任务');tasks.push(H.prepare(id,raw,c).task)};H.moveProject=async(db,plan,c)=>{if(window.failMove)throw Error('注入移动失败');const actual=H.planProjectMove([...ann.values()],plan.source,plan.destination);if(JSON.stringify(actual)!==JSON.stringify(plan))throw Error('冲突');for(const a of actual.after)ann.set(a.key,a);return {count:actual.after.length,destination:actual.destination}};window.raw=tasks[0].snapshot;window.confirm=()=>true;}''')
 page.add_script_tag(content=(root/'research/history-ui.js').read_text());page.wait_for_function("document.querySelector('#status').textContent.includes('已打开')")
 import json
 page.evaluate("""()=>{const original=File.prototype.text;File.prototype.text=function(){const file=this;return new Promise(resolve=>{window.releaseImport=()=>original.call(file).then(resolve)})}}""")
 page.locator('#taskId').fill('bound-id')
 page.locator('#snapshot').set_input_files({'name':'snapshot.json','mimeType':'application/json','buffer':json.dumps(page.evaluate('raw')).encode()})
 page.wait_for_function('typeof window.releaseImport === "function"')
 assert page.locator('#taskId').is_disabled()
 page.evaluate("document.querySelector('#taskId').value='changed-id';window.releaseImport()")
 page.wait_for_function("document.querySelector('#status').textContent==='历史任务已追加'")
 assert page.get_by_role('button',name='task-a · 1 条 · bound-id').count()==1
 assert page.get_by_role('button',name='task-a · 1 条 · changed-id').count()==0
 assert page.locator('#taskId').is_enabled()
 b.close();print('4/4 import identity DOM checks PASS (delayed file read, mock storage)')
