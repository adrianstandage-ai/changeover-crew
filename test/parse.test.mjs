/* The pages' scripts aren't built, so one stray quote mark would leave a blank page. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const dir = new URL("../public/", import.meta.url);

test("every script a page loads can be read", () => {
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".js"))) assert.doesNotThrow(() => new vm.Script(fs.readFileSync(new URL(f, dir), "utf8"), { filename: f }), f);
});
