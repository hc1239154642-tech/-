import fs from "node:fs";
import vm from "node:vm";

const failures = [];
const pages = { "popup.html":["popup.js"], "gallery.html":["gallery.js"], "options.html":["options.js"], "batch.html":["batch.js"], "tasks.html":["tasks.js"], "capture.html":["capture.js"], "offscreen.html":["offscreen.js"], "diagnostics.html":["diagnostics.js"] };
for (const [html, scripts] of Object.entries(pages)) {
  const markup = fs.readFileSync(html, "utf8");
  const ids = [...markup.matchAll(/id="([^"]+)"/g)].map((match) => match[1]);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (duplicates.length) failures.push(`${html}: duplicate IDs ${[...new Set(duplicates)].join(", ")}`);
  const source = scripts.map((file) => fs.readFileSync(file, "utf8")).join("\n");
  for (const match of source.matchAll(/\$\("#([\w-]+)"\)/g)) if (!ids.includes(match[1])) failures.push(`${scripts.join(",")}: missing #${match[1]} in ${html}`);
  for (const file of [...markup.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((match) => match[1])) if (!fs.existsSync(file)) failures.push(`${html}: missing ${file}`);
}

const background = fs.readFileSync("background.js", "utf8");
const handlers = new Set([...background.matchAll(/message\.type === "([^"]+)"/g)].map((match) => match[1]));
for (const file of fs.readdirSync(".").filter((name) => name.endsWith(".js") && name !== "background.js")) {
  const source = fs.readFileSync(file, "utf8");
  for (const match of source.matchAll(/sendMessage\(\{[\s\S]{0,220}?type:\s*"([^"]+)"/g)) if (!["convertImage", "parsePage"].includes(match[1]) && !handlers.has(match[1])) failures.push(`${file}: unhandled message ${match[1]}`);
}

const manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
const context = { globalThis: {} }; vm.createContext(context); vm.runInContext(fs.readFileSync("engines.js", "utf8"), context);
const permissions = [...(manifest.host_permissions || []), ...(manifest.optional_host_permissions || [])];
for (const engine of context.globalThis.ENGINE_CATALOG) {
  const url = engine.home || engine.template; if (!url) continue;
  const host = new URL(url).hostname;
  if (!permissions.some((pattern) => pattern.includes("*://*/*") || pattern.includes(`://${host}/`))) failures.push(`engine ${engine.id}: ${host} has no host permission`);
}

for (const file of fs.readdirSync(".").filter((name) => name.endsWith(".html"))) {
  const source = fs.readFileSync(file, "utf8");
  if (/<[^>]+\son(?:click|load|error|change|input|submit|keydown|keyup)\s*=/i.test(source)) failures.push(`${file}: inline event handler violates MV3 CSP`);
}

if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log(`AUDIT_OK pages=${Object.keys(pages).length} engines=${context.globalThis.ENGINE_CATALOG.length} messages=${handlers.size}`);
