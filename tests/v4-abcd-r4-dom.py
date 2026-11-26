from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
import re,json,base64,io,hashlib
root=Path(__file__).resolve().parents[1];s=(root/'gallery.js').read_text();n=0
def ck(ok,label):
 global n
 assert ok,label
 n+=1;print('PASS',n,label,flush=True)
def markup(name):return re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',(root/name).read_text(),flags=re.S|re.I)
def extract(a,b):return s[s.index(a):s.index(b,s.index(a))]
def png(w,h):
 im=Image.new('RGB',(w,h),'#293d50');d=ImageDraw.Draw(im);d.rectangle((0,0,w//2,h//2),fill='#c19155');d.rectangle((w//2,h//2,w-1,h-1),fill='#4c6535');b=io.BytesIO();im.save(b,format='PNG');return base64.b64encode(b.getvalue()).decode()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(6000);page.route('**/*',lambda r:r.abort());page.set_content(markup('resource/hub.html'));errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.evaluate('''()=>{window.fixture={resourceHubAlphaV1:{tree:[{title:'A',url:'https://a.example/'},{title:'B',url:'https://b.example/'}],rules:{0:'https://a.example/search?q={query}&page=1',1:'https://b.example/search?q={query}&page=1'},collectRules:{}}};window.writes=0;window.mode='deny';window.confirm=()=>true;window.tabs=[...['a','b'].flatMap(h=>['wood','metal'].map(q=>({url:`https://${h}.example/search?q=${q}&page=1`,status:'complete'})))].map((x,i)=>({...x,id:i+1}));Object.defineProperty(navigator,'locks',{value:{request:async(k,f)=>f()},configurable:true});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{writes++;Object.assign(fixture,structuredClone(o))}}},permissions:{request:async()=>mode!=='deny'},tabs:{query:async()=>tabs,get:async id=>tabs.find(t=>t.id===id)},scripting:{executeScript:async o=>{const t=tabs.find(t=>t.id===o.target.tabId),u=new URL(t.url);const q=u.searchParams.get('q');return [{frameId:0,documentId:mode==='nodoc'?undefined:'doc'+t.id,result:o.func.name==='extract'?Array.from({length:2},(_,i)=>({title:q+i,url:u.origin+'/'+(mode==='same'&&u.hostname==='b.example'?'same':q)+i})):t.url}]}}}}''')
 for f in ['bookmark-import.js','resource/core.js','resource/collector.js','resource/catalog.js','research/history-store.js','resource/history-outbox.js','resource/adaptive.js','search-continuation.js','resource/hub.js']:page.add_script_tag(content=(root/f).read_text())
 page.wait_for_function('loaded===true&&!busy');page.fill('#keyword','wood');page.fill('#multiRuleSecond','metal',force=True) if page.locator('#multiRuleSecond').is_visible() else page.evaluate("document.querySelector('#multiRuleSecond').value='metal'")
 pack=page.evaluate("ResourceAdaptive.multiPack(['a','b'].map(h=>({site:'https://'+h+'.example',template:'https://'+h+'.example/search?q={query}&page=1',rule:{card:'article.card',title:'h2',link:'a',cover:'img'},terms:['景观']})))")
 def deploy(mode):
  page.evaluate('(v)=>window.mode=v',mode);page.locator('#multiRuleImport').set_input_files({'name':'pack.json','mimeType':'application/json','buffer':json.dumps(pack,ensure_ascii=False).encode()});page.wait_for_function("!busy && /部署未确认|已提交并回读|规则均已存在/.test(document.querySelector('#multiRuleStatus').textContent)");return page.locator('#multiRuleStatus').text_content()
 ck('未授权' in deploy('deny') and page.evaluate('writes===0'),'A permission denial no write')
 ck('文档身份' in deploy('nodoc') and page.evaluate('writes===0'),'A missing document identity blocks deployment')
 ck('相同资源集合' in deploy('same') and page.evaluate('writes===0'),'A second site failure leaves first uncommitted')
 ck('新增 2' in deploy('ok') and page.evaluate('Object.keys(fixture.resourceHubAlphaV1.collectRules).length===2'),'A two-site atomic deployment with readback')
 writes=page.evaluate('writes');ck('均已存在' in deploy('ok') and page.evaluate('writes')==writes,'A idempotent deployment no writes')
 # R6 explicit CAS v2 upgrade: prior rule must match, dual-page verification and backup.
 original=pack;pack=page.evaluate("ResourceAdaptive.upgradePack(['a','b'].map(h=>({site:'https://'+h+'.example',template:'https://'+h+'.example/search?q={query}&page=1',rule:{card:'article.new',title:'h2',link:'a',cover:'img'},previousRule:{card:'article.card',title:'h2',link:'a',cover:'img'},terms:['景观']})))")
 ck('相同资源集合' in deploy('same') and page.evaluate('writes')==writes,'R6 upgrade second-site failure no write')
 ck('升级 2' in deploy('ok') and page.evaluate("fixture.resourceHubAlphaV1.collectRules['0'].card==='article.new'&&fixture.resourceHubAlphaV1Backup.collectRules['0'].card==='article.card'"),'R6 upgrade CAS two sites with old rule backup')
 writes=page.evaluate('writes');ck('均已存在' in deploy('ok') and page.evaluate('writes')==writes,'R6 repeated upgrade idempotent')
 pack=page.evaluate("ResourceAdaptive.upgradePack(['a','b'].map(h=>({site:'https://'+h+'.example',template:'https://'+h+'.example/search?q={query}&page=1',rule:{card:'article.other',title:'h2',link:'a',cover:'img'},previousRule:{card:'article.card',title:'h2',link:'a',cover:'img'},terms:['景观']})))")
 ck('旧版本冲突' in deploy('ok') and page.evaluate('writes')==writes,'R6 stale version rejects whole upgrade')
 # R7: persistent multi-batch revision history, visible UI and stale document rejection.
 ck(page.evaluate("fixture.resourceHubAlphaV1RuleRevisions.entries.length===4&&fixture.resourceHubAlphaV1RuleRevisions.entries[2].previousRule.card==='article.card'"),'R7 revision journal retains original deployment and upgrade')
 page.evaluate("document.querySelector('#ruleRevisionRefresh').click()")
 page.wait_for_function("document.querySelector('#ruleRevisionList').textContent.includes('R4')")
 ck('article.card → article.new' in page.locator('#ruleRevisionList').text_content(),'R7 actual revision viewer shows predecessor')
 pack=page.evaluate("ResourceAdaptive.upgradePack(['a','b'].map(h=>({site:'https://'+h+'.example',template:'https://'+h+'.example/search?q={query}&page=1',rule:{card:'article.other',title:'h2',link:'a',cover:'img'},previousRule:{card:'article.new',title:'h2',link:'a',cover:'img'}})))")
 page.evaluate("window.savedJournal=structuredClone(fixture.resourceHubAlphaV1RuleRevisions);fixture.resourceHubAlphaV1RuleRevisions.entries[0].rev=999")
 ck('修订记录损坏' in deploy('ok') and page.evaluate('writes')==writes,'R7 corrupt journal blocks entire deployment')
 page.evaluate("()=>{fixture.resourceHubAlphaV1RuleRevisions=savedJournal;window.originalExecute=chrome.scripting.executeScript;window.extractions=0;chrome.scripting.executeScript=async o=>{const r=await originalExecute(o);if(o.func.name==='extract')extractions++;if(extractions>=4&&o.func.name!=='extract'&&o.target.tabId===1)r[0].documentId='switched';return r}}")
 ck('部署前文档身份已变化' in deploy('ok') and page.evaluate('writes')==writes,'R7 earlier sample same URL document replaced before deployment')
 page.evaluate('()=>{chrome.scripting.executeScript=originalExecute}')
 pack=original
 ck(not errors,'A no browser errors')
 # R8: use actual file input and checksum verification in the offline resource workbench.
 page.evaluate("window.savedRules=structuredClone(fixture.resourceHubAlphaV1);window.savedJournal=structuredClone(fixture.resourceHubAlphaV1RuleRevisions)")
 # Offline about:blank is not a secure extension origin; use actual Python SHA-256 as a test-only digest adapter.
 page.expose_function("fixtureSha256",lambda data:list(hashlib.sha256(bytes(data)).digest()))
 page.evaluate("()=>{if(!crypto.subtle)Object.defineProperty(crypto,'subtle',{value:{digest:async(alg,bytes)=>Uint8Array.from(await fixtureSha256(Array.from(bytes))).buffer}})}")
 backup=page.evaluate("ResourceAdaptive.journalBackup(savedJournal)")
 def restore(data):
  page.locator('#ruleRevisionImport').set_input_files({'name':'revisions.json','mimeType':'application/json','buffer':json.dumps(data,ensure_ascii=False).encode()});page.wait_for_function("!busy && /恢复并回读确认|历史相同或更旧|恢复未确认/.test(document.querySelector('#ruleRevisionStatus').textContent)");return page.locator('#ruleRevisionStatus').text_content()
 page.evaluate("fixture.resourceHubAlphaV1RuleRevisions.entries.splice(2);document.querySelector('#ruleRevisionStatus').textContent='' ")
 ck('恢复并回读确认 4' in restore(backup) and page.evaluate("same(fixture.resourceHubAlphaV1,savedRules)&&same(fixture.resourceHubAlphaV1RuleRevisions,savedJournal)"),'R8 append-only journal restore does not touch active rules')
 writes=page.evaluate('writes');page.evaluate("document.querySelector('#ruleRevisionStatus').textContent='' ")
 ck('未修改' in restore(backup) and page.evaluate('writes')==writes,'R8 idempotent journal restore does not write')
 bad=dict(backup,sha256='0'*64);page.evaluate("document.querySelector('#ruleRevisionStatus').textContent='' ")
 ck('校验不一致' in restore(bad) and page.evaluate('writes')==writes,'R8 tampered file refuses write')
 page.evaluate("fixture.resourceHubAlphaV1RuleRevisions.entries[0].at++;document.querySelector('#ruleRevisionStatus').textContent='' ")
 ck('分叉' in restore(backup) and page.evaluate('writes')==writes,'R8 divergent history retained')
 page.evaluate("fixture.resourceHubAlphaV1RuleRevisions=savedJournal;document.querySelector('#ruleRevisionStatus').textContent='' ")
 page.evaluate("document.querySelector('#ruleRevisionExport').click()")
 page.wait_for_function("!busy&&document.querySelector('#ruleRevisionStatus').textContent.includes('已请求导出')")
 ck(page.evaluate('writes')==writes,'R8 export request no storage write')
 # R9 manual edit and guarded rollback use actual hub handlers.
 page.click('#all');page.locator('#collectRules input[placeholder=card]').first.fill('article.manual');page.get_by_role('button',name='保存采集规则').first.click();page.wait_for_function("!busy && document.querySelector('#status').textContent.includes('采集规则已保存')")
 ck(page.evaluate("fixture.resourceHubAlphaV1.collectRules['0'].card==='article.manual'&&fixture.resourceHubAlphaV1RuleRevisions.entries.length===5&&fixture.resourceHubAlphaV1RuleRevisions.entries[4].previousRule.card==='article.new'"),'R9 manual configured site edit journals predecessor')
 page.get_by_role('button',name='保存采集规则').first.click();page.wait_for_function('!busy');ck(page.evaluate('fixture.resourceHubAlphaV1RuleRevisions.entries.length===5'),'R9 unchanged save no duplicate revision')
 page.evaluate("document.querySelector('#ruleRevisionRefresh').click()");page.wait_for_function("document.querySelector('#ruleRevisionList').textContent.includes('R5')")
 writes=page.evaluate('writes');page.evaluate("[...document.querySelectorAll('#ruleRevisionList button')].find(b=>b.textContent==='导出 R5 回退核验包').click()");page.wait_for_function("!busy&&document.querySelector('#ruleRevisionStatus').textContent.includes('已请求导出回退核验包')");ck(page.evaluate('writes')==writes,'R9 rollback package export does not change rules')
 page.evaluate("[...document.querySelectorAll('#ruleRevisionList button')].find(b=>b.textContent==='导出 R3 回退核验包').click()");page.wait_for_function("!busy&&document.querySelector('#ruleRevisionStatus').textContent.includes('回退包未导出')");ck(page.evaluate('writes')==writes,'R9 stale predecessor blocked without write')
 page.evaluate("window.keepJournal=structuredClone(fixture.resourceHubAlphaV1RuleRevisions);fixture.resourceHubAlphaV1RuleRevisions.entries[0].rev=999")
 page.locator('#collectRules input[placeholder=card]').first.fill('article.broken');page.get_by_role('button',name='保存采集规则').first.click();page.wait_for_function("!busy&&document.querySelector('#status').textContent.includes('未保存')");ck(page.evaluate("writes===%d&&fixture.resourceHubAlphaV1.collectRules['0'].card==='article.manual'"%writes),'R9 damaged journal blocks manual rule mutation')
 page.evaluate('fixture.resourceHubAlphaV1RuleRevisions=keepJournal');page.click('#none')
 # R10: actual read-only proposal and registry handlers, no network or write.
 page.evaluate("()=>{window.previewWrites=writes;window.permissionCalls=0;window.tabCalls=0;window.oldPermission=chrome.permissions.request;window.oldTabs=chrome.tabs.query;chrome.permissions.request=async()=>{permissionCalls++;return true};chrome.tabs.query=async()=>{tabCalls++;return tabs};}")
 def preview(data):
  page.evaluate("document.querySelector('#multiRuleReviewStatus').textContent='' ")
  page.locator('#multiRuleReview').set_input_files({'name':'review.json','mimeType':'application/json','buffer':json.dumps(data,ensure_ascii=False).encode()})
  page.wait_for_function("!busy&&/只读预审|预审拒绝/.test(document.querySelector('#multiRuleReviewStatus').textContent)")
  return page.locator('#multiRuleReviewStatus').text_content()
 proposal=page.evaluate("ResourceAdaptive.upgradePack([{site:'https://a.example',template:rules['0'],rule:{...collectRules['0'],card:'article.review'},previousRule:collectRules['0']}])")
 result=preview(proposal)
 ck('只读预审 1' in result and '待核验升级' in page.locator('#multiRuleReviewList').text_content() and page.evaluate('writes===previewWrites&&permissionCalls===0&&tabCalls===0'),'R10 real preview is read-only, no site access')
 page.evaluate("fixture.resourceAdaptiveV1=ResourceAdaptive.append({version:1,entries:[]},{site:'https://a.example',candidate:{...collectRules['0'],card:'article.review'},rule:{...collectRules['0'],card:'article.review'},decision:'rejected'})")
 ck('只读预审' in preview(proposal) and '人工反例' in page.locator('#multiRuleReviewList').text_content() and page.evaluate('writes===previewWrites'),'R10 actual preview labels rejected evidence')
 stale=page.evaluate("ResourceAdaptive.upgradePack([{site:'https://a.example',template:rules['0'],rule:{...collectRules['0'],card:'article.review'},previousRule:{...collectRules['0'],card:'article.wrong'}}])")
 ck('旧版本冲突' in preview(stale) and page.evaluate('writes===previewWrites'),'R10 actual preview rejects stale CAS')
 page.evaluate("document.querySelector('#ruleRegistryRefresh').click()")
 page.wait_for_function("!busy&&document.querySelector('#ruleRegistryStatus').textContent.includes('只读索引 2')")
 ck('A 搜索 已配置 / 采集 已配置 / R5' in page.locator('#ruleRegistryList').text_content() and page.evaluate('writes===previewWrites&&permissionCalls===0&&tabCalls===0'),'R10 actual joined registry reflects current revision, no writes')
 page.evaluate("delete fixture.resourceAdaptiveV1;chrome.permissions.request=oldPermission;chrome.tabs.query=oldTabs")
 # Test the actual opt-in collectSite prefetch orchestration with fake tab APIs; no web access.
 page.evaluate('''()=>{window.prefetchLog=[];window.prefetchActive=0;window.prefetchPeak=0;const base='https://a.example/search?q=wood&page=';window.mockRow={id:'0',title:'A',rule:{card:'article',title:'h2',link:'a'},pages:[1,2,3].map(n=>base+n)};chrome.tabs.query=async()=>[{id:1,url:base+1,status:'complete'}];chrome.tabs.get=async id=>({id,url:base+id,status:'complete'});pageTab=async url=>{const id=Number(url.at(-1));prefetchLog.push('start'+id);prefetchActive++;prefetchPeak=Math.max(prefetchPeak,prefetchActive);await new Promise(r=>setTimeout(r,40));prefetchActive--;prefetchLog.push('end'+id);return {id,url,status:'complete'}};readResultTab=async (tab,url)=>{prefetchLog.push('read'+tab.id);await new Promise(r=>setTimeout(r,80));return [{url:'https://a.example/item'+tab.id,title:'item'+tab.id}]};}''')
 page.evaluate("document.querySelector('#prefetchPages').checked=true");r=page.evaluate('collectSite(mockRow,false)');log=page.evaluate('prefetchLog');ck(len(r['items'])==3 and log.index('start3')<log.index('read2') and log.index('start3')>log.index('read1') and page.evaluate('prefetchPeak')==1,'D one explicit page ahead, only after first sample, bounded concurrency')
 page.evaluate("document.querySelector('#prefetchPages').checked=false;prefetchLog=[]");r=page.evaluate('collectSite(mockRow,false)');log=page.evaluate('prefetchLog');ck(log.index('read2')<log.index('start3') and len(r['items'])==3,'D opt-out serial fallback')
 page.close()
 # Actual gallery dialog + synthetic image decoding; all fetches replaced by local generated bytes.
 g=b.new_page();g.set_default_timeout(6000);g.route('**/*',lambda r:r.abort());g.set_content(markup('gallery.html'));errors=[];g.on('pageerror',lambda e:errors.append(str(e)))
 for f in ['gallery-hd-rules.js','gallery-quality.js','gallery-pixels-v3.js','visual-score.js']:g.add_script_tag(content=(root/f).read_text())
 g.add_script_tag(content='''const $=s=>document.querySelector(s);let localHdBusy=false,localHdCache=null,pixelBusy=false,highResolutionVerificationRunning=false,highResolutionCardVerificationRunning=false,visualAnalysisInProgress=false;const state={taskId:'T',running:false,images:[],selected:new Set()};const resultSelectionId=x=>x.resultId;const getImageSourcePage=x=>x.sourcePage||"";let requests=0,fetches=0,grant=true,downloads=[];window.confirm=()=>true;window.chrome={permissions:{request:async()=>{requests++;return grant}},runtime:{sendMessage:async o=>{downloads.push(o);return {ok:true,queued:o.images.length,failed:0}}}};window.fetch=async u=>{fetches++;const x=u.includes('_640')?fixture.preview:fixture.large;return new Response(Uint8Array.from(atob(x),c=>c.charCodeAt(0)),{headers:{'content-type':'image/png'}})};'''+extract('function imageOrigin(','function invalidatePixelEvidence(')+extract('function isImageHttpUrl(','let feedbackDraft=null;'))
 g.evaluate('(x)=>window.fixture=x',{'preview':png(400,300),'large':png(800,600)})
 g.evaluate("state.images=Array.from({length:2},(_,i)=>({resultId:String(i),engineId:'a',url:'https://cdn.pixabay.com/photo/2020/01/02/03/04/tree-'+i+'_640.jpg'}));showLocalHdBatch(state.images)")
 ck(g.evaluate('requests===0&&fetches===0&&downloads.length===0'),'B batch opens with no network/download')
 g.evaluate('grant=false');g.get_by_role('button',name='核验本页高清候选（最多20张）').click();g.wait_for_function("!localHdBusy&&document.querySelector('#localHdBatchDialog [role=status]').textContent.includes('未授权')");ck(g.evaluate('fetches===0&&downloads.length===0'),'B batch permission denied')
 g.evaluate('grant=true');g.get_by_role('button',name='核验本页高清候选（最多20张）').click();g.wait_for_function("!localHdBusy&&document.querySelector('#localHdBatchDialog [role=status]').textContent.includes('较大近似 2')");ck(g.evaluate('fetches===4&&downloads.length===0'),'B actual decode two candidate pairs, no automatic download')
 g.get_by_role('button',name='提交本页已比对候选下载').click();g.wait_for_function('!localHdBusy&&downloads.length===1');ck(g.evaluate("downloads[0].images.length===2&&downloads[0].images.every(x=>!x.originalVerified&&x.requestedQuality==='local-hd-similar-candidate'&&x.downloadUrl.includes('_1280'))"),'B explicit download submission with candidate evidence, not certified original')
 g.get_by_role('button',name='核验本页高清候选（最多20张）').click();g.wait_for_function("!localHdBusy&&document.querySelector('#localHdBatchDialog [role=status]').textContent.includes('较大近似 2')");g.evaluate("state.images=[]");g.get_by_role('button',name='提交本页已比对候选下载').click();ck(g.evaluate('downloads.length===1') and '图库已变化' in g.locator('#localHdBatchDialog [role=status]').inner_text(),'B stale gallery stops download');ck(not errors,'B no browser errors');g.get_by_role('button',name='关闭',exact=True).click()
 g.evaluate("state.images=Array.from({length:2},(_,i)=>({resultId:String(i),engineId:'a',url:'https://cdn.pixabay.com/photo/2020/01/02/03/04/tree_640.jpg'}));fetches=0;showLocalHdBatch(state.images)")
 g.get_by_role('button',name='核验本页高清候选（最多20张）').click();g.wait_for_function("!localHdBusy&&document.querySelector('#localHdBatchDialog [role=status]').textContent.includes('较大近似 2')")
 ck(g.evaluate('fetches===2') and '批内复用 2 次' in g.locator('#localHdBatchDialog [role=status]').inner_text(),'R7 actual PNG decode shared URL reused within batch')
 g.get_by_role('button',name='核验本页高清候选（最多20张）').click();g.wait_for_function("!localHdBusy&&fetches===4")
 ck(g.evaluate('fetches===4'),'R7 next batch fresh fetches not stale cached evidence')
 # R10: use a synthetic delayed response to show two candidate reads overlap, then stop before the next wave.
 g.evaluate("window.activeReads=0;window.peakReads=0;window.readUrls=[];fetches=0;window.fetch=async u=>{fetches++;activeReads++;peakReads=Math.max(peakReads,activeReads);readUrls.push(u);try{await new Promise(r=>setTimeout(r,80));const x=u.includes('/236x/')?fixture.preview:fixture.large;return new Response(Uint8Array.from(atob(x),c=>c.charCodeAt(0)),{headers:{'content-type':'image/png'}})}finally{activeReads--}};document.querySelector('#localHdBatchDialog').remove();state.images=Array.from({length:2},(_,i)=>({resultId:String(i),engineId:'a',url:'https://i.pinimg.com/236x/ab/cd/ef/0123456789abcdef0123456789abcdef.jpg'}));showLocalHdBatch(state.images)")
 g.get_by_role('button',name='核验本页高清候选（最多20张）').click();g.wait_for_function("!localHdBusy&&document.querySelector('#localHdBatchDialog [role=status]').textContent.includes('较大近似 2')")
 ck(g.evaluate('peakReads===2&&fetches===4') and '峰值并行 2' in g.locator('#localHdBatchDialog [role=status]').inner_text(),'R10 real candidate waves overlap at most two; shared result reuse')
 g.evaluate('fetches=0;readUrls=[];peakReads=0');g.get_by_role('button',name='核验本页高清候选（最多20张）').click();g.wait_for_function('activeReads===2');g.get_by_role('button',name='停止本页核验').click();g.wait_for_function('!localHdBusy');ck(g.evaluate('fetches===3&&peakReads===2') and g.get_by_role('button',name='提交本页已比对候选下载').is_disabled(),'R10 stop during wave prevents third candidate and download approval');g.close()
 # Actual local CSS/renderer with varied synthetic image ratios. Measure DOM/layout only.
 g=b.new_page(viewport={'width':1440,'height':1000});g.route('**/*',lambda r:r.abort());g.set_content(markup('gallery.html'))
 for f in re.findall(r'<link[^>]*href="([^"?]+\.css)"',(root/'gallery.html').read_text()):g.add_style_tag(content=(root/f).read_text())
 for f in ['gallery-render-budget.js','gallery-grid-reconcile.js']:g.add_script_tag(content=(root/f).read_text())
 g.add_script_tag(content='''const $=s=>document.querySelector(s);let virtualEnabled=true,virtualStamp="",masonryPlan=null;const state={visible:Array.from({length:10000},(_,i)=>({resultId:String(i),url:'https://example.org/'+i,sourceEngine:'test',width:[160,400,1600][i%3],height:[1000,300,400][i%3]})),selected:new Set(['0','5000','9999'])};const resultSelectionId=x=>x.resultId;function makeCard(x,i){const d=document.createElement('div');d.className='item';d.dataset.id=x.resultId;d.textContent='Image '+i;const c=document.createElement('input');c.type='checkbox';d.prepend(c);return d;}'''+extract('function renderVirtualWindow(','async function exportCurrentBugChain()'))
 metrics=g.evaluate('''()=>{const grid=$('#grid'),t=performance.now();JingSouGridReconcile.render(grid,state.visible,makeCard,resultSelectionId,state.selected);grid.getBoundingClientRect();const fullMs=performance.now()-t,fullNodes=grid.children.length;grid.replaceChildren();$('#masonryVirtualMode').checked=true;const start=performance.now();renderVirtualWindow(true);grid.getBoundingClientRect();return {fullMs,fullNodes,virtualMs:performance.now()-start,virtualNodes:grid.children.length}}''');ck(metrics['fullNodes']==10000 and 0<metrics['virtualNodes']<120,'C real browser 10k DOM vs virtual initial window');ck(g.locator('#grid .item').evaluate_all('els=>new Set(els.map(e=>e.getBoundingClientRect().height)).size')>1,'C rendered variable heights')
 g.evaluate("window.scrollTo(0,document.documentElement.scrollHeight);renderVirtualWindow(false)");ck(g.locator('#grid .item[data-id="9999"] input').is_checked(),'C last item reachable and selection retained');ck(g.evaluate('state.selected.size===3&&state.visible.length===10000'),'C offscreen state retained')
 print('BROWSER_SYNTHETIC_METRICS',json.dumps(metrics),flush=True);b.close()
print('TOTAL',n,'PASS; real offline Chromium DOM/PNG decode, mocked tabs/permissions/downloads; no actual provider traffic')
