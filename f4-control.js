// Single F4 permission controller shared by popup and options pages.
// Do not revoke site-wide permissions which predated enabling F4.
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
  async function setEnabled(enable) {
    const old = await chrome.storage.local.get(["shortcutEnabled", "f4OwnsGlobalPermission"]);
    const previouslyGranted = await chrome.permissions.contains({ origins });
    const previouslyRegistered = await registered();
    if (enable) {
      let newlyGranted = false;
      try {
        if (!previouslyGranted) {
          if (!await chrome.permissions.request({ origins })) throw new Error("未授予网页权限，F4 未开启");
          newlyGranted = true;
        }
        if (!previouslyRegistered) {
          await chrome.scripting.registerContentScripts([{
            id, js: ["shortcut-listener.js"], matches: origins,
            runAt: "document_start", persistAcrossSessions: true
          }]);
        }
        await chrome.storage.local.set({
          shortcutEnabled: true,
          f4OwnsGlobalPermission: newlyGranted || old.f4OwnsGlobalPermission === true
        });
      } catch (error) {
        if (!previouslyRegistered) {
          try { await chrome.scripting.unregisterContentScripts({ ids: [id] }); } catch {}
        }
        if (newlyGranted) {
          try { await chrome.permissions.remove({ origins }); } catch {}
        }
        await chrome.storage.local.set({ shortcutEnabled: old.shortcutEnabled === true });
        throw error;
      }
    } else {
      if (previouslyRegistered) await chrome.scripting.unregisterContentScripts({ ids: [id] });
      await chrome.storage.local.set({ shortcutEnabled: false });
      if (old.f4OwnsGlobalPermission === true) {
        // Other features may have obtained per-origin grants; only remove the
        // broad wildcard grant introduced by F4.
        const removed = await chrome.permissions.remove({ origins });
        if (!removed) throw new Error("F4 已关闭，但浏览器未撤销全站权限，请检查扩展权限");
      }
      await chrome.storage.local.set({ f4OwnsGlobalPermission: false });
    }
    return enabled();
  }
  globalThis.JingSouF4 = { enabled, setEnabled };
})();
