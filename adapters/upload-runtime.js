(() => {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const find = (root, selectors) => { for (const selector of selectors) { const input = root.querySelector?.(selector); if (input) return input; } for (const node of root.querySelectorAll?.("*") || []) if (node.shadowRoot) { const input = find(node.shadowRoot, selectors); if (input) return input; } return null; };
  const apply = (input, file) => { try { const data = new DataTransfer(); data.items.add(file); input.files = data.files; for (const type of ["input", "change"]) input.dispatchEvent(new Event(type, { bubbles: true, composed: true })); return input.files?.length > 0; } catch { return false; } };
  const banner = (message, final = false) => { let node = document.querySelector("#jingsou-upload-status"); if (!node) { node = document.createElement("div"); node.id = "jingsou-upload-status"; node.style.cssText = "position:fixed;z-index:2147483647;right:18px;top:18px;max-width:330px;padding:12px 15px;border-radius:10px;background:#172a67;color:#fff;font:14px/1.45 system-ui;box-shadow:0 8px 30px #0005"; document.documentElement.append(node); } node.textContent = message; if (final) setTimeout(() => node.remove(), 7000); };
  globalThis.JingSouUploadRuntime = { async start() { const rules = globalThis.JingSouUploadRules; const target = rules?.hosts?.[location.hostname]; if (!target) return; const rule = rules.engines[target] || { selectors: ["input[type='file']"], timeoutMs: 30000 }; const key = `pendingUpload_${target}`; const stored = await chrome.storage.local.get(key); const pending = stored[key]; if (!pending?.dataUrl || Date.now() - pending.createdAt > 600000) return; if (pending.preferTrusted && /^(google-lens|yandex)/.test(target)) { banner("镜搜正在使用浏览器真实文件上传…"); return; } banner("镜搜正在等待图片上传入口…"); const blob = await (await fetch(pending.dataUrl)).blob(); const file = new File([blob], pending.fileName || "jingsou-image.png", { type: blob.type || "image/png", lastModified: Date.now() }); const deadline = Date.now() + rule.timeoutMs; while (Date.now() < deadline) { const input = find(document, rule.selectors); if (input) {
      const dedicated = target === "3d66-image" || target === "znzmo-image";
      const baseline = dedicated ? [...document.images].map((image) => image.currentSrc || image.src).filter(Boolean).slice(0, 600) : [];
      const evidenceKey = `uploadResult_${target}`;
      if (dedicated) {
        // Write BEFORE triggering a file-change handler: the site can navigate synchronously.
        await chrome.storage.local.set({ [evidenceKey]: {
          status: "attempting", sourceTimestamp: pending.createdAt,
          submittedAt: 0, baseline, pageUrl: location.href
        } });
      }
      if (apply(input, file)) {
        if (dedicated) {
          await chrome.storage.local.set({ [evidenceKey]: {
            status: "submitted", sourceTimestamp: pending.createdAt,
            submittedAt: Date.now(), baseline, pageUrl: location.href
          } });
        }
        banner("镜搜已自动填入图片，正在等待网站处理…", true);
        await chrome.storage.local.remove(key);
        return;
      }
    } await wait(500); } banner("未找到可用上传控件，请在此页面粘贴图片或手动选择文件。", true); } };
})();
