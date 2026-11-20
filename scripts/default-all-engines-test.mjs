import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const enginesSource = fs.readFileSync("engines.js","utf8");
const popupSource = fs.readFileSync("popup.js","utf8");
const backgroundSource = fs.readFileSync("background.js","utf8");
const popupHtml = fs.readFileSync("popup.html","utf8");
const context = vm.createContext({ globalThis: {} });
vm.runInContext(enginesSource, context);
const catalog = Array.from(context.globalThis.ENGINE_CATALOG);
const defaults = context.globalThis.DEFAULT_ENABLED;

for (const category of ["reverse","keyword","design"]) {
  const expected = catalog.filter(engine => engine.category === category).map(engine => engine.id);
  assert.deepEqual(Array.from(defaults[category]), expected, category+" all built-ins must start selected");
  assert.equal(new Set(defaults[category]).size, defaults[category].length, "no duplicates");
  console.log("PASS", category, expected.length, "engine entries");
}
assert.match(popupSource, /saved\.enabled \|\| structuredClone\(DEFAULT_ENABLED\)/);
assert.match(popupSource, /input\.checked = enabled\.includes\(engine\.id\)/);
assert.match(popupSource, /state\.enabled\[state\.tab\] = \$\$\("#engineList input:checked"\)/);
assert.match(backgroundSource, /openAllEngines: false/);
assert.match(backgroundSource, /openAllEngines: result\.openAllEngines === true/);
assert.match(popupSource, /\$\("#quickOpenAll"\)\.checked = saved\.openAllEngines === true/);
assert.match(popupHtml, /id="quickOpenAll" type="checkbox"(?!\s+checked)/);
console.log("PASS prior user selections survive reopen; opening search pages remains opt-in");
console.log("DEFAULT_ALL_SEARCH_ENGINES_OK");
