/* Finding cleans, the money history, and what a host can see of it. Made-up people only. */
import test from "node:test";
import assert from "node:assert/strict";
import { app } from "./harness.mjs";

const iso = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
async function start() {
  const S = await app(), cookie = await S.admin(), run = (q, ...a) => S.db.prepare(q).run(...a);
  await S.req("/api/admin/app", { cookie });
  run("INSERT INTO users(id,email,role,name) VALUES(1,'holly@example.test','host','Holly Host'),(2,'stefan@example.test','team','Ștefan Pop'),(3,'other@example.test','host','Other Host')");
  run("INSERT INTO properties(id,user_id,name,address,city,ical_url,notes) VALUES(1,1,'Mill Cottage','2 Mill Lane','Alton','https://x.test/secret.ics','Key safe 1234'),(2,3,'Seaview Flat','9 High St','Whitby','','')");
  run("INSERT INTO jobs(id,property_id,host_id,team_id,date,status,price) VALUES(1,1,1,2,'2025-01-02','done',70),(2,1,1,2,'2025-01-20','cancelled',70),(3,2,3,NULL,'2025-02-02','requested',NULL),(4,2,3,NULL,?,'requested',NULL)", iso(5));
  const find = async q => (await S.req("/api/admin/app/cleans?" + q, { cookie })).j, ids = async q => (await find("q=" + encodeURIComponent(q))).cleans.map(c => c.id);
  return { S, cookie, run, find, ids };
}

test("a clean is found by place, town, person, date, state or invoice number", async () => {
  const { ids } = await start();
  for (const [q, want] of [["mill", [2, 1]], ["ALTON done", [1]], ["stefan", [2, 1]], ["ștefan", [2, 1]], ["holly 2 jan", [1]], ["2nd january 2025", [1]], ["jan 2", [1]], ["2nd of jan", [1]], ["january 2025", [2, 1]], ["thursday 2 jan", [1]], ["2025-02", [3]], ["cc-0003", [3]], ["£70 done", [1]], ["seaview needs", [4, 3]], ["2 feb, whitby", [3]], ["nobody", []], ["%", []], ["' OR 1=1", []]]) assert.deepEqual(await ids(q), want, q);
});
test("cleans by host, cleaner and place, and only the past when asked", async () => {
  const { find } = await start(), n = async q => (await find(q)).cleans.map(c => c.id);
  assert.deepEqual([await n("host=1"), await n("team=2"), await n("place=2"), await n("until=" + iso(0)), await n("host=x")], [[2, 1], [2, 1], [4, 3], [3, 2, 1], []]);
});
test("old cleans come a page at a time with none missed or repeated", async () => {
  const { run, find } = await start(); for (let i = 10; i < 100; i++) run("INSERT INTO jobs(id,property_id,host_id,date,status) VALUES(?,1,1,?,'done')", i, "2024-03-0" + (1 + i % 3));
  const seen = []; let q = "place=1", r, pages = 0;
  do { r = await find(q); seen.push(...r.cleans.map(c => c.id)); const z = r.cleans.at(-1); q = `place=1&before=${z.date}.${z.id}`; pages++; } while (r.more);
  assert.deepEqual([seen.length, new Set(seen).size, pages], [92, 92, 3]); assert.ok(!("hay" in r.cleans[0]));
});
test("only the admin can look", async () => {
  const { S } = await start(), u = await S.signin("holly@example.test");
  assert.deepEqual([(await S.req("/api/admin/app/cleans")).status, (await S.req("/api/admin/app/cleans", { cookie: u })).status], [401, 401]);
});
test("places come with their calendar state but never the private calendar link", async () => {
  const { S, cookie } = await start(), r = (await S.req("/api/admin/app", { cookie }));
  assert.deepEqual(r.j.props.map(p => [p.name, p.cal]), [["Mill Cottage", 1], ["Seaview Flat", 0]]); assert.ok(!r.text.includes("secret.ics")); assert.ok(S.last.queries < 10);
});
test("every fee and payment is kept, whoever saved it, and a correction shows as a minus", async () => {
  const { S, cookie } = await start(), save = b => S.req("/api/admin/save", { cookie, body: b });
  const id = (await save({ kind: "host", name: "Holly", email: "Holly@example.test ", fee_due: 18 })).j.row.id;
  await save({ id, fee_paid: 7.5, was: { fee_paid: 0 } }); await save({ id, notes: "nothing to do with money", was: { notes: "" } });
  S.db.prepare("UPDATE contacts SET fee_paid=18, notes='back office' WHERE id=?").run(id); S.db.prepare("UPDATE contacts SET fee_paid=10 WHERE id=?").run(id);
  const log = S.db.prepare("SELECT kind,amount FROM money ORDER BY id").all().map(m => [m.kind, m.amount]);
  assert.deepEqual(log, [["fee", 18], ["paid", 7.5], ["paid", 10.5], ["paid", -8]]);
  const h = (await S.req("/api/app/me", { cookie: await S.signin("holly@example.test") })).j.fees; assert.deepEqual([h.owed, h.log.length, "contact_id" in h.log[0]], [8, 4, false]);
  const o = (await S.req("/api/app/me", { cookie: await S.signin("other@example.test") })).j.fees; assert.deepEqual(o, { owed: 0, log: [] }, "a host only sees their own");
  assert.ok(!("fees" in (await S.req("/api/app/me", { cookie: await S.signin("stefan@example.test") })).j));
  await S.req("/api/admin/delete", { cookie, body: { id } }); assert.equal(S.db.prepare("SELECT COUNT(*) n FROM money").get().n, 4, "amounts stay after a person is erased");
});
test("totals from before the history get one opening row, once", async () => {
  const { S, cookie, run } = await start();
  run("DROP TRIGGER money_fee_new"); run("INSERT INTO contacts(kind,name,fee_due,updated_at) VALUES('host','Old',30,'2025-01-01')"); run("DELETE FROM money"); run("UPDATE settings SET v='1' WHERE k='schema'");
  for (let i = 0; i < 2; i++) { const T = await app({ db: S.db }); await T.req("/api/admin/app", { cookie }); run("UPDATE settings SET v='1' WHERE k='schema'"); }
  assert.deepEqual(S.db.prepare("SELECT kind,amount,at FROM money").all().map(m => ({ ...m })), [{ kind: "fee", amount: 30, at: "2025-01-01" }]);
});
test("the phone and the server read a search the same way", async () => {
  const { readFileSync } = await import("node:fs"), CC = new Function(readFileSync(new URL("../public/find.js", import.meta.url), "utf8") + ";return CC")(), { words } = await import("../src/find.js");
  for (const q of ["Mill 2 Jan", "2nd of January 2025", "jan 2", "jan 2025", "Ștefan", "£70, done", "flat 2", "3rd", "marina 4"]) assert.deepEqual(CC.words(q), words(q).map(w => w.trim()), q);
  assert.ok(CC.hit(CC.hay(["Mill", CC.day("2025-01-02")]), CC.words("thursday 2nd jan mill"))); assert.ok(!CC.hit(CC.hay(["2 Mill Lane", CC.day("2025-01-20")]), CC.words("2 jan")));
  for (const q of ["07700 900123", "+44 7700 900123", "7700900123"]) assert.deepEqual(CC.words(q), ["7700900123"]);
});
test("this month and this tax year are added up right, however long the history is", async () => {
  const { cameIn, dayStart } = await import("../src/app.js"), { S, cookie, run } = await start();
  assert.deepEqual(["2026-04-06", "2026-12-01", "2026-03-29", "2026-10-25", "2026-10-26"].map(dayStart), ["2026-04-05T23:00:00.000Z", "2026-12-01T00:00:00.000Z", "2026-03-29T00:00:00.000Z", "2026-10-24T23:00:00.000Z", "2026-10-26T00:00:00.000Z"]);
  run("INSERT INTO contacts(id,kind,name,currency) VALUES(1,'host','A','GBP'),(2,'host','E','EUR')"); const pay = (id, n, at, kind = "paid") => run("INSERT INTO money(contact_id,kind,amount,at) VALUES(?,?,?,?)", id, kind, n, at);
  pay(1, 5, "2026-04-05T22:59:00.000Z"); pay(1, 7, "2026-04-05T23:30:00.000Z"); pay(2, 100, "2026-05-01T10:00:00.000Z"); pay(1, 50, "2026-05-02T10:00:00.000Z", "fee"); pay(99, 3, "2026-05-02T10:00:00.000Z");
  for (let i = 0; i < 1500; i++) pay(1, 1, "2026-06-10T10:00:00.000Z"); pay(1, -2, "2026-06-11T10:00:00.000Z");
  const sum = day => { let q, a; cameIn({ prepare: s => ({ bind: (...v) => { q = s; a = v; } }) }, day); return { ...S.db.prepare(q).get(...a) }; };
  assert.deepEqual(sum("2026-06-20"), { month: 1498, year: 1508 }, "a payment just before 6 April, euros and fees are left out");
  assert.equal(typeof (await S.req("/api/admin/app", { cookie })).j.came.year, "number");
});
