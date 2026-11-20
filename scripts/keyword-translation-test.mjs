import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const code = fs.readFileSync("keyword-map.js", "utf8");
const env = { globalThis: {} };
vm.runInNewContext(code, env, { filename: "keyword-map.js" });
const infer = env.globalThis.buildBilingualKeywords;
const visual = { color: "green", aspect: "landscape", lighting: "bright" };
const asArray = value => Array.from(value);
const predict = (label, probability) => ({ className: label, probability });

let out = infer([
  predict("lakeside, lakeshore", 0.78),
  predict("valley, vale", 0.13),
  predict("teapot", 0.09)
], visual);
assert.deepEqual(asArray(out.zh), ["湖泊水体"]);
assert.equal(out.quality, "moderate");
assert.ok(!out.en.includes("valley"));
assert.ok(!out.zh.includes("绿色")); // visual descriptor must not be the subject
assert.ok(out.featuresZh.includes("绿色"));
console.log("PASS high-confidence mapped subject");

out = infer([predict("castle, palace", 0.39), predict("church", 0.22), predict("sofa", 0.10)], visual);
assert.deepEqual(asArray(out.zh), ["建筑"]);
assert.ok(!out.zh.includes("沙发"));
console.log("PASS related subjects deduplicated");

out = infer([predict("volcano", 0.18), predict("quilt", 0.15)], visual);
assert.deepEqual(asArray(out.zh), []);
assert.equal(out.quality, "unknown");
assert.match(out.warning, /手工输入/);
console.log("PASS low confidence fails closed");

out = infer([predict("unknown synthetic class", 0.95)], visual);
assert.deepEqual(asArray(out.zh), []);
assert.deepEqual(asArray(out.en), []);
assert.equal(out.quality, "unknown");
console.log("PASS unmapped class is not presented as a trustworthy translation");

out = infer([predict("picket fence", 0.71)], { color: "neutral", aspect: "portrait" });
assert.deepEqual(asArray(out.zh), ["围栏"]);
assert.deepEqual(asArray(out.featuresZh), ["竖向构图"]);
console.log("PASS landscape design vocabulary");

out = infer([predict("tabby, tabby cat", 0.88), predict("pug", 0.12)], visual);
assert.deepEqual(asArray(out.zh), ["猫"]);
assert.ok(!out.en.includes("pug"));
console.log("PASS ImageNet synonyms and irrelevant classes");

console.log("BILINGUAL_KEYWORD_TEST_OK 6 cases");
