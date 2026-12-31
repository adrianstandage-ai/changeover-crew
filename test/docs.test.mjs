/* Sending an insurance certificate, answering one clean from a link, and the practice run. Made-up people only. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { app, day, pair } from "./harness.mjs";
const JPG = "\u00ff\u00d8\u00ff\u00e0 made-up photo", bytes = s => Uint8Array.from(s, c => c.charCodeAt(0));
const NEARLY = { name: "Maria Test", avail: { mon: ["morning"] }, rate1: "45", rate2: "60", hourly: "18", ins: "soon", kit: "yes", drives: "yes", r1n: "A", r1p: "07700900111", r2n: "B", r2p: "07700900112" };
/* The harness only sends text, so files go in as a raw request. */
async function start() {
  const S = await app(), p = await pair(S), send = (path, b, cookie, ip = "7.7.7.7") => S.raw(path, b, cookie, ip);
  const id = Number(S.db.prepare("INSERT INTO contacts(kind,status,name,email,phone,rtw,rtw_date,rtw_how,created_at) VALUES('cleaner','won','Maria Test','maria@example.test','07700900301','yes','2026-01-01','passport','2026-01-01')").run().lastInsertRowid); S.db.prepare("INSERT INTO profiles(contact_id,data) VALUES(?,?)").run(id, JSON.stringify(NEARLY));
  const row = async (n = id) => (await S.req("/api/admin/list", { cookie: p.admin })).j.rows.find(r => r.id === n), c = /finish\?(c=[\w-]+)/.exec((await row()).nd.link)[1];
  return { S, p, id, row, c, send, certs: () => [...S.files.keys()].filter(k => k.startsWith("certs/")) };
}
test("a photo from the link reaches Adrian, and only Adrian can open it", async () => {
  const { S, p, id, row, c, send, certs } = await start(); assert.deepEqual((await row()).nd.need, ["ins"]);
  const r = await send("/api/doc?" + c, bytes(JPG)); assert.deepEqual([r.status, r.j.need], [200, []]); assert.equal(certs().length, 1); assert.match(certs()[0], new RegExp(`^certs/${id}/[\\w-]{36}\\.jpg$`));
  assert.match(S.mails.at(-1).subject, /Maria Test sent their insurance certificate/); assert.equal(S.mails.at(-1).to, "boss@example.test");
  const n = (await row()).nd; assert.ok(n.doc && n.cert); assert.deepEqual(n.need, []);
  const f = await S.req("/api/admin/doc?id=" + n.doc, { cookie: p.admin }); assert.equal(f.status, 200); assert.equal(f.headers.get("content-type"), "image/jpeg"); assert.equal(f.headers.get("x-content-type-options"), "nosniff"); assert.match(f.headers.get("cache-control"), /no-store/);
  for (const cookie of [undefined, p.team, p.host]) assert.equal((await S.req("/api/admin/doc?id=" + n.doc, { cookie })).status, 401);
  assert.equal((await S.req("/api/finish?" + c, { body: { doc: true } })).j.ok, true, "sending nothing else is fine"); assert.equal((await S.req("/api/finish?" + c, { body: {} })).status, 400);
});
test("sent isn't checked: no app, no weekly question, until Adrian saves it", async () => {
  const { S, p, id, row, c, send } = await start(), A = body => ({ cookie: p.admin, body }), to = () => S.mails.filter(m => m.to === "maria@example.test"), at = new Date().setUTCHours(10, 40, 0, 0), go = async () => { for (const h of [0, 1]) await S.cron("*/30 * * * *", at - h * 36e5); };
  await S.req("/api/admin/app/msgs", A({ k: "c_ready", on: true })); await send("/api/doc?" + c, bytes("%PDF-1.7 made up")); await go(); assert.equal(to().length, 0);
  assert.equal((await S.req("/api/admin/ins", A({ id, who: "Acme", lim: "1000000", until: day(200), seen: true }))).status, 200); const n = (await row()).nd; assert.equal(n.cert, ""); assert.ok(n.doc, "it can still be opened"); await go(); assert.equal(to().length, 1); assert.match(to()[0].body, /home screen/);
});
test("one Adrian can't read is asked for again, only the last three are kept, and deleting the person deletes the files", async () => {
  const { S, p, id, row, c, send, certs } = await start(); await send("/api/doc?" + c, bytes(JPG)); await S.req("/api/admin/docno", { cookie: p.admin, body: { id } }); assert.deepEqual((await row()).nd.need, ["insp"]);
  for (let i = 0; i < 4; i++) await send("/api/doc?" + c, bytes("\u0089PNG" + i)); assert.equal(certs().length, 3); assert.equal(S.one("SELECT COUNT(*) n FROM docs").n, 3);
  await S.req("/api/admin/delete", { cookie: p.admin, body: { id } }); assert.equal(certs().length, 0); assert.equal(S.one("SELECT COUNT(*) n FROM docs").n, 0);
});
test("anything that isn't a photo or a PDF, is too big, or has a wrong link is turned away", async () => {
  const { c, send, certs } = await start(), big = new Uint8Array(5e6 + 1); big.set([0xff, 0xd8, 0xff]);
  assert.equal((await send("/api/doc?" + c, bytes("<script>alert(1)</script>"))).status, 400); assert.equal((await send("/api/doc?" + c, big)).status, 413); assert.equal((await send("/api/doc?c=1-abc", bytes(JPG))).status, 400); assert.equal((await send("/api/app/team/doc", bytes(JPG))).status, 401); assert.equal((await send("/api/finish?" + c, new Uint8Array(3e5))).status, 413, "other pages keep the small limit");
  assert.equal(certs().length, 0); for (let i = 0; i < 12; i++) await send("/api/doc?" + c, bytes(JPG), undefined, "6.6.6." + i); assert.equal((await send("/api/doc?" + c, bytes(JPG), undefined, "6.6.7.1")).status, 429);
});
test("from inside the app too, and the app says it's being checked", async () => {
  const { S, p, send } = await start(); S.db.prepare("UPDATE contacts SET ins='',chk_ins='' WHERE id=?").run(p.cid); assert.equal((await send("/api/app/team/doc", bytes(JPG), p.team)).status, 200); assert.equal((await send("/api/app/team/doc", bytes(JPG), p.host)).status, 404);
  assert.deepEqual((await S.req("/api/app/me", { cookie: p.team })).j.checks, { rtw: true, ins: false, cert: true, ref: false });
});
test("one clean answered from its link: no sign-in, no address, and only by the cleaner it was offered to", async () => {
  const { S, p } = await start(), A = body => ({ cookie: p.admin, body }), offer = async () => { await S.req("/api/app/job", { cookie: p.host, body: { property_id: p.prop, date: day(5) } }); const id = S.one("SELECT MAX(id) n FROM jobs").n; await S.req("/api/admin/app/assign", A({ job_id: id, team_id: p.tid })); return { id, u: "/api/job?" + /job\?(c=[\w-]+)/.exec(S.mails.filter(m => m.to === "clean@example.test").at(-1).body)[1] }; };
  const { id, u } = await offer(), g = await S.req(u); assert.deepEqual([g.j.first, g.j.job.pname, g.j.job.status, g.j.job.past], ["Test", "Seaview", "offered", false]); assert.doesNotMatch(g.text, /Secret Street|4321|example\.test/); assert.equal(S.one("SELECT status FROM jobs WHERE id=?", id).status, "offered", "opening it changes nothing");
  assert.equal((await S.req("/api/admin/app", { cookie: p.admin })).j.jobs.find(j => j.id === id).ask.split("?")[1], u.split("?")[1]);
  for (const bad of [u.replace(`c=${id}-`, `c=${id + 1}-`), u.replace(`-${p.tid}-`, `-${p.tid + 1}-`), "/api/job", "/api/job?c=1-1-x"]) assert.equal((await S.req(bad, { body: { accept: true } })).status, 400);
  assert.equal((await S.req(u, { body: { accept: "yes" } })).status, 400); assert.equal((await S.req(u, { body: { accept: true } })).j.said, "yes"); assert.equal(S.one("SELECT status FROM jobs WHERE id=?", id).status, "accepted"); assert.match(S.mails.at(-1).subject, /accepted a clean/);
  assert.equal((await S.req(u, { body: { accept: false } })).status, 400, "a yes can't be taken back from the link"); assert.equal(S.one("SELECT status FROM jobs WHERE id=?", id).status, "accepted");
  S.db.prepare("UPDATE jobs SET team_id=NULL,status='requested' WHERE id=?").run(id); assert.equal((await S.req(u)).j.job, null, "given to someone else"); S.db.prepare("UPDATE jobs SET team_id=?,status='offered' WHERE id=?").run(p.tid, id);
  assert.equal((await S.req(u, { body: { accept: false } })).j.said, "no"); assert.equal(S.one("SELECT status FROM jobs WHERE id=?", id).status, "requested");
  S.db.prepare("UPDATE jobs SET team_id=?,status='offered',date=? WHERE id=?").run(p.tid, day(-1), id); await S.req(u, { body: { accept: true } }); assert.equal(S.one("SELECT status FROM jobs WHERE id=?", id).status, "offered", "not once the day has gone");
  S.db.prepare("UPDATE jobs SET date=? WHERE id=?").run(day(5), id); S.db.prepare("UPDATE contacts SET rtw='' WHERE id=?").run(p.cid); assert.equal((await S.req(u, { body: { accept: true } })).j.code, "rtw", "the same checks as the app"); S.db.prepare("UPDATE users SET off=1 WHERE id=?").run(p.tid); assert.equal((await S.req(u)).status, 400);
});
test("the practice run touches nothing", async () => {
  const S = await app(); await S.req("/api/areas"); const before = S.all("SELECT * FROM users").length; for (const l of ["en", "ro"]) { const m = (await S.req("/api/practice?l=" + l)).j.mail; assert.deepEqual(Object.keys(m), ["need", "ready", "offer", "day", "week"]); for (const k in m) assert.ok(m[k].title && m[k].text, k); assert.match(m.offer.text, /\/job\?c=practice/); }
  assert.equal(S.mails.length, 0); assert.equal(S.all("SELECT * FROM users").length, before);
  for (const u of ["/api/job?c=practice", "/api/week?c=practice", "/api/finish?c=practice"]) assert.equal((await S.req(u, { body: { accept: true } })).status, 400, "the real server knows nobody called practice");
  // On a real page the practice script must leave everything alone.
  const src = readFileSync(new URL("../public/practice.js", import.meta.url), "utf8"), fetch = () => "real", window = { fetch }; new Function("location", "window", "Storage", "document", "localStorage", src)({ pathname: "/finish", search: "?c=12-abc" }, window, null, null, null); assert.equal(window.fetch, fetch);
});
