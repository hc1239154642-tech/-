from pathlib import Path
from playwright.sync_api import sync_playwright
import subprocess,re
root=Path(__file__).resolve().parents[1]; n=0
old=subprocess.check_output(['git','show','f5cffec:bookmark-import.js'],cwd=root,text=True)
new=(root/'bookmark-import.js').read_text()
base='<!DOCTYPE NETSCAPE-Bookmark-file-1><DL><DT><H3>设计</H3><DL><DT><A HREF="https://example.org/a">景观</A></DL></DL>'
fixtures=[('large embedded icon',base.replace('HREF=', 'ICON="data:image/png;base64,'+'A'*(9*1024*1024)+'" HREF=').encode()),('legacy Chinese without declaration',base.encode('gb18030')),('UTF16LE without BOM',base.encode('utf-16le')),('UTF16BE without BOM',base.encode('utf-16be')),('nested list in DD','<DL><DT><H3>设计</H3></DT><DD><DL><DT><A HREF="https://example.org/a">景观</A></DL></DD></DL>'.encode())]
def ck(v,label):
 global n
 assert v,label
 n+=1;print('PASS',n,label,flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.route('**/*',lambda r:r.abort());page.set_content('<input type=file id=f>')
 def check(idx):
  name,data=fixtures[idx];page.locator('#f').set_input_files({'name':'synthetic.html','mimeType':'text/html','buffer':data});return page.evaluate('''async()=>{try{const file=document.querySelector('#f').files[0],html=await JingSouBookmarks.readFile(file);return JingSouBookmarks.parse(html).map(x=>[x.name,x.groupPath,x.url]);}catch(e){return String(e.message)}}''')
 expected=[['景观','设计','https://example.org/a']];page.add_script_tag(content=old); probes=0
 def bisect(ids):
  global probes
  probes+=1;bad=[i for i in ids if check(i)!=expected];
  if not bad or len(ids)==1:return bad
  mid=len(ids)//2;return bisect(ids[:mid])+bisect(ids[mid:])
 bad=bisect(list(range(len(fixtures))));print('BASELINE',bad,'PROBES',probes,flush=True);ck(bad==list(range(5)),'five baseline compatibility failures reproduced (synthetic)')
 page.add_script_tag(content=new)
 for i,(name,_) in enumerate(fixtures):ck(check(i)==expected,name)
 ck(page.evaluate('''()=>{try{JingSouBookmarks.parse('<script>window.evil=1</script><a href="javascript:alert(1)">bad</a>');return false}catch{return !window.evil}}'''),'inert and unsafe-only rejected')
 ck(page.evaluate('''()=>JingSouBookmarks.parse('<DL><DT><A href="https://example.org/">ok</A><DD><a href="https://evil.example/">description</a></DD></DL>').length===1'''),'description links not imported')
 ck(page.evaluate('''async()=>{try{await JingSouBookmarks.readFile({size:JingSouBookmarks.MAX_BYTES+1,arrayBuffer:()=>{throw Error('unexpected read')}});return false}catch(e){return e.message.includes('64 MiB')}}'''),'oversize rejected before reading')
 ck(page.evaluate('''async()=>{try{const file=new File([new Uint8Array([255,0,255])],'bad.html');await JingSouBookmarks.readFile(file);return false}catch{return true}}'''),'binary rejected')
 # User-provided prefix, with synthetic completion of the truncated anchor.
 snippet='''<!DOCTYPE NETSCAPE-Bookmark-file-1>
<!-- This is an automatically generated file.
     It will be read and overwritten.
     DO NOT EDIT! -->
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
    <DT><H3 ADD_DATE="1773198227" LAST_MODIFIED="1791450966" PERSONAL_TOOLBAR_FOLDER="true">書籤列</H3>
    <DL><p>
        <DT><H3 ADD_DATE="1791430195" LAST_MODIFIED="1791450980">生活</H3>
        <DL><p>
            <DT><H3 ADD_DATE="1791430195" LAST_MODIFIED="1791450984">影音动图磁</H3>
            <DL><p>
                <DT><H3 ADD_DATE="1791430195" LAST_MODIFIED="1791450991">下载</H3>
                <DL><p>
                    <DT><A HREF="https://tvbox.org/" ADD_DATE="1783157297">TEST</A>
                </DL><p></DL><p></DL><p></DL><p></DL><p>'''
 wanted=[['TEST','書籤列 / 生活 / 影音动图磁 / 下载','https://tvbox.org/']]
 for label,code in [('R10',old),('R11',new)]:
  page.add_script_tag(content=code)
  page.locator('#f').set_input_files({'name':'reconstructed-prefix.html','mimeType':'text/html','buffer':snippet.encode('utf-8')})
  result=page.evaluate('''async()=>JingSouBookmarks.parse(await JingSouBookmarks.readFile(document.querySelector('#f').files[0])).map(x=>[x.name,x.groupPath,x.url])''')
  ck(result==wanted,label+' user header + synthetic completion preserves four-level path')
 # actual resource hub file picker and persisted mock snapshot.
 page.set_content(re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',(root/'resource/hub.html').read_text(),flags=re.S|re.I));page.evaluate('''()=>{window.fixture={};window.approve=true;window.confirm=()=>approve;Object.defineProperty(navigator,'locks',{value:{request:async(k,fn)=>fn()},configurable:true});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>Object.assign(fixture,structuredClone(o))}},permissions:{request:async()=>true},tabs:{create:async()=>({id:1})}};}''')
 page.evaluate('v=>{chrome.runtime=chrome.runtime||{};chrome.runtime.getManifest=()=>({version:v})}',__import__('json').loads((root/'manifest.json').read_text())['version'])
 for f in ['bookmark-import.js','resource/core.js','resource/collector.js','resource/catalog.js','research/history-store.js','resource/history-outbox.js','resource/adaptive.js','export-names.js','resource/hub.js']:page.add_script_tag(content=(root/f).read_text())
 page.wait_for_function('loaded&&!busy');
 for i in [0,1]:
  page.locator('#file').set_input_files({'name':f'synthetic-{i}.html','mimeType':'text/html','buffer':fixtures[i][1]});page.wait_for_function("!busy && document.querySelector('#file').value===''",timeout=15000);ck('已追加 1 条' in page.locator('#status').inner_text(),f'actual hub picker {i}')
 ck(page.evaluate('ResourceHub.flatten(tree).length===2&&tree[0].children[0].children[0].id===\'0.0.0\''),'append preserves old IDs')
 page.evaluate("window.captured=null;URL.createObjectURL=b=>{captured=b;return 'blob:mock'};HTMLAnchorElement.prototype.click=function(){window.exportFilename=this.download};URL.revokeObjectURL=()=>{};");page.evaluate("document.querySelector('#ruleRegistryExport').click()");page.wait_for_function('!busy&&captured!==null');ck(page.evaluate("async()=>{let x=JSON.parse(await captured.text());return x.format==='jingsou-rule-registry-readonly'&&x.liveVerified===false&&x.rows.length===2}"),'A readonly registry export actual button')
 # actual preview function from options, bounded first render without losing selections.
 page=b.new_page();page.route('**/*',lambda r:r.abort());page.set_content('<div id=bookmarkPreview></div><div id=bookmarkStatus></div><button id=saveBookmarkSites></button>');s=(root/'options.js').read_text();a=s.index('function renderBookmarkPreview(){');z=s.index('let bookmarkReadEpoch=',a);page.add_script_tag(content='const $=s=>document.querySelector(s);let pendingBookmarkEntries=Array.from({length:250},(_,i)=>({name:"site"+i,url:"https://example.org/"+i,template:"https://example.org/?q={query}",groupPath:"group"}));const keywordTemplateKey=()=>true;'+s[a:z]+';renderBookmarkPreview();')
 ck(page.locator('.bookmark-row').count()==100 and page.evaluate('pendingBookmarkEntries.filter(x=>x.selected).length===250'),'C bounded preview retains selection across undisplayed entries');page.locator('.bookmark-row input[type=checkbox]').first.uncheck();page.locator('.bookmark-folder button').click();ck(page.locator('.bookmark-row').count()==200 and page.evaluate('pendingBookmarkEntries.filter(x=>x.selected).length===249'),'C next preview block keeps changed selection');page.locator('.bookmark-folder button').click();ck(page.locator('.bookmark-row').count()==250,'C final block displays all entries')
 b.close();print('TOTAL',n,'PASS (synthetic HTML, actual offline Chromium, mock extension storage)')
