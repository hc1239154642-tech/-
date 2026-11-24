#!/usr/bin/env python3
"""Chromium control fixture: native CDP already dispatches input/change.
Run with Python Playwright installed; optionally set CHROMIUM_PATH.
No extension, external site, actual image or network request is used.
"""
import json
import os
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as directory, sync_playwright() as p:
    image = Path(directory) / "fixture.png"
    image.write_bytes(bytes.fromhex("89504e470d0a1a0a"))
    browser = p.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_PATH") or None,
        headless=True, args=["--no-sandbox", "--disable-dev-shm-usage"]
    )
    try:
        page = browser.new_page()
        page.set_content('<input id="photo" type="file"><script>window.events=[];for(const t of ["input","change"])photo.addEventListener(t,e=>events.push({type:e.type,trusted:e.isTrusted,files:photo.files.length}));</script>')
        cdp = page.context.new_cdp_session(page)
        doc = cdp.send("DOM.getDocument")
        node = cdp.send("DOM.querySelector", {"nodeId": doc["root"]["nodeId"], "selector": "#photo"})
        cdp.send("DOM.setFileInputFiles", {"nodeId": node["nodeId"], "files": [str(image)]})
        page.wait_for_function("events.length >= 2")
        native = page.evaluate("events.slice()")
        assert native == [{"type": "input", "trusted": True, "files": 1},
                          {"type": "change", "trusted": True, "files": 1}], native
        readback = page.evaluate("({connected:photo.isConnected,count:photo.files.length})")
        assert readback == {"connected": True, "count": 1}
        assert page.evaluate("events.length") == 2
        page.evaluate('for(const t of ["input","change"])photo.dispatchEvent(new Event(t,{bubbles:true,composed:true}))')
        replay = page.evaluate("events.slice()")
        assert len(replay) == 4 and all(not e["trusted"] for e in replay[2:]), replay
        print(json.dumps({"browser": browser.version, "native": native, "readback": readback,
                          "old_manual_replay": replay, "scope": "local Chromium file input fixture; not extension/site acceptance"}))
    finally:
        browser.close()
