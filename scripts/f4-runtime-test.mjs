import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const source = fs.readFileSync("f4-control.js", "utf8");

async function runScenario(name, options = {}) {
  let grant = options.initialGrant === true;
  let registered = false;
  const log = [];
  const store = { shortcutEnabled: false, f4OwnsGlobalPermission: false };
  const chrome = {
    storage: { local: {
      async get(keys) {
        const data = {};
        for (const key of Array.isArray(keys) ? keys : [keys]) data[key] = store[key];
        return data;
      },
      async set(values) { Object.assign(store, values); }
    }},
    permissions: {
      async contains() { return grant; },
      async request() { log.push("permission.request"); if (options.deny) return false; grant = true; return true; },
      async remove() { log.push("permission.remove"); grant = false; return true; }
    },
    scripting: {
      async getRegisteredContentScripts() { return registered ? [{ id: "jingsou-f4" }] : []; },
      async registerContentScripts() {
        log.push("script.register");
        if (options.registrationFailure) throw Error("registration failed");
        registered = true;
      },
      async unregisterContentScripts() { log.push("script.unregister"); registered = false; }
    }
  };
  const sandbox = { chrome, globalThis: {} };
  vm.runInNewContext(source, sandbox, { filename: "f4-control.js" });
  const controller = sandbox.globalThis.JingSouF4;
  assert.ok(controller, "shared controller missing");

  if (options.deny || options.registrationFailure) {
    await assert.rejects(controller.setEnabled(true));
    assert.equal(await controller.enabled(), false);
    assert.equal(registered, false);
    assert.equal(grant, false);
  } else {
    assert.equal(await controller.setEnabled(true), true);
    assert.equal(store.shortcutEnabled, true);
    assert.equal(registered, true);
    assert.equal(await controller.setEnabled(false), false);
    assert.equal(registered, false);
    assert.equal(store.shortcutEnabled, false);
    assert.equal(grant, options.initialGrant === true, "must not revoke pre-existing broad permission");
  }
  console.log("PASS", name, JSON.stringify(log));
}
await runScenario("fresh permission lifecycle");
await runScenario("permission rejected", { deny: true });
await runScenario("pre-existing global permission", { initialGrant: true });
await runScenario("content script registration failure", { registrationFailure: true });
console.log("F4_RUNTIME_MOCK_OK 4 scenarios");
