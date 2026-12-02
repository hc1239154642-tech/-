from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--no-sandbox'])
 context=browser.new_context()
 page=context.new_page()
 context.route('http://localhost:8765/**',lambda r:r.fulfill(status=200,content_type='text/html',body='<!doctype html><html><body>IndexedDB restart fixture</body></html>'))
 page.goto('http://localhost:8765/')
 page.add_script_tag(path=str(ROOT/'task-db.js'))
 task={
  'taskId':'11111111-1111-4111-8111-111111111111','createdAt':100,'updatedAt':200,
  'status':'running','sourceImage':'data:image/png;base64,AA==','query':'red house',
  'results':[
   {'status':'done','images':[{'url':'https://cdn.example/confirmed.jpg','title':'confirmed'}],
    'engineStatuses':{'engine-a':{'status':'done','count':1}}},
   {'status':'searching','attempt':'attempt-2','images':[{'url':'https://cdn.example/uncertain.jpg'}],
    'engineStatuses':{'engine-b':{'status':'searching'}}}
  ]
 }
 page.evaluate("async task=>await JingsouTaskDB.put(task)",task)
 first=page.evaluate("async()=>await JingsouTaskDB.get('11111111-1111-4111-8111-111111111111')")
 assert first['status']=='running' and first['results'][0]['images'][0]['title']=='confirmed'
 page.reload()
 page.add_script_tag(path=str(ROOT/'task-db.js'))
 rows=page.evaluate("async()=>await JingsouTaskDB.list()")
 assert len(rows)==1 and rows[0]['taskId']==task['taskId']
 assert rows[0]['sourceImage']=='data:image/png;base64,AA=='
 assert rows[0]['results'][0]['status']=='done' and rows[0]['results'][0]['images'][0]['url']=='https://cdn.example/confirmed.jpg'
 assert rows[0]['results'][1]['status']=='searching' and rows[0]['results'][1]['attempt']=='attempt-2'
 second=context.new_page()
 second.goto('http://localhost:8765/')
 second.add_script_tag(path=str(ROOT/'task-db.js'))
 rows2=second.evaluate("async()=>await JingsouTaskDB.list()")
 assert len(rows2)==1 and rows2[0]['taskId']==task['taskId']
 deleted=page.evaluate("async()=>{await JingsouTaskDB.delete('11111111-1111-4111-8111-111111111111');return await JingsouTaskDB.list()}")
 assert deleted==[]
 browser.close()
print('PASS IndexedDB task, source image and per-input checkpoints survive reload and a second tab')
