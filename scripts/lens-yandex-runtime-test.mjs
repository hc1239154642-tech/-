import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const source = fs.readFileSync("background.js", "utf8");
function extract(start, end) {
  const i = source.indexOf(start);
  const j = source.indexOf(end, i + start.length);
  assert.ok(i !== -1 && j > i, "missing source bounds " + start);
  return source.slice(i, j);
}
const uploader = extract("async function setTrustedFileInput(", "\nasync function runConcurrent(");
const readiness = extract("async function waitForVisualSearchResults(", "\nasync function collectImagesWithStability(");

async function uploadScenario(name, mode) {
  const calls = [];
  const chrome = { debugger: {
    async attach() { calls.push("attach"); if (mode === "attach-error") throw Error("already attached"); },
    async sendCommand(_target, method, params) {
      calls.push(method);
      if (method === "Runtime.evaluate") return { result: { objectId: "input-object-1" } };
      if (method === "DOM.setFileInputFiles") {
        assert.equal(params.objectId, "input-object-1");
        assert.ok(!("nodeId" in params), "must not use uninitialized node ID");
        return {};
      }
      if (method === "Runtime.callFunctionOn") {
        assert.equal(params.objectId, "input-object-1");
        assert.match(params.functionDeclaration, /dispatchEvent/);
        return { result: { value: mode === "rejected" ? 0 : 1 } };
      }
      throw Error("unexpected CDP method " + method);
    },
    async detach() { calls.push("detach"); }
  }};
  const context = vm.createContext({ chrome, setTimeout, Date, Error, Promise });
  vm.runInContext(uploader, context);
  if (mode === "success") await context.setTrustedFileInput(31, "/tmp/test-image.png");
  else await assert.rejects(context.setTrustedFileInput(31, "/tmp/test-image.png"));
  assert.equal(calls.includes("detach"), mode !== "attach-error", name + " debugger detach");
  if (mode !== "attach-error") assert.ok(calls.includes("DOM.setFileInputFiles"));
  console.log("PASS", name);
}

async function readinessScenario() {
  let attempts = 0;
  const chrome = { scripting: {
    async executeScript() {
      attempts++;
      return [{ result: attempts < 3
        ? { ready: false, url: "https://lens.google.com/", imageCount: 1 }
        : { ready: true, url: "https://lens.google.com/search?p=sample", imageCount: 8 } }];
    }
  }};
  const context = vm.createContext({ chrome, Date, setTimeout: (fn) => { fn(); return 1; }, Promise, Error });
  vm.runInContext(readiness, context);
  const result = await context.waitForVisualSearchResults(31, { id: "google-lens" }, 2000);
  assert.equal(result.ready, true);
  assert.equal(attempts, 3);
  console.log("PASS waits through upload page until results are ready");
}

await uploadScenario("CDP objectId upload", "success");
await uploadScenario("CDP rejected file", "rejected");
await uploadScenario("CDP attach failure", "attach-error");
await readinessScenario();
console.log("LENS_YANDEX_MOCK_OK 4 scenarios");
