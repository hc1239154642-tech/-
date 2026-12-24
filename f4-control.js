// F4 activation is automatic when the install-time all-sites permission is present.
// Disabling F4 unregisters its listener; the required host permission remains available
// to the extension's other explicitly invoked site features.
(() => {
  const origins = ["http://*/*", "https://*/*"];
  const id = "jingsou-f4";
  async function registered() {
    return (await chrome.scripting.getRegisteredContentScripts({ ids: [id] })).length > 0;
  }
  async function enabled() {
    const [saved, granted, installed] = await Promise.all([
      chrome.storage.local.get("shortcutEnabled"),
      chrome.permissions.contains({ origins }),
      registered()
    ]);
    return saved.shortcutEnabled === true && granted && installed;
  }
  async function activateIfPermitted() {
    const saved = await chrome.storage.local.get("shortcutEnabled");
    if (saved.shortcutEnabled !== true) return false;
    if (!await chrome.permissions.contains({ origins })) return false;
    if (!await registered()) {
      await chrome.scripting.registerContentScripts([{
        id, js: ["shortcut-listener.js"], matches: origins,
        runAt: "document_start", persistAcrossSessions: true
      }]);
    }
    return enabled();
  }
  async function setEnabled(enable) {
    // A click may still recover permission if the user later restricts site access.
    const permissionRequest = enable ? chrome.permissions.request({ origins }) : null;
    const old = await chrome.storage.local.get(["shortcutEnabled"]);
    const previouslyRegistered = await registered();
    if (enable) {
      try {
        if (!await permissionRequest) throw new Error("未授予网页权限，F4 未开启");
        if (!previouslyRegistered) {
          await chrome.scripting.registerContentScripts([{
            id, js: ["shortcut-listener.js"], matches: origins,
            runAt: "document_start", persistAcrossSessions: true
          }]);
        }
        await chrome.storage.local.set({ shortcutEnabled: true, f4OwnsGlobalPermission: false });
      } catch (error) {
        if (!previouslyRegistered) {
          try { await chrome.scripting.unregisterContentScripts({ ids: [id] }); } catch {}
        }
        await chrome.storage.local.set({ shortcutEnabled: old.shortcutEnabled === true });
        throw error;
      }
    } else {
      if (previouslyRegistered) await chrome.scripting.unregisterContentScripts({ ids: [id] });
      await chrome.storage.local.set({ shortcutEnabled: false, f4OwnsGlobalPermission: false });
    }
    return enabled();
  }
  globalThis.JingSouF4 = { enabled, setEnabled, activateIfPermitted };
})();
