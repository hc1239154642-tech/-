from pathlib import Path
from playwright.sync_api import sync_playwright
import re
root=Path(__file__).resolve().parents[1];n=0
def ck(ok,label):
 global n
 assert ok,label
 n+=1;print('PASS',n,label,flush=True)
def markup(name):return re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',(root/name).read_text(),flags=re.S|re.I)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.route('**/*',lambda r:r.abort());page.set_content(markup('resource/hub.html'))
 page.evaluate('''()=>{window.fixture={};window.writes=0;window.confirm=()=>true;Object.defineProperty(navigator,'locks',{value:{request:async(k,f)=>f()},configurable:true});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{writes++;Object.assign(fixture,structuredClone(o))}}},permissions:{request:async()=>true}}}''')
 for f in ['bookmark-import.js','resource/core.js','resource/collector.js','resource/catalog.js','research/history-store.js','resource/history-outbox.js','resource/adaptive.js','resource/hub.js']:page.add_script_tag(content=(root/f).read_text())
 page.wait_for_function('loaded===true&&!busy',timeout=5000)
 page.locator('#file').set_input_files({'name':'test.html','mimeType':'text/html','buffer':b'<a href="https://example.org/">A</a>'});page.wait_for_function("!busy && document.querySelector('#file').value === ''");page.click('#all')
 page.evaluate('''()=>{const r={card:'article.a',title:'h2',link:'a',cover:'img'};fixture.resourceAdaptiveV1=ResourceAdaptive.append({version:1,entries:[]},{site:'https://example.org',candidate:r,rule:r,decision:'accepted',terms:['景观']});window.oldWrites=writes;}''')
 page.locator('input[aria-label="人工经验词条"]').fill('景观');page.get_by_role('button',name='按词条调回本站规则草稿').click();page.get_by_role('button',name='填入草稿（不保存）').click()
 ck(page.locator('#collectRules input[placeholder=card]').input_value()=='article.a','A actual same-site term recall fills draft');ck(page.evaluate('writes===oldWrites && !Object.keys(fixture.resourceHubAlphaV1.collectRules).length'),'A no permanent rule write')
 page.locator('input[aria-label="人工经验词条"]').fill('不存在');page.get_by_role('button',name='按词条调回本站规则草稿').click();page.wait_for_function("document.querySelector('.rule-preview').textContent.includes('无匹配')");ck(page.get_by_role('button',name='填入草稿（不保存）').count()==0,'A unmatched term no foreign rule')
 g=b.new_page();g.on('pageerror',lambda e:print('PAGEERROR',e,flush=True));g.route('**/*',lambda r:r.abort());g.set_content(markup('gallery.html'))
 for f in ['gallery-hd-rules.js','gallery-quality.js','gallery-render-budget.js','gallery-grid-reconcile.js']:g.add_script_tag(content=(root/f).read_text())
 s=(root/'gallery.js').read_text();hd=s[s.index('function isImageHttpUrl('):s.index('let feedbackDraft=null;')]
 g.add_script_tag(content='''const $=s=>document.querySelector(s);let localHdBusy=false,localHdCache=null,pixelBusy=false,highResolutionVerificationRunning=false,highResolutionCardVerificationRunning=false,visualAnalysisInProgress=false;const state={running:false,images:[],selected:new Set()};const resultSelectionId=x=>x.resultId;const getImageSourcePage=x=>x.sourcePage||"";let requests=0,reads=0;window.chrome={permissions:{request:async()=>{requests++;return true}}};const imageOrigin=()=>"https://i.pinimg.com/*";const pixelDescriptor=async(url,callback,hd)=>{if(!hd)throw Error('not HD');reads++;return callback({width:3000,height:2000})};'''+hd)
 g.evaluate("state.images=[{url:'https://i.pinimg.com/236x/ab/cd/ef/abcdefabcdefabcdefabcdefabcdefab.jpg'}];showLocalHdRules(state.images[0])")
 ck(g.locator('#localHdDialog a').count()==4 and g.evaluate('requests===0&&reads===0'),'B real candidate dialog does not initiate network')
 g.get_by_role('button',name='读取实际尺寸').first.click();g.wait_for_function("document.querySelector('#localHdDialog').textContent.includes('3000 × 2000')");ck(g.evaluate('requests===1&&reads===1'),'B explicit probe permission and measured mock dimensions')
 g.get_by_role('button',name='读取实际尺寸').first.click();g.wait_for_function("document.querySelector('#localHdDialog').textContent.includes('缓存')");ck(g.evaluate('requests===2&&reads===1'),'B cache hit rechecks permission but no second image read')
 g.get_by_role('button',name='关闭',exact=True).click();g.evaluate("showLocalHdRules({url:'https://example.org/unknown.jpg'})");ck(g.locator('#localHdDialog a').count()==1 and '未找到新的大图地址' in g.locator('#localHdDialog').inner_text(),'B unsupported URL displays only existing unverified link');g.get_by_role('button',name='关闭',exact=True).click()
 # Actual toolbar binding and single-card action from gallery.js; no external MaxURL call.
 ck(g.locator('#searchMaxUrl').count()==0 and g.locator('#localHdRules').count()==1,'B single toolbar entry at original location')
 binding=next(line.strip() for line in s.splitlines() if 'bindGalleryScope("localHdRules"' in line)
 card_binding=next(line.strip() for line in s.splitlines() if 'bottomLeft.append(createImageAction("找大图"' in line)
 action=s[s.index('function createImageAction('):s.index('async function copyImageLink(')]
 g.add_script_tag(content="window.alerts=[];window.alert=x=>alerts.push(x);"+s[s.index("function galleryActionImages("):s.index("async function init()")]+binding+action+"window.fixtureImage={resultId:'one',url:'https://i.pinimg.com/236x/ab/cd/ef/abcdefabcdefabcdefabcdefabcdefab.jpg'};const bottomLeft=document.createElement('div');const image=fixtureImage;"+card_binding+"document.body.append(bottomLeft);state.images=[fixtureImage];")
 g.locator('#localHdRules').click();ck(g.evaluate('document.querySelector("#summary").textContent.includes("请先选中")') and g.locator('#localHdDialog').count()==0,'B zero selection prompts without navigating')
 g.evaluate("state.selected=new Set(['one']);");g.locator('#localHdRules').click();ck(g.locator('#localHdDialog a').count()==4,'B selected toolbar opens local rules');g.get_by_role('button',name='关闭',exact=True).click()
 g.evaluate("state.selected.clear();");g.get_by_role('button',name='使用本地规则查找当前图片的大图候选').click();ck(g.locator('#localHdDialog a').count()==4,'B card action opens same local dialog without selection');g.get_by_role('button',name='关闭',exact=True).click()
 g.evaluate("showLocalHdRules({url:'data:image/png;base64,AA==',sourcePage:'https://example.org/page'})");ck(g.locator('#localHdDialog a').count()==1 and g.locator('#localHdDialog a').get_attribute('href')=='https://example.org/page' and g.locator('#localHdDialog button').count()==1,'B source-only fallback explicit link, no probe');g.get_by_role('button',name='关闭',exact=True).click()
 g.evaluate("showLocalHdRules({url:'https://127.0.0.1/test.jpg'})");ck(g.locator('#localHdDialog a').count()==0,'B private host fallback excluded');g.get_by_role('button',name='关闭',exact=True).click()
 ck('qsniyg.github.io/maxurl' not in s and 'searchImageMaxUrl' not in s and g.evaluate('requests===2&&reads===1'),'B no external query call or extra automatic network probe')
 # Real production reconciliation + page-slice render block, synthetic cards.
 start=s.index('  const budget=JingSouRenderBudget.page');end=s.index('  $("#emptyState").hidden',start)
 g.add_script_tag(content='''let budgetEnabled=true,budgetPage=0,virtualEnabled=false,virtualStamp="";state.visible=Array.from({length:10000},(_,i)=>({resultId:String(i),url:'https://example.org/'+i}));state.selected=new Set(['0','120','9999']);function makeCard(x){const d=document.createElement('div');d.className='item';const c=document.createElement('input');c.type='checkbox';d.append(c);return d;}function budgetRender(){'''+s[start:end]+''' }''')
 g.evaluate('budgetRender()');ck(g.locator('#grid .item').count()==120 and g.evaluate('state.visible.length===10000&&state.selected.size===3'),'C 10k synthetic items 120 actual DOM cards, full selection retained')
 g.evaluate('budgetPage=1;budgetRender()');ck(g.locator('#grid .item').count()==120 and g.locator('#grid input').first.is_checked(),'C next page selection readback')
 g.evaluate('budgetPage=83;budgetRender()');ck(g.locator('#grid .item').count()==40 and g.locator('#grid input').last.is_checked(),'C final partial page selection readback')
 g.evaluate('state.visible=state.visible.slice(0,5);budgetRender()');ck(g.locator('#grid .item').count()==5 and g.evaluate('budgetPage===0&&state.selected.size===3'),'C shrinking filters clamps page preserves selection')
 g.evaluate('budgetEnabled=false;state.visible=Array.from({length:200},(_,i)=>({resultId:String(i),url:"https://example.org/"+i}));budgetRender()');ck(g.locator('#grid .item').count()==200,'C original unpaged mode retained')

 # Actual HD decode with synthetic local image bytes, no network.
 q=b.new_page();q.route('**/*',lambda r:r.abort());q.set_content('<html></html>')
 for f in ['gallery-hd-rules.js','gallery-pixels-v3.js']:q.add_script_tag(content=(root/f).read_text())
 code=s[s.index('async function pixelDescriptor('):s.index('function invalidatePixelEvidence(images=null)',s.index('async function pixelDescriptor('))]
 q.add_script_tag(content="const imageOrigin=()=>true;"+code)
 res=q.evaluate("""async()=>{const canvas=document.createElement('canvas');canvas.width=3000;canvas.height=2000;const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));window.fetch=async()=>new Response(blob,{headers:{'content-type':'image/png'}});const hd=await pixelDescriptor('https://i.pinimg.com/test',b=>[b.width,b.height],true);let oldRejected=false;try{await pixelDescriptor('https://i.pinimg.com/test',b=>[b.width,b.height]);}catch(e){oldRejected=e.message==='UNSUPPORTED_OR_OVERSIZE_RASTER';}return {hd,oldRejected}}""")
 ck(res=={'hd':[3000,2000],'oldRejected':True},'B real synthetic 6MP bitmap decoded; old 4MP limit preserved')
 b.close();print('TOTAL',n,'PASS (offline Chromium, mocked extension APIs; synthetic real bitmap decode)')
