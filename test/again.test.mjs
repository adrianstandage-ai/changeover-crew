/* Booking the same clean again, once or as a run of days. Made-up people only. */
import test from "node:test";
import assert from "node:assert/strict";
import { app, pair, day } from "./harness.mjs";

const start = async () => { const S = await app(), p = await pair(S), book = (b, cookie = p.host) => S.req("/api/app/job", { cookie, body: { property_id: p.prop, ...b } }); return { S, p, book, all: () => S.all("SELECT date,status,notes,checkout_time FROM jobs ORDER BY date") }; };

test("a run of days makes one ordinary clean each, with one email", async () => {
  const { S, book, all } = await start(), mails = S.mails.length, dates = [7, 14, 21, 28].map(day);
  const r = await book({ dates, checkout_time: "10:00", notes: "Bins" });
  assert.deepEqual([r.status, r.j.booked, r.j.taken], [200, dates, []]); assert.deepEqual(all().map(j => ({ ...j })), dates.map(date => ({ date, status: "requested", notes: "Bins", checkout_time: "10:00" })));
  assert.equal(S.mails.length - mails, 1); assert.ok(S.last.queries < 15);
});
test("days that already have a clean are skipped and named", async () => {
  const { book, all } = await start(); await book({ date: day(14) });
  const r = await book({ dates: [day(7), day(14), day(7)] }); assert.deepEqual([r.j.booked, r.j.taken, all().length], [[day(7)], [day(14)], 2]);
  assert.equal((await book({ dates: [day(7), day(14)] })).status, 400); assert.equal((await book({ date: day(7) })).j.error, "There is already a clean booked there that day.");
});
test("too many days, bad days and past days book nothing at all", async () => {
  const { book, all } = await start();
  for (const dates of [Array.from({ length: 40 }, (_, i) => day(i + 1)), [day(3), "2027-99-99"], [day(3), day(-4)], [day(3), day(900)], [], [{}], [null]]) assert.equal((await book({ dates })).status, 400);
  assert.equal(all().length, 0);
});
test("the same cleaner is asked for by name to us only, and only on your own cleans", async () => {
  const { S, p, book } = await start(); await book({ date: day(1) }); S.db.prepare("UPDATE jobs SET status='done', team_id=?, date=?").run(p.tid, day(-3)); const id = S.one("SELECT id FROM jobs").id;
  const r = await book({ date: day(5), again: id, same: true, notes: "Bins" });
  assert.ok(S.mails.at(-1).body.includes("Test Cleaner again")); assert.ok(!r.text.includes("Test Cleaner")); assert.equal(S.one("SELECT notes FROM jobs WHERE date=?", day(5)).notes, `Same cleaner as ${new Date(day(-3)).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}, please.\nBins`);
  const other = await S.signin("nosy@example.test"), mine = (await S.req("/api/app/property", { cookie: other, body: { name: "Theirs" } })).j.id;
  await book({ property_id: mine, date: day(6), again: id, same: true }, other); assert.ok(!S.mails.at(-1).body.includes("Test Cleaner")); assert.equal(S.one("SELECT notes FROM jobs WHERE date=?", day(6)).notes, "");
  assert.equal((await book({ date: day(8) }, other)).status, 400, "someone else's place");
});
