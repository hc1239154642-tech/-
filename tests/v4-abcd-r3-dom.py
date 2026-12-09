from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
import re,json,base64,io
root=Path(__file__).resolve().parents[1];s=(root/'gallery.js').read_text();n=0
def ck(ok,label):
 global n
 assert ok,label
 n+=1;print('PASS',n,label,flush=True)
def markup(name):return re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',(root/name).read_text(),flags=re.S|re.I)
def extract(a,b):return s[s.index(a):s.index(b,s.index(a))]
def png(w,h,different=False):
 im=Image.new('RGB',(w,h),'#293d50' if not different else '#ffffff');d=ImageDraw.Draw(im)
 if not different:d.rectangle((0,0,w//2,h//2),fill='#c19155');d.rectangle((w//2,h//2,w-1,h-1),fill='#4c6535')
 else:d.rectangle((0,0,w//2,h),fill='#ff0000')
 b=io.BytesIO();im.save(b,format='PNG');return base64.b64encode(b.getvalue()).decode()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(5000);page.route('**/*',lambda r:r.abort());page.set_content(markup('resource/hub.html'));errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.evaluate('''()=>{window.fixture={resourceHubAlphaV1:{tree:[{title:'A',url:'https://example.org/'}],rules:{0:'https://example.org/search?q={query}&page=1'},collectRules:{}}};window.writes=0;window.confirm=()=>true;Object.defineProperty(navigator,'locks',{value:{request:async(k,f)=>f()},configurable:true});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{writes++;Object.assign(fixture,structuredClone(o))}}},permissions:{request:async()=>true}}}''')
 for f in ['bookmark-import.js','resource/core.js','resource/collector.js','resource/catalog.js','research/history-store.js','resource/history-outbox.js','resource/adaptive.js','search-continuation.js','resource/hub.js']:page.add_script_tag(content=(root/f).read_text())
 page.wait_for_function('loaded===true&&!busy');page.click('#all');page.fill('#keyword','book');page.evaluate('''()=>{const r={card:'article.donor',title:'h3',link:'a',cover:'img',pagination:{param:'page',pages:2}};fixture[ResourceAdaptive.KEY]=ResourceAdaptive.append({version:1,entries:[]},{site:'https://donor.example',rule:r,candidate:r,decision:'accepted',terms:['景观']})}''')
 page.locator('[aria-label="人工经验词条"]').fill('景观');page.get_by_role('button',name='跨站词条规则参考（仅草稿）').click();page.wait_for_function("!busy && document.body.innerText.includes('https://donor.example')")
 ck(page.get_by_role('button',name='引用选择器为草稿（不含分页）').count()==1,'A donor rule visible in actual resource hub')
 page.locator('#collectRules input[placeholder=card]').fill('keep');ck(page.get_by_role('button',name='引用选择器为草稿（不含分页）').count()==0 and page.locator('#collectRules input[placeholder=card]').input_value()=='keep','A stale draft edit clears candidate')
 page.get_by_role('button',name='跨站词条规则参考（仅草稿）').click();page.get_by_role('button',name='引用选择器为草稿（不含分页）').click();ck(page.locator('#collectRules input[placeholder=card]').input_value()=='article.donor' and page.locator('[aria-label="分页参数"]').input_value()=='' and page.locator('[aria-label="最多采集页数"]').input_value()=='1','A portable selectors imported; no foreign navigation')
 ck(page.evaluate('writes===0&&Object.keys(fixture.resourceHubAlphaV1.collectRules).length===0'),'A no storage writes');ck(not errors,'A no DOM errors');page.close()
 g=b.new_page();g.set_default_timeout(6000);g.route('**/*',lambda r:r.abort());g.set_content(markup('gallery.html'));errors=[];g.on('pageerror',lambda e:errors.append(str(e)))
 for f in ['gallery-hd-rules.js','gallery-quality.js','gallery-pixels-v3.js','visual-score.js']:g.add_script_tag(content=(root/f).read_text())
 g.add_script_tag(content='''const $=s=>document.querySelector(s);let localHdBusy=false,localHdCache=null,pixelBusy=false,highResolutionVerificationRunning=false,highResolutionCardVerificationRunning=false,visualAnalysisInProgress=false;const state={taskId:'T',running:false,images:[],selected:new Set()};const resultSelectionId=x=>x.resultId;const getImageSourcePage=x=>x.sourcePage||"";let requests=0,fetches=0,grant=true,block=false;window.chrome={permissions:{request:async()=>{requests++;return grant}}};window.fetch=async u=>{fetches++;if(block&&fetches>1)await new Promise(r=>setTimeout(r,300));const x=u.includes('/236x/')?fixture.preview:u.endsWith('.png')?fixture.different:fixture.large;return new Response(Uint8Array.from(atob(x),c=>c.charCodeAt(0)),{headers:{'content-type':'image/png'}})};'''+extract('function imageOrigin(','function invalidatePixelEvidence(')+extract('function isImageHttpUrl(','let feedbackDraft=null;'))
 g.evaluate('(x)=>window.fixture=x',{'preview':png(400,300),'large':png(800,600),'different':png(800,600,True)})
 image={'resultId':'1','url':'https://i.pinimg.com/236x/ab/cd/ef/abcdefabcdefabcdefabcdefabcdefab.jpg'}
 g.evaluate('(x)=>{state.images=[x];showLocalHdRules(x)}',image);ck(g.evaluate('requests===0&&fetches===0'),'B opening candidate dialog is local only');g.get_by_role('button',name='比较本图全部高清候选').click();g.wait_for_function('!localHdBusy&&document.querySelector("#localHdDialog [role=status]").textContent.includes("已完成 4")');text=g.locator('#localHdDialog [role=status]').inner_text();ck('较大且近似（非原图认证）' in text and '可能不同或裁切' in text,'B real PNG decode: scaled match vs different sample');ck(g.evaluate('requests===1&&fetches===5'),'B one permission call and exactly one reference plus four candidates');
 g.evaluate('grant=false');g.get_by_role('button',name='比较本图全部高清候选').click();g.wait_for_function('!localHdBusy&&document.querySelector("#localHdDialog [role=status]").textContent.includes("未授权")');ck(g.evaluate('fetches===5'),'B denied permission no image requests');g.evaluate('grant=true;fetches=0;block=true');g.get_by_role('button',name='比较本图全部高清候选').click();g.wait_for_function('fetches===2');g.get_by_role('button',name='停止比较').click();g.wait_for_function('!localHdBusy');ck(g.evaluate('fetches===2') and '未处理 4' in g.locator('#localHdDialog [role=status]').inner_text(),'C stop after inflight request, no next probe, no false completed count');g.evaluate('block=false;state.running=true;fetches=0');g.get_by_role('button',name='比较本图全部高清候选').click();ck(g.evaluate('fetches===0&&!localHdBusy'),'C running search takes priority');ck(not errors,'B/C no DOM errors');b.close()
print('TOTAL',n,'PASS; actual local Chromium UI with generated image bytes and mocked permissions/network; no native providers')
