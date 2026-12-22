// Check source ownership and Vitest discovery without loading any test or database.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const read = file => fs.readFileSync(file, "utf8");
const sources = new Set();
const ids = new Set();
const registered = new Set();
const roots = ["apps/api/security-tests", "apps/api/tests", "apps/web/src", "packages/shared/tests"];
for (const root of roots) {
  if (!fs.existsSync(root)) continue;
  for (const file of fs.readdirSync(root, { recursive: true })) {
    if (/\.(test|spec)\.[cm]?[jt]sx?$/.test(file)) {
      sources.add(root + "/" + file.replaceAll("\\", "/"));
    }
  }
}
const docs = "docs/specifications";
for (const dir of fs.readdirSync(docs).filter(name => name.startsWith("SPEC-"))) {
  const registry = read(docs + "/" + dir + "/SCREEN_REGISTRY.md");
  for (const line of registry.split("\n").filter(line => /^\|SPEC-\d+-TC-/.test(line))) {
    const [, id, file] = line.split("|");
    assert(/^SPEC-\d{4}-TC-\d{3,}$/.test(id) && dir.startsWith(id.split("-TC-")[0] + "-"), id);
    assert(!ids.has(id), "Duplicate test ID " + id);
    assert(sources.has(file), "Missing test " + file);
    ids.add(id);
    registered.add(file);
  }
}
const patterns = [];
for (const app of ["apps/api", "apps/web"]) {
  for (const name of fs.readdirSync(app).filter(f => /^vitest.*\.config\.ts$/.test(f))) {
    const include = read(app + "/" + name).match(/\binclude:\s*\[([^\]]*)\]/)?.[1];
    assert(include, "Review Vitest discovery in " + name);
    for (const [, glob] of include.matchAll(/["']([^"']+)["']/g)) {
      patterns.push(path.posix.join(app, glob));
    }
  }
}
for (const file of sources) {
  assert(registered.has(file), "Unregistered test " + file);
  assert(patterns.some(pattern => path.matchesGlob(file, pattern)), "No Vitest include for " + file);
}
assert(sources.size > 0);
console.log(sources.size + " test files registered and matched by Vitest configuration");
