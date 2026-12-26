from pathlib import Path
from io import BytesIO
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
def png(w,h):
    image=Image.new('RGB',(w,h),'#ebd9b2');d=ImageDraw.Draw(image);d.rectangle((w//4,h//4,w//2,h*3//4),fill='#233956');out=BytesIO();image.save(out,format='PNG');return out.getvalue()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=browser.new_page()
    def route(r):
        u=r.request.url
        if u.endswith('/p.png'):body=png(40,30);mime='image/png'
        elif u.endswith('/full.png'):body=png(80,60);mime='image/png'
        elif u.endswith('/wrong.png'):body=png(40,30);mime='image/webp'
        else:body=b'not an image';mime='image/png'
        r.fulfill(status=200,headers={'content-type':mime,'access-control-allow-origin':'*'},body=body)
    page.route('https://cdn.example/**',route);page.set_content('<body></body>')
    for f in ['gallery-quality.js','gallery-hd-rules.js','gallery-pixels-v3.js','visual-score.js','gallery-hd-background.js']:page.add_script_tag(content=(root/f).read_text())
    got=page.evaluate('''async()=>{const a=await JingSouHDBackground.descriptor('https://cdn.example/p.png'),b=await JingSouHDBackground.descriptor('https://cdn.example/full.png');return {a:[a.width,a.height],b:[b.width,b.height],result:JingSouHDRules.comparePreview(a,b,JingSouVisualScore.similarity)}}''')
    assert got['a']==[40,30] and got['b']==[80,60] and got['result']['status']=='SIMILAR_CANDIDATE',got
    print('PASS actual PNG fetch, bounded preflight, OffscreenCanvas and feature comparison')
    assert page.evaluate("async()=>{try{await JingSouHDBackground.descriptor('https://cdn.example/bad.png');return false}catch{return true}}")
    print('PASS malformed raster rejected before decode')
    assert page.evaluate("async()=>{try{await JingSouHDBackground.descriptor('https://cdn.example/wrong.png');return false}catch(e){return String(e).includes('MIME_SIGNATURE_MISMATCH')}}")
    print('PASS mismatched Content-Type and actual raster signature rejected before decode')
    src=(root/'gallery.js').read_text();page.add_script_tag(content=src[src.index('function showLocalHdBatch('):src.index('let feedbackDraft=null;')])
    page.evaluate('''()=>{window.localHdBusy=window.pixelBusy=window.highResolutionVerificationRunning=window.highResolutionCardVerificationRunning=window.visualAnalysisInProgress=false;window.imageOrigin=u=>new URL(u).origin+'/*';window.confirm=()=>true;window.state={taskId:'T',taskCreatedAt:1,running:false,images:[1,2].map(i=>({resultId:'r'+i,engineId:'e',url:'https://cdn.example/p.png',originalUrl:'https://cdn.example/full.png',sourcePage:'https://site.example/'+i}))};window.sent=[];window.grants=[];window.chrome={permissions:{request:async x=>{grants.push(x);return true}},runtime:{sendMessage:async x=>{sent.push(x);return {ok:true,job:{status:'active',complete:0,failed:0,changed:0,pending:2}}}}};showLocalHdBatch(state.images);}''')
    page.get_by_role('button',name='后台续核本页（关闭后继续）').click();page.wait_for_function('!localHdBusy&&sent.length===1')
    assert page.evaluate("sent[0].type==='hdBackgroundStart'&&sent[0].rows.length===2&&sent[0].rows.every(r=>r.urls.length===1)&&grants.length===1")
    assert page.get_by_role('button',name='提交本页已比对候选下载').is_disabled()
    print('PASS explicit UI enqueue with fixed scope and no download permission')
    page.get_by_role('button',name='查看后台核验进度').click();page.wait_for_function('sent.length===2');page.get_by_role('button',name='停止后台核验').click();page.wait_for_function('sent.length===3')
    assert page.evaluate("sent.map(x=>x.type).join(',')==='hdBackgroundStart,hdBackgroundStatus,hdBackgroundStop'")
    print('PASS status and stop use separate background messages')
    page.evaluate('confirm=()=>false');page.get_by_role('button',name='后台续核本页（关闭后继续）').click();page.wait_for_function('!localHdBusy');assert page.evaluate('sent.length===3&&grants.length===1')
    print('PASS declined background action does not request permissions or start job')
    browser.close();print('TOTAL 5 PASS; Chromium offline route fixtures, not native extension worker')
