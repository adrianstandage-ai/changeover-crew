import { test } from "node:test";
import assert from "node:assert/strict";
import { app } from "./harness.mjs";
import { readFileSync } from "node:fs";

const code = m => /code: ([\d ]+)/.exec(m.body)[1].replace(/ /g, "");
const ask = async (S, ip = "2.2.2.2", email = "boss@example.test") => { const r = await S.req("/api/admin/login", { body: { email }, ip }); return { r, n: r.cookie, mail: S.mails.at(-1) }; };
const type = (S, c, cookie, ip = "2.2.2.2") => S.req("/api/admin/code", { body: { code: c }, cookie, ip });

test("the admin code signs in the browser that asked, once", async () => {
  const S = await app(), { n, mail } = await ask(S), c = code(mail);
  assert.match(c, /^\d{8}$/);
  assert.equal((await type(S, c)).status, 400, "no asking cookie");
  assert.equal((await type(S, c, "cc_n=" + "a".repeat(24))).status, 400, "another browser");
  const ok = await type(S, c.slice(0, 4) + " " + c.slice(4), n);
  assert.equal(ok.status, 200); assert.match(ok.headers.get("set-cookie"), /cc_s=.*Max-Age=2592000/);
  assert.equal((await S.req("/api/admin/app", { cookie: ok.cookie })).status, 200);
  assert.equal((await type(S, c, n)).status, 400, "used up");
});
test("three wrong codes and that email is finished, and there is a limit across everyone", async () => {
  const S = await app(), { n, mail } = await ask(S), c = code(mail), bad = c === "00000000" ? "11111111" : "00000000";
  for (let i = 0; i < 3; i++) assert.equal((await type(S, bad, n)).status, 400);
  assert.equal((await type(S, c, n)).status, 400);
  for (let i = 0; i < 20; i++) S.db.prepare("INSERT INTO rl(k,ts) VALUES('acodeall',?)").run(Date.now());
  const b = await ask(S, "3.3.3.3");
  assert.equal((await type(S, code(b.mail), b.n, "3.3.3.3")).status, 400);
});
test("asking with someone else's email looks the same and sends nothing", async () => {
  const S = await app(), a = await ask(S, "4.4.4.4", "stranger@example.test");
  assert.equal(S.mails.length, 0); assert.deepEqual(a.r.j, { ok: true }); assert.match(a.n, /^cc_n=\w{24}$/);
});
test("old admin links open the admin if signed in, or explain", async () => {
  const S = await app(), c = await S.admin();
  assert.equal((await S.req("/admin/verify?t=old", { cookie: c })).headers.get("location"), "/admin");
  const r = await S.req("/admin/verify?t=old"); assert.equal(r.status, 303); assert.equal(r.headers.get("location"), "/admin#old");
});
test("opening the admin keeps you signed in, and logging out still ends every login", async () => {
  const S = await app(), c = await S.admin(), real = Date.now;
  assert.equal((await S.req("/api/admin/app", { cookie: c })).cookie, "", "fresh login isn't swapped");
  let next; try { Date.now = () => real() + 29 * 864e5; next = (await S.req("/api/admin/app", { cookie: c })).cookie; assert.match(next, /^cc_s=/);
    Date.now = () => real() + 31 * 864e5; assert.equal((await S.req("/api/admin/app", { cookie: c })).status, 401); assert.equal((await S.req("/api/admin/app", { cookie: next })).status, 200); } finally { Date.now = real; }
  await S.req("/api/admin/logout", { body: {}, cookie: c });
  assert.equal((await S.req("/api/admin/app", { cookie: next })).status, 401);
});
test("hosts and cleaners stay signed in too, and an old link opens the app", async () => {
  const S = await app(), c = await S.signin("host@example.test"), real = Date.now;
  assert.equal((await S.req("/api/app/me", { cookie: c })).cookie, "");
  let next; try { Date.now = () => real() + 59 * 864e5; next = (await S.req("/api/app/me", { cookie: c })).cookie; Date.now = () => real() + 70 * 864e5; assert.equal((await S.req("/api/app/me", { cookie: next })).status, 200); } finally { Date.now = real; }
  assert.equal((await S.req("/app/verify?t=old", { cookie: c })).headers.get("location"), "/app");
  assert.equal((await S.req("/app/verify?t=old")).headers.get("location"), "/app#old");
  S.db.prepare("UPDATE users SET sv=sv+1").run();
  assert.equal((await S.req("/api/app/me", { cookie: next })).status, 401);
});
test("the two home screen apps don't overlap", () => {
  const m = f => JSON.parse(readFileSync(new URL("../public/" + f, import.meta.url)));
  assert.equal(m("app.webmanifest").scope, "/app"); assert.equal(m("admin.webmanifest").scope, "/admin");
});
