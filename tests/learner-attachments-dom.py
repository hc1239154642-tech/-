"""Local-only user attachment manager: IndexedDB persistence, bounds, export and delete."""
from pathlib import Path
import json, os, re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/"resource/learner.html").read_text(encoding="utf-8")
css=(root/"resource/learner.css").read_text(encoding="utf-8")
script=(root/"resource/learner-attachments.js").read_text(encoding="utf-8")
html=re.sub(r'<script[^>]*>.*?</script>|<link[^>]*>','',html,flags=re.S|re.I)
for forbidden in ["fetch(","XMLHttpRequest","FileReader",".arrayBuffer(","chrome.runtime.sendMessage"]:
 assert forbidden not in script,f"attachment controller must not use {forbidden}"
assert "MAX_FILES=20" in script and "MAX_FILE_BYTES=10*1024*1024" in script
assert "MAX_TOTAL_BYTES=100*1024*1024" in script
assert "jingsou-learner-attachments-v1" in script
assert "restoreSupported:false" in script and "contentIncluded:false" in script
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get("JINGSOU_CHROMIUM") or None,args=["--no-sandbox"])
 context=browser.new_context(accept_downloads=True)
 page=context.new_page()
 external_requests=[]
 def route_local(route):
  if route.request.is_navigation_request():route.fulfill(status=200,content_type="text/html",body=html)
  else:external_requests.append(route.request.url);route.abort()
 page.route("**/*",route_local)
 page.goto("http://127.0.0.1:8765/learner.html")
 page.add_style_tag(content=css);page.add_script_tag(content=script)
 page.wait_for_function("document.querySelector('#learnerAttachmentStatus') && document.querySelector('#learnerAttachmentStatus').textContent.includes('尚未添加附件')")
 assert page.locator("#learnerAdvancedTools").evaluate("e => !e.open")
 assert page.locator("#learnerAttachmentPanel").evaluate("e => !e.open")
 assert page.locator("#learnerAttachmentPanel").evaluate("e => !!e.closest('#learnerAdvancedTools')")
 page.locator("#learnerAdvancedTools > summary").click();page.locator("#learnerAttachmentPanel > summary").click()
 page.locator("#learnerAttachmentInput").set_input_files([
  {"name":"brief.pdf","mimeType":"application/pdf","buffer":b"%PDF-1.7\nlocal evidence"},
  {"name":"notes.md","mimeType":"text/markdown","buffer":b"# local notes\n"},
  {"name":"run.exe","mimeType":"application/octet-stream","buffer":b"MZ"}])
 page.wait_for_function("document.querySelectorAll('#learnerAttachmentList > li').length === 2")
 status=page.locator("#learnerAttachmentStatus").inner_text()
 assert "run.exe" in status and "不支持的文件类型" in status
 print("PASS allowed types, rejected executable, explicit user selection and local-only storage",flush=True)
 page.reload();page.add_style_tag(content=css);page.add_script_tag(content=script)
 page.wait_for_function("document.querySelectorAll('#learnerAttachmentList > li').length === 2")
 page.locator("#learnerAdvancedTools > summary").click();page.locator("#learnerAttachmentPanel > summary").click()
 print("PASS attachment metadata and file blobs persist across page reload",flush=True)
 pdf_row=page.locator("#learnerAttachmentList > li").filter(has_text="brief.pdf")
 with page.expect_download() as download_info:pdf_row.locator("button[data-action='download']").click()
 download=download_info.value
 assert download.suggested_filename=="brief.pdf"
 with open(download.path(),"rb") as stream:assert stream.read()==b"%PDF-1.7\nlocal evidence"
 print("PASS individual download preserves the original selected bytes",flush=True)
 for name in ["bookmark-import.js","resource/identity.js","resource/core.js","resource/collector.js","resource/adaptive.js"]:
  page.add_script_tag(content=(root/name).read_text(encoding="utf-8"))
 learner=(root/"resource/learner.js").read_text(encoding="utf-8")
 page.add_script_tag(content=learner[learner.index("async function refreshWorkflowHistory()"):learner.index("if($('refreshWorkflowHistory'))")])
 saved=page.evaluate("""async () => {
  const A=ResourceAdaptive,site='https://example.com',now=Date.now(),id=crypto.randomUUID();
  window.$=id=>document.getElementById(id);
  window.target={origin:site};
  window.chrome={storage:{local:{
   get:async key=>({[key]:JSON.parse(localStorage.getItem(key)||'null')??undefined}),
   set:async values=>Object.entries(values).forEach(([key,value])=>localStorage.setItem(key,JSON.stringify(value)))
  }}};
  const pack={format:A.WORKFLOW_FORMAT,version:1,site,mode:'keyword',template:null,rule:null,previousRule:null,
   evidence:{format:'jingsou-page-chain-evidence',version:1,origin:site,exportedAt:now-1,nodeCount:1,
    nodes:[{id,at:now-2,revisionHash:'a'.repeat(64),role:'home',features:['search'],nodeCount:10,
     truncated:false,from:null,transition:'start',sameUrlAsPrevious:false,transitionEvidenceVersion:1}]},
   terminal:id,notes:Object.fromEntries(A.WORKFLOW_STAGES.map(key=>[key,'']))};
  const saved=await A.saveWorkflowRevision(chrome.storage.local,navigator.locks,JSON.stringify(pack),null,site);
  const history=await refreshWorkflowHistory();
  return {rev:saved.rev,site,at:history.rows[0].at};
 }""")
 page.evaluate("rev=>document.querySelector('#workflowHistory').value=String(rev)",saved['rev'])
 pdf_row.locator("button[data-action='link']").click()
 pdf_row.get_by_text("行为链修订 r1 · https://example.com",exact=True).wait_for()
 page.reload();page.add_style_tag(content=css);page.add_script_tag(content=script)
 page.locator("#learnerAdvancedTools > summary").click();page.locator("#learnerAttachmentPanel > summary").click()
 pdf_row.get_by_text("行为链修订 r1 · https://example.com",exact=True).wait_for()
 print("PASS real revision journal, history selection and IndexedDB attachment binding survive reload",flush=True)

 with page.expect_download() as manifest_info:page.locator("#learnerAttachmentExportIndex").click()
 manifest_download=manifest_info.value
 manifest=json.loads(Path(manifest_download.path()).read_text(encoding="utf-8"))
 assert manifest["format"]=="jingsou-learner-attachment-index"
 assert manifest["contentIncluded"] is False and manifest["restoreSupported"] is False
 assert {row["name"] for row in manifest["attachments"]}=={"brief.pdf","notes.md"}
 assert all("blob" not in row and "content" not in row for row in manifest["attachments"])
 assert next(row for row in manifest["attachments"] if row["name"]=="brief.pdf")["workflow"]==saved
 pdf_row.locator("button[data-action='unlink']").click()
 pdf_row.get_by_text("行为链修订 r1 · https://example.com",exact=True).wait_for(state="detached")
 print("PASS JSON index exports metadata only and never embeds attachment content",flush=True)
 page.on("dialog",lambda dialog:dialog.accept())
 notes_row=page.locator("#learnerAttachmentList > li").filter(has_text="notes.md")
 notes_row.locator("button[data-action='delete']").click()
 page.wait_for_function("document.querySelectorAll('#learnerAttachmentList > li').length === 1")
 assert "notes.md" not in page.locator("#learnerAttachmentList").inner_text()
 print("PASS individual delete removes the selected local record",flush=True)
 page.locator("#learnerAttachmentInput").set_input_files({"name":"oversize.pdf","mimeType":"application/pdf","buffer":b"x"*(10*1024*1024+1)})
 page.wait_for_function("document.querySelector('#learnerAttachmentStatus').textContent.includes('单个附件超过 10 MiB 限制')")
 assert page.locator("#learnerAttachmentList > li").count()==1
 print("PASS per-file size limit rejects oversized content without storing it",flush=True)
 page.locator("#learnerAttachmentClear").click()
 page.wait_for_function("document.querySelectorAll('#learnerAttachmentList > li').length === 0")
 many=[{"name":f"file-{i:02d}.txt","mimeType":"text/plain","buffer":f"attachment {i}".encode()} for i in range(21)]
 page.locator("#learnerAttachmentInput").set_input_files(many)
 page.wait_for_function("document.querySelectorAll('#learnerAttachmentList > li').length === 20")
 assert "最多 20 个附件" in page.locator("#learnerAttachmentStatus").inner_text()
 print("PASS 20-file count limit rejects the 21st file",flush=True)
 page.locator("#learnerAttachmentClear").click()
 page.wait_for_function("document.querySelectorAll('#learnerAttachmentList > li').length === 0")
 assert page.locator("#learnerAttachmentClear").is_disabled()
 assert page.locator("#learnerAttachmentExportIndex").is_disabled()
 other=page.context.new_page()
 other.route("**/*",route_local)
 other.goto(page.url);other.add_script_tag(content=script)
 other.locator("#learnerAdvancedTools > summary").click()
 other.locator("#learnerAttachmentPanel > summary").click()
 for index, tab in enumerate([page,other]):
  tab.locator("#learnerAttachmentInput").set_input_files([
   {"name":f"tab-{index}-{i}.txt","mimeType":"text/plain","buffer":b"quota"} for i in range(15)])
 for tab in [page,other]:
  tab.wait_for_function("document.querySelector('#learnerAttachmentStatus').textContent.includes('已添加')")
 page.reload();page.add_script_tag(content=script)
 page.wait_for_function("document.querySelectorAll('#learnerAttachmentList > li').length === 20")
 print("PASS separate tabs share one atomic quota",flush=True)
 assert not external_requests,f"attachment flow attempted external requests: {external_requests}"
 print("PASS clear-all, empty-state controls and zero external requests",flush=True)
 browser.close()
print("TOTAL 1 local-only attachment DOM regression PASS; no external service or upload")
