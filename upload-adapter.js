(() => {
  const targetByHost = { "lens.google.com": "google-lens", "www.bing.com": "bing-visual", "yandex.com": "yandex", "ya.ru": "yandex-ru", "yandex.com.tr": "yandex-tr", "yandex.kz": "yandex-kz", "tineye.com": "tineye", "graph.baidu.com": "baidu", "lenso.ai": "lenso", "m.lianty.com": "lianty", "saucenao.com": "saucenao", "ascii2d.net": "ascii2d", "iqdb.org": "iqdb", "www.3d66.com": "3d66-image" };
  const target = targetByHost[location.hostname];
  if (!target) return;
  run();

  async function run() {
    const storageKey = `pendingUpload_${target}`;
    const stored = await chrome.storage.local.get(storageKey);
    const pendingUpload = stored[storageKey];
    if (!pendingUpload?.dataUrl || Date.now() - pendingUpload.createdAt > 10 * 60 * 1000) return;
    showBanner("镜搜正在等待图片上传入口…");
    const file = await dataUrlToFile(pendingUpload.dataUrl, pendingUpload.fileName || "jingsou-image.png");
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      const input = findFileInput(document);
      if (input && applyFile(input, file)) {
        showBanner("镜搜已自动填入图片，正在等待网站处理…", true);
        await chrome.storage.local.remove(storageKey);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    showBanner("未找到可用上传控件，请在此页面粘贴图片或手动选择文件。", true);
  }

  function findFileInput(root) {
    const preferred = root.querySelector?.("#newNavUploaderInput, input[type='file'][accept*='image'], input[type='file']");
    if (preferred) return preferred;
    for (const element of root.querySelectorAll?.("*") || []) {
      if (element.shadowRoot) {
        const inside = findFileInput(element.shadowRoot);
        if (inside) return inside;
      }
    }
    return null;
  }

  function applyFile(input, file) {
    try {
      const transfer = new DataTransfer();
      transfer.items.add(file);
      input.files = transfer.files;
      for (const type of ["input", "change"]) input.dispatchEvent(new Event(type, { bubbles: true, composed: true }));
      return input.files?.length > 0;
    } catch { return false; }
  }

  async function dataUrlToFile(dataUrl, name) {
    const blob = await (await fetch(dataUrl)).blob();
    return new File([blob], name, { type: blob.type || "image/png", lastModified: Date.now() });
  }

  function showBanner(message, final = false) {
    let banner = document.querySelector("#jingsou-upload-status");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "jingsou-upload-status";
      banner.style.cssText = "position:fixed;z-index:2147483647;right:18px;top:18px;max-width:330px;padding:12px 15px;border-radius:10px;background:#172a67;color:#fff;font:14px/1.45 system-ui;box-shadow:0 8px 30px #0005";
      document.documentElement.append(banner);
    }
    banner.textContent = message;
    if (final) setTimeout(() => banner.remove(), 7000);
  }
})();
