/* The joins between the website, the app and the admin: who someone is when they sign in, who sees whom, and what a cancelled clean does to a bill. */
import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { app, day, ics, pair } from "./harness.mjs";

const CAL = "https://cal.example.test/a.ics";
const book = async (S, p, n) => { await S.req("/api/app/job", { cookie: p.host, body: { property_id: p.prop, date: day(n), terms: "4" } }); return S.one("SELECT MAX(id) i FROM jobs").i; };
const yes = async (S, p, id) => { await S.req("/api/admin/app/assign", { cookie: p.admin, body: { job_id: id, team_id: p.tid } }); return S.req("/api/app/team/respond", { cookie: p.team, body: { id, accept: true } }); };
const bill = (S, p, id, more) => S.req("/api/admin/invoice", { cookie: p.admin, body: { addr: "9 Host Road, Hook", jobs: [{ id, price: 63 }], ...more } });
const act = (S, p, v, what, more) => S.req("/api/admin/invoice/set", { cookie: p.admin, body: { id: v.id, k: v.k, do: what, ...more } });
const me = async (S, c) => (await S.req("/api/app/me", { cookie: c })).j;
const clean = async (S, c, id) => (await me(S, c)).jobs.find(j => j.id === id);
const phones = S => { S.db.prepare("UPDATE contacts SET phone='07700900001' WHERE kind='cleaner'").run(); S.db.prepare("INSERT INTO contacts(kind,status,name,email,phone) VALUES('host','won','Holly Host','host@example.test','07700900002')").run(); S.db.prepare("UPDATE users SET name='Holly Host' WHERE email='host@example.test'").run(); };

test("someone who joined as a cleaner signs in as a cleaner, and a host never turns into one", async () => {
  const S = await app(); await S.req("/api/teams");
  const add = (kind, email, name) => S.db.prepare("INSERT INTO contacts(kind,status,name,email) VALUES(?,'new',?,?)").run(kind, name, email);
  add("cleaner", "Mia@example.test", "Mia Mop"); add("cleaner", "both@example.test", "Bo Both"); add("host", "both@example.test", "Bo Both");
  const u = (await me(S, await S.signin("mia@example.test"))).user; assert.equal(u.role, "team"); assert.equal(u.name, "Mia Mop");
  assert.equal((await me(S, await S.signin("both@example.test"))).user.role, "host"); assert.equal((await me(S, await S.signin("new@example.test"))).user.role, "host");
  // Signed in first and joined after: put right the next time, unless they already have a place here.
  add("cleaner", "new@example.test", "Nell New"); assert.equal((await me(S, await S.signin("new@example.test"))).user.role, "team");
  const h = await S.signin("place@example.test"); await S.req("/api/app/property", { cookie: h, body: { name: "Brook Barn" } }); add("cleaner", "place@example.test", "Pat Place");
  assert.equal((await me(S, await S.signin("place@example.test"))).user.role, "host");
});
test("the crew board is only for cleaners Adrian has taken on", async () => {
  const S = await app(), p = await pair(S); await S.req("/api/admin/app/notice", { cookie: p.admin, body: { title: "Cover needed Saturday" } });
  S.db.prepare("INSERT INTO contacts(kind,status,name,email) VALUES('cleaner','new','Mia Mop','mia@example.test')").run();
  const c = await S.signin("mia@example.test"); assert.deepEqual((await me(S, c)).crew.notices, []); assert.equal((await me(S, p.team)).crew.notices.length, 1);
  S.db.prepare("UPDATE contacts SET status='contacted' WHERE email='mia@example.test'").run(); assert.equal((await me(S, c)).crew.notices.length, 1);
});
test("the host and cleaner meet once the fee is paid, and not a moment before", async () => {
  const S = await app(), p = await pair(S); phones(S); const id = await book(S, p, 3); await yes(S, p, id);
  let h = await clean(S, p.host, id), c = await clean(S, p.team, id); assert.deepEqual([h.fee, h.who, c.fee, c.host], ["", null, "", null]);
  let v = (await bill(S, p, id)).j.invoice; h = await clean(S, p.host, id); c = await clean(S, p.team, id); assert.deepEqual([h.fee, h.who, c.host], ["due", null, null]); assert.equal(c.price, 63, "the price they confirmed is on the clean");
  v = (await act(S, p, v, "paid")).j.invoice; h = await clean(S, p.host, id); c = await clean(S, p.team, id);
  assert.deepEqual(h.who, { name: "Test", phone: "07700900001" }); assert.deepEqual(c.host, { name: "Holly", phone: "07700900002" }); assert.ok(!("team_id" in h) && !("price" in h));
  const o = await S.signin("other@example.test"); assert.ok(!/0770090000/.test((await S.req("/api/app/me", { cookie: o })).text), "nobody else sees it");
  await act(S, p, v, "refund", { job: id }); assert.equal((await clean(S, p.host, id)).who, null);
});
test("no introduction before the host has agreed the terms, and a free first month counts as booked", async () => {
  const S = await app(), p = await pair(S); phones(S); const id = await book(S, p, 3); await yes(S, p, id); await bill(S, p, id, { free: true });
  assert.equal((await clean(S, p.host, id)).fee, "free"); assert.equal((await clean(S, p.host, id)).who.name, "Test");
  S.db.prepare("UPDATE users SET terms='3' WHERE email='host@example.test'").run(); assert.equal((await clean(S, p.host, id)).who, null, "older terms didn't say names and numbers are shared"); assert.equal((await clean(S, p.team, id)).host, null);
  S.db.prepare("UPDATE users SET terms=NULL WHERE email='host@example.test'").run(); assert.equal((await clean(S, p.host, id)).who, null); assert.equal((await clean(S, p.team, id)).host, null);
});
test("a host isn't asked to pay for a clean that was cancelled", async () => {
  const S = await app(), p = await pair(S), id = await book(S, p, 3); await yes(S, p, id); await bill(S, p, id);
  const line = async () => (await me(S, p.host)).invoices.list[0].lines[0]; assert.equal((await line()).gone, false);
  await S.req("/api/app/job/cancel", { cookie: p.host, body: { id } }); assert.equal((await line()).gone, true);
});
test("when the calendar moves a clean, its invoice shows the new day and the money stays the same", async () => {
  const S = await app(), p = await pair(S); S.cals[CAL] = ics([["a", day(1), day(4)], ["b", day(5), day(8)]]);
  await S.req("/api/app/property", { cookie: p.host, body: { id: p.prop, name: "Seaview", ical_url: CAL } }); const [a, b] = S.all("SELECT id FROM jobs WHERE source='ical' ORDER BY date").map(j => j.id);
  await yes(S, p, a); await yes(S, p, b); await S.req("/api/admin/invoice", { cookie: p.admin, body: { addr: "9 Host Road, Hook", jobs: [a, b].map(id => ({ id, price: 63 })) } });
  const n = S.one("SELECT COUNT(*) n FROM money").n; S.cals[CAL] = ics([["a", day(1), day(5)], ["b", day(5), day(8)]]); await S.cron();
  const v = S.one("SELECT * FROM invoices"), l = JSON.parse(v.lines); assert.deepEqual(l.map(x => [x.job, x.date, x.fee]), [[a, day(5), 7], [b, day(8), 7]]); assert.equal(v.total, 14); assert.equal(S.one("SELECT COUNT(*) n FROM money").n, n);
});

test("website reminders come from the back office, and the admin still opens without it", async () => {
  const S = await app(), admin = await S.admin(), get = async () => (await S.req("/api/admin/app", { cookie: admin })), ok = { crew: 1, due: "2026-12-25", link: "https://back-office.adrianstandage.workers.dev/#c1" };
  assert.deepEqual((await get()).j.sites, []); S.websites = async () => [ok, { crew: 2, due: "", link: "https://evil.test/" }]; assert.deepEqual((await get()).j.sites, [ok]);
  for (const bad of [async () => { throw new Error("down"); }, () => new Promise(() => {}), async () => null]) { S.websites = bad; const r = await get(); assert.equal(r.status, 200); assert.deepEqual(r.j.sites, []); }
});
test("who sent a new cleaner is asked on the form, saved, and Adrian sees it", async () => {
  const form = readFileSync(new URL("../public/join.html", import.meta.url), "utf8"), flow = readFileSync(new URL("../public/flow.js", import.meta.url), "utf8"), adm = readFileSync(new URL("../public/admin.js", import.meta.url), "utf8"); assert.match(form, /name="refby"/); assert.match(flow, /'refby'/); assert.match(adm, /\["Sent by",p\.refby\]/);
  const S = await app(), b = { name: "Maria Test", phone: "07700900301", email: "maria@example.test", area: "RG21", over18: true, consent: true, refby: "Holly Example" }; assert.equal((await S.req("/api/join", { body: b })).status, 200);
  const r = (await S.req("/api/admin/list", { cookie: await S.admin() })).j.rows.find(x => x.email === b.email); assert.equal(r.pf.refby, "Holly Example"); assert.match(r.details, /referred by Holly Example/); assert.ok(S.mails.some(m => m.to === "boss@example.test" && /referred by Holly Example/.test(m.body)));
});
test("the Romanian join link", async () => { const S = await app(), r = await S.req("/join-ro"); assert.deepEqual([r.status, r.headers.get("location")], [302, "/join?lang=ro"]); });
test("someone who joins in Romanian is answered in Romanian, and only them", async () => {
  const S = await app(), join = (email, lang) => S.req("/api/join", { body: { name: "Maria Test", phone: "07700900301", email, area: "RG21", over18: true, consent: true, lang } }), to = e => S.mails.find(m => m.to === e);
  await join("ro@example.test", "ro"); await join("en@example.test", "en"); await join("no@example.test");
  assert.match(to("ro@example.test").body, /^Bună Maria,\n\nÎți mulțumim/); assert.match(to("ro@example.test").subject, /^Am primit/); for (const e of ["en", "no"]) assert.match(to(e + "@example.test").body, /^Hi Maria,/);
  const nd = (await S.req("/api/admin/list", { cookie: await S.admin() })).j.rows, of = e => nd.find(r => r.email === e).nd.mail.text; assert.match(of("ro@example.test"), /^Bună/); assert.match(of("en@example.test"), /^Hi/);
});
test("school cleaning is asked only once everything else is sorted, and Adrian sees the answer", async () => {
  const S = await app(), p = await pair(S), say = body => S.req("/api/app/team/school", { cookie: p.team, body }), prof = async () => (await me(S, p.team)).profile, before = await prof();
  assert.equal((await say({ want: "yes" })).status, 400, "insurance not seen yet"); await S.req("/api/admin/ins", { cookie: p.admin, body: { id: p.cid, who: "Cover", lim: 2000000, until: day(200), seen: true } });
  assert.equal((await say({ want: "maybe" })).status, 400); const n = S.mails.length; assert.equal((await say({ want: "yes" })).status, 200); assert.equal((await say({ dbs: "yes", kind: "enhanced", date: day(9) })).status, 200);
  let x = await prof(); assert.deepEqual([x.school, x.dbs, x.dbskind, x.dbsdate], ["yes", "yes", "enhanced", ""], "a date still to come isn't kept"); await say({ dbs: "yes", kind: "basic", date: day(-30) }); x = await prof(); assert.deepEqual([x.dbskind, x.dbsdate], ["basic", day(-30)]);
  assert.equal(x.phone, before.phone); await S.req("/api/app/team/profile", { cookie: p.team, body: before }); assert.equal((await prof()).school, "yes"); assert.equal(S.mails.length, n, "nobody is emailed"); assert.equal((await S.req("/api/app/team/school", { cookie: p.host, body: { want: "yes" } })).status >= 400, true);
});

test("specialist work on the join form is kept for the admin, and is optional", async () => {
  const S = await app(), b = (email, spec) => ({ name: "Maria Test", phone: "07700900301", email, area: "RG21", over18: true, consent: true, ...(spec && { spec }) });
  for (const [e, s] of [["a@example.test", ["ovens", "mould", "none", "made-up"]], ["b@example.test", ["none"]], ["c@example.test"]]) assert.equal((await S.req("/api/join", { body: b(e, s) })).status, 200);
  const rows = (await S.req("/api/admin/list", { cookie: await S.admin() })).j.rows, of = e => rows.find(r => r.email === e).pf.spec;
  assert.deepEqual([of("a@example.test"), of("b@example.test"), of("c@example.test")], [["ovens", "mould"], ["none"], undefined]);
});
