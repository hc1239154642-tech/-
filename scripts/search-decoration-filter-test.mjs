import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const background = fs.readFileSync("background.js", "utf8");
const gallery = fs.readFileSync("gallery.js", "utf8");
function predicate(source) {
  const start = source.indexOf("function isSearchDecoration(");
  const end = source.indexOf("\n}", start);
  assert.ok(start >= 0 && end > start, "decoration predicate missing");
  const code = source.slice(start, end + 2);
  const sandbox = vm.createContext({ URL, decodeURIComponent, Number, Math, String });
  vm.runInContext(code, sandbox);
  return sandbox.isSearchDecoration;
}
const collectCheck = predicate(background);
const displayCheck = predicate(gallery);
const cases = [
  ["favicon.ico", {url:"https://www.bing.com/favicon.ico",width:0,height:0}, true],
  ["SVG brand logo", {url:"https://cdn.example.com/assets/brand-logo.svg",width:400,height:200}, true],
  ["small site logo", {url:"https://cdn.example.com/logo.png",width:160,height:64}, true],
  ["avatar", {url:"https://cdn.example.com/user-avatar.webp",width:512,height:512}, true],
  ["tiny icon", {url:"https://cdn.example.com/opaque.jpg",width:48,height:48}, true],
  ["real garden result", {url:"https://cdn.example.com/landscape-garden.webp",width:1600,height:900,alt:"Modern courtyard"}, false],
  ["real design image with logo title", {url:"https://cdn.example.com/branding-work.webp",width:1600,height:900,alt:"Logo design"}, false],
  ["full-size logo-design image", {url:"https://cdn.example.com/logo-concept.jpg",width:1280,height:720}, false],
  ["small icon resource", {url:"https://cdn.example.com/ui/icon/feature.png",width:200,height:200}, true],
  ["real photography without dimensions", {url:"https://cdn.example.com/photos/park.jpg",width:0,height:0}, false]
];
for (const [name, image, expected] of cases) {
  assert.equal(collectCheck(image), expected, "collector: " + name);
  assert.equal(displayCheck(image), expected, "gallery: " + name);
  console.log("PASS", name);
}
const collector = background.slice(background.indexOf("async function collectImagesFromTab("), background.indexOf("// Local-image assisted searches"));
const merged = background.slice(background.indexOf("function mergeImageIntoMap("), background.indexOf("async function downloadImages("));
assert.match(collector, /filter\(\(image\) => !isSearchDecoration\(image\)\)/);
assert.match(merged, /isSearchDecoration\(image\)/);
assert.match(gallery, /state\.visible = state\.images\.filter\(\(image\) => \{\s*if \(isSearchDecoration\(image\)\) return false;/);
console.log("SEARCH_DECORATION_FILTER_OK 10 cases, collector + merge + gallery");
