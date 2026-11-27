from pathlib import Path
from playwright.sync_api import sync_playwright
import os, subprocess, re, hashlib, json
root=Path(__file__).resolve().parents[1]; n=0
source=Path(os.environ['RAINSEE_HTML']); old=subprocess.check_output(['git','show','41fe53a:bookmark-import.js'],cwd=root,text=True)
def ck(v,label):
 global n
 assert v,label
 n+=1;print('PASS',n,label,flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.route('**/*',lambda r:r.abort());page.set_content('<input type=file id=f>');page.add_script_tag(content=old)
 page.locator('#f').set_input_files(str(source));
 ck(page.evaluate('''async()=>{try{JingSouBookmarks.parse(await JingSouBookmarks.readFile(document.querySelector('#f').files[0]));return false}catch(e){return e.message.includes('10000')}}'''),'R11 original file capacity failure reproduced')
 # Binary search on an inert, homogeneous synthetic tree (does not expose original URLs).
 boundary=page.evaluate('''()=>{let lo=0,hi=20000,probes=0;while(hi-lo>1){let m=Math.floor((lo+hi)/2);probes++;try{JingSouBookmarks.parse('<DL>'+('<DT><A HREF="https://example.org/">x</A>').repeat(m)+'</DL>');lo=m}catch(e){hi=m}}return {lo,hi,probes}}'''); print('BASELINE BISECTION',boundary,flush=True);ck(boundary['lo']==10000 and boundary['hi']==10001,'minimal synthetic failure')
 page.add_script_tag(content=(root/'bookmark-import.js').read_text());stats=page.evaluate('''async()=>{const html=await JingSouBookmarks.readFile(document.querySelector('#f').files[0]);const t=JingSouBookmarks.readTree(html);const l=JingSouBookmarks.flattenTree(t);let folders=0,depth=0;function visit(a,d){depth=Math.max(depth,d);for(const n of a)if(n.children){folders++;visit(n.children,d+1)}}visit(t,0);return {links:l.length,folders,depth,hints:l.filter(x=>x.template).length}}''');print('ORIGINAL STATS',stats,flush=True);ck(stats['links']==13860 and stats['folders']==291,'original full file parses')
 ck(page.evaluate('''()=>{const s='<DT><A HREF="https://example.org/">x</A>';return JingSouBookmarks.parse('<DL>'+s.repeat(50000)+'</DL>').length===50000}'''),'50k parser boundary accepted')
 ck(page.evaluate('''()=>{try{JingSouBookmarks.parse('<DL>'+('<DT><A HREF="https://example.org/">x</A>').repeat(50001)+'</DL>');return false}catch(e){return e.message.includes('50000')}}'''),'50k plus one rejected')
 # Actual options importer event handler, no website requests or custom-engine writes.
 page=b.new_page();page.route('**/*',lambda r:r.abort());page.set_content('<input type=file id=bookmarkFile><div id=bookmarkPreview></div><div id=bookmarkStatus></div><button id=saveBookmarkSites></button>');page.add_script_tag(content=(root/'bookmark-import.js').read_text());s=(root/'options.js').read_text();a=s.index('function renderBookmarkPreview(){');z=s.index('$("#saveBookmarkSites").addEventListener',a);page.add_script_tag(content='const $=s=>document.querySelector(s);let pendingBookmarkEntries=[];const keywordTemplateKey=()=>true;'+s[a:z]);page.locator('#bookmarkFile').set_input_files(str(source));page.wait_for_function('pendingBookmarkEntries.length>0&&!document.querySelector("#saveBookmarkSites").disabled');ck(page.evaluate('pendingBookmarkEntries.length===13860&&pendingBookmarkEntries.filter(x=>x.template).length===pendingBookmarkEntries.filter(x=>x.selected).length'),'options actual file picker + candidate selection');ck(page.locator('.bookmark-row').count()==0,'large grouped preview initially collapsed')
 # Actual resource workbench file picker with deterministic in-memory chrome storage.
 html=re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',(root/'resource/hub.html').read_text(),flags=re.S|re.I)
 def load(saved=None):
  global page
  page=b.new_page();page.route('**/*',lambda r:r.abort());page.set_content(html);page.evaluate('''s=>{window.fixture=s||{};window.approve=true;window.deny=false;window.lastConfirm='';window.confirm=msg=>{lastConfirm=msg;return approve};Object.defineProperty(navigator,'locks',{value:{request:async(k,fn)=>fn()},configurable:true});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{if(deny)throw Error('disk full');Object.assign(fixture,structuredClone(o))}}},permissions:{request:async()=>true},tabs:{create:async()=>({id:1})}};}''',saved)
  page.evaluate('v=>{chrome.runtime=chrome.runtime||{};chrome.runtime.getManifest=()=>({version:v})}',__import__('json').loads((root/'manifest.json').read_text())['version'])
  for f in ['bookmark-import.js','resource/core.js','resource/collector.js','resource/catalog.js','research/history-store.js','resource/history-outbox.js','resource/adaptive.js','export-names.js','resource/hub.js']:page.add_script_tag(content=(root/f).read_text())
  page.wait_for_function('loaded&&!busy',timeout=30000)
 load({'resourceHubAlphaV1':{'tree':[{'id':'0','title':'test','url':'https://example.org/','disabled':False}],'rules':{'0':'https://example.org/?q={query}'},'collectRules':{},'collection':None}})
 page.locator('#file').set_input_files(str(source));page.wait_for_function('!busy&&document.querySelector("#file").value===""',timeout=30000)
 ck('已追加 13860 条' in page.locator('#status').inner_text(),'actual resource hub picker success')
 ck(page.evaluate('ResourceHub.treeStats(tree).nodes===14153&&ResourceHub.treeStats(tree).links===13861&&rules["0"]==="https://example.org/?q={query}"'),'folder wrapper and existing data preserved')
 ck(page.evaluate('lastConfirm.includes("14153/50000")&&lastConfirm.includes("不自动登记")'),'capacity and rule separation disclosed')
 ck(page.locator('#tree input').count()<=3,'initial resource tree bounded')
 page.click('#all');ck(page.evaluate('selected.size===13861'),'select all includes unmounted entries');ck(page.locator('#rules input').count()==20,'rule editor paginated');page.get_by_role('button',name='下一组规则').click();ck(page.evaluate('bookmarkEditorPage===1&&selected.size===13861'),'page change preserves full selection')
 page.fill('#keyword','wood');page.click('#plan');ck(page.locator('#results > div').count()==100,'plan initially renders 100 rows');page.locator('#results button').click();ck(page.locator('#results > div').count()==200,'plan next block');
 ck(page.evaluate('ResourceHub.plan(tree,selected,rules,"wood").length===13861'),'plan data not truncated');
 saved=page.evaluate('fixture');load(saved);ck(page.evaluate('ResourceHub.treeStats(tree).nodes===14153&&rules["0"]==="https://example.org/?q={query}"'),'reload validates entire snapshot')
 page.evaluate('window.approve=false');page.locator('#file').set_input_files(str(source));page.wait_for_function('!busy&&document.querySelector("#file").value===""',timeout=30000);ck(page.evaluate('ResourceHub.treeStats(tree).nodes===14153'),'user rejection unchanged')
 page.evaluate('window.approve=true;window.deny=true');page.locator('#file').set_input_files(str(source));page.wait_for_function('!busy&&document.querySelector("#file").value===""',timeout=30000);ck(page.evaluate('ResourceHub.treeStats(tree).nodes===14153&&document.querySelector("#status").textContent.includes("disk full")'),'write failure preserves old data')
 # Full archive export and import via actual buttons, held only in browser memory.
 page.evaluate("window.deny=false;window.captured=null;URL.createObjectURL=b=>{captured=b;return 'blob:mock'};URL.revokeObjectURL=()=>{};HTMLAnchorElement.prototype.click=function(){window.exportFilename=this.download};")
 page.click('#exportArchive');ck(page.evaluate('''async()=>{const x=JSON.parse(await captured.text());return ResourceHub.treeStats(x.data.tree).nodes===14153&&x.data.rules['0']==='https://example.org/?q={query}' }'''),'actual full resource backup export')
 page.evaluate('''async()=>{const dt=new DataTransfer();dt.items.add(new File([captured],'local-test.json',{type:'application/json'}));const f=document.querySelector('#importArchive');f.files=dt.files;f.dispatchEvent(new Event('change'));}''');page.wait_for_function('!busy&&document.querySelector("#importArchive").value===""',timeout=30000);ck(page.evaluate('ResourceHub.treeStats(tree).nodes===14153&&document.querySelector("#status").textContent.includes("资源库备份已导入")'),'actual full backup re-import verified')
 b.close();print('TOTAL',n,'PASS; actual original HTML, offline Chromium, mock storage/Web Locks; no raw bookmark data recorded',flush=True)
