import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { app, day, ics, pair, PROFILE } from "./harness.mjs";
const CAL = "https://cal.example.test/a.ics";
const book = async (S, p, n = 3, more = {}) => { const r = await S.req("/api/app/job", { cookie: p.host, body: { property_id: p.prop, date: day(n), notes: "Key under pot", ...more } }); return { r, id: S.one("SELECT MAX(id) i FROM jobs").i }; };
const offer = (S, p, id, t = p.tid) => S.req("/api/admin/app/assign", { cookie: p.admin, body: { job_id: id, team_id: t } });
const respond = (S, p, id, accept = true) => S.req("/api/app/team/respond", { cookie: p.team, body: { id, accept } });
const status = (S, id) => S.one("SELECT status FROM jobs WHERE id=?", id).status;

/* ---------- logins ---------- */
test("a login link works once, and a mail scanner opening it doesn't use it up", async () => {
  const S = await app(); await S.req("/api/app/login", { body: { email: "a@example.test" } });
  const path = /crew\.test(\/app\/verify\?t=\w+)/.exec(S.mails.at(-1).body)[1];
  const scan = await S.req(path); assert.equal(scan.cookie, "", "just opening the link must not sign anyone in");
  const ok = await S.follow(path); assert.match(ok.cookie, /^cc_u=/);
  assert.equal((await S.follow(path)).cookie, "");
});
test("the same link used twice at the same moment gives one login", async () => {
  const S = await app(); await S.req("/api/app/login", { body: { email: "a@example.test" } });
  const t = /t=(\w+)/.exec(S.mails.at(-1).body)[1], go = () => S.req("/app/verify", { body: "t=" + t, headers: { "content-type": "application/x-www-form-urlencoded" } });
  assert.equal((await Promise.all([go(), go(), go()])).filter(r => r.cookie).length, 1);
});
test("typing the code signs you in, and guessing is cut off", async () => {
  const S = await app(); await S.req("/api/app/login", { body: { email: "a@example.test" } });
  const code = /\b(\d{6})\b/.exec(S.mails.at(-1).body)[1], tryIt = c => S.req("/api/app/code", { body: { email: "a@example.test", code: c } });
  assert.match((await tryIt(code)).cookie, /^cc_u=/);
  await S.req("/api/app/login", { body: { email: "b@example.test" } });
  const real = /\b(\d{6})\b/.exec(S.mails.at(-1).body)[1], wrong = real === "000000" ? "111111" : "000000";
  for (let i = 0; i < 3; i++) assert.equal((await S.req("/api/app/code", { body: { email: "b@example.test", code: wrong } })).cookie, "");
  assert.equal((await S.req("/api/app/code", { body: { email: "b@example.test", code: real } })).cookie, "", "locked after three wrong tries");
});
test("nobody can flood one person's inbox by changing address", async () => {
  const S = await app(); for (let i = 0; i < 20; i++) await S.req("/api/app/login", { body: { email: "a@example.test" }, ip: "7.7.7." + i });
  assert.ok(S.mails.length <= 5, S.mails.length + " emails sent");
});
test("forged and tampered cookies are refused", async () => {
  const S = await app(), c = await S.signin("a@example.test"), [k, v] = c.split("="), [uid, exp, sig] = v.split(".");
  for (const bad of [`${k}=${Number(uid) + 1}.${exp}.${sig}`, `${k}=${uid}.${Number(exp) + 1}.${sig}`, `${k}=${uid}.${exp}.`, "cc_s=" + v, "cc_u=x"]) assert.equal((await S.req("/api/app/me", { cookie: bad })).status, 401);
  assert.equal((await S.req("/api/admin/list", { cookie: c })).status, 401);
});
test("logging out of the admin ends that login everywhere", async () => {
  const S = await app(), a = await S.admin(); assert.equal((await S.req("/api/admin/list", { cookie: a })).status, 200);
  await S.req("/api/admin/logout", { cookie: a, body: {} }); assert.equal((await S.req("/api/admin/list", { cookie: a })).status, 401);
  assert.equal((await S.req("/api/admin/list", { cookie: await S.admin() })).status, 200);
});
test("every admin address needs the admin login", async () => {
  const S = await app(), p = await pair(S);
  for (const u of ["list", "match", "save", "rtw", "delete", "ledger", "ledger/save", "ledger/delete", "app", "app/user", "app/assign", "app/crew", "app/notice", "app/price", "app/sync", "app/remove"]) for (const cookie of [undefined, p.host, p.team]) for (const body of [undefined, {}])
    assert.equal((await S.req("/api/admin/" + u, { cookie, body })).status, 401, u);
});
test("removing someone's app access works at once and frees their cleans", async () => {
  const S = await app(), p = await pair(S), { id } = await book(S, p); await offer(S, p, id); await respond(S, p, id);
  await S.req("/api/admin/app/remove", { cookie: p.admin, body: { user_id: p.tid } });
  assert.equal((await S.req("/api/app/me", { cookie: p.team })).status, 401); assert.equal(status(S, id), "requested");
  const n = S.mails.length; await S.req("/api/app/login", { body: { email: "clean@example.test" }, ip: "3.3.3.3" }); assert.equal(S.mails.length, n);
});

/* ---------- who can see whose data ---------- */
test("one host can't read or change another host's things", async () => {
  const S = await app(), p = await pair(S), { id } = await book(S, p), other = await S.signin("other@example.test");
  const me = (await S.req("/api/app/me", { cookie: other })).j; assert.deepEqual([me.properties, me.jobs], [[], []]);
  for (const [u, body] of [["property", { id: p.prop, name: "Mine now" }], ["property/delete", { id: p.prop }], ["property/sync", { id: p.prop }], ["job", { property_id: p.prop, date: day(9) }], ["job/cancel", { id }]]) await S.req("/api/app/" + u, { cookie: other, body });
  assert.deepEqual(S.one("SELECT name,user_id FROM properties WHERE id=?", p.prop), { name: "Seaview", user_id: S.one("SELECT id FROM users WHERE email='host@example.test'").id });
  assert.equal(S.all("SELECT * FROM jobs").length, 1); assert.equal(status(S, id), "requested");
  assert.equal(S.mails.filter(m => /cancel/i.test(m.subject)).length, 0, "no false cancellation email");
});
test("a cleaner sees the address and door code only for a clean that is theirs, around the day", async () => {
  const S = await app(), p = await pair(S), { id } = await book(S, p), raw = async () => (await S.req("/api/app/me", { cookie: p.team })).text;
  assert.doesNotMatch(await raw(), /Secret|4321|Key under/); await offer(S, p, id);
  const o = await raw(); assert.match(o, /Seaview/); assert.doesNotMatch(o, /Secret|4321|Key under/);
  await respond(S, p, id); const a = await raw(); assert.match(a, /Secret Street/); assert.match(a, /4321/); assert.match(a, /Key under/); assert.doesNotMatch(a, /host_id|ical_uid/);
  S.db.prepare("UPDATE jobs SET date=?,status='done' WHERE id=?").run(day(-3), id); assert.doesNotMatch(await raw(), /4321|Key under/);
});
test("a cleaner can't answer or finish someone else's clean", async () => {
  const S = await app(), p = await pair(S), { id } = await book(S, p, 0);
  await S.req("/api/admin/app/user", { cookie: p.admin, body: { email: "c2@example.test", role: "team", name: "Two" } }); const two = await S.signin("c2@example.test");
  await S.req("/api/app/team/profile", { cookie: two, body: PROFILE }); await offer(S, p, id);
  for (const u of ["respond", "done"]) await S.req("/api/app/team/" + u, { cookie: two, body: { id, accept: true } });
  assert.equal(status(S, id), "offered"); await respond(S, p, id); await S.req("/api/app/team/done", { cookie: two, body: { id } }); assert.equal(status(S, id), "accepted");
});
test("another website can't press buttons for a signed-in person", async () => {
  const S = await app(), p = await pair(S);
  await S.req("/api/app/profile", { cookie: p.host, body: { name: "Hanna" } }); await S.req("/api/app/profile", { cookie: p.host });
  await S.req("/api/app/profile", { cookie: p.host, body: { name: "Hacked" }, headers: { origin: "https://evil.test" } });
  assert.equal(S.one("SELECT name FROM users WHERE email='host@example.test'").name, "Hanna");
  assert.equal((await S.req("/api/admin/save", { cookie: p.admin, body: { name: "x" }, headers: { origin: "https://evil.test" } })).status, 403);
});
test("private pages can't be framed, and odd input gets a tidy error", async () => {
  const S = await app(), p = await pair(S); assert.equal((await S.req("/admin")).headers.get("x-frame-options"), "DENY");
  for (const [u, body] of [["job", { property_id: { a: 1 }, date: day(1) }], ["job", { property_id: p.prop, date: "2027-99-99" }], ["job", { property_id: p.prop, date: day(-5) }], ["job/cancel", {}], ["property", { name: "x", id: [] }], ["job", "not json"]]) { const r = await S.req("/api/app/" + u, { cookie: p.host, body }); assert.ok(r.j && r.status < 500, u + " " + r.status); }
  assert.equal(S.all("SELECT 1 FROM jobs").length, 0); assert.equal((await S.req("/api/enquiry", { body: "x".repeat(3e5) })).status, 413);
});
test("deleting a person clears their details everywhere", async () => {
  const S = await app(), p = await pair(S), { id } = await book(S, p);
  await S.req("/api/enquiry", { body: { kind: "host", name: "Hanna", email: "Host@example.test", place: "Hook" } }); await S.req("/api/app/property", { cookie: p.host, body: { id: p.prop, name: "Seaview", address: "1 Secret Street", ical_url: "" } });
  await S.req("/api/admin/delete", { cookie: p.admin, body: { id: S.one("SELECT id FROM contacts WHERE kind='host'").id } });
  assert.equal((await S.req("/api/app/me", { cookie: p.host })).status, 401); assert.equal(status(S, id), "cancelled");
  const all = JSON.stringify(["contacts", "users", "properties", "jobs", "profiles"].map(t => S.all("SELECT * FROM " + t))); assert.doesNotMatch(all, /host@example|Secret|Key under/i);
});
test("deleting a duplicate entry keeps the person's app login", async () => {
  const S = await app(), p = await pair(S), j = { ...PROFILE, email: "clean@example.test", over18: true, consent: true }; await S.req("/api/join", { body: j }); await S.req("/api/join", { body: j });
  await S.req("/api/admin/delete", { cookie: p.admin, body: { id: S.one("SELECT MAX(id) i FROM contacts").i } }); assert.equal((await S.req("/api/app/me", { cookie: p.team })).status, 200);
});

/* ---------- the life of a clean ---------- */
test("a cancelled clean can't come back to life, and the cleaner is told", async () => {
  const S = await app(), p = await pair(S), { id } = await book(S, p); await offer(S, p, id); await respond(S, p, id);
  const n = S.mails.length; await S.req("/api/app/job/cancel", { cookie: p.host, body: { id } });
  assert.ok(S.mails.slice(n).some(m => m.to === "clean@example.test"), "the cleaner must hear about it");
  const r = await respond(S, p, id); assert.ok(r.j.error); assert.equal(status(S, id), "cancelled");
  await offer(S, p, id); assert.equal(status(S, id), "cancelled");
});
test("deleting a property keeps finished cleans and tells the booked cleaner", async () => {
  const S = await app(), p = await pair(S), a = (await book(S, p, 0)).id, b = (await book(S, p, 4)).id;
  for (const id of [a, b]) { await offer(S, p, id); await respond(S, p, id); } await S.req("/api/app/team/done", { cookie: p.team, body: { id: a } });
  const n = S.mails.length; await S.req("/api/app/property/delete", { cookie: p.host, body: { id: p.prop } });
  assert.deepEqual([status(S, a), status(S, b)], ["done", "cancelled"]); assert.ok(S.mails.slice(n).some(m => m.to === "clean@example.test"));
  assert.ok((await S.req("/api/admin/app", { cookie: p.admin })).j.jobs.some(j => j.id === a)); assert.equal((await S.req("/api/app/me", { cookie: p.host })).j.properties.length, 0);
});
test("moving a clean to another cleaner tells the first one", async () => {
  const S = await app(), p = await pair(S), { id } = await book(S, p); await offer(S, p, id); await respond(S, p, id);
  await S.req("/api/admin/app/user", { cookie: p.admin, body: { email: "c2@example.test", role: "team", name: "Two" } });
  const c2 = (await S.req("/api/admin/save", { cookie: p.admin, body: { kind: "cleaner", name: "Two", email: "c2@example.test" } })).j.row.id;
  await S.req("/api/admin/rtw", { cookie: p.admin, body: { id: c2, how: "passport", date: day(0), by: "T", seen: true } });
  await S.req("/api/admin/adult", { cookie: p.admin, body: { id: c2 } });
  const n = S.mails.length; await offer(S, p, id, S.one("SELECT id FROM users WHERE email='c2@example.test'").id);
  assert.deepEqual(S.mails.slice(n).map(m => m.to).sort(), ["c2@example.test", "clean@example.test"]);
  await offer(S, p, id, S.one("SELECT id FROM users WHERE email='host@example.test'").id); assert.notEqual(S.one("SELECT team_id t FROM jobs WHERE id=?", id).t, 1, "a host can't be given a clean");
});
test("Adrian hears when a clean is done", async () => {
  const S = await app(), p = await pair(S), { id } = await book(S, p, 0); await offer(S, p, id); await respond(S, p, id); const n = S.mails.length;
  await S.req("/api/app/team/done", { cookie: p.team, body: { id } }); await S.req("/api/app/team/done", { cookie: p.team, body: { id } });
  assert.equal(S.mails.slice(n).filter(m => m.to === "boss@example.test").length, 1);
});
test("double-tapping Book makes one clean", async () => {
  const S = await app(), p = await pair(S); await Promise.all([1, 2, 3].map(() => book(S, p))); assert.equal(S.all("SELECT 1 FROM jobs").length, 1);
});
test("a cleaner's join answers carry over into the app", async () => {
  const S = await app(), admin = await S.admin(); await S.req("/api/join", { body: { ...PROFILE, email: "New@example.test", over18: true, consent: true, sk: ["bed"] } });
  await S.req("/api/admin/app/user", { cookie: admin, body: { email: "new@example.test", role: "team" } });
  const me = (await S.req("/api/app/me", { cookie: await S.signin("new@example.test") })).j; assert.equal(me.complete, true); assert.deepEqual(me.profile.sk, ["bed"]);
});
test("a form can't be used to send strangers a web link in our name", async () => {
  const S = await app(); await S.req("/api/join", { body: { ...PROFILE, name: "https://evil.test/win now", email: "victim@example.test", over18: true, consent: true } });
  assert.doesNotMatch(S.mails.find(m => m.to === "victim@example.test").body, /evil/);
});

/* ---------- calendars ---------- */
const withCal = async (S, p, ev, url = CAL) => { S.cals[url] = ics(ev); return S.req("/api/app/property", { cookie: p.host, body: { id: p.prop, name: "Seaview", ical_url: url } }); };
const jobs = S => S.all("SELECT ical_uid u,date,status FROM jobs ORDER BY date,id");
test("ten syncs at once make each clean once", async () => {
  const S = await app(), p = await pair(S); await withCal(S, p, []); S.cals[CAL] = ics([["a", day(1), day(4)], ["b", day(4), day(8)]]);
  await Promise.all(Array.from({ length: 10 }, () => S.cron())); assert.equal(jobs(S).length, 2);
});
test("a guest changing dates makes the cleaner confirm again", async () => {
  const S = await app(), p = await pair(S); await withCal(S, p, [["a", day(1), day(4)]]); const id = S.one("SELECT id FROM jobs").id; await offer(S, p, id); await respond(S, p, id);
  const n = S.mails.length; S.cals[CAL] = ics([["a", day(1), day(6)]]); await S.cron();
  assert.deepEqual(jobs(S), [{ u: "a", date: day(6), status: "offered" }]); assert.ok(S.mails.slice(n).some(m => m.to === "clean@example.test")); assert.ok(S.mails.slice(n).some(m => m.to === "boss@example.test"));
});
test("a confirmed clean whose booking vanishes is raised with Adrian", async () => {
  const S = await app(), p = await pair(S); await withCal(S, p, [["a", day(1), day(4)], ["b", day(9), day(12)]]); const id = S.one("SELECT id FROM jobs WHERE ical_uid='a'").id; await offer(S, p, id); await respond(S, p, id);
  const n = S.mails.length; S.cals[CAL] = ics([["b", day(9), day(12)]]); await S.cron(); await S.cron(); assert.equal(status(S, id), "accepted"); assert.equal(S.mails.slice(n).filter(m => m.to === "boss@example.test").length, 1);
});
test("a calendar that blips doesn't lose cleans", async () => {
  const S = await app(), p = await pair(S), ev = [["a", day(1), day(4)], ["b", day(5), day(9)]]; await withCal(S, p, ev);
  for (const blip of [ics([]), 500, "<html>", ics([ev[1]])]) { S.cals[CAL] = blip; await S.cron(); S.cals[CAL] = ics(ev); await S.cron(); assert.deepEqual(jobs(S).map(j => j.status), ["requested", "requested"]); }
});
test("a host's own cancellation sticks, and today's clean stays when the booking drops off", async () => {
  const S = await app(), p = await pair(S), ev = [["a", day(-2), day(0)], ["b", day(5), day(9)]]; await withCal(S, p, ev);
  await S.req("/api/app/job/cancel", { cookie: p.host, body: { id: S.one("SELECT id FROM jobs WHERE ical_uid='b'").id } }); S.cals[CAL] = ics([ev[1]]); await S.cron();
  assert.deepEqual(jobs(S).map(j => j.status), ["requested", "cancelled"]);
});
test("events without an ID, and Booking.com's own wording, still become cleans", async () => {
  const S = await app(), p = await pair(S); await withCal(S, p, [["", day(1), day(4)], ["", day(5), day(9)], ["x", day(10), day(12), "Airbnb (Not available)"]]); assert.equal(jobs(S).length, 2);
  const T = await app(), q = await pair(T); await withCal(T, q, [["k", day(1), day(4), "CLOSED - Not available"]], "https://ical.booking.com/v1/export?t=1"); assert.equal(jobs(T).length, 1);
});

/* ---------- busy days, inside the free plan's 50 database calls per visit ---------- */
test("a full year of bookings syncs inside the limit", async () => {
  const S = await app(), p = await pair(S); await withCal(S, p, Array.from({ length: 120 }, (_, i) => ["u" + i, day(i * 3), day(i * 3 + 3)]));
  assert.equal(jobs(S).length, 120); assert.ok(S.last.queries <= 20, S.last.queries + " calls");
});
test("thirty hosts with calendars all sync in one run", async () => {
  const S = await app(), p = await pair(S);
  for (let i = 0; i < 30; i++) { const u = "https://cal.example.test/" + i; S.cals[u] = ics(Array.from({ length: 15 }, (_, k) => [i + "-" + k, day(k * 4), day(k * 4 + 4)])); S.db.prepare("INSERT INTO properties(user_id,name,ical_url) VALUES(1,?,?)").run("P" + i, u); }
  await S.cron(); assert.equal(S.all("SELECT DISTINCT property_id FROM jobs").length, 30); assert.equal(jobs(S).length, 450);
});
test("the admin still opens with 300 cleaners and 60 on the app", async () => {
  const S = await app(), p = await pair(S);
  for (let i = 0; i < 300; i++) { S.db.prepare("INSERT INTO contacts(kind,name) VALUES('cleaner',?)").run("C" + i); S.db.prepare("INSERT INTO profiles(contact_id,data) VALUES((SELECT MAX(id) FROM contacts),?)").run(JSON.stringify(PROFILE)); }
  for (let i = 0; i < 60; i++) S.db.prepare("INSERT INTO users(email,role) VALUES(?,'team')").run(`t${i}@example.test`);
  for (let i = 0; i < 15; i++) S.db.prepare("INSERT INTO notices(kind,title,at) VALUES('cover','x','2026')").run();
  for (const u of ["list", "match", "app", "app/crew"]) { const r = await S.req("/api/admin/" + u, { cookie: p.admin }); assert.equal(r.status, 200, u); assert.ok(S.last.queries <= 20, u + " " + S.last.queries); }
  const r = await S.req("/api/admin/app/notice", { cookie: p.admin, body: { kind: "cover", title: "Free Saturday?" } }); assert.equal(r.status, 200); assert.equal(S.all("SELECT 1 FROM alerts").length, 61);
});
test("a brand new Worker's first visit is cheap once the tables exist", async () => {
  const S = await app(); await pair(S); const T = await app({ db: S.db }); await T.req("/api/app/me"); assert.ok(T.last.queries <= 3, T.last.queries + " calls");
});
test("two cleaners' answers and forty bookings at once all land", async () => {
  const S = await app(), p = await pair(S); const rs = await Promise.all(Array.from({ length: 25 }, (_, i) => S.req("/api/app/job", { cookie: p.host, body: { property_id: p.prop, date: day(i + 1) } })));
  assert.ok(rs.every(r => r.j.ok)); assert.equal(S.all("SELECT 1 FROM jobs").length, 25);
  const id = S.one("SELECT MIN(id) i FROM jobs").i; await offer(S, p, id); const both = await Promise.all([respond(S, p, id, true), S.req("/api/app/job/cancel", { cookie: p.host, body: { id } })]);
  assert.equal(status(S, id), "cancelled", JSON.stringify(both.map(b => b.j)));
});

/* ---------- right to work ---------- */
const clear = (S, p) => S.req("/api/admin/rtw", { cookie: p.admin, body: { id: p.cid, clear: true } });
test("no clean can be offered until the right to work check is filled in", async () => {
  const S = await app(), p = await pair(S); await clear(S, p); const { id } = await book(S, p);
  const r = await offer(S, p, id); assert.equal(r.status, 400); assert.equal(r.j.code, "rtw"); assert.equal(status(S, id), "requested");
  const half = await S.req("/api/admin/rtw", { cookie: p.admin, body: { id: p.cid, how: "share", date: day(0), by: "T" } }); assert.equal(half.status, 400, "the box must be ticked");
  await S.req("/api/admin/rtw", { cookie: p.admin, body: { id: p.cid, how: "share", date: day(0), by: "T", seen: true } });
  assert.equal((await offer(S, p, id)).j.ok, true); assert.equal(status(S, id), "offered");
});
test("permission must cover the day of the clean", async () => {
  const S = await app(), p = await pair(S), a = (await book(S, p, 3)).id, b = (await book(S, p, 9)).id;
  await S.req("/api/admin/rtw", { cookie: p.admin, body: { id: p.cid, how: "share", date: day(0), until: day(5), by: "T", seen: true } });
  assert.equal((await offer(S, p, a)).j.ok, true); assert.equal((await offer(S, p, b)).j.code, "rtw");
});
test("an old offer can't be accepted without the check, but nothing is cancelled and Adrian is told", async () => {
  const S = await app(), p = await pair(S), { id } = await book(S, p); await offer(S, p, id); await clear(S, p);
  assert.equal((await respond(S, p, id)).j.code, "rtw"); assert.equal(status(S, id), "offered"); assert.match(S.mails.at(-1).subject, /right to work/);
  await S.eight(); assert.match(S.mails.at(-1).body, /right to work not checked/);
  assert.equal((await respond(S, p, id, false)).j.ok, true, "they can still say no");
});
test("a booked clean stays booked when a check runs out, and the morning email says so", async () => {
  const S = await app(), p = await pair(S), { id } = await book(S, p); await offer(S, p, id); await respond(S, p, id);
  await S.req("/api/admin/rtw", { cookie: p.admin, body: { id: p.cid, how: "share", date: day(0), until: day(1), by: "T", seen: true } });
  await S.eight(); assert.equal(status(S, id), "accepted"); assert.match(S.mails.at(-1).body, /permission to work ends/); assert.match(S.mails.at(-1).body, /booked at Seaview/);
});
test("the Teams page only shows checked cleaners, and never the check itself", async () => {
  const S = await app(), p = await pair(S); await S.req("/api/admin/save", { cookie: p.admin, body: { id: p.cid, pub: 1, was: { pub: 0 } } });
  const on = await S.req("/api/teams"); assert.equal(on.j.teams.length, 1); assert.ok(!/rtw/.test(on.text));
  await clear(S, p); assert.equal((await S.req("/api/teams")).j.teams.length, 0);
});

/* ---------- invoices ---------- */
const bill = (S, p, jobs, more) => S.req("/api/admin/invoice", { cookie: p.admin, body: { jobs, addr: "9 Host Road, Hook", ...more } });
const act = (S, p, v, what, more) => S.req("/api/admin/invoice/set", { cookie: p.admin, body: { id: v.id, k: v.k, do: what, ...more } });
const owes = S => S.one("SELECT fee_due d,fee_paid g FROM contacts WHERE kind='host' AND email='host@example.test'");
async function booked(S, p, ...ns) { const out = []; for (const n of ns) { const { id } = await book(S, p, n); await offer(S, p, id); await respond(S, p, id); out.push(id); } return out; }
test("the server and the admin screen work out the same fee", async () => {
  const src = readFileSync(new URL("../public/admin.js", import.meta.url), "utf8"), split = new Function(src.match(/var FEEP=\d+,MINFEE=\d+/)[0] + ";" + src.match(/function split\([\s\S]*?min:ten<MINFEE\}\}/)[0] + "return split")();
  const { feeFor } = await import("../src/invoices.js");
  for (let p = 100; p < 40000; p += 37) assert.equal(feeFor(p / 100), split(p / 100).fee, "price " + p / 100);
});
test("several cleans go on one invoice, and the fee is counted once", async () => {
  const S = await app(), p = await pair(S), [a, b, c] = await booked(S, p, 3, 5, 7);
  const all = [a, b, c].map(id => ({ id, price: 63 })), r = await bill(S, p, all);
  assert.equal(r.j.invoice.total, 21); assert.equal(r.j.invoice.no, "CC-1001"); assert.equal(r.j.invoice.lines.length, 3); assert.equal(owes(S).d, 21);
  assert.equal((await bill(S, p, [{ id: a, price: 63 }])).status, 409, "never billed twice"); assert.equal(owes(S).d, 21);
  assert.equal((await S.req("/api/admin/app", { cookie: p.admin })).j.invoices[0].total, 21);
  const two = await Promise.all([1, 2].map(() => act(S, p, r.j.invoice, "paid"))); assert.deepEqual(two.map(x => x.status).sort(), [200, 409], "two taps count once"); assert.equal(owes(S).g, 21);
});
test("two taps on make the invoice at once make one", async () => {
  const S = await app(), p = await pair(S), [a] = await booked(S, p, 3), r = await Promise.all([1, 2].map(() => bill(S, p, [{ id: a, price: 50 }])));
  assert.deepEqual(r.map(x => x.status).sort(), [200, 409]); assert.equal(owes(S).d, 5); assert.equal(S.one("SELECT COUNT(*) n FROM contacts WHERE kind='host'").n, 1);
});
test("paid, refunded and moved keep the money right", async () => {
  const S = await app(), p = await pair(S), [a, b, c] = await booked(S, p, 3, 5, 9);
  let v = (await bill(S, p, [a, b].map(id => ({ id, price: 63 })))).j.invoice;
  assert.equal((await act(S, p, v, "refund", { job: a })).status, 400, "nothing to refund before it's paid");
  v = (await act(S, p, v, "paid")).j.invoice; assert.equal(v.status, "paid"); assert.ok(v.paid_on);
  v = (await act(S, p, v, "move", { job: a, to: c })).j.invoice; assert.equal(v.lines[0].job, c); assert.equal(v.lines[0].was.job, a); assert.deepEqual({ ...owes(S) }, { d: 14, g: 14 });
  assert.equal(S.one("SELECT price FROM jobs WHERE id=?", c).price, 63, "the price goes with it"); assert.equal((await act(S, p, v, "move", { job: b, to: c })).status, 409, "one fee for one clean");
  v = (await act(S, p, v, "refund", { job: b })).j.invoice; assert.equal(v.status, "paid"); assert.equal(v.total, 7); assert.deepEqual({ ...owes(S) }, { d: 7, g: 7 });
  v = (await act(S, p, v, "refund", { job: c })).j.invoice; assert.equal(v.status, "refunded"); assert.deepEqual({ ...owes(S) }, { d: 0, g: 0 });
  assert.equal((await bill(S, p, [{ id: a, price: 63 }])).j.ok, true, "a refunded or moved clean can be billed again");
});
test("a paid tap can be undone, and an unpaid invoice can be called off", async () => {
  const S = await app(), p = await pair(S), [a] = await booked(S, p, 3); let v = (await bill(S, p, [{ id: a, price: 20 }])).j.invoice; assert.equal(v.total, 3);
  v = (await act(S, p, v, "paid")).j.invoice; v = (await act(S, p, v, "unpaid")).j.invoice; assert.equal(v.status, "sent"); assert.deepEqual({ ...owes(S) }, { d: 3, g: 0 });
  v = (await act(S, p, v, "cancel")).j.invoice; assert.equal(v.status, "cancelled"); assert.equal(owes(S).d, 0);
});
test("a clean cancelled after it was billed is flagged, a launch offer clean costs nothing, and hosts can't reach any of it", async () => {
  const S = await app(), p = await pair(S), [a, b] = await booked(S, p, 3, 5); await bill(S, p, [{ id: a, price: 63 }]);
  const f = (await bill(S, p, [{ id: b }], { free: true })).j.invoice; assert.equal(f.status, "free"); assert.equal(owes(S).d, 7);
  await S.req("/api/app/job/cancel", { cookie: p.host, body: { id: a } }); assert.deepEqual((await S.req("/api/admin/app", { cookie: p.admin })).j.stranded, [a]);
  assert.equal((await S.req("/api/admin/invoice", { cookie: p.host, body: { jobs: [{ id: a, price: 1 }] } })).status, 401);
  const { id } = await book(S, p, 8); assert.equal((await bill(S, p, [{ id, price: 63 }])).status, 400, "not before a cleaner has said yes");
});
test("deleting a host keeps the invoice amounts and drops their name and place", async () => {
  const S = await app(), p = await pair(S), [a] = await booked(S, p, 3), v = (await bill(S, p, [{ id: a, price: 63 }])).j.invoice;
  await S.req("/api/admin/delete", { cookie: p.admin, body: { id: v.contact_id } });
  const r = S.one("SELECT * FROM invoices"); assert.equal(r.bill_to, ""); assert.equal(r.bill_addr, ""); assert.equal(r.total, 7); assert.ok(!/Seaview/.test(r.lines)); assert.equal(JSON.parse(r.lines)[0].fee, 7);
});
const BANK = { n: "Test Trader", s: "00 00 00", a: "12345678", addr: "1 Test Street", link: "https://pay.example.test/x" };
const sendIt = (S, p, v, bank = BANK) => S.req("/api/admin/invoice/send", { cookie: p.admin, body: { id: v.id, k: v.k, bank } });
test("sending an invoice emails the host once, and they can see how to pay it", async () => {
  const S = await app(), p = await pair(S), [a, b] = await booked(S, p, 3, 5), v = (await bill(S, p, [a, b].map(id => ({ id, price: 63 })))).j.invoice, me = async () => (await S.req("/api/app/me", { cookie: p.host })).j.invoices;
  assert.equal((await me()).pay, null, "no bank details before it's sent"); assert.equal((await sendIt(S, p, v, { ...BANK, a: "123" })).status, 400);
  const n = S.mails.length, two = await Promise.all([sendIt(S, p, v), sendIt(S, p, v)]); assert.deepEqual(two.map(r => r.status).sort(), [200, 409]); assert.equal(S.mails.length, n + 1);
  const m = S.mails.at(-1); assert.match(m.subject, /CC-1001: £14/); assert.match(m.body, /Sort code: 00-00-00/); assert.match(m.body, /https:\/\/pay\.example\.test\/x/); assert.ok(!/Test Cleaner/.test(m.body), "the cleaner isn't named");
  const i = await me(); assert.equal(i.list[0].total, 14); assert.equal(i.pay.s, "00-00-00"); assert.equal(i.pay.addr, undefined);
  const other = await S.signin("other@example.test"), o = (await S.req("/api/app/me", { cookie: other })).j.invoices; assert.equal(o.list.length, 0); assert.equal(o.pay, null);
  await S.req("/api/app/invoice/paid", { cookie: other, body: { id: v.id } }); assert.equal(S.one("SELECT told_on t FROM invoices").t, null, "only the host it's for");
  assert.ok(!/12345678/.test((await S.req("/api/app/me", { cookie: p.team })).text), "cleaners never see it");
});
test("no invoice goes out without both addresses on it", async () => {
  const S = await app(), p = await pair(S), [a] = await booked(S, p, 3), one = [{ id: a, price: 63 }];
  assert.equal((await bill(S, p, one, { addr: "  " })).j.at, "addr"); assert.equal(S.one("SELECT COUNT(*) n FROM invoices").n, 0);
  let v = (await bill(S, p, one, { addr: "9 Host Road\nHook" })).j.invoice; assert.equal(v.bill_addr, "9 Host Road, Hook"); assert.equal(S.one("SELECT bill_addr b FROM contacts WHERE kind='host'").b, "9 Host Road, Hook", "kept for next time");
  const n = S.mails.length, r = await sendIt(S, p, v, { ...BANK, addr: " " }); assert.equal(r.status, 400); assert.match(r.j.error, /Add your business address first/);
  S.db.exec("UPDATE invoices SET bill_addr=NULL"); assert.match((await sendIt(S, p, v)).j.error, /billing address/); assert.equal(S.mails.length, n);
  v = (await act(S, p, v, "addr", { addr: "10 New Road, Hook" })).j.invoice; assert.equal((await sendIt(S, p, v)).status, 200); assert.match(S.mails.at(-1).body, /10 New Road, Hook/); assert.match(S.mails.at(-1).body, /1 Test Street/);
  v = (await act(S, p, S.one("SELECT id,k FROM invoices"), "paid")).j.invoice; assert.equal((await act(S, p, v, "addr", { addr: "Elsewhere" })).status, 409, "a receipt keeps the address it had");
});
test("a host saying they've paid tells Adrian once, and only Adrian marks it paid", async () => {
  const S = await app(), p = await pair(S), [a] = await booked(S, p, 3); let v = (await bill(S, p, [{ id: a, price: 63 }])).j.invoice; await sendIt(S, p, v);
  const n = S.mails.length; for (let i = 0; i < 2; i++) await S.req("/api/app/invoice/paid", { cookie: p.host, body: { id: v.id } });
  assert.equal(S.mails.length, n + 1); assert.match(S.mails.at(-1).subject, /says they've paid £7/); assert.equal(S.one("SELECT status s FROM invoices").s, "sent");
  v = (await act(S, p, v, "notyet")).j.invoice; assert.equal(v.told_on, null); v = (await act(S, p, v, "paid")).j.invoice; assert.equal(v.status, "paid");
  assert.equal((await sendIt(S, p, v)).status, 409, "a paid invoice can't be sent again as unpaid");
});

/* ---------- what each side is told ---------- */
test("a cleaner sees which checks are done, as yes or no only", async () => {
  const S = await app(), p = await pair(S), me = async () => (await S.req("/api/app/me", { cookie: p.team })).j.checks; await clear(S, p);
  S.db.prepare("UPDATE contacts SET ins='',chk_ins='' WHERE id=?").run(p.cid); assert.deepEqual(await me(), { rtw: false, ins: false, cert: false, ref: false });
  await S.req("/api/admin/rtw", { cookie: p.admin, body: { id: p.cid, how: "share", date: day(0), by: "T", seen: true } });
  S.db.prepare("UPDATE contacts SET ins=? WHERE id=?").run(JSON.stringify({ who: "X", lim: 1, until: day(-1) }), p.cid); assert.deepEqual(await me(), { rtw: true, ins: false, cert: false, ref: false }, "cover that ran out doesn't count");
  S.db.prepare("UPDATE contacts SET ins=? WHERE id=?").run(JSON.stringify({ who: "X", lim: 1, until: day(9) }), p.cid); assert.deepEqual(await me(), { rtw: true, ins: true, cert: false, ref: false });
});
test("a host sees what to pay their cleaner only once the clean is really booked", async () => {
  const S = await app(), p = await pair(S), [a] = await booked(S, p, 3), mine = async () => (await S.req("/api/app/me", { cookie: p.host })).j.jobs.find(j => j.id === a); S.db.prepare("UPDATE jobs SET price=45 WHERE id=?").run(a); S.db.exec("UPDATE users SET terms=9 WHERE role='host'");
  let j = await mine(); assert.equal(j.pay, undefined); assert.equal(j.price, undefined);
  const v = (await bill(S, p, [{ id: a, price: 45 }])).j.invoice; await sendIt(S, p, v); await act(S, p, v, "paid"); j = await mine(); assert.ok(j.who); assert.equal(j.pay, 45); assert.equal(j.price, undefined);
});
test("no clean can be offered until 18 or over is ticked, and the join form asks", async () => {
  const S = await app(), p = await pair(S), { id } = await book(S, p);
  S.db.exec("UPDATE profiles SET data=json_remove(data,'$.adult')");
  assert.match((await offer(S, p, id)).j.error, /18 or over/);
  assert.equal((await S.req("/api/join", { body: { ...PROFILE, email: "kid@example.test", consent: true } })).status, 400);
});
test("a home customer gets home wording, and can see their clean and message us", async () => {
  const S = await app(), p = await pair(S), get = async () => (await S.req("/api/app/me", { cookie: p.host })).j;
  assert.equal((await get()).user.home, false);
  await S.req("/api/app/home", { cookie: p.host, body: {} }); await S.req("/api/app/home", { cookie: p.host, body: {} });
  const { id } = await book(S, p); await offer(S, p, id); await respond(S, p, id);
  const me = await get(); assert.equal(me.user.home, true); assert.equal(me.jobs[0].status, "accepted");
  assert.equal((await S.req("/api/app/team/jobs", { cookie: p.host })).status === 200, false);
  assert.equal((await S.req("/api/app/msg", { cookie: p.host, body: { body: "Hi Adrian" } })).j.ok, true);
  assert.equal((await S.req("/api/app/me", { cookie: p.team })).j.jobs[0].home, 1);
});
test("knowing a checked cleaner's phone number doesn't get you their checks", async () => {
  const S = await app(), p = await pair(S), { id } = await book(S, p);
  await S.req("/api/admin/app/user", { cookie: p.admin, body: { email: "other@example.test", role: "team", name: "Other" } });
  const uid = S.one("SELECT id FROM users WHERE email='other@example.test'").id, ph = S.one("SELECT phone FROM contacts WHERE id=?", p.cid).phone;
  S.db.prepare("INSERT INTO profiles(user_id,data,created_at) VALUES(?,?,'2027-01-01')").run(uid, JSON.stringify({ phone: ph || "07700900555", adult: "yes" }));
  S.db.prepare("UPDATE contacts SET phone=COALESCE(NULLIF(phone,''),'07700900555') WHERE id=?").run(p.cid);
  assert.equal((await offer(S, p, id, uid)).status, 400); assert.equal((await offer(S, p, id)).status, 200);
});
test("someone marked under 18 can't get round it by filling the join form in again", async () => {
  const S = await app(), p = await pair(S), { id } = await book(S, p);
  S.db.exec("UPDATE profiles SET data=json_set(data,'$.adult','no')");
  await S.req("/api/join", { body: { ...PROFILE, email: "clean@example.test", over18: true, consent: true } });
  assert.match((await offer(S, p, id)).j.error, /18 or over/);
});
