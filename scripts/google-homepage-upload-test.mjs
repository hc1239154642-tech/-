import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const popup = fs.readFileSync("popup.js", "utf8");
const manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
const adapterSource = fs.readFileSync("adapters/upload-rules.js", "utf8");
const enginesSource = fs.readFileSync("engines.js", "utf8");
const runtimeSource = fs.readFileSync("adapters/upload-runtime.js", "utf8");
const bg = fs.readFileSync("background.js", "utf8");

assert.equal((popup.match(/https:\/\/www\.google\.com\//g) || []).length, 2,
  "single and batch local image mappings must both use Google search homepage");
assert.ok(!popup.includes("https://www.google.com/imghp"), "old image homepage mapping must not remain");
assert.ok(manifest.host_permissions.includes("https://www.google.com/*"));
assert.ok(manifest.content_scripts.some(s => s.matches.includes("https://www.google.com/*") &&
  s.js.includes("adapters/upload-runtime.js")), "upload adapter must run on Google homepage");
console.log("PASS google.com homepage, host permission, adapter injection");

const context = vm.createContext({ globalThis: {} });
vm.runInContext(adapterSource, context);
assert.equal(context.globalThis.JingSouUploadRules.hosts["www.google.com"], "google-lens");
assert.equal(context.globalThis.JingSouUploadRules.hosts["lens.google.com"], "google-lens");
assert.ok(context.globalThis.JingSouUploadRules.engines["google-lens"].selectors.includes("input[type='file']"));
assert.match(runtimeSource, /pendingUpload_\$\{target\}/);
assert.match(runtimeSource, /pending\.preferTrusted/);
console.log("PASS Google original and result hosts share the adapter; CDP mode gated");

const catalogCtx = vm.createContext({ globalThis: {} });
vm.runInContext(enginesSource, catalogCtx);
const lens = catalogCtx.globalThis.ENGINE_CATALOG.find(e => e.id === "google-lens");
assert.ok(lens);
assert.equal(lens.category, "reverse");
assert.equal(lens.mode, "url");
assert.equal(lens.template.includes("lens.google.com/uploadbyurl"), true,
  "remote image URL path must remain separate from local-file upload");
console.log("PASS remote image URL search remains intact");

assert.match(bg, /async function openVisualUploadPicker/);
assert.match(bg, /async function setTrustedFileInput/);
assert.match(bg, /DOM\.setFileInputFiles/);
assert.match(bg, /async function waitForVisualSearchResults/);
console.log("PASS upload trigger, CDP file input and result-page gate remain connected");
console.log("GOOGLE_HOMEPAGE_CONTRACT_OK 4 groups");
