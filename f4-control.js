// Default-on F4 controller. Site access is declared as an install-time host permission.
(() => {
  const origins = ["http://*/*", "https://*/*"];
  const id = "jingsou-f4";
  const spec = { id, js: ["shortcut-listener.js"], matches: origins, runAt: "document_start", persistAcrossSessions: true };
  async function registered() {
    const rows = await chrome.scripting.getRegisteredContentScripts({ ids: [id] });
    return Array.isArray(rows) && rows.some(row => row.id === id && row.js?.includes("shortcut-listener.js") &&
      Array.isArray(row.matches) && origins.every(origin => row.matches.includes(origin)));
  }
  async function enabled() {
    const [saved, granted, installed] = await Promise.all([
      chrome.storage.local.get("shortcutEnabled"), chrome.permissions.contains({ origins }), registered()
    ]);
    return saved.shortcutEnabled === true && granted && installed;
  }
  async function activateIfPermitted({ injectExisting = false } = {}) {
    const saved = await chrome.storage.local.get("shortcutEnabled");
    if (saved.shortcutEnabled !== true || !await chrome.permissions.contains({ origins })) return false;
    if (!await registered()) await chrome.scripting.registerContentScripts([spec]);
    if (injectExisting) {
      const tabs = await chrome.tabs.query({});
      await Promise.all((tabs || []).filter(tab => Number.isInteger(tab.id) && /^https?:\/\//i.test(tab.url || ""))
        .map(tab => chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["shortcut-listener.js"] }).catch(() => null)));
    }
    return enabled();
  }
  async function setEnabled(enable) {
    if (enable) {
      if (!await chrome.permissions.contains({ origins }))
        throw new Error("F4 需要安装时授予的所有网站访问权限；请在 Chrome 扩展详情中将网站访问设为“所有网站”");
      if (!await registered()) await chrome.scripting.registerContentScripts([spec]);
      await chrome.storage.local.set({ shortcutEnabled: true, f4OwnsGlobalPermission: false });
    } else {
      if (await registered()) await chrome.scripting.unregisterContentScripts({ ids: [id] });
      await chrome.storage.local.set({ shortcutEnabled: false, f4OwnsGlobalPermission: false });
    }
    return enabled();
  }
  globalThis.JingSouF4 = { enabled, setEnabled, activateIfPermitted };
})();
