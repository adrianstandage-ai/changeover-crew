/* The story of a clean, the automatic messages (all off to begin with) and messages both ways. Made-up people only. */
import test from "node:test";
import assert from "node:assert/strict";
import { app, pair, day } from "./harness.mjs";
const { MSGS, evening, round } = await import("../src/news.js");

const NIGHT = t => Date.parse(day(0) + "T18:35:00Z") + (t || 0) * 36e5; // half past in the evening in London, summer or winter
async function start() {
  const S = await app(), p = await pair(S), A = b => ({ cookie: p.admin, body: b });
  const book = async d => { await S.req("/api/app/job", { cookie: p.host, body: { property_id: p.prop, date: d } }); return S.one("SELECT MAX(id) id FROM jobs").id; };
  const offer = id => S.req("/api/admin/app/assign", A({ job_id: id, team_id: p.tid })), yes = (id, accept = true) => S.req("/api/app/team/respond", { cookie: p.team, body: { id, accept } });
  const turn = (k, on = true) => S.req("/api/admin/app/msgs", A({ k, on })), story = id => S.all("SELECT kind,note,ok FROM news WHERE job_id=? ORDER BY id", id), kinds = id => story(id).map(n => n.kind === "told" ? "told " + n.note : n.kind);
  const to = who => S.mails.filter(m => m.to === who + "@example.test" && !/login link/.test(m.subject));
  const go = t => S.night(t);
  S.night = async t => { const real = Date.now; Date.now = () => t; try { await S.cron(undefined, t); } finally { Date.now = real; } };
  return { S, p, A, book, offer, yes, turn, story, kinds, to, go };
}

test("a clean writes its own story, from booking to done", async () => {
  const { S, p, book, offer, yes, kinds } = await start(), id = await book(day(0));
  await offer(id); await yes(id, false); await offer(id); await yes(id); await S.req("/api/app/team/done", { cookie: p.team, body: { id } });
  assert.deepEqual(kinds(id), ["booked", "offered", "told offered", "declined", "offered", "told offered", "yes", "done"]);
  const r = (await S.req("/api/admin/app/story?job=" + id, { cookie: p.admin })).j.story; assert.deepEqual([r[0].wname || "", r[1].wname], ["", "Test Cleaner"]);
  const second = await book(day(4)); await offer(second); await yes(second); await S.req("/api/app/job/cancel", { cookie: p.host, body: { id: second } });
  assert.deepEqual(kinds(second), ["booked", "offered", "told offered", "yes", "cancelled", "told off"]);
});
test("a host sees when each step happened, never who the cleaner is", async () => {
  const { S, p, book, offer, yes } = await start(), id = await book(day(3)); await offer(id); await yes(id);
  const r = await S.req("/api/app/me", { cookie: p.host }); assert.deepEqual(r.j.jobs[0].log.map(l => l.k).sort(), ["booked", "offered", "yes"]); assert.ok(!r.text.includes("Test Cleaner")); assert.ok(!r.text.includes("clean@example"));
  const o = await S.signin("other@example.test"); assert.deepEqual((await S.req("/api/app/me", { cookie: o })).j.jobs, []);
});
test("every new message is off, so real people get nothing new until Adrian says so", async () => {
  const { S, p, book, offer, yes, to, go, kinds } = await start(), list = (await S.req("/api/admin/app/msgs", { cookie: p.admin })).j.list;
  assert.equal(list.length, 11); assert.ok(list.every(m => m.on === false && m.title && m.text));
  const a = await book(day(1)), b = await book(day(2)); await offer(a); await yes(a); await offer(b); S.db.exec("UPDATE jobs SET updated_at='2020-01-01T00:00:00.000Z'");
  await S.req("/api/app/property", { cookie: p.host, body: { id: p.prop, name: "Seaview", notes: "New code 9" } }); await go(NIGHT());
  assert.deepEqual(to("host").map(m => m.subject), []); assert.deepEqual(to("clean").map(m => m.subject), ["New clean offered", "New clean offered"]);
  assert.ok(![...kinds(a), ...kinds(b)].some(k => /told [hc]_/.test(k)));
});
test("switched on, each goes to the right person once", async () => {
  const { S, p, book, offer, yes, turn, to, go, kinds } = await start(); for (const k of Object.keys(MSGS)) await turn(k);
  const a = await book(day(1)); await offer(a); await yes(a); const b = await book(day(2)); await offer(b); S.db.prepare("UPDATE jobs SET updated_at='2020-01-01T00:00:00.000Z' WHERE id=?").run(b);
  await go(NIGHT()); await go(NIGHT()); await go(NIGHT(1));
  assert.deepEqual(to("host").map(m => m.subject), ["We've got your booking: Seaview", "Cleaner confirmed: Seaview", "We've got your booking: Seaview", "Tomorrow: your clean at Seaview", "Still finding your cleaner: Seaview"]);
  assert.deepEqual(to("clean").map(m => m.subject).filter(s => !/offered/.test(s)), ["Tomorrow: Seaview", "Can you do this clean? Seaview"]);
  assert.ok(!to("host").some(m => m.body.includes("Test Cleaner"))); assert.ok(!to("clean").some(m => m.body.includes("4321") || m.body.includes("Secret Street")), "door codes and addresses stay in the app");
  await S.req("/api/app/property", { cookie: p.host, body: { id: p.prop, name: "Seaview", address: "1 Secret Street", city: "Hook", notes: "Door code 9" } }); await S.req("/api/app/property", { cookie: p.host, body: { id: p.prop, name: "Seaview", address: "1 Secret Street", city: "Hook", notes: "Door code 9" } });
  assert.equal(to("clean").filter(m => /New details/.test(m.subject)).length, 1); assert.ok(kinds(a).includes("told c_change"));
  await turn("c_day", false); const c = await book(day(5)); assert.ok(c); assert.equal((await S.req("/api/admin/app/msgs", { cookie: p.admin })).j.list.find(m => m.k === "c_day").on, false);
});
test("a clean that moves gets a fresh reminder for its new day", async () => {
  const { S, book, offer, yes, turn, to, go } = await start(); await turn("c_day"); const a = await book(day(1)); await offer(a); await yes(a); await go(NIGHT());
  S.db.prepare("UPDATE jobs SET date=? WHERE id=?").run(day(2), a); await go(NIGHT(24)); assert.equal(to("clean").filter(m => /Tomorrow/.test(m.subject)).length, 2);
});
test("a big evening is spread out and stays inside the free plan", async () => {
  const { S, p, turn, go } = await start(); for (const k of Object.keys(MSGS)) await turn(k);
  for (let i = 0; i < 40; i++) S.db.prepare("INSERT INTO jobs(property_id,host_id,team_id,date,status,updated_at) VALUES(?,?,?,?,?,'2020')").run(p.prop, 1, p.tid, i % 2 ? day(1) : day(2), i % 2 ? "accepted" : "offered");
  const f = S.fetched; await go(NIGHT()); assert.ok(S.last.queries < 50 && S.last.queries > 5); const n = S.one("SELECT COUNT(*) n FROM news WHERE kind='told'").n; assert.equal(n, 14); assert.ok(S.fetched - f < 45);
  await go(NIGHT(1)); assert.equal(S.one("SELECT COUNT(*) n FROM news WHERE kind='told'").n, 28);
});
test("the evening round is in London time, and calendars are read the rest of the day", () => {
  for (const [t, want] of [["2026-12-25T17:30:00Z", true], ["2026-07-01T16:30:00Z", true], ["2026-07-01T17:00:00Z", false], ["2026-07-01T19:30:00Z", false], ["2026-12-25T09:30:00Z", false]]) assert.equal(evening(Date.parse(t)), want, t);
});
test("a test message only ever goes to Adrian", async () => {
  const { S, p, A } = await start(), n = S.mails.length; assert.equal((await S.req("/api/admin/app/msgs", A({ k: "c_day", test: true }))).j.ok, true);
  assert.deepEqual(S.mails.slice(n).map(m => m.to), ["boss@example.test"]); assert.equal((await S.req("/api/admin/app/msgs", A({ k: "__proto__", on: true }))).status, 400);
  for (const cookie of [undefined, p.host, p.team]) { assert.equal((await S.req("/api/admin/app/msgs", { cookie, body: { k: "c_day", on: true } })).status, 401); assert.equal((await S.req("/api/admin/app/msg", { cookie, body: { user_id: 1, body: "x" } })).status, 401); }
});
test("messages go both ways and each person only sees their own", async () => {
  const { S, p, A, to } = await start(), me = async c => (await S.req("/api/app/me", { cookie: c })).j.msgs, uid = S.one("SELECT id FROM users WHERE email='host@example.test'").id;
  await S.req("/api/app/msg", { cookie: p.host, body: { body: "Can they bring towels?" } }); await S.req("/api/app/team/msg", { cookie: p.team, body: { body: "Running late" } });
  const crew = async () => (await S.req("/api/admin/app/crew", { cookie: p.admin })).j.msgs; assert.deepEqual((await crew()).map(m => [m.body, m.us, m.seen]), [["Running late", 0, 0], ["Can they bring towels?", 0, 0]]);
  assert.equal((await S.req("/api/admin/app/msg", A({ user_id: uid, body: "Yes, sorted." }))).j.sent, true); assert.equal(to("host").at(-1).subject, "A message from Adrian, Changeover Crew");
  assert.deepEqual((await me(p.host)).map(m => [m.body, m.us]), [["Can they bring towels?", 0], ["Yes, sorted.", 1]]); assert.deepEqual((await me(p.team)).map(m => m.body), ["Running late"]);
  await S.req("/api/app/msg/seen", { cookie: p.team, body: {} }); assert.equal(S.one("SELECT seen FROM crew_msgs WHERE us=1").seen, 0); await S.req("/api/app/msg/seen", { cookie: p.host, body: {} }); assert.equal(S.one("SELECT seen FROM crew_msgs WHERE us=1").seen, 1);
  assert.deepEqual((await crew()).map(m => m.seen), [1, 0, 1]); assert.equal((await S.req("/api/admin/app/msg", A({ user_id: 999, body: "x" }))).status, 404); assert.equal((await S.req("/api/admin/app/msg", A({ user_id: uid, body: " " }))).status, 400);
});
test("a queued test goes to Adrian once, the same way a cleaner's email does", async () => {
  const S = await app({ vars: { RESEND_API_KEY: "k" } }); await S.req("/api/health"); await S.cron(); const real = globalThis.fetch, sent = [];
  globalThis.fetch = async (u, o) => (String(u).includes("resend") ? (sent.push(JSON.parse(o.body)), new Response("{}")) : real(u, o));
  S.db.prepare("INSERT INTO settings(k,v) VALUES('msgs_test','[\"c_day\",\"c_wait\",\"nope\"]')").run(); await S.cron(); await S.cron(); globalThis.fetch = real;
  assert.deepEqual(sent.map(m => m.to[0]), ["boss@example.test", "boss@example.test"]); assert.ok(sent.every(m => /^Changeover Crew.*<.+>$/.test(m.from) && /^Test: /.test(m.subject)));
  assert.deepEqual(JSON.parse(S.one("SELECT v FROM settings WHERE k='msgs_tested'").v).out, { c_day: true, c_wait: true }); assert.equal(S.one("SELECT COUNT(*) n FROM settings WHERE k='msgs'").n, 0);
});
test("a one-off note goes once, at its time, to the people named and nobody else", async () => {
  const S = await app({ vars: { RESEND_API_KEY: "k" } }); await S.req("/api/health"); await S.cron(); const real = globalThis.fetch, sent = [];
  for (const [n, e, s] of [["Maria Pop", "maria@example.test", "new"], ["Dan", "", "new"], ["Ela", "ela@example.test", "new"], ["Gone", "gone@example.test", "lost"]]) S.db.prepare("INSERT INTO contacts(kind,name,email,status) VALUES('cleaner',?,?,?)").run(n, e, s);
  const id = n => S.one(`SELECT id FROM contacts WHERE name='${n}'`).id, put = ms => S.db.prepare("INSERT INTO settings(k,v) VALUES('note_once',?)").run(JSON.stringify({ at: new Date(Date.now() + ms).toISOString(), ids: [id("Maria Pop"), id("Dan"), id("Gone")], subject: "Quick one", text: "Hi {first}," }));
  globalThis.fetch = async (u, o) => (String(u).includes("resend") ? (sent.push(JSON.parse(o.body)), new Response("{}")) : real(u, o));
  put(3600e3); await S.cron(); assert.equal(sent.length, 0); S.db.prepare("DELETE FROM settings WHERE k='note_once'").run();
  put(-1000); await S.cron(); await S.cron(); assert.deepEqual(sent.map(m => [m.to[0], m.text]), [["maria@example.test", "Hi Maria,"]]); assert.equal(S.one("SELECT COUNT(*) n FROM outbox WHERE subject='Quick one' AND ok=1").n, 1);
  put(-4 * 3600e3); await S.cron(); globalThis.fetch = real; assert.equal(sent.length, 1); assert.equal(JSON.parse(S.one("SELECT v FROM settings WHERE k='note_sent'").v).late, true);
});
