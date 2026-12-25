/* "Same days next week?": the weekly question, the answers and who gets asked. Made-up people only. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { app, pair, PROFILE } from "./harness.mjs";
const { monday, weekLetter, thursday } = await import("../src/week.js");
const add = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10), T = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" }), NEXT = add(monday(T), 7);
/* Thursday 11:00 in London, in the week before NEXT. */
const THU = (h = 11) => { const d = add(monday(T), 3); const t = Date.parse(`${d}T${h}:00:00Z`), off = Number(new Date(t).toLocaleString("en-GB", { timeZone: "Europe/London", hour: "2-digit", hour12: false })) - h; return t - off * 36e5; };
const FULL = { name: "Maria Test", avail: { mon: ["morning"], wed: ["morning"], fri: ["morning"] }, rate1: "45", rate2: "60", hourly: "18", ins: "yes", kit: "yes", drives: "yes", r1n: "A", r1p: "07700900111", r2n: "B", r2p: "07700900112" };
async function start() {
  const S = await app(), p = await pair(S), A = body => ({ cookie: p.admin, body });
  const person = (name, email, d = FULL, x = {}) => { const id = Number(S.db.prepare("INSERT INTO contacts(kind,status,name,email,phone,chk_ins,rtw,rtw_date,rtw_how,created_at) VALUES('cleaner','won',?,?,'07700900301','verified',?,'2026-01-01','passport','2026-01-01')").run(name, email, x.rtw ?? "yes").lastInsertRowid); S.db.prepare("INSERT INTO profiles(contact_id,data) VALUES(?,?)").run(id, JSON.stringify(d)); return id; };
  const row = async id => (await S.req("/api/admin/list", { cookie: p.admin })).j.rows.find(r => r.id === id), link = async id => "/api/week?" + /week\?(c=[\w-]+)/.exec((await row(id)).nd.wk)[1];
  const weeks = async () => (await S.req("/api/admin/app", { cookie: p.admin })).j.weeks, to = e => S.mails.filter(m => m.to === e), cron = t => S.cron("*/30 * * * *", t);
  /* the made-up cleaner who has the app, on the people list too, free Mon Wed Fri */
  const inApp = () => { S.db.exec("DELETE FROM profiles WHERE user_id=" + p.tid); S.db.prepare("INSERT INTO profiles(user_id,data) VALUES(?,?)").run(p.tid, JSON.stringify({ ...PROFILE, avail: FULL.avail })); return S.one("SELECT id FROM contacts WHERE kind='cleaner' AND lower(email)='clean@example.test'")?.id ?? person("Test Cleaner", "clean@example.test"); };
  return { S, p, A, person, row, link, weeks, to, cron, inApp, on: () => S.req("/api/admin/app/msgs", A({ k: "c_week", on: true })), off: () => S.db.prepare("SELECT date FROM team_off WHERE user_id=? ORDER BY date").all(p.tid).map(x => x.date) };
}
test("weeks start on a Monday, and the question goes on a Thursday late morning", () => {
  assert.deepEqual(["2026-12-25", "2026-12-27", "2026-12-28", "2027-01-03"].map(monday), ["2026-12-21", "2026-12-21", "2026-12-28", "2026-12-28"]);
  assert.equal(thursday(Date.parse("2027-01-07T11:00:00Z")), true); assert.equal(thursday(Date.parse("2027-01-07T10:30:00Z")), false); assert.equal(thursday(Date.parse("2027-01-08T11:00:00Z")), false); assert.equal(thursday(Date.parse("2027-07-08T10:00:00Z")), true, "summer time");
  const m = weekLetter({ first: "Maria", week: "2027-01-04", days: ["mon", "wed", "fri"], link: "https://x/week?c=1" }); assert.match(m.text, /free on Monday, Wednesday and Friday\.\n\nIs next week \(4 to 10 January\) the same\?/); assert.match(m.html, /href="https:\/\/x\/week\?c=1&amp;a=yes"/); assert.doesNotMatch(weekLetter({ first: '<b>"', week: "2027-01-04", days: ["mon"], link: "x" }).html, /<b>/);
  assert.match(weekLetter({ first: "Ana", week: "2026-12-28", days: ["mon", "fri"], link: "x" }, "ro").text, /luni și vineri.*\n\n.*28 decembrie – 3 ianuarie/);
});
test("it stays off until Adrian says so, then asks only people who can work, once a week", async () => {
  const { S, person, cron, to, on, link } = await start(), M = "maria@example.test"; person("Maria Test", M); const ann = person("Ann Done", "ann@example.test"); person("No Check", "no@example.test", FULL, { rtw: "" }); person("Half Done", "half@example.test", { ...FULL, kit: "" }); person("No Email", "");
  await cron(THU()); assert.equal(to(M).length, 0); await on(); await S.req(await link(ann), { body: { same: true } });
  await cron(THU(10)); assert.equal(to(M).length, 0); await cron(THU()); await cron(THU() + 30 * 60e3); assert.equal(to(M).length, 1); assert.match(to(M)[0].body, /a=yes/);
  for (const e of ["ann", "no", "half"]) assert.equal(to(e + "@example.test").length, 0, e); assert.equal(S.one("SELECT COUNT(*) n FROM outbox WHERE kind='c_week' AND ok=1").n, 1);
});
test("yes or new days from the link, with no sign-in, and nothing private on show", async () => {
  const { S, person, link, weeks, row } = await start(), id = person("Maria Test", "maria@example.test"), u = await link(id);
  const g = (await S.req(u)).j; assert.deepEqual([g.first, g.week, g.plan, g.said], ["Maria", NEXT, ["mon", "wed", "fri"], null]); assert.doesNotMatch(JSON.stringify(g), /07700|example\.test|45/); assert.equal((await weeks()).length, 0, "looking isn't answering");
  assert.equal((await S.req(u, { body: { same: true } })).j.said.same, true); let w = (await weeks())[0]; assert.deepEqual([w.id, w.week, w.days, w.same, w.by], [id, NEXT, ["mon", "wed", "fri"], 1, "link"]);
  await S.req(u, { body: { days: ["sat", "mon", "zzz"] } }); w = (await weeks())[0]; assert.deepEqual([w.days, w.same], [["mon", "sat"], 0]); assert.deepEqual((await row(id)).pf.avail, FULL.avail, "their usual days stay as they were");
  const [a, b] = [u.replace(NEXT, add(NEXT, 7)), u.replace("c=" + id, "c=" + (id + 1))]; for (const bad of [a, b, "/api/week", "/api/week?c=1-2"]) assert.equal((await S.req(bad, { body: { same: true } })).status, 400); assert.equal((await S.req(u, { body: {} })).status, 400);
});
test("in the app: the calendar and the week always agree, and a booked clean can't be dropped", async () => {
  const { S, p, weeks, off, inApp } = await start(), id = inApp(), W = body => S.req("/api/app/team/week", { cookie: p.team, body: { week: NEXT, ...body } });
  assert.deepEqual((await S.req("/api/app/me", { cookie: p.team })).j.weeks, []);
  S.db.prepare("INSERT INTO jobs(property_id,host_id,team_id,date,status) VALUES(?,?,?,?,'accepted')").run(p.prop, p.hid ?? 1, p.tid, NEXT);
  const r = (await W({ days: ["fri", "sat"] })).j; assert.deepEqual([r.days, r.same], [["mon", "fri", "sat"], false]); assert.deepEqual(off(), [add(NEXT, 2)], "Wednesday is marked off");
  await S.req("/api/app/team/off", { cookie: p.team, body: { date: add(NEXT, 4), on: true } }); assert.deepEqual((await weeks()).find(w => w.id === id).days.sort(), ["mon", "sat"]);
  await S.req("/api/app/team/off", { cookie: p.team, body: { date: add(NEXT, 4), on: false } }); assert.ok((await weeks()).find(w => w.id === id).days.includes("fri"));
  assert.equal((await W({ week: add(NEXT, -14), same: true })).status, 400); assert.equal((await W({ week: add(NEXT, 1), same: true })).status, 400); assert.equal((await S.req("/api/app/team/week", { cookie: p.host, body: { week: NEXT, same: true } })).status, 404);
});
test("a holiday already marked is left out of the question", async () => {
  const { S, p, inApp, row } = await start(), id = inApp(); await S.req("/api/app/team/off", { cookie: p.team, body: { date: add(NEXT, 2), on: true } });
  assert.match((await row(id)).nd.wk, /free on Monday and Friday\./); await S.req("/api/app/team/week", { cookie: p.team, body: { week: NEXT, same: true } }); assert.deepEqual((await S.req("/api/app/me", { cookie: p.team })).j.weeks, [{ week: NEXT, days: ["mon", "fri"], same: false }]);
});
test("Adrian can fill it in for someone, nobody else can, and it goes when they're deleted", async () => {
  const { S, p, A, person, weeks } = await start(), id = person("Maria Test", "maria@example.test");
  for (const cookie of [undefined, p.host, p.team]) assert.equal((await S.req("/api/admin/week", { cookie, body: { id, week: NEXT, same: true } })).status, 401);
  await S.req("/api/admin/week", A({ id, week: NEXT, days: ["tue"] })); assert.deepEqual([(await weeks())[0].days, (await weeks())[0].by], [["tue"], "you"]); assert.equal((await S.req("/api/admin/week", A({ id: 999, week: NEXT, same: true }))).status, 404);
  await S.req("/api/admin/delete", A({ id })); assert.equal(S.one("SELECT COUNT(*) n FROM weeks").n, 0);
});

test("the app invite is off, then goes once to cleaners who have everything, and gives them their login", async () => {
  const { S, p, A, person, to, cron } = await start(), at = Date.parse(T + "T10:30:00Z") - (Number(new Date(T + "T10:30:00Z").toLocaleString("en-GB", { timeZone: "Europe/London", hour: "2-digit", hour12: false })) - 10) * 36e5, M = "maria@example.test";
  person("Maria Test", M, { ...FULL, langs: "Romanian" }); person("No Check", "no@example.test", FULL, { rtw: "" }); person("Half Done", "half@example.test", { ...FULL, kit: "" }); person("Was Removed", "gone@example.test"); S.db.exec("INSERT INTO users(email,role,off) VALUES('gone@example.test','team',1)");
  await cron(at); assert.equal(to(M).length, 0); assert.ok(!S.one("SELECT 1 x FROM users WHERE email='" + M + "'"));
  await S.req("/api/admin/app/msgs", A({ k: "c_ready", on: true })); await cron(at - 30 * 60e3); assert.equal(to(M).length, 0, "only at half past ten"); await cron(at); await cron(at);
  assert.equal(to(M).length, 1); assert.match(to(M)[0].subject, /^Maria, ești gata/); for (const e of ["no", "half", "gone"]) assert.equal(to(e + "@example.test").length, 0, e); assert.equal(S.one("SELECT off FROM users WHERE email='gone@example.test'").off, 1);
  const me = (await S.req("/api/app/me", { cookie: await S.signin(M) })).j; assert.deepEqual([me.user.role, me.user.lang, Object.keys(me.profile.avail)], ["team", "ro", ["mon", "wed", "fri"]]);
});
test("Romanian numbers: none and a few stay plain, twenty and up take 'de'", async () => {
  const js = (await import("node:fs")).readFileSync(new URL("../public/app.js", import.meta.url), "utf8"), f = new Function("L", "T", js.match(/function N\(n,one,lots\)\{.*\}/)[0] + ";return N")("ro", x => x);
  assert.deepEqual([0, 1, 5, 19, 20, 100, 101].map(n => f(n, "a", "b")), ["0 b", "1 a", "5 b", "19 b", "20 de b", "100 de b", "101 b"]);
});
