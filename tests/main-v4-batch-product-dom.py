"""Actual batch HTML/CSS/JS in offline Chromium; Chrome API and task DB fixtures only."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
BASE='https://batch-fixture.invalid/'
INIT=r"""
(() => {
 const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jT2cAAAAASUVORK5CYII=';
 window.seed=()=>({taskId:'T',createdAt:1,total:1,title:'Batch',kind:'keyword',status:'paused',
 results:[{index:0,fileName:'garden',sourceImage:'garden',status:'done',engineStatuses:{},
 images:Array.from({length:121},(_,i)=>({resultId:'r'+i,engineId:'bing',url:pixel,originalUrl:'https://images.invalid/'+i+'.png',width:1,height:1}))}]});
 window.disk=seed();window.calls=[];window.reports=[];window.listeners=[];
 window.notify=()=>listeners.forEach(fn=>fn({batchTaskSignal:{newValue:true}},'local'));
 Object.assign(window.chrome||(window.chrome={}),{
 runtime:{connect:()=>({postMessage(){}}),sendMessage:async m=>{calls.push(structuredClone(m));return {ok:true,queued:m.images?.length||0,skippedDuplicates:0};}},
 storage:{onChanged:{addListener:fn=>listeners.push(fn)},local:{get:async()=>({downloadFormat:'original'}),set:async()=>{}}},
 permissions:{request:async()=>false},
 downloads:{download:async ({url})=>{reports.push(await (await fetch(url)).text());return 1;}}
 });
})();
"""
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('JINGSOU_CHROMIUM') or None,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':900})
    page.set_default_timeout(8000)
    page.add_init_script(INIT)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    def route(r):
        name=r.request.url.split('?',1)[0].removeprefix(BASE)
        if name=='task-db.js':
            r.fulfill(content_type='application/javascript',body='window.JingsouTaskDB={get:async()=>structuredClone(window.disk)};')
        elif name in ('batch.html','batch.css','batch.js','gallery-selection.js'):
            r.fulfill(path=ROOT/name,content_type={'html':'text/html','css':'text/css','js':'application/javascript'}[name.rsplit('.',1)[1]])
        else:
            r.abort()
    page.route('**/*',route)
    page.goto(BASE+'batch.html?task=T')
    page.wait_for_function("document.querySelectorAll('.result').length===120 && typeof bindBoxSelection==='function' && listeners.length===1")
    cards=page.locator('.result')
    cards.nth(0).click()
    cards.nth(2).click(modifiers=['Shift'])
    assert page.locator('.result.selected').count()==3
    assert '已选 3 张' in page.locator('#selectedCount').inner_text()
    print('PASS actual batch Shift range selection',flush=True)
    page.locator('#selectAll').click()
    assert '未展示 1 张' in page.locator('#selectedCount').inner_text()
    page.locator('#invertSelection').click()
    assert '已选 0 张' in page.locator('#selectedCount').inner_text()
    print('PASS all-result selection discloses the hidden 121st card',flush=True)
    cards.nth(0).click()
    page.evaluate("disk.results[0].images[0].originalUrl='https://images.invalid/changed.png'")
    page.locator('#downloadSelected').click()
    page.wait_for_function("document.querySelector('#batchDownloadStatus').textContent.includes('未提交')")
    assert page.evaluate('calls.length')==0
    page.evaluate('notify()')
    page.wait_for_function("document.querySelector('#selectedCount').textContent.includes('已选 0 张')")
    print('PASS changed durable record blocks download and refresh clears stale selection',flush=True)
    cards.nth(1).click()
    page.locator('#downloadSelected').click()
    page.wait_for_function("document.querySelector('#batchDownloadStatus').textContent.includes('已提交 1')")
    assert page.evaluate("calls.length===1 && calls[0].images[0].resultId==='r1'")
    assert '已选 1 张' in page.locator('#selectedCount').inner_text()
    print('PASS public download dispatch and independent selection receipt',flush=True)
    page.evaluate("""() => {disk.results[0].images=[{resultId:'bad',url:'javascript:alert(1)',originalUrl:'data:text/html;base64,AAAA',width:'<svg onload=alert(1)>',height:4}];notify()}""")
    page.wait_for_function("document.querySelectorAll('.result').length===1")
    page.locator('#exportHtml').click()
    page.wait_for_function('reports.length===1')
    report=page.evaluate('reports[0]')
    assert 'Content-Security-Policy' in report and '图片地址不可用' in report
    assert 'javascript:' not in report and 'data:text/html' not in report and '<svg onload' not in report
    print('PASS actual report export excludes executable metadata',flush=True)
    page.evaluate('disk=null;notify()')
    page.wait_for_function("document.querySelector('#summary').textContent.includes('不存在或已删除')")
    assert page.locator('.result').count()==0 and page.locator('#downloadSelected').is_disabled()
    assert not errors,errors
    print('PASS deleted task clears current page and disables download',flush=True)
    browser.close()
print('TOTAL 6 actual offline batch page checks PASS; simulated API/storage, no native provider or Windows acceptance',flush=True)
