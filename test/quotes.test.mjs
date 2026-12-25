import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { app, day, pair } from "./harness.mjs";

const make = (S, p, more) => S.req("/api/admin/quote", { cookie: p.admin, body: { to: "Priya Nair", place: "Hollybank Cottage", day: day(4), hrs: 3, price: 63, team_id: p.tid, ...more } });
const ME = { name: "Priya Nair", email: "Priya@example.test", phone: "07000000001", place: "Hollybank Cottage", address: "1 Test Lane, Hook", postcode: "rg27 9aa", out: "10:00", terms: "3" };
const say = (S, t, more) => S.req("/api/quote/yes", { body: { t, ...ME, ...more } });
const n = (S, t) => S.one("SELECT COUNT(*) n FROM " + t).n;

test("the terms version a host agrees to is the one printed on the page", async () => {
  const { TERMS } = await import("../src/quotes.js"); assert.match(readFileSync(new URL("../public/host-terms.html", import.meta.url), "utf8"), new RegExp(`Version ${TERMS}, `));
});
test("a host opens the link, says yes once, and everything is booked", async () => {
  const S = await app(), p = await pair(S), q = (await make(S, p)).j, t = q.quote.t, jobs = n(S, "jobs"); assert.match(q.link, new RegExp("/q/" + t));
  const see = await S.req("/api/quote", { body: { t } }); assert.equal(see.j.total, 70); assert.ok(!/Test Cleaner|team/.test(see.text), "the cleaner isn't named"); assert.ok(S.one("SELECT seen_at s FROM quotes").s);
  assert.equal((await say(S, t, { terms: "" })).j.at, "terms"); assert.equal((await say(S, t, { postcode: "nope" })).j.at, "postcode"); assert.equal(n(S, "jobs"), jobs);
  const two = await Promise.all([say(S, t), say(S, t)]); assert.deepEqual(two.map(r => r.status).sort(), [200, 409]); assert.equal(n(S, "jobs"), jobs + 1);
  const j = S.one("SELECT * FROM jobs ORDER BY id DESC LIMIT 1"), u = S.one("SELECT * FROM users WHERE email='priya@example.test'"), pr = S.one("SELECT * FROM properties WHERE user_id=?", u.id);
  assert.equal(j.host_id, u.id); assert.equal(j.price, 63); assert.equal(j.status, "requested"); assert.equal(j.checkout_time, "10:00"); assert.equal(u.terms, "3"); assert.ok(u.terms_on); assert.match(pr.address, /Hook, RG27 9AA/);
  assert.equal(S.one("SELECT COUNT(*) n FROM contacts WHERE email='priya@example.test'").n, 1); assert.equal(S.one("SELECT job_id j FROM quotes").j, j.id);
  const m = S.mails.slice(-2); assert.match(m[0].body, /You can cancel your agreement/); assert.match(m[1].subject, /Priya Nair said yes: £70/);
  await S.req("/api/admin/app/assign", { cookie: p.admin, body: { job_id: j.id, team_id: p.tid } }); await S.req("/api/app/team/respond", { cookie: p.team, body: { id: j.id, accept: true } });
  assert.equal((await S.req("/api/admin/invoice", { cookie: p.admin, body: { addr: "9 Host Road, Hook", jobs: [{ id: j.id, price: j.price }] } })).j.invoice.total, 7);
});
test("when the email to the host can't go, the page and Adrian both hear about it", async () => {
  const S = await app(), p = await pair(S), ok = (await make(S, p)).j.quote.t; assert.equal((await say(S, ok)).j.mailed, true); assert.doesNotMatch(S.mails.at(-1).body, /didn't go/);
  const t = (await make(S, p, { to: "Sam Reed", place: "Brook Barn", day: day(6) })).j.quote.t; S.nomail = "sam@example.test";
  const r = await say(S, t, { name: "Sam Reed", place: "Brook Barn", email: "sam@example.test" }); assert.equal(r.status, 200); assert.equal(r.j.mailed, false);
  assert.match(S.mails.at(-1).body, /Our email to them didn't go/); assert.equal(S.one("SELECT status s FROM quotes ORDER BY id DESC LIMIT 1").s, "yes");
});
test("saying yes never signs anyone in, takes over a cleaner's login or brings back removed access", async () => {
  const S = await app(), p = await pair(S), t = (await make(S, p)).j.quote.t;
  assert.equal((await say(S, t, { email: "clean@example.test" })).j.at, "email"); assert.equal(S.one("SELECT status s FROM quotes").s, "sent");
  const r = await say(S, t, { email: "host@example.test", name: "Someone Else" }); assert.equal(r.status, 200); assert.ok(!r.cookie); assert.equal(n(S, "users"), 2); assert.equal(S.one("SELECT COUNT(*) n FROM contacts WHERE email='host@example.test'").n, 1);
});
test("no thanks, a closed quote, a day gone by and a made-up link book nothing", async () => {
  const S = await app(), p = await pair(S), jobs = n(S, "jobs"), a = (await make(S, p)).j.quote, b = (await make(S, p)).j.quote, c = (await make(S, p)).j.quote;
  await S.req("/api/quote/no", { body: { t: a.t, why: "Too dear" } }); assert.match(S.mails.at(-1).body, /Too dear/); assert.equal((await say(S, a.t)).status, 409);
  await S.req("/api/admin/quote/off", { cookie: p.admin, body: { id: b.id } }); assert.equal((await say(S, b.t)).status, 409);
  S.db.exec(`UPDATE quotes SET day='${day(-2)}' WHERE id=${c.id}`); assert.equal((await say(S, c.t)).status, 409); assert.equal((await S.req("/api/quote", { body: { t: c.t } })).j.state, "old");
  assert.equal((await say(S, "0".repeat(24))).status, 404); assert.equal((await S.req("/api/quote", { body: { t: { x: 1 } } })).status, 404); assert.equal(n(S, "jobs"), jobs);
  assert.equal((await S.req("/api/admin/quote", { cookie: p.host, body: {} })).status, 401); assert.equal((await make(S, p, { day: day(-1) })).status, 400);
});
test("if booking fails half way the host can try again, and deleting them clears the quote", async () => {
  const S = await app(), p = await pair(S), t = (await make(S, p)).j.quote.t;
  S.db.exec("CREATE TRIGGER stop BEFORE INSERT ON jobs BEGIN SELECT RAISE(ABORT,'no'); END"); assert.equal((await say(S, t)).status, 500); assert.equal(S.one("SELECT status s FROM quotes").s, "sent");
  S.db.exec("DROP TRIGGER stop"); assert.equal((await say(S, t)).status, 200); assert.equal(S.one("SELECT COUNT(*) n FROM properties WHERE name='Hollybank Cottage'").n, 1);
  await S.req("/api/admin/delete", { cookie: p.admin, body: { id: S.one("SELECT id FROM contacts WHERE email='priya@example.test'").id } }); assert.equal(n(S, "quotes"), 0);
});
test("booking in the app records which terms the host agreed to", async () => {
  const S = await app(), p = await pair(S), v = (await S.req("/api/app/me", { cookie: p.host })).j.terms; assert.equal(v, "3");
  await S.req("/api/app/job", { cookie: p.host, body: { property_id: p.prop, date: day(3), terms: v } }); assert.equal(S.one("SELECT terms t FROM users WHERE email='host@example.test'").t, "3");
});
