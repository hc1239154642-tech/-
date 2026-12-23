#!/usr/bin/env python3
"""Exercise the production upload runtime in real Chromium against file mutation."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

def run_case(page, mode, identity="encoded", engine_id="google-lens-hk"):
    page.goto("about:blank")
    if identity == "pv4":
        page.set_content('<input id="upload" type="file" jsname="pvR4Pb" accept="image/*">')
    else:
        page.set_content('<input id="upload" type="file" name="encoded_image" accept="image/*">')
    page.add_script_tag(path=str(ROOT / "adapters/upload-confirmation.js"))
    page.evaluate("""() => {
      const input = document.querySelector("#upload");
      globalThis.JingSouUploadRules = {
        canonicalEngineId: id => /^google-lens(?:-(?:hk|jp|uk|de|fr|ca|au))?$/.test(id) ? "google-lens" : id,
        engines: { "google-lens": { timeoutMs: 30000 } },
        checkSource: async () => ({ ok: true })
      };
      globalThis.JingSouVisualEntry = {
        scan: () => ({ status: "input-ready", input }),
        safeFileInput: () => true
      };
    }""")
    page.add_script_tag(path=str(ROOT / "adapters/upload-runtime.js"))
    return page.evaluate("""async args => {
      const [mode, engineId] = args;
      const input = document.querySelector("#upload");
      let inputEvents = 0, changeEvents = 0;
      const replace = different => {
        const original = input.files[0];
        const payload = different ? new Uint8Array([66,66,66,66]) : original;
        const replacement = new File([payload], original.name, {
          type: original.type, lastModified: original.lastModified
        });
        const transfer = new DataTransfer();
        transfer.items.add(replacement);
        input.files = transfer.files;
      };
      input.addEventListener("input", () => {
        inputEvents++;
        if (mode === "replace-input") replace(true);
        if (mode === "same-byte-rewrap" || mode === "large-same-bytes-rewrap") replace(false);
      });
      input.addEventListener("change", () => {
        changeEvents++;
        if (mode === "replace-change") replace(true);
      });
      const large = mode === "large-same-bytes-rewrap";
      let dataUrl = "data:image/png;base64,QUFBQQ==";
      if (large) {
        const bytes = new Uint8Array(20 * 1024 * 1024);
        bytes.fill(65);
        dataUrl = URL.createObjectURL(new Blob([bytes], { type: "image/png" }));
      }
      const started = performance.now();
      const result = await globalThis.JingSouUploadRuntime.start({
        engineId: engineId,
        origin: location.origin,
        entryUrl: location.href,
        dataUrl,
        directSelector: "input[type=file][name=encoded_image],input[type=file][jsname=pvR4Pb]"
      });
      const elapsedMs = performance.now() - started;
      const current = input.files[0];
      const firstBytes = current
        ? Array.from(new Uint8Array(await current.arrayBuffer()).slice(0, 4)) : [];
      if (large) URL.revokeObjectURL(dataUrl);
      return {
        result, inputEvents, changeEvents,
        phase: globalThis.JingSouUploadRuntime.lastEvidence?.phase,
        firstBytes, size: current?.size || 0, elapsedMs
      };
    }""", [mode, engine_id])

def main():
    executable = os.environ.get("JINGSOU_CHROMIUM", "/usr/bin/chromium")
    cases = [
        ("unchanged", True, 1, 1, "FILE_SET", "encoded", "google-lens-hk"),
        ("replace-input", False, 1, 0, "HANDOFF_UNVERIFIED", "encoded", "google-lens-hk"),
        ("replace-change", False, 1, 1, "HANDOFF_UNVERIFIED", "encoded", "google-lens-hk"),
        ("same-byte-rewrap", True, 1, 1, "FILE_SET", "encoded", "google-lens-hk"),
        ("large-same-bytes-rewrap", True, 1, 1, "FILE_SET", "encoded", "google-lens-hk"),
        ("pv4-input-unchanged", True, 1, 1, "FILE_SET", "pv4", "google-lens-hk")
    ]
    # Exercise the exact production runtime for every supported Google region
    # and both observed provider-owned file input identities.
    for region in ("google-lens", "google-lens-hk", "google-lens-jp", "google-lens-uk",
                   "google-lens-de", "google-lens-fr", "google-lens-ca", "google-lens-au"):
        for identity in ("encoded", "pv4"):
            cases.append((f"region-{region}-{identity}", True, 1, 1, "FILE_SET", identity, region))
    results = []
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, executable_path=executable, args=["--no-sandbox"])
        page = browser.new_page()
        for mode, expected, input_count, change_count, phase, identity, engine_id in cases:
            result = run_case(page, mode, identity, engine_id)
            assert result["result"] is expected, (mode, result)
            assert result["inputEvents"] == input_count, (mode, result)
            assert result["changeEvents"] == change_count, (mode, result)
            assert result["phase"] == phase, (mode, result)
            if mode == "replace-input":
                assert result["firstBytes"] == [66,66,66,66], result
            if mode == "large-same-bytes-rewrap":
                assert result["size"] == 20 * 1024 * 1024, result
                assert result["elapsedMs"] < 15000, result
            results.append({"mode": mode, **result})
        browser.close()
    print(json.dumps({"chromium_upload_identity_cases": len(results), "google_regions": 8,
                      "file_input_identities": ["encoded_image", "pvR4Pb"], "results": results}, ensure_ascii=False))
if __name__ == "__main__":
    main()
