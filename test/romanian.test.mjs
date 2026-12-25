/* The cleaner side of the app in Romanian: nothing missing, nothing left in English, and only for cleaners. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { app, day, pair } from "./harness.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), js = read("public/app.js");
const RO = new Function("window", read("public/app-ro.js") + ";return window.CC_APP_RO")({});
const part = (a, b) => js.slice(js.indexOf(a), js.indexOf(b, js.indexOf(a)));

/* The words inside each T(...) and N(...), minus the ones only compared against. */
function used(src) {
  const out = new Set();
  for (const m of src.matchAll(/\b[TN]\(/g)) {
    let i = m.index + m[0].length, d = 1, s = ""; for (; d && i < src.length; i++) { const c = src[i]; if (c === '"') { const e = src.indexOf('"', i + 1); const w = src.slice(i + 1, e); if (!/[=]=$/.test(src.slice(i - 3, i)) && !/^(<|=)/.test(w)) s += "\u0000" + w; i = e; } else if (c === "(") d++; else if (c === ")") d--; }
    s.split("\u0000").filter(w => /[A-Za-z]{2}/.test(w) && !/[<>]/.test(w)).forEach(w => out.add(w));
  }
  return out;
}
test("every line a cleaner can read has a Romanian one, with the same gaps to fill", () => {
  assert.doesNotMatch(js, /[a-z][TN]\("/, "a word has run into T(");
  const words = used(js); assert.ok(words.size > 120, "found " + words.size);
  const prof = part("function profileView()", "function saveProfile()"); // labels are written plain here and translated where they're drawn
  for (const m of prof.matchAll(/(?:\b[FAC]|pr)\("\w+","([^"]+)"|\["[^"\]]*","([^"]+)"[\],]/g)) { const w = m[1] || m[2]; if (/^[A-Z0-9]/.test(w)) words.add(w); }
  for (const m of part("var SK=", "];").matchAll(/"([A-Z][^"]+)"/g)) words.add(m[1]);
  for (const m of /SH=\{([^}]+)\}/.exec(js)[1].matchAll(/"([^"]+)"/g)) words.add(m[1]);
  assert.deepEqual([...words].filter(w => !Object.hasOwn(RO, w)), []);
  for (const [en, ro] of Object.entries(RO)) { assert.ok(ro.trim(), en); assert.deepEqual(ro.match(/%\d/g), en.match(/%\d/g), en); assert.doesNotMatch(ro, /[şţŞŢ]/, "use ș and ț with a comma: " + ro); }
});
test("no English is written straight into a cleaner's screen", () => {
  const src = ["function teamJob|function calendar", "function teamHome|function profileView", "function profileView|function saveProfile", "function langRow|/* ----"].map(x => part(...x.split("|"))).join("\n");
  const loose = [...src.matchAll(/>([^<>'"+]*[a-z]{3}[^<>'"+]*)</g)].map(m => m[1].trim()).filter(w => /^[A-Z][a-z]/.test(w)); assert.deepEqual(loose, []);
});
test("every error a cleaner can get back has a Romanian one", () => {
  const s = read("src/app.js"), team = s.slice(s.indexOf("export async function answer("), s.indexOf("/* ---------- public app API")) + s.slice(s.indexOf('if (p === "/api/app/team/respond")'), s.indexOf("/* ---------- admin side")) + read("src/docs.js").split("/* The admin opens one")[0].replace(/`[^`]*`/g, ""), login = s.slice(s.indexOf('if (p === "/api/app/login"'), s.indexOf('if (p === "/app/verify")'));
  const errs = [...(team + login).matchAll(/"([A-Z][^"]{8,}[.])"/g)].map(m => m[1]).filter(e => !/^(We need to do a quick right to work|Avem nevoie|Prima dobbiamo)/.test(e)); assert.ok(errs.length > 8);
  assert.deepEqual(errs.filter(e => !Object.hasOwn(RO, e)), []);
});
test("a cleaner's choice of language is kept, and their alerts and emails follow it", async () => {
  const S = await app(), p = await pair(S); await S.req("/api/app/lang", { cookie: p.team, body: { lang: "ro" } }); assert.equal((await S.req("/api/app/me", { cookie: p.team })).j.user.lang, "ro");
  await S.req("/api/admin/app/notice", { cookie: p.admin, body: { kind: "cover", title: "27 Dec?" } }); assert.match((await S.req("/api/app/alert", { cookie: p.team })).j.title, /Poți lucra/);
  await S.req("/api/admin/app/msg", { cookie: p.admin, body: { user_id: p.tid, body: "Salut" } }); assert.match(S.mails.at(-1).subject, /^Mesaj de la Adrian/);
  await S.req("/api/app/job", { cookie: p.host, body: { property_id: p.prop, date: day(3) } }); await S.req("/api/admin/app/assign", { cookie: p.admin, body: { job_id: 1, team_id: p.tid } }); assert.match(S.mails.at(-1).subject, /Lucrare nouă/);
});
