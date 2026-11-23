import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

// Static contracts: these verify source structure, NOT Chrome/Edge runtime behavior.
const read = (path) => fs.readFileSync(path, "utf8");
const manifest = JSON.parse(read("manifest.json"));
const required = manifest.host_permissions || [];
const optional = manifest.optional_host_permissions || [];
const allSites = ["http://*/*", "https://*/*"];
const popup = read("popup.js");
const options = read("options.js");
const background = read("background.js");
const shortcut = read("shortcut-listener.js");
const audit = read("scripts/audit.mjs");
const checks = [];
function check(name, action) {
  try { action(); checks.push({ name, pass: true }); console.log("PASS", name); }
  catch (err) { checks.push({ name, pass: false }); console.error("FAIL", name, err.message); }
}
function block(source, start, end) {
  const a = source.indexOf(start);
  assert.ok(a >= 0, "missing entrypoint " + start);
  const b = end ? source.indexOf(end, a + start.length) : -1;
  return source.slice(a, b >= 0 ? b : undefined);
}
check("manifest-v3", () => assert.equal(manifest.manifest_version, 3));
check("version-1.19.x", () => assert.match(manifest.version, /^1\.19\.(?:0|[1-9]\d*)$/));
check("required-global-host-removed", () => allSites.forEach((p) => assert.ok(!required.includes(p), p)));
check("optional-global-host-retained", () => allSites.forEach((p) => assert.ok(optional.includes(p), p)));
check("debugger-still-required-until-upload-migrated", () => assert.ok(manifest.permissions.includes("debugger")));
check("F4-content-script-present", () => assert.match(shortcut, /f4GatherCurrent/));
check("shared-F4-control-loaded-in-both-views", () => {
  for (const page of ["popup.html", "options.html"]) {
    const html = read(page);
    assert.match(html, /src="f4-control\.js"/);
  }
});
check("F4-UIs-call-shared-controller", () => {
  assert.match(block(popup, "async function configureQuickF4(", "\nlet localModel"), /JingSouF4\.setEnabled/);
  assert.match(block(options, "async function configureF4Shortcut(", "\nasync function saveSetting"), /JingSouF4\.setEnabled/);
});
check("F4-shared-permission-contract", () => {
  const source = read("f4-control.js");
  assert.match(source, /chrome\.permissions\.request/);
  assert.match(source, /chrome\.permissions\.contains/);
  assert.match(source, /registerContentScripts/);
  assert.match(source, /unregisterContentScripts/);
  assert.match(source, /chrome\.permissions\.remove/);
  assert.match(source, /f4OwnsGlobalPermission/);
});
check("F4-listener-is-gated-in-background", () => {
  assert.match(background, /message\.type === "f4GatherCurrent"/);
  assert.match(background, /requireFeature\("extractEnabled"/);
  assert.match(background, /shortcutEnabled !== true/);
});
check("CDP-upload-has-detach-finally", () => {
  const s = block(background, "async function setTrustedFileInput(", "\nasync function runConcurrent(");
  assert.match(s, /chrome\.debugger\.attach/);
  assert.match(s, /DOM\.setFileInputFiles/);
  assert.match(s, /finally\s*\{/);
  assert.match(s, /chrome\.debugger\.detach/);
});
check("trusted-upload-temp-file-cleanup", () => {
  const live = block(background, "async function runLiveSearch(", "\nfunction isTrustedUploadEngine(");
  const create = block(background, "async function createTrustedUploadFile(", "\nasync function removeTrustedUploadFile(");
  assert.match(live, /finally\s*\{[\s\S]*?if \(trustedUploadFile\) await removeTrustedUploadFile\(trustedUploadFile\.id\)/);
  assert.match(create, /catch \(error\)[\s\S]*?chrome\.downloads\.cancel\(id\)/);
  assert.match(create, /removeTrustedUploadFile\(id\)/);
});
check("retry-CDP-uses-trusted-upload-with-finally-cleanup", () => {
  const retry = block(background, "async function retryLiveEngine(", "\nasync function batchSearch(");
  assert.match(retry, /trustedRetry\s*=\s*trustedVisualUpload\s*!==\s*false\s*&&\s*localImage\s*&&\s*isTrustedUploadEngine/);
  assert.match(retry, /trustedUploadFile\s*=\s*await createTrustedUploadFile\(value\)/);
  assert.match(retry, /handoffTrustedUpload\(tab\.id,\s*engine\.id,\s*trustedUploadFile\.path\)/);
  assert.match(block(background, "async function handoffTrustedUpload(", "\nasync function uploadSearchImage("), /await setTrustedFileInput\(tabId,\s*path,\s*engineId\)/);
  assert.match(retry, /finally\s*\{[\s\S]*?removeTrustedUploadFile\(trustedUploadFile\.id\)/);
});
check("download-wait-registers-listener-before-checking-state", () => {
  const wait = block(background, "async function waitForDownload(", "\nasync function createTrustedUploadFile(");
  const listener = wait.indexOf("chrome.downloads.onChanged.addListener(listener)");
  const search = wait.indexOf("chrome.downloads.search({ id: downloadId })");
  assert.ok(listener >= 0 && search > listener, "listener must be registered before state query");
  assert.match(wait, /settled\s*=\s*true/);
  assert.match(wait, /onChanged\.removeListener\(listener\)/);
});
check("built-in-engine-hosts-covered-by-explicit-required-permission", () => {
  const context = { globalThis: {} };
  vm.runInNewContext(read("engines.js"), context, { timeout: 2000 });
  for (const engine of context.globalThis.ENGINE_CATALOG) {
    const url = engine.home || engine.template;
    if (!url) continue;
    const host = new URL(url).hostname;
    assert.ok(required.some((p) => p.includes("://" + host + "/")), engine.id + " " + host);
  }
});
check("audit-runner-exists", () => assert.match(audit, /AUDIT_OK/));

const failed = checks.filter((c) => !c.pass);
console.log("P0_STATIC_RESULTS", JSON.stringify({ passed: checks.length - failed.length, failed: failed.length, total: checks.length }));
if (failed.length) process.exitCode = 1;
