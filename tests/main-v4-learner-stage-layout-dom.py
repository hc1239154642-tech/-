"""Regression: learning workbench five-stage layout, responsive navigation and compact panels."""
from pathlib import Path
import os, re, json
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
html = (root / "resource/learner.html").read_text(encoding="utf-8")
css = (root / "resource/learner.css").read_text(encoding="utf-8")
html = re.sub(r'<script[^>]*>.*?</script>|<link[^>]*>', '', html, flags=re.S | re.I)

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.environ.get("JINGSOU_CHROMIUM") or None,
        args=["--no-sandbox"],
    )
    page = browser.new_page(viewport={"width": 1365, "height": 900})
    page.set_content(html)
    page.add_style_tag(content=css)
    disclosure = page.locator(".learner-quicknav-disclosure")
    assert disclosure.count() == 1
    assert disclosure.evaluate("e => !e.open")
    assert disclosure.locator("summary").is_visible()
    nav = page.locator(".learner-quicknav")
    assert nav.count() == 1
    disclosure.locator("summary").click()
    assert nav.locator("a[data-step]").count() == 5
    assert nav.evaluate("e => getComputedStyle(e).display === 'grid'")
    desktop_columns = nav.evaluate("e => getComputedStyle(e).gridTemplateColumns.split(' ').length")
    assert desktop_columns == 5, f"expected five desktop columns, got {desktop_columns}"
    assert page.locator("#learnerRecordingPanel").evaluate("e => !e.open")
    assert page.locator("#learnerMarkerPanel").evaluate("e => !e.open")
    assert page.locator("#learnerCollectionPanel").evaluate("e => !e.open")
    assert page.locator("#learnerRuleHistoryPanel").evaluate("e => !e.open")
    assert page.locator("#learnerScopedRecordingPanel").evaluate("e => !e.open")
    assert page.locator("#learnerRevisionHistoryPanel").evaluate("e => !e.open")
    assert page.locator("#learnerAdvancedTools").evaluate("e => !e.open")
    assert page.locator("#learnerPageDraftManagement").evaluate("e => !e.open")
    assert page.locator("#learnerAttachmentPanel").evaluate("e => !e.open")
    assert page.locator("#learnerAttachmentPanel").evaluate("e => !!e.closest('#learnerAdvancedTools')")
    assert page.locator("#learnerAttachmentInput").get_attribute("multiple") is not None
    assert page.locator("#learnerAttachmentList").evaluate("e => getComputedStyle(e).display === 'grid'")
    assert page.locator("#learnerControlHint").is_visible()
    page.locator("#learnerRuleHistoryPanel").evaluate("e => e.open=true")
    page.locator("#workflowStepList").evaluate("""e=>{for(let i=0;i<8;i++){const b=document.createElement('button');b.textContent='节点 '+i;e.append(b)}}""")
    assert page.locator(".workflow-review-workspace").evaluate("e=>getComputedStyle(e).gridTemplateColumns.split(' ').length===2")
    assert page.locator("#workflowStepList button").count()==8
    evidence = os.environ.get("JINGSOU_UI_EVIDENCE")
    if evidence:
        disclosure.evaluate("e => e.open=false")
        dest = Path(evidence); dest.mkdir(parents=True, exist_ok=True)
        page.set_viewport_size({"width": 1440, "height": 900})
        page.evaluate("()=>scrollTo(0,0)")
        page.screenshot(path=str(dest / "UI-07-desktop.png"), animations="disabled", timeout=15000)
    page.set_viewport_size({"width": 390, "height": 844})
    disclosure.evaluate("e => e.open=true")
    assert page.locator(".workflow-review-workspace").evaluate("e=>getComputedStyle(e).gridTemplateColumns.split(' ').length===1")
    assert page.locator(".learner-stage-panel > summary small").first.evaluate("e=>getComputedStyle(e).whiteSpace==='normal'")
    assert page.locator(".learner-main").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    mobile_columns = nav.evaluate("e => getComputedStyle(e).gridTemplateColumns.split(' ').length")
    assert mobile_columns == 2, f"expected two mobile columns, got {mobile_columns}"
    if evidence:
        disclosure.evaluate("e => e.open=false")
        page.evaluate("()=>scrollTo(0,0)")
        page.screenshot(path=str(dest / "UI-07-narrow.png"), animations="disabled", timeout=15000)
        (dest / "UI-07.json").write_text(json.dumps({"ui":"UI-07","scope":"offline-html-css-eight-step-fixture","fixture":"five-stage navigation and eight static review steps","testedMergeSha":os.environ.get("GITHUB_SHA"),"sourceHeadSha":os.environ.get("JINGSOU_PR_HEAD"),"manifest":json.loads((root / "manifest.json").read_text(encoding="utf-8"))["version"],"visualAcceptance":"NOT_RUN","viewports":[[1440,900],[390,844]]},ensure_ascii=False,indent=2),encoding="utf-8")
    print("PASS five-stage navigation, collapsed recording/marker panels and responsive layout", flush=True)
    browser.close()
print("TOTAL 1 learner-stage layout DOM regression PASS; local HTML/CSS only")
