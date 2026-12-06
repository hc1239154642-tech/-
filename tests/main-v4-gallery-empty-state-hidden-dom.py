"""Regression: the gallery empty-state must honor the HTML hidden attribute."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
css = (root / "gallery.css").read_text(encoding="utf-8")

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.environ.get("JINGSOU_CHROMIUM") or None,
        args=["--no-sandbox"],
    )
    page = browser.new_page()
    page.set_content('<div id="emptyState" class="empty-state" hidden><b>Empty</b><span>Filtered</span></div>')
    page.add_style_tag(content=css)
    hidden = page.locator("#emptyState")
    assert hidden.evaluate("e => e.hidden && getComputedStyle(e).display === 'none'"), (
        "hidden empty-state must compute to display:none"
    )
    hidden.evaluate("e => { e.hidden = false; }")
    assert hidden.evaluate("e => !e.hidden && getComputedStyle(e).display === 'grid'"), (
        "visible empty-state must retain its grid layout"
    )
    print("PASS gallery empty-state hidden attribute and visible grid display", flush=True)
    browser.close()
print("TOTAL 1 gallery empty-state DOM regression PASS; local stylesheet only")
