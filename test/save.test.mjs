/* Two screens (or the Crew admin and the back office) editing the same person. Made-up people only. */
import test from "node:test";
import assert from "node:assert/strict";
import { app } from "./harness.mjs";

async function start() {
  const S = await app(), cookie = await S.admin(), save = body => S.req("/api/admin/save", { cookie, body });
  const id = (await save({ kind: "host", name: "Holly", email: "holly@example.test", notes: "first", fee_due: 18, currency: "gbp" })).j.row.id;
  return { S, save, id, get: () => S.one("SELECT * FROM contacts WHERE id=?", id) };
}

test("a new person is saved whole", async () => {
  const { get } = await start(), c = get();
  assert.deepEqual([c.kind, c.status, c.name, c.currency, c.fee_due, c.fee_paid, c.pub], ["host", "new", "Holly", "GBP", 18, 0, 0]);
});
test("saving one thing leaves changes made elsewhere alone", async () => {
  const { S, save, id, get } = await start();
  S.db.prepare("UPDATE contacts SET fee_paid=18, notes='first\nfrom the back office' WHERE id=?").run(id);
  assert.equal((await save({ id, status: "contacted", was: { status: "new" } })).status, 200);
  const c = get(); assert.deepEqual([c.status, c.fee_paid, c.notes, c.email], ["contacted", 18, "first\nfrom the back office", "holly@example.test"]);
});
test("the same field changed elsewhere is not overwritten, and the screen gets the new value", async () => {
  const { S, save, id, get } = await start();
  S.db.prepare("UPDATE contacts SET notes='theirs' WHERE id=?").run(id);
  const r = await save({ id, notes: "mine", phone: "07700 900001", was: { notes: "first", phone: "" } });
  assert.deepEqual([r.status, r.j.error, r.j.fields, r.j.row.notes], [409, "changed", ["notes"], "theirs"]);
  assert.deepEqual([get().notes, get().phone], ["theirs", ""], "all or nothing");
  assert.equal((await save({ id, notes: "mine", was: { notes: "theirs" } })).status, 200); assert.equal(get().notes, "mine");
});
test("two saves at once: one wins, one is told", async () => {
  const { save, id } = await start();
  const r = await Promise.all(["a", "b"].map(n => save({ id, notes: n, was: { notes: "first" } })));
  assert.deepEqual(r.map(x => x.status).sort(), [200, 409]);
});
test("a save sent twice is not a clash", async () => {
  const { save, id } = await start(), b = { id, fee_paid: 18, was: { fee_paid: 0 } };
  assert.equal((await save(b)).status, 200); assert.equal((await save(b)).status, 200);
});
test("empty database values count as empty", async () => {
  const { S, save, id, get } = await start();
  S.db.prepare("UPDATE contacts SET fee_paid=NULL, follow_up=NULL, hourly=NULL WHERE id=?").run(id);
  assert.equal((await save({ id, fee_paid: "5", follow_up: "2027-01-04", hourly: "15.50", was: { fee_paid: "", follow_up: "", hourly: "" } })).status, 200);
  assert.deepEqual([get().fee_paid, get().follow_up, get().hourly], [5, "2027-01-04", "15.50"]);
});
test("our 10% is still worked out when it is left empty", async () => {
  const { save, id, get } = await start();
  await save({ id, fee_due: "", job_value: "63", was: { fee_due: 18, job_value: 0 } }); assert.equal(get().fee_due, 6.3);
});
test("someone deleted elsewhere, or a field that isn't ours", async () => {
  const { save, id } = await start();
  assert.equal((await save({ id: 999, notes: "x", was: { notes: "" } })).status, 404);
  assert.equal((await save({ id, "name=name--": "x" })).status, 400);
});
