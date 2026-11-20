import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const bg = fs.readFileSync("background.js", "utf8");
const start = bg.indexOf("function needsVerifiedImageUpload(");
const end = bg.indexOf("async function waitForVisualSearchResults(", start);
assert.ok(start >= 0 && end > start, "missing verified assisted-upload contract");
const js = bg.slice(start, end);
const engines = [
  "baidu", "lenso", "lianty", "saucenao", "ascii2d", "iqdb",
  "3d66-image", "znzmo-image", "sogou-visual"
];
const afterUpload = {
  status: "submitted", submittedAt: 101,
  pageUrl: "https://example.test/upload",
  baseline: ["https://example.test/hero.jpg"]
};
async function scenario(label, receipt, render, expected) {
  let now = 100;
  const context = vm.createContext({
    Date: { now: () => now },
    setTimeout: (cb, ms) => { now += Math.max(1000, ms); cb(); return 1; },
    chrome: {
      storage: { local: { get: async () => ({ "uploadResult_3d66-image": receipt }) } },
      scripting: { executeScript: async () => [{ result: render }] }
    },
    collectImagesWithStability: async () => [
      { url: "https://example.test/hero.jpg" },
      { url: "https://example.test/match-01.jpg" }
    ],
    isTrustedUploadEngine: () => false
  });
  vm.runInContext(js, context);
  const promise = context.collectVerifiedAssistImages(5, { id: "3d66-image", name: "3D66" }, 100, 3000);
  if (expected === "pass") {
    const images = await promise;
    assert.equal(images.length, 1);
    assert.equal(images[0].url, "https://example.test/match-01.jpg");
  } else {
    await assert.rejects(promise);
  }
  console.log("PASS", label);
}
await scenario("missing receipt is failure", null, { changedPage: true, resultContainer: true }, "fail");
await scenario("submitted but unchanged result state is failure", afterUpload, { changedPage: false, resultContainer: false }, "fail");
await scenario("new results exclude pre-upload homepage images", afterUpload, { changedPage: true, resultContainer: true }, "pass");
console.log("ASSISTED_UPLOAD_GATE_OK 3 scenarios");
