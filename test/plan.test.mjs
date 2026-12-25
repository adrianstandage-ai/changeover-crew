/* Planning ahead: what each clean needs, what clears by itself, and the emails that chase Adrian. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { app, day, pair } from "./harness.mjs";

/* A clean booked a fortnight before the real "today", so deadlines aren't softened for being new. */
const clean = (S, p, n, { status = "requested", team = status === "requested" ? null : p.tid, old = 14 } = {}) => {
  const at = day(-old) + "T09:00:00.000Z", id = Number(S.db.prepare("INSERT INTO jobs(property_id,host_id,team_id,date,checkout_time,status,created_at,updated_at) VALUES(?,(SELECT id FROM users WHERE email='host@example.test'),?,?,'11:00',?,?,?)").run(p.prop, team, day(n), status, at, at).lastInsertRowid);
  S.db.prepare("UPDATE news SET at=? WHERE job_id=?").run(at, id); return id;
};
const setup = async o => { const S = await app(o), p = await pair(S); S.mails.length = 0; S.db.prepare("UPDATE users SET terms='4'").run(); S.db.prepare("UPDATE contacts SET chk_ins='verified'").run(); return { S, p }; };
const plan = async (S, p) => (await S.req("/api/admin/app", { cookie: p.admin })).j.plan;
const step = async (S, p, id, k) => (await plan(S, p)).jobs.find(j => j.id === id).steps.find(s => s.k === k);
const tick = (S, p, id, k, on = true) => S.req("/api/admin/tick", { cookie: p.admin, body: { id, k, on } });
const nags = S => S.mails.filter(m => /Who it hurts/.test(m.body));
const evening = () => { const d = new Date(); for (const h of [17, 16]) { d.setUTCHours(h, 30, 0, 0); if (d.toLocaleString("en-GB", { timeZone: "Europe/London", hour: "2-digit", hour12: false }) === "17") break; } return d.getTime(); };

test("steps clear by themselves as the clean gets sorted", async () => {
  const { S, p } = await setup(), id = clean(S, p, 9);
  assert.equal((await step(S, p, id, "who")).late, 1, "picking someone is due 10 days before"); assert.equal((await step(S, p, id, "yes")).wait, 1); assert.equal((await step(S, p, id, "way")).ok, true);
  await S.req("/api/admin/app/assign", { cookie: p.admin, body: { job_id: id, team_id: p.tid } });
  assert.equal((await step(S, p, id, "who")).ok, true); assert.equal((await step(S, p, id, "rtw")).ok, true); assert.equal((await step(S, p, id, "yes")).ok, false); assert.equal((await step(S, p, id, "pay")).wait, 1);
  await S.req("/api/app/team/respond", { cookie: p.team, body: { id, accept: true } });
  assert.equal((await step(S, p, id, "yes")).ok, true); const pay = await step(S, p, id, "pay"); assert.match(pay.t, /Send .* the invoice/); assert.equal(pay.late, 0);
});
test("a clean booked at short notice gets a fair deadline, not one that has already gone", async () => {
  const { S, p } = await setup(), id = clean(S, p, 3, { old: 0 }), st = await step(S, p, id, "who"); assert.equal(st.due, day(1)); assert.equal(st.late, 0);
});
test("a tick sticks, can be undone, and needs doing again if the clean moves", async () => {
  const { S, p } = await setup(), id = clean(S, p, 2, { status: "accepted" });
  assert.equal((await tick(S, p, id, "told")).j.ok, true); assert.equal((await step(S, p, id, "told")).hand, 1);
  await tick(S, p, id, "told", false); assert.equal((await step(S, p, id, "told")).ok, false);
  await tick(S, p, id, "told"); S.db.prepare("UPDATE jobs SET date=? WHERE id=?").run(day(4), id); assert.equal((await step(S, p, id, "told")).ok, false);
});
test("nobody can tick away a missing cleaner, a right to work check or an unpaid invoice", async () => {
  const { S, p } = await setup(), a = clean(S, p, 5); assert.equal((await tick(S, p, a, "who")).status, 400);
  const b = clean(S, p, 6, { status: "accepted" }); S.db.prepare("UPDATE contacts SET rtw=''").run(); assert.equal((await tick(S, p, b, "rtw")).status, 400);
  S.db.prepare("INSERT INTO invoices(host_id,status,lines) VALUES((SELECT host_id FROM jobs WHERE id=?),'sent',?)").run(b, JSON.stringify([{ job: b }])); assert.equal((await tick(S, p, b, "pay")).status, 400);
  S.db.prepare("UPDATE invoices SET status='paid'").run(); assert.equal((await step(S, p, b, "pay")).ok, true);
  for (const cookie of [undefined, p.host, p.team]) assert.equal((await S.req("/api/admin/tick", { cookie, body: { id: a, k: "way", on: true } })).status, 401);
});
test("ticking a cleaner's yes confirms the clean, and ticking an old one marks it done", async () => {
  const { S, p } = await setup(), a = clean(S, p, 8, { status: "offered" }), b = clean(S, p, -1, { status: "accepted" });
  await tick(S, p, a, "yes"); assert.equal(S.one("SELECT status FROM jobs WHERE id=?", a).status, "accepted"); assert.ok(S.one("SELECT 1 x FROM news WHERE job_id=? AND kind='yes'", a));
  await tick(S, p, b, "after"); assert.equal(S.one("SELECT status FROM jobs WHERE id=?", b).status, "done");
  S.db.prepare("UPDATE contacts SET rtw=''").run(); const c = clean(S, p, 9, { status: "offered" }); assert.equal((await tick(S, p, c, "yes")).status, 400, "not without the right to work check");
});
test("one problem on many cleans is listed once and ticked once", async () => {
  const { S, p } = await setup(); S.db.prepare("UPDATE properties SET notes=''").run(); const ids = [8, 10, 12].map(n => clean(S, p, n));
  const pl = await plan(S, p); assert.deepEqual(pl.jobs.map(j => j.heads.includes("way")), [true, false, false]); assert.equal((await tick(S, p, ids[0], "way")).j.n, 3);
  for (const id of ids) assert.equal((await step(S, p, id, "way")).ok, true);
});
test("the reminder is firmer as the clean gets closer, says who it hurts, and never repeats itself", async () => {
  const { S, p } = await setup(), id = clean(S, p, 3); await S.cron("0 8 * * *"); await S.cron("0 8 * * *");
  assert.equal(nags(S).length, 1); assert.match(nags(S)[0].subject, /^3 days to go: Nobody is booked to clean Seaview/); assert.match(nags(S)[0].body, /What's stopping you\?/); assert.match(nags(S)[0].body, new RegExp("#clean-" + id)); assert.equal(nags(S)[0].to, "boss@example.test");
  S.db.prepare("UPDATE jobs SET date=? WHERE id=?").run(day(1), id); S.db.prepare("UPDATE news SET at=? WHERE job_id=?").run(day(-14), id);
  await S.cron(undefined, evening()); await S.cron("0 8 * * *"); assert.equal(nags(S).length, 2, "once the day before"); assert.match(nags(S)[1].subject, /^Tomorrow: /);
  S.db.prepare("UPDATE jobs SET date=? WHERE id=?").run(day(0), id); S.db.prepare("UPDATE news SET at=? WHERE job_id=?").run(day(-14), id); await S.cron("0 8 * * *"); assert.match(nags(S)[2].subject, /^Today: /);
});
test("reminders only ever go to Adrian, and hold no door code or address", async () => {
  const { S, p } = await setup(); clean(S, p, 1, { status: "accepted" }); clean(S, p, 2); clean(S, p, 8, { status: "offered" }); await S.cron("0 8 * * *"); await S.cron(undefined, evening());
  assert.ok(S.mails.length); for (const m of S.mails) { assert.equal(m.to, "boss@example.test"); assert.doesNotMatch(m.body, /4321|Secret Street/); }
  assert.equal(S.pushes.length, 0); assert.doesNotMatch(JSON.stringify(await S.morning()), /4321|Secret Street/);
});
test("if the email fails to go, it tries again next time", async () => {
  const { S, p } = await setup(); clean(S, p, 1); S.nomail = "boss@example.test"; await S.cron(undefined, evening()); assert.equal(S.mails.length, 0); S.nomail = ""; await S.cron(undefined, evening()); assert.equal(nags(S).length, 1);
});
test("the routine half is for the morning email, and the urgent half never repeats in it", async () => {
  const { S, p } = await setup(); clean(S, p, 1); clean(S, p, 6); clean(S, p, 14); const m = await S.morning();
  assert.equal(m.late.length, 1); assert.match(m.late[0], /4 days late/); assert.equal(m.soon.length, 1); assert.match(m.soon[0], /Pick a cleaner/); for (const x of [...m.late, ...m.soon]) assert.ok(x.length <= 300, x);
  await S.cron("0 8 * * *"); assert.match(S.mails.at(-1).body, /LATE, and you haven't done it yet/);
  const T = (await setup({ vars: { PLAN_EMAIL: "office", MORNING_EMAIL: "extras" } })), n = clean(T.S, T.p, 6); assert.ok(n); await T.S.cron("0 8 * * *"); assert.equal(T.S.mails.length, 0, "the back office has it");
});
test("everything sorted means no email at all", async () => {
  const { S, p } = await setup({ vars: { MORNING_EMAIL: "extras" } }), id = clean(S, p, 1, { status: "accepted" }); S.db.prepare("INSERT INTO invoices(host_id,status,lines) VALUES((SELECT host_id FROM jobs WHERE id=?),'paid',?)").run(id, JSON.stringify([{ job: id }])); await tick(S, p, id, "told");
  await S.cron("0 8 * * *"); await S.cron(undefined, evening()); assert.deepEqual(S.mails.map(m => m.subject), []);
});
test("a very busy fortnight stays inside the free plan's limits", async () => {
  const { S, p } = await setup(); for (let i = 0; i < 300; i++) clean(S, p, i % 24, { status: ["requested", "offered", "accepted"][i % 3] });
  await S.cron("0 8 * * *"); assert.ok(S.last.queries <= 45, S.last.queries + " queries"); assert.equal((await S.req("/api/admin/app", { cookie: p.admin })).status, 200);
});
