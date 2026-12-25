import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { app, day, pair, ics } from "./harness.mjs";
import { toSql } from "../tools/restore.mjs";
import { SAVED } from "../src/backup.js";

test("a nightly backup restores to exactly the same data, and holds no keys", async () => {
  const S = await app(), p = await pair(S); S.cals["https://cal.example.test/a"] = ics([["a", day(1), day(4)], ["b", day(4), day(9)]]);
  await S.req("/api/app/property", { cookie: p.host, body: { id: p.prop, name: "O'Brien's \"Nest\"; DROP TABLE jobs;--\nLine two é", ical_url: "https://cal.example.test/a" } });
  await S.req("/api/enquiry", { body: { kind: "host", name: "Zoë", email: "z@example.test", details: "It's a 2 bed" } });
  await S.cron("0 8 * * *"); const [name, file] = [...S.files][0]; assert.equal(name, `daily/${day(0)}.json.gz`);
  const sql = toSql(file), secret = S.one("SELECT v FROM settings WHERE k='secret'").v; assert.ok(!sql.includes(secret)); assert.doesNotMatch(sql, /app_tokens|INTO settings|push_subs/);
  const T = await app(); await T.req("/api/app/me"); T.db.exec(sql);
  for (const t of SAVED) assert.deepEqual(T.all("SELECT * FROM " + t), S.all("SELECT * FROM " + t), t);
  assert.equal(T.all("SELECT 1 FROM jobs").length, 2);
  const host = await T.signin("host@example.test"); assert.equal((await T.req("/api/app/me", { cookie: host })).j.jobs.length, 2, "people can sign in and carry on");
});
test("old backups are cleared after 30 days, and a failed one is reported", async () => {
  const S = await app(); S.files.set(`daily/${day(-31)}.json.gz`, 1); S.files.set(`daily/${day(-29)}.json.gz`, 1); await S.cron("0 8 * * *");
  assert.deepEqual([...S.files.keys()].sort(), [`daily/${day(-29)}.json.gz`, `daily/${day(0)}.json.gz`]);
  const T = await app({ vars: { BACKUPS: undefined } }); await T.cron("0 8 * * *"); assert.match(T.mails.at(-1).body, /backup did NOT save/);
});
test("today's live database upgrades without losing anything, even with doubled-up cleans", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE contacts(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', name TEXT, business TEXT, email TEXT, phone TEXT, place TEXT, country TEXT, details TEXT, source TEXT, matched_with TEXT, notes TEXT, follow_up TEXT, created_at TEXT, updated_at TEXT, currency TEXT, job_value REAL, fee_due REAL, fee_paid REAL, pub INTEGER DEFAULT 0, pub_area TEXT, pub_exp TEXT, photo TEXT, chk_id TEXT, chk_ins TEXT, chk_ref TEXT, kit TEXT, hourly TEXT);
   CREATE TABLE settings(k TEXT PRIMARY KEY, v TEXT); INSERT INTO settings VALUES('secret','abc');
   CREATE TABLE users(id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE, role TEXT NOT NULL DEFAULT 'host', name TEXT, lang TEXT DEFAULT 'en', created_at TEXT); INSERT INTO users(email) VALUES('host@example.test');
   CREATE TABLE properties(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, name TEXT, address TEXT, city TEXT, country TEXT, ical_url TEXT, checkout_time TEXT DEFAULT '11:00', notes TEXT, last_sync TEXT, sync_note TEXT, created_at TEXT); INSERT INTO properties(user_id,name) VALUES(1,'Old place');
   CREATE TABLE jobs(id INTEGER PRIMARY KEY AUTOINCREMENT, property_id INTEGER, host_id INTEGER, team_id INTEGER, date TEXT, checkout_time TEXT, next_checkin TEXT, status TEXT DEFAULT 'requested', source TEXT DEFAULT 'manual', ical_uid TEXT, notes TEXT, created_at TEXT, updated_at TEXT);
   INSERT INTO jobs(property_id,host_id,date,status,source,ical_uid) VALUES(1,1,'${day(3)}','requested','ical','a'),(1,1,'${day(3)}','accepted','ical','a'),(1,1,'${day(5)}','requested','manual',NULL),(1,1,'${day(6)}','requested','manual',NULL);`);
  const { createHmac } = await import("node:crypto"), exp = Date.now() + 1e8, old = createHmac("sha256", "abc").update("u1." + exp).digest("hex");
  const S = await app({ db }), rs = await Promise.all([1, 2, 3].map(() => S.req("/api/app/me", { cookie: `cc_u=1.${exp}.${old}` })));
  assert.ok(rs.every(r => r.status === 200), "people already signed in stay signed in");
  assert.deepEqual(S.all("SELECT status FROM jobs ORDER BY id").map(j => j.status), ["cancelled", "accepted", "requested", "requested"]);
});
test("the 8:00 email leaves follow-ups and new people to the back office, but still speaks up about the rest", async () => {
  const run = async (vars, incomplete) => { const S = await app({ vars }); await S.req("/api/enquiry", { body: { kind: "host", name: "Zoe", email: "z@example.test", details: "2 bed" } }); if (incomplete) S.db.prepare("INSERT INTO users(email,role,name,created_at) VALUES('t@example.test','team','Tess','2026-01-01')").run(); S.mails.length = 0; await S.cron("0 8 * * *"); return S; };
  const quiet = await run({ MORNING_EMAIL: "extras" }); assert.equal(quiet.mails.length, 0); assert.equal(quiet.files.size, 1, "the backup still runs");
  const some = (await run({ MORNING_EMAIL: "extras" }, true)).mails; assert.equal(some.length, 1); assert.match(some[0].body, /Tess/); assert.doesNotMatch(some[0].body, /marked New|Follow up today/);
  assert.match((await run({ MORNING_EMAIL: "extras", BACKUPS: undefined })).mails[0].body, /backup did NOT save/);
  assert.match((await run({})).mails[0].body, /1 still marked New/, "with no setting it sends everything, as before");
});
