/* The full-price route: one invoice from us, and we pay the cleaner. What our share is must never reach the customer or the cleaner. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { app, day, pair } from "./harness.mjs";

const COVER = { who: "Test Insurer", no: "PL-1", lim: "1,000,000", from: day(-10), until: day(300), sub: true, el: "not", elon: day(0) };
const NI = { tax: "ni", said: "run", day: day(0) };
const adm = (S, p, path, body) => S.req("/api/admin/" + path, { cookie: p.admin, body });
const me = async (S, c) => (await S.req("/api/app/me", { cookie: c })).j;
const all = async (S, p) => (await S.req("/api/admin/app", { cookie: p.admin })).j;
const cert = (S, p, more) => adm(S, p, "ins", { id: p.cid, who: "Cleaner Cover", lim: 2000000, until: day(200), seen: true, ip: "yes", ...more });
const ready = async (S, p) => { await adm(S, p, "cover", COVER); await adm(S, p, "cover", NI); await adm(S, p, "cover", { on: true }); await cert(S, p); };
const quote = (S, p, more) => adm(S, p, "quote", { route: "full", to: "Lena Hall", place: "Mill Lane Hall", day: day(4), hrs: 3, price: 52.5, total: 70, team_id: p.tid, often: "Monday and Friday", what: "Main hall and kitchen", ...more });
const WHO = { name: "Lena Hall", email: "lena@example.test", org: "Mill Lane Trust", phone: "07000000009", place: "Mill Lane Hall", address: "2 Mill Lane, Hook", postcode: "RG27 9AA", out: "09:00", bill: "The Office, Hook" };
const yes = async (S, t, more) => { const q = (await S.req("/api/quote", { body: { t } })).j; return S.req("/api/quote/yes", { body: { t, terms: q.terms, ...WHO, ...more } }); };
/* All the way to a confirmed clean. */
async function booked(S, p, more) {
  await ready(S, p); const q = (await quote(S, p, more)).j.quote; assert.equal((await yes(S, q.t)).status, 200);
  const id = S.one("SELECT MAX(id) i FROM jobs").i, host = await S.signin("lena@example.test");
  assert.equal((await adm(S, p, "app/assign", { job_id: id, team_id: p.tid })).status, 200);
  const sub = (await me(S, p.team)).sub; assert.equal((await S.req("/api/app/team/respond", { cookie: p.team, body: { id, accept: true, sub: sub.v } })).status, 200);
  return { id, host, q };
}
const bill = (S, p, id, more) => adm(S, p, "invoice", { addr: "The Office, Hook", jobs: [{ id, price: 52.5, total: 70 }], ...more });
const act = async (S, p, v, what, more) => (await adm(S, p, "invoice/set", { id: v.id, k: v.k, do: what, ...more })).j.invoice;

test("the customer sees one price, and never our share or the cleaner's", async () => {
  const S = await app(), p = await pair(S), { id, host, q } = await booked(S, p), v = (await bill(S, p, id)).j.invoice;
  assert.equal(v.total, 70); assert.equal(v.share, 17.5); assert.equal(v.bill_to, "Mill Lane Trust"); assert.equal(v.due, day(3), "before the first clean");
  const texts = [(await S.req("/api/quote", { body: { t: q.t } })).text, (await S.req("/api/app/me", { cookie: host })).text];
  await adm(S, p, "invoice/send", { id: v.id, k: v.k, bank: { n: "A Test", s: "001122", a: "12345678", addr: "1 Office Way" } });
  const m = S.mails.filter(x => x.to === "lena@example.test"); texts.push(...m.map(x => x.body), (await S.req("/api/app/me", { cookie: host })).text);
  for (const t of texts) { assert.ok(!/52\.5|17\.5/.test(t), t.slice(0, 400)); assert.ok(!/fully insured/i.test(t)); }
  assert.match(m.at(-1).body, /Total due: £70\. We're not VAT registered/); assert.ok(!/our fee|booking fee|pay your cleaner/i.test(m.map(x => x.body).join()));
  await act(S, p, v, "paid"); const h = await me(S, host); assert.equal(h.fees.log.length, 0); assert.equal(h.invoices.list[0].lines[0].fee, 70); assert.equal(h.jobs.find(j => j.id === id).who, null, "nobody is introduced"); assert.ok(!("pay" in h.jobs.find(j => j.id === id)) && !("price" in h.jobs.find(j => j.id === id)), "and they never see the cleaner's price");
  const c = (await me(S, p.team)).jobs.find(j => j.id === id); assert.equal(c.price, 52.5); assert.equal(c.full, 1); assert.equal(c.host, null); assert.ok(!/17\.5|:70\b/.test((await S.req("/api/app/me", { cookie: p.team })).text));
});
test("only our share counts as money we made, through paying, undoing and refunding", async () => {
  const S = await app(), p = await pair(S), { id } = await booked(S, p); let v = (await bill(S, p, id)).j.invoice;
  const c = () => { const x = S.one("SELECT fee_due d,fee_paid f FROM contacts WHERE email='lena@example.test'"); return [x.d, x.f || 0]; };
  assert.deepEqual(c(), [17.5, 0]); v = await act(S, p, v, "paid"); assert.deepEqual(c(), [17.5, 17.5]); v = await act(S, p, v, "unpaid"); assert.deepEqual(c(), [17.5, 0]); assert.equal(v.total, 70);
  v = await act(S, p, v, "paid"); v = await act(S, p, v, "refund", { job: id }); assert.deepEqual(c(), [0, 0]); assert.equal(v.total, 0); assert.equal(v.status, "refunded");
  assert.equal(S.one("SELECT ROUND(SUM(amount),2) s FROM money WHERE kind='paid'").s, 0);
});
test("a full-price clean can't be offered until everything is on record", async () => {
  const S = await app(), p = await pair(S); await S.req("/api/app/job", { cookie: p.host, body: { property_id: p.prop, date: day(5) } });
  const id = S.one("SELECT MAX(id) i FROM jobs").i, host = S.one("SELECT id FROM contacts WHERE kind='host'"); assert.equal(host, undefined);
  await adm(S, p, "save", { kind: "host", status: "won", name: "Host", email: "Host@example.test" }); const hid = S.one("SELECT id FROM contacts WHERE kind='host'").id;
  await adm(S, p, "route", { id: hid, route: "full" }); const offer = () => adm(S, p, "app/assign", { job_id: id, team_id: p.tid }), k = async () => ((await offer()).j.gaps || []).map(g => g.k);
  assert.deepEqual(await k(), ["cover", "cover", "ni", "read", "ins"]); assert.deepEqual((await all(S, p)).gaps[id].map(g => g.k), ["cover", "cover", "ni", "read"]);
  assert.equal((await adm(S, p, "cover", { on: true })).status, 400, "the limit goes in the terms, so insurance comes first");
  await adm(S, p, "cover", { ...COVER, sub: false, el: "" }); assert.deepEqual(await k(), ["cover", "cover", "ni", "read", "ins"]);
  await adm(S, p, "cover", { ...COVER, until: day(2) }); assert.deepEqual(await k(), ["cover", "ni", "read", "ins"]);
  await adm(S, p, "cover", COVER); await adm(S, p, "cover", { on: true }); assert.deepEqual(await k(), ["ni", "cust", "ins"]);
  // HMRC's answer: having to run it isn't enough until payroll is set up, and saving the insurance again doesn't lose it.
  assert.equal((await adm(S, p, "cover", { tax: "ni", said: "run" })).status, 400); await adm(S, p, "cover", { tax: "ni", said: "todo", day: day(0) }); assert.deepEqual(await k(), ["ni", "cust", "ins"]);
  await adm(S, p, "cover", NI); await adm(S, p, "cover", COVER); assert.deepEqual(await k(), ["cust", "ins"]);
  await cert(S, p, { lim: 500000 }); assert.deepEqual(await k(), ["cust", "ins"]); await cert(S, p, { until: day(3) }); assert.deepEqual(await k(), ["cust", "ins"]); await cert(S, p); assert.deepEqual(await k(), ["cust"]);
  S.db.prepare("UPDATE users SET fterms=? WHERE email='host@example.test'").run((await all(S, p)).cover.v); assert.equal((await offer()).status, 200);
  // The cleaner has to agree the subcontract, and a lapsed certificate stops a yes.
  const say = b => S.req("/api/app/team/respond", { cookie: p.team, body: { id, accept: true, ...b } }); assert.equal((await say()).j.code, "sub");
  S.db.prepare("UPDATE contacts SET ins=json_set(ins,'$.until',?) WHERE id=?").run(day(1), p.cid); assert.equal((await say()).j.code, "gap"); await cert(S, p);
  assert.equal((await say({ sub: (await me(S, p.team)).sub.v })).status, 200); assert.equal((await me(S, p.team)).sub, null);
});
test("before the agreements are switched on, a customer can like the quote but not agree to it", async () => {
  const S = await app(), p = await pair(S), t = (await quote(S, p)).j.quote.t, q = (await S.req("/api/quote", { body: { t } })).j;
  assert.equal(q.ready, false); assert.equal(q.legal, undefined); assert.equal(q.insured, false); assert.equal(q.total, 70); assert.ok(!("price" in q) && !("fee" in q));
  assert.equal((await yes(S, t)).status, 409); assert.equal(S.one("SELECT COUNT(*) n FROM quotes WHERE status='yes'").n, 0);
  const n = S.mails.length; await S.req("/api/quote/like", { body: { t } }); await S.req("/api/quote/like", { body: { t } }); assert.equal(S.mails.length, n + 1); assert.match(S.mails.at(-1).subject, /happy with the £70 quote/);
  await ready(S, p); const r = (await S.req("/api/quote", { body: { t } })).j; assert.equal(r.ready, true); assert.equal(r.insured, true); assert.match(r.legal.join(), /limited to £1,000,000/); assert.equal((await yes(S, t, { terms: "4" })).j.at, "terms"); assert.equal((await yes(S, t, { org: "" })).j.at, "org");
  assert.equal((await yes(S, t)).status, 200); const c = S.one("SELECT * FROM contacts WHERE email='lena@example.test'"); assert.deepEqual([c.route, c.business, c.bill_addr], ["full", "Mill Lane Trust", "The Office, Hook"]); assert.match(S.one("SELECT notes n FROM jobs ORDER BY id DESC LIMIT 1").n, /Main hall and kitchen/);
  assert.equal((await quote(S, p, { total: 52.5 })).status, 400);
});
test("what we owe a cleaner is kept until we say it's paid, and waits if there's a problem", async () => {
  const S = await app(), p = await pair(S), { id } = await booked(S, p); await bill(S, p, id); const pay = b => adm(S, p, "crewpaid", { ids: [id], ...b });
  assert.equal((await pay()).status, 409, "not cleaned yet"); S.db.prepare("UPDATE jobs SET status='done',date=? WHERE id=?").run(day(-90), id);
  assert.ok((await all(S, p)).jobs.some(j => j.id === id), "an old clean stays on the list until it's paid");
  assert.equal((await adm(S, p, "app/price", { job_id: id, price: 60 })).j.ok, false); await adm(S, p, "hold", { id, why: "Kitchen missed" }); assert.equal((await pay()).status, 409); await adm(S, p, "hold", { id, off: true });
  assert.equal((await pay()).j.total, 52.5); assert.equal((await pay()).status, 409); assert.equal((await me(S, p.team)).jobs.find(j => j.id === id).crew_paid, day(0)); assert.equal((await pay({ undo: true })).status, 200);
});
test("changing a customer only changes what comes next", async () => {
  const S = await app(), p = await pair(S), { id } = await booked(S, p), cid = S.one("SELECT id FROM contacts WHERE email='lena@example.test'").id;
  await adm(S, p, "route", { id: cid, route: "" }); assert.equal((await all(S, p)).jobs.find(j => j.id === id).rt, "full"); assert.equal((await bill(S, p, id)).j.invoice.route, "full");
  const host = await S.signin("lena@example.test"), prop = (await me(S, host)).properties[0].id; await S.req("/api/app/job", { cookie: host, body: { property_id: prop, date: day(9) } }); const next = S.one("SELECT MAX(id) i FROM jobs").i;
  assert.equal((await all(S, p)).jobs.find(j => j.id === next).rt, ""); await adm(S, p, "app/assign", { job_id: next, team_id: p.tid }); await S.req("/api/app/team/respond", { cookie: p.team, body: { id: next, accept: true } });
  assert.equal((await adm(S, p, "invoice/set", { id: S.one("SELECT id FROM invoices").id, k: S.one("SELECT k FROM invoices").k, do: "move", job: id, to: next })).status, 400); assert.equal((await bill(S, p, next)).j.invoice.total, 5.5, "back to our fee on top");
  assert.equal((await me(S, host)).fees.log.length, 0, "the old share still isn't shown");
});
test("a customer who pays after the cleans is booked straight away", async () => {
  const S = await app(), p = await pair(S), { id, host } = await booked(S, p, { pay: "after" }), j = async () => (await me(S, host)).jobs.find(x => x.id === id);
  assert.equal((await j()).fee, "later"); const v = (await bill(S, p, id)).j.invoice; assert.equal(v.due, day(14)); assert.equal((await j()).fee, "later"); await act(S, p, v, "paid"); assert.equal((await j()).fee, "paid");
});
test("only Adrian can change any of this", async () => {
  const S = await app(), p = await pair(S); for (const x of ["route", "cover", "ins", "crewpaid", "hold"]) for (const cookie of [p.host, p.team, undefined]) assert.equal((await S.req("/api/admin/" + x, { cookie, body: { id: p.cid } })).status, 401);
});
test("a late cancel is still charged and the cleaner still paid, unless Adrian says otherwise", async () => {
  const soon = day(1), S = await app(), p = await pair(S), { id, host } = await booked(S, p, { day: soon }); let v = (await bill(S, p, id)).j.invoice; v = await act(S, p, v, "paid");
  const job = () => S.one("SELECT late,status,crew_paid c FROM jobs WHERE id=?", id), fee = () => S.one("SELECT fee_paid f FROM contacts WHERE email='lena@example.test'").f, n = S.mails.length;
  assert.equal((await S.req("/api/app/job/cancel", { cookie: host, body: { id } })).status, 200); assert.equal(job().late, "ask");
  const sent = S.mails.slice(n).map(m => m.body).join("\n"); assert.match(sent, /still pay you for this one/); assert.match(sent, /still charged and you still pay the cleaner/);
  let d = await all(S, p); assert.deepEqual(d.stranded, []); assert.ok(d.jobs.some(j => j.id === id && j.rt === "full"));
  assert.equal((await me(S, host)).invoices.list[0].lines[0].gone, false);
  const c = await me(S, p.team); assert.ok(!c.jobs.some(j => j.id === id)); assert.equal(c.late[0].price, 52.5); assert.ok(!/17\.5|address/.test(JSON.stringify(c.late)));
  // We cancelled: the customer gets it back, the cleaner is still paid.
  assert.equal((await adm(S, p, "late", { id, late: "crew" })).status, 200); d = await all(S, p); assert.deepEqual(d.stranded, [id]);
  assert.equal((await adm(S, p, "late", { id, late: "keep" })).status, 200); assert.equal(fee(), 17.5);
  await act(S, p, v, "refund", { job: id }); assert.equal(job().late, "crew", "a refund never takes the cleaner's money away"); assert.equal(fee(), 0);
  assert.equal((await adm(S, p, "crewpaid", { ids: [id] })).j.total, 52.5); assert.equal((await adm(S, p, "late", { id, late: "off" })).status, 409);
});
test("48 hours' notice, or an emergency, and nobody pays", async () => {
  const S = await app(), p = await pair(S), { id, host } = await booked(S, p); await bill(S, p, id);
  await S.req("/api/app/job/cancel", { cookie: host, body: { id } }); assert.ok(!S.one("SELECT late l FROM jobs WHERE id=?", id).l); assert.deepEqual((await all(S, p)).stranded, [id]);
  assert.equal((await adm(S, p, "late", { id, late: "keep" })).status, 409); assert.equal((await adm(S, p, "crewpaid", { ids: [id] })).status, 409);
  const B = await app(), q = await pair(B), b = await booked(B, q, { day: day(1) }); await B.req("/api/app/job/cancel", { cookie: b.host, body: { id: b.id } });
  assert.equal((await bill(B, q, b.id)).status, 200, "a late cancel can still go on the month's invoice");
  await adm(B, q, "late", { id: b.id, late: "off" }); assert.match(B.mails.at(-1).body, /don't pay for this cancelled clean/); assert.deepEqual((await all(B, q)).stranded, [b.id]); assert.equal((await me(B, q.team)).late.length, 0); assert.equal((await adm(B, q, "crewpaid", { ids: [b.id] })).status, 409);
});
test("an after-builders clean stays fee-only until HMRC has answered", async () => {
  await import("../src/worker.js"); const S = await app(), { builders } = await import("../src/full.js"); for (const w of ["After builders clean", "post-construction clean", "New build, inside", "Builders' clean", "after the refurbishment"]) assert.ok(builders(w), w); for (const w of ["Main hall and kitchen", "The Builders Arms, bar and toilets", "Clean after the playgroup", ""]) assert.ok(!builders(w), w);
  const p = await pair(S), W = { what: "After-builders clean, whole house" }; await ready(S, p); assert.equal((await quote(S, p, W)).status, 400); assert.equal((await quote(S, p, { ...W, route: "" })).status, 200, "a fee is fine"); assert.equal((await quote(S, p)).status, 200);
  // Added in the notes later, it still can't be offered.
  const q = (await quote(S, p)).j.quote; await yes(S, q.t); const id = S.one("SELECT MAX(id) i FROM jobs").i, offer = () => adm(S, p, "app/assign", { job_id: id, team_id: p.tid }); S.db.prepare("UPDATE jobs SET notes='Builders clean please' WHERE id=?").run(id);
  assert.deepEqual((await offer()).j.gaps.map(g => g.k), ["cis"]); await adm(S, p, "cover", { tax: "cis", said: "todo", day: day(0) }); assert.deepEqual((await offer()).j.gaps.map(g => g.k), ["cis"]);
  await adm(S, p, "cover", { tax: "cis", said: "not", day: day(0) }); assert.equal((await offer()).status, 200); assert.equal((await quote(S, p, W)).status, 200);
});
