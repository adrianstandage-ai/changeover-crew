/* The app and the admin load the website's style.css too, so a loose style there can break a screen here. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read = f => fs.readFileSync(new URL("../public/" + f, import.meta.url), "utf8");

test("a website style can't leak into the app or the admin", () => {
  const loose = new Set(); for (const [, sel] of read("style.css").replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{/g)) for (const s of sel.split(",")) { const m = s.trim().match(/^\.([\w-]+)$/); if (m) loose.add(m[1]); }
  const shared = new Set(["brand", "vh", "stats"]); // meant to be shared, or fully set again in app.css
  for (const f of ["app.js", "admin.js"]) { const used = new Set([...read(f).matchAll(/class="([^"'<>]*)/g)].flatMap(m => m[1].split(/\s+/)));
    assert.deepEqual([...used].filter(c => loose.has(c) && !shared.has(c)), [], f + " uses names style.css styles everywhere. Scope them in style.css, like .cost .big"); }
});
