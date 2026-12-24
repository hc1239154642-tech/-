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
  async function ensureDefaultEnabled() {
    const saved = await chrome.storage.local.get(["shortcutEnabled", "shortcutEnabledUserSet", "shortcutMigrationVersion"]);
    if (saved.shortcutMigrationVersion === 1) {
      if (typeof saved.shortcutEnabled !== "boolean") {
        await chrome.storage.local.set({ shortcutEnabled: true, shortcutMigrationVersion: 1 });
        return true;
      }
      return saved.shortcutEnabled === true;
    }
    const patch = { shortcutMigrationVersion: 1 };
    // Old releases persisted their factory default (false) without recording a
    // user choice. Migrate that untouched state to the requested enabled default.
    if (saved.shortcutEnabledUserSet !== true || typeof saved.shortcutEnabled !== "boolean") patch.shortcutEnabled = true;
    await chrome.storage.local.set(patch);
    return patch.shortcutEnabled === true || saved.shortcutEnabled === true;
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
    const permissionCheck = enable ? chrome.permissions.contains({ origins }) : null;
    const old = await chrome.storage.local.get(["shortcutEnabled"]);
    const previouslyRegistered = await registered();
    if (enable) {
      try {
        if (!await permissionCheck) throw new Error("浏览器未授予所有网站访问权，请在扩展权限中设为“所有网站”");
        if (!previouslyRegistered) {
          await chrome.scripting.registerContentScripts([{
            id, js: ["shortcut-listener.js"], matches: origins,
            runAt: "document_start", persistAcrossSessions: true
          }]);
        }
        await chrome.storage.local.set({ shortcutEnabled: true, shortcutEnabledUserSet: true, f4OwnsGlobalPermission: false });
      } catch (error) {
        if (!previouslyRegistered) {
          try { await chrome.scripting.unregisterContentScripts({ ids: [id] }); } catch {}
        }
        await chrome.storage.local.set({ shortcutEnabled: old.shortcutEnabled === true });
        throw error;
      }
    } else {
      if (previouslyRegistered) await chrome.scripting.unregisterContentScripts({ ids: [id] });
      await chrome.storage.local.set({ shortcutEnabled: false, shortcutEnabledUserSet: true, f4OwnsGlobalPermission: false });
    }
    return enabled();
  }
  globalThis.JingSouF4 = { enabled, setEnabled, activateIfPermitted, ensureDefaultEnabled };
})();
