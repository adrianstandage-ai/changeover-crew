/* Asking cleaners for what's missing, and the list of every email sent. Made-up people only. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { app, pair, PROFILE } from "./harness.mjs";
const { letterFor, needsOf } = await import("../src/need.js");
const TEN = (n = 0) => { let t = Date.parse(new Date(Date.now() + n * 864e5).toISOString().slice(0, 10) + "T10:00:00Z"); const h = Number(new Date(t).toLocaleString("en-GB", { timeZone: "Europe/London", hour: "2-digit", hour12: false })); return t - (h - 10) * 36e5; };
const HALF = { name: "Maria Test", phone: "07700900301", area: "RG21", avail: { mon: ["morning"] }, extra: "5-10", load: "some", rate1: "£45", rate2: "£60", ins: "yes", drives: "yes" };
async function start() {
  const S = await app(), p = await pair(S), A = body => ({ cookie: p.admin, body });
  const add = (name, email, d, at = "2026-01-01T00:00:00Z") => { const id = S.db.prepare("INSERT INTO contacts(kind,status,name,email,phone,created_at) VALUES('cleaner','new',?,?,'07700900301',?)").run(name, email, at).lastInsertRowid; S.db.prepare("INSERT INTO profiles(contact_id,data,created_at) VALUES(?,?,?)").run(id, JSON.stringify(d), at); return Number(id); };
  const row = async id => (await S.req("/api/admin/list", { cookie: p.admin })).j.rows.find(r => r.id === id), to = e => S.mails.filter(m => m.to === e);
  const link = async id => { const m = /finish(\?c=[\w-]+)/.exec((await row(id)).nd.wa); return "/api/finish" + m[1]; };
  return { S, p, A, add, row, to, link, on: () => S.req("/api/admin/app/msgs", A({ k: "c_need", on: true })) };
}
test("it knows what's missing, wherever they wrote it", () => {
  assert.deepEqual(needsOf({ email: "a@b.c" }, HALF), ["insp", "hourly", "kit", "refs"]);
  assert.deepEqual(needsOf({}, {}), ["email", "ins", "price", "hourly", "days", "kit", "drives", "refs"]);
  for (const r of ["£15 an hour", "£24ph", "18h regular", "£25 p/h"]) assert.ok(!needsOf({ email: "a" }, { ...HALF, rate: r }).includes("hourly"), r);
  assert.deepEqual(needsOf({ email: "a", kit: "yes", hourly: "18", chk_ins: "verified", chk_ref: "verified" }, HALF), []);
  assert.ok(needsOf({ email: "a", chk_ins: "verified", ins: '{"until":"2020-01-01"}' }, HALF).includes("insp"), "a certificate that has run out is asked for again");
});
test("nothing goes to a cleaner until Adrian switches it on", async () => {
  const { S, add, to } = await start(); add("Maria Test", "maria@example.test", HALF); await S.cron("*/30 * * * *", TEN()); assert.equal(to("maria@example.test").length, 0);
});
test("each cleaner is asked for their own gaps, twice at most, a week apart", async () => {
  const { S, add, to, on } = await start(), M = "maria@example.test"; await on(); add("Maria Test", M, HALF); add("New Person", "new@example.test", HALF, new Date().toISOString()); add("No Email", "", HALF);
  await S.cron("*/30 * * * *", TEN() + 30 * 60e3); assert.equal(to(M).length, 0, "only at ten"); const n = S.mails.length;
  await S.cron("*/30 * * * *", TEN()); await S.cron("*/30 * * * *", TEN()); assert.equal(to(M).length, 1); assert.equal(to("new@example.test").length, 0, "they only joined today");
  const m = to(M)[0]; assert.match(m.subject, /^Maria, here's what we need/); assert.match(m.body, /photo of your public liability/); assert.match(m.body, /What cleaning kit you have/); assert.doesNotMatch(m.body, /1 bed|whether you drive/i); assert.match(m.body, /\/finish\?c=\d+-\w{24}/); assert.ok(S.mails.slice(n).every(x => x.to !== ""));
  const back = d => S.db.prepare("UPDATE outbox SET at=? WHERE kind='c_need'").run(new Date(Date.now() - d * 864e5).toISOString());
  back(3); await S.cron("*/30 * * * *", TEN()); assert.equal(to(M).length, 1); back(8); await S.cron("*/30 * * * *", TEN()); assert.equal(to(M).length, 2); back(20); await S.cron("*/30 * * * *", TEN()); assert.equal(to(M).length, 2, "never a third time");
});
test("the link asks only for what's missing, saves it, and can't change anything else", async () => {
  const { S, add, link, row } = await start(), id = add("Maria Test", "maria@example.test", HALF), u = await link(id);
  const g = (await S.req(u)).j; assert.deepEqual([g.first, g.need], ["Maria", ["insp", "hourly", "kit", "refs"]]); assert.doesNotMatch(JSON.stringify(g), /07700|example\.test|£45/);
  const r = (await S.req(u, { body: { rate1: "£1", email: "thief@example.test", ins: "no", inswho: "Acme", insuntil: "2027-06-01", hourly: "18", kit: "yes", refs: [{ n: "Ann", p: "07700900111" }] } })).j; assert.deepEqual([r.need, r.refs, r.told], [["insp", "refs"], 1, true]);
  const x = await row(id); assert.deepEqual([x.email, x.pf.rate1, x.pf.ins, x.pf.hourly, x.kit, x.pf.r1n, x.nd.insq], ["maria@example.test", "£45", "yes", "18", "yes", "Ann", "Acme, ends 2027-06-01"]);
  assert.match(S.mails.at(-1).subject, /Maria Test sent what was missing/); assert.equal(S.mails.at(-1).to, "boss@example.test");
  assert.equal((await S.req(u, { body: { refs: [{ n: "Bo", p: "123" }] } })).status, 400); assert.equal((await S.req(u, { body: {} })).status, 400); await S.req(u, { body: { refs: [{ n: "Bo", p: "07700900112" }] } }); assert.deepEqual([(await row(id)).pf.r1n, (await row(id)).pf.r2n], ["Ann", "Bo"]);
  for (const bad of ["/api/finish", "/api/finish?c=1-", "/api/finish?c=" + (id + 1) + "-" + u.split("-").at(-1)]) assert.equal((await S.req(bad)).status, 400);
});
test("an email can be added once, never one that belongs to someone else", async () => {
  const { S, add, link, row } = await start(), id = add("Sam Test", "", {}), u = await link(id);
  for (const e of ["clean@example.test", "host@example.test", "boss@example.test", "nope"]) assert.equal((await S.req(u, { body: { email: e } })).status, 400, e);
  assert.equal((await S.req(u, { body: { email: "Sam@Example.test", ins: "soon", insby: "2027-01-10", rate1: "50", rate2: "70", avail: { mon: ["morning", "x"] }, drives: "no" } })).status, 200);
  const x = await row(id); assert.deepEqual([x.email, x.pf.avail, x.nd.need, x.nd.insq], ["sam@example.test", { mon: ["morning"] }, ["ins", "hourly", "kit", "refs"], "Getting it by 2027-01-10"]);
});
test("what they've since said in the app counts, and is what gets updated", async () => {
  const { S, add, row, link } = await start(), id = S.one("SELECT id FROM contacts WHERE lower(email)='clean@example.test'")?.id ?? add("Test Cleaner", "clean@example.test", {});
  const uid = S.one("SELECT id FROM users WHERE email='clean@example.test'").id; if (!S.one("SELECT 1 x FROM profiles WHERE user_id=" + uid)) S.db.prepare("INSERT INTO profiles(user_id,data) VALUES(?,?)").run(uid, JSON.stringify({ ...PROFILE, rate2: "£60" }));
  const need = (await row(id)).nd.need; assert.ok(!need.includes("days") && !need.includes("drives"), need.join());
  await S.req(await link(id), { body: { kit: "yes" } }); assert.equal(JSON.parse(S.one("SELECT data FROM profiles WHERE user_id=" + uid).data).kit, "yes");
});
test("Adrian can ask one person by hand, once, and only Adrian", async () => {
  const { S, p, A, add, to } = await start(), id = add("Maria Test", "maria@example.test", HALF), no = add("No Email", "", HALF);
  for (const cookie of [undefined, p.host, p.team]) { assert.equal((await S.req("/api/admin/ask", { cookie, body: { id } })).status, 401); assert.equal((await S.req("/api/admin/app/sent", { cookie })).status, 401); }
  assert.equal((await S.req("/api/admin/ask", A({ id }))).j.ok, true); assert.equal((await S.req("/api/admin/ask", A({ id }))).status, 409); assert.equal(to("maria@example.test").length, 1); assert.equal((await S.req("/api/admin/ask", A({ id: no }))).status, 400);
});
test("every email to a host or cleaner is listed, with no wording or codes, and goes when they're deleted", async () => {
  const { S, p, A, add } = await start(), id = add("Maria Test", "maria@example.test", HALF), sent = async () => (await S.req("/api/admin/app/sent", { cookie: p.admin })).j.sent;
  await S.req("/api/admin/ask", A({ id })); const l = await sent(); assert.deepEqual([l[0].name, l[0].kind, l[0].ok], ["Maria Test", "c_need_you", 1]); assert.ok(l.some(x => x.kind === "login")); assert.ok(l.every(x => x.email !== "boss@example.test"));
  assert.equal(l.length, S.mails.filter(m => m.to !== "boss@example.test").length); assert.doesNotMatch(JSON.stringify(l), /\d{6}|finish\?c/);
  assert.equal((await S.req("/api/admin/app", { cookie: p.admin })).j.sent.n, l.filter(x => !["login", "you", "c_need_you"].includes(x.kind)).length);
  S.nomail = "clean@example.test"; await S.req("/api/admin/app/msg", A({ user_id: p.tid, body: "Hello" })); assert.deepEqual([(await sent())[0].ok, (await sent())[0].kind], [0, "you"]);
  await S.req("/api/admin/delete", A({ id })); assert.ok((await sent()).every(x => x.email !== "maria@example.test"));
});
test("Adrian's morning list says who was emailed, first names only", async () => {
  const { S, A, add } = await start(), id = add("Maria Test", "maria@example.test", HALF), { on } = { on: () => S.req("/api/admin/app/msgs", A({ k: "c_need", on: true })) }; await on(); await S.cron("*/30 * * * *", TEN()); assert.ok(id);
  const m = await S.morning(); assert.ok(m.sent.some(x => /^Maria: Maria, here's what we need/.test(x))); assert.doesNotMatch(m.sent.join(), /example\.test|Maria Test/);
});
test("the Romanian version says the same, and the page has a Romanian line for everything", () => {
  const x = { first: "Maria", need: ["email", "ins", "insp", "price", "hourly", "days", "kit", "drives", "refs"], refs: 1, link: "https://x.test/finish?c=1" };
  for (const l of ["en", "ro"]) for (const w of [false, true]) { const t = letterFor(x, l, w); assert.equal(t.text.split("\n").filter(y => y.startsWith("- ")).length, 9); assert.ok(t.text.includes(x.link)); assert.doesNotMatch(t.title + t.text, /undefined|[şţ]/); }
  assert.match(letterFor({ ...x, first: "there" }).title, /^Here's/);
  const js = readFileSync(new URL("../public/finish.js", import.meta.url), "utf8"), RO = new Function("return {" + /var RO=\{([\s\S]*?)\};\nfunction T/.exec(js)[1] + "}")(), body = js.slice(js.indexOf("function E("));
  const used = [...body.matchAll(/(?:T|sec|done|legend>)\("([^"]+)"/g), ...body.matchAll(/(?:box|money|pick)\([^,]+,"([^"]+)"/g), ...body.matchAll(/\["\w+","([^"]+)"\]/g), ...body.matchAll(/push\("([^"]+)"/g)].map(m => m[1]);
  const errs = [...readFileSync(new URL("../src/need.js", import.meta.url), "utf8").split("export async function finishApi")[1].matchAll(/error: "([^"]+)"/g)].map(m => m[1]);
  assert.ok(used.length > 30); assert.deepEqual([...new Set([...used, ...errs])].filter(w => !Object.hasOwn(RO, w)), []);
});
test("everyone Adrian picked is emailed once, whatever he taps", async () => {
  const { S, p, A, add, to } = await start(), ids = ["a", "b", "c"].map(n => add(n.toUpperCase() + "nn Test", n + "@example.test", HALF)), no = add("No Email", "", HALF);
  assert.equal((await S.req("/api/admin/ask", { cookie: p.team, body: { ids } })).status, 401); const r = (await S.req("/api/admin/ask", A({ ids: [...ids, ids[0], no, 999] }))).j; assert.deepEqual([r.sent, r.bad], [3, 0]);
  assert.equal((await S.req("/api/admin/ask", A({ ids }))).j.sent, 0); for (const n of "abc") assert.equal(to(n + "@example.test").length, 1);
});
test("a to-do sits in Needs you, and the morning email nags until it's ticked", async () => {
  const { S, p, A } = await start(), day = n => new Date(Date.now() + n * 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/London" }), list = async () => (await S.req("/api/admin/app", { cookie: p.admin })).j.todos, save = b => S.req("/api/admin/todo", A(b));
  for (const cookie of [undefined, p.host, p.team]) assert.equal((await S.req("/api/admin/todo", { cookie, body: { title: "x", due: day(1) } })).status, 401);
  assert.equal((await save({ title: "", due: day(1) })).status, 400); assert.equal((await save({ title: "Ring the insurer", due: "soon" })).status, 400);
  const id = (await save({ title: "Ring the insurer", note: "Nobody can be sent an invoice until then.", due: day(2) })).j.id; assert.equal((await list())[0].title, "Ring the insurer");
  assert.match((await S.morning()).soon.join(), /Ring the insurer\. By /); await save({ id, title: "Ring the insurer", note: "Nobody can be sent an invoice until then.", due: day(-1) });
  for (let i = 0; i < 2; i++) { const m = await S.morning(); assert.match(m.late.join(), /Ring the insurer\. You were going to do this yesterday, and it still isn't done\. Why\? Nobody can be sent/); assert.equal(m.soon.length, 0); }
  await save({ id, done: true }); assert.equal((await list()).length, 0); assert.equal((await S.morning()).late.length, 0); await save({ id, done: false }); assert.equal((await list()).length, 1); await save({ id, del: true }); assert.equal((await list()).length, 0); assert.equal((await save({ id, done: true })).status, 404);
});
test("a question about a town rides along with what's missing, and isn't asked again once answered", async () => {
  const { S, A, add, row, link } = await start(), id = add("Maria Test", "maria@example.test", HALF), done = add("Ela Test", "ela@example.test", { ...HALF, towns: { Farnborough: "no" } });
  assert.doesNotMatch((await row(id)).nd.mail.text, /travel/); S.db.prepare("INSERT INTO settings(k,v) VALUES('ask_town','Farnborough')").run();
  const r = await row(id); assert.match(r.nd.mail.text, /would you travel to Farnborough for a clean\?/); assert.match(r.nd.wa, /Farnborough/); assert.ok(!r.nd.need.includes("town")); assert.doesNotMatch((await row(done)).nd.mail.text, /Farnborough/);
  const u = await link(id); assert.equal((await S.req(u)).j.town, "Farnborough"); await S.req(u, { body: { town: "maybe", kit: "yes" } }); assert.deepEqual((await row(id)).nd.towns, {});
  const a = (await S.req(u, { body: { town: "yes" } })).j; assert.equal(a.town, ""); assert.deepEqual((await row(id)).nd.towns, { Farnborough: "yes" }); assert.match(S.mails.at(-1).body, /Would travel to Farnborough: yes/);
});
test("someone Adrian is already talking to gets their own opening, the first time only", async () => {
  const { S, A, add, row } = await start(), id = add("Maria Test", "maria@example.test", HALF), other = add("Ela Test", "ela@example.test", HALF);
  S.db.prepare("INSERT INTO settings(k,v) VALUES('ask_lead',?)").run(JSON.stringify({ [id]: { title: "Maria, the easy way to answer me", text: "Thanks for getting back to me." } }));
  const m = (await row(id)).nd; assert.equal(m.mail.title, "Maria, the easy way to answer me"); assert.match(m.mail.text, /^Hi Maria,\n\nThanks for getting back to me\.\n\n- /); assert.match(m.wa, /getting back to me/); assert.match(m.mail.text, /\/finish\?c=/);
  assert.match((await row(other)).nd.mail.text, /Thanks for joining/); await S.req("/api/admin/ask", A({ id })); assert.match(S.mails.at(-1).body, /getting back to me/); assert.match((await row(id)).nd.mail.text, /Thanks for joining/);
});
test("a WhatsApp Adrian says he sent is noted, sends nothing, and leaves them out of the next round of emails", async () => {
  const { S, p, A, add, row } = await start(), id = add("Maria Test", "maria@example.test", HALF), n = S.mails.length;
  assert.equal((await S.req("/api/admin/ask", { cookie: p.team, body: { id, wa: true } })).status, 401); for (let i = 0; i < 2; i++) assert.equal((await S.req("/api/admin/ask", A({ id, wa: true }))).j.ok, true);
  const x = (await row(id)).nd; assert.equal(x.asked, 1); assert.ok(x.asked_on); assert.equal((await S.req("/api/admin/ask", A({ ids: [id] }))).j.sent, 0); assert.equal(S.mails.length, n);
  const l = (await S.req("/api/admin/app/sent", { cookie: p.admin })).j.sent.filter(o => o.kind !== "login"); assert.deepEqual([l.length, l[0].name, l[0].subject], [1, "Maria Test", "What we still need, by WhatsApp"]);
});
test("Adrian writes an email in the app: it goes once, is listed, and only Adrian can", async () => {
  const { S, p, A, add, to } = await start(), M = "maria@example.test", id = add("Maria Test", M, HALF), no = add("No Email", "", HALF), w = b => S.req("/api/admin/write", A(b));
  for (const cookie of [undefined, p.host, p.team]) assert.equal((await S.req("/api/admin/write", { cookie, body: { id, text: "x" } })).status, 401);
  assert.equal((await w({ id, text: " " })).status, 400); assert.equal((await w({ id: no, text: "Hi" })).status, 400); assert.equal((await w({ id: 9999, text: "Hi" })).status, 404); assert.equal(to(M).length, 0);
  assert.equal((await w({ id, subject: "Your\nhours", text: "Hi Maria" })).j.ok, true); assert.deepEqual([to(M).length, to(M)[0].subject, to(M)[0].body], [1, "Your hours", "Hi Maria"]); assert.equal((await w({ id, text: "Hi Maria" })).status, 409); assert.equal(to(M).length, 1);
  const l = (await S.req("/api/admin/app/sent", { cookie: p.admin })).j.sent.filter(o => o.kind !== "login"); assert.deepEqual([l.length, l[0].kind, l[0].contact_id, l[0].ok], [1, "you", id, 1]); assert.doesNotMatch(JSON.stringify(l), /Hi Maria/);
});
test("finishing a job about someone always lines up their next one, and undo puts it all back", async () => {
  const { S, p, A, add, row } = await start(), day = n => new Date(Date.now() + n * 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/London" }), list = async () => (await S.req("/api/admin/app", { cookie: p.admin })).j.todos, save = b => S.req("/api/admin/todo", A(b));
  const id = add("Maria Test", "", HALF), t = Number(S.db.prepare("INSERT INTO todos(title,note,due,go,done_at) VALUES('WhatsApp Maria','Hi Maria',?,'wa:+447700900301','')").run(day(0)).lastInsertRowid);
  const r = (await save({ id: t, done: true, said: "yes" })).j; let l = await list(); assert.deepEqual([r.who, l.length, l[0].title, l[0].go, l[0].due], ["Maria", 1, "Ask Maria for what's missing", "need:" + id, day(1)]); assert.match((await row(id)).notes, /WhatsApp Maria, said yes\.$/);
  await save({ id: t, done: false, next: r.next, said: "yes" }); l = await list(); assert.deepEqual([l.length, l[0].id, (await row(id)).notes], [1, t, ""]);
  await save({ id: t, done: true, said: "yes" }); assert.equal((await save({ id: t, done: true, said: "yes" })).j.next, undefined, "a double tap adds nothing"); l = await list(); assert.equal(l.length, 1);
  await save({ id: l[0].id, done: true, said: "sent" }); l = await list(); assert.deepEqual([l.length, l[0].title, l[0].go, l[0].due], [1, "Did Maria reply?", "need:" + id, day(2)]); assert.equal((await row(id)).nd.asked, 1);
  await save({ id: l[0].id, done: true, said: "no" }); l = await list(); assert.deepEqual([l.length, l[0].title, l[0].go, l[0].due], [1, "Check in with Maria", "c:" + id, day(30)]);
  await save({ id: l[0].id, del: true }); const a = Number(S.db.prepare("INSERT INTO todos(title,due,go,done_at) VALUES('Ask','2027-01-01','ask','')").run().lastInsertRowid); await save({ id: a, done: true }); l = await list(); assert.deepEqual([l.length, l[0].go, l[0].due], [1, "ask", day(5)]); assert.equal(S.mails.filter(m => m.to !== "boss@example.test" && /Maria/.test(m.body)).length, 0);
});
test("the send button gets back who got it, who didn't, and never emails anyone twice", async () => {
  const { S, A, add, to } = await start(), a = add("Maria Test", "maria@example.test", HALF), b = add("Ela Test", "ela@example.test", HALF), ask = () => S.req("/api/admin/ask", A({ ids: [a, b] }));
  const [x, y] = await Promise.all([ask(), ask()]); assert.equal(x.j.sent + y.j.sent, 2); assert.equal(x.j.list.length, 2); assert.deepEqual((await ask()).j.list.map(r => r.ok), [null, null]); assert.deepEqual([to("maria@example.test").length, to("ela@example.test").length], [1, 1]);
});
test("kit is ticks and travel is more than a car, and old yes or no answers stay", async () => {
  const { S, p, A, add, row, link } = await start(), pf = async id => (await row(id)).pf;
  const id = add("Maria Test", "maria@example.test", { ...HALF, drives: "" }), u = await link(id); assert.deepEqual((await S.req(u)).j.more, { kit: false, ride: false });
  await S.req(u, { body: { kits: ["mop", "gloves", "rocket"], ride: "lift" } }); let x = await row(id); assert.deepEqual([x.pf.kits, x.pf.kit, x.kit, x.pf.ride, x.pf.drives], [["mop", "gloves"], "yes", "yes", "lift", "no"]); assert.ok(!x.nd.need.includes("kit") && !x.nd.need.includes("drives")); assert.match(S.mails.at(-1).body, /Kit: mop and bucket, gloves\nGetting there: someone gives them a lift/);
  await S.req(u, { body: { kits: ["hoover"], ride: "own", hourly: "18" } }); assert.deepEqual((await pf(id)).kits, ["mop", "gloves"], "answered once, not changed by an old link");
  const old = add("Ela Test", "ela@example.test", { ...HALF, kit: "no", drives: "no" }), v = await link(old), g = (await S.req(v)).j; assert.deepEqual(g.more, { kit: true, ride: true }); assert.ok(!g.need.includes("kit") && !g.need.includes("drives"), "a plain no isn't missing"); assert.deepEqual([(await pf(old)).kit, (await pf(old)).drives], ["no", "no"]);
  assert.equal((await S.req("/api/admin/kit", { cookie: p.team, body: { id: old, ride: "bus" } })).status, 401); assert.equal((await S.req("/api/admin/kit", A({ id: old }))).status, 400); await S.req("/api/admin/kit", A({ id: old, kits: ["none"], ride: "bus" })); x = await row(old); assert.deepEqual([x.pf.kits, x.pf.kit, x.pf.ride, x.pf.drives], [[], "no", "bus", "no"]);
  const yes = add("Ann Test", "ann@example.test", { ...HALF, kit: "yes" }); await S.req("/api/admin/kit", A({ id: yes, ride: "own" })); assert.deepEqual([(await pf(yes)).kit, (await pf(yes)).kits, (await pf(yes)).drives], ["yes", undefined, "yes"]);
  await S.req("/api/app/team/profile", { cookie: p.team, body: { kits: ["mop", "prods"], ride: "foot" } }); const t = JSON.parse(S.one("SELECT data FROM profiles WHERE user_id=(SELECT id FROM users WHERE email='clean@example.test') ORDER BY id DESC LIMIT 1").data); assert.deepEqual([t.kits, t.kit, t.ride, t.drives, t.name], [["mop", "prods"], "yes", "foot", "no", "Test Cleaner"]);
});
test("the join form saves kit ticks and a lift", async () => {
  const S = await app(), r = await S.req("/api/join", { body: { name: "Kim Test", phone: "07700900401", email: "kim@example.test", area: "RG21", over18: true, consent: true, avail: { mon: ["morning"] }, kits: ["cloths", "none"], ride: "bus" } }); assert.equal(r.status, 200, JSON.stringify(r.j));
  const d = JSON.parse(S.one("SELECT data FROM profiles ORDER BY id DESC LIMIT 1").data); assert.deepEqual([d.kits, d.kit, d.ride, d.drives, S.one("SELECT kit FROM contacts ORDER BY id DESC LIMIT 1").kit], [["cloths"], "yes", "bus", "no", "yes"]);
});
test("someone who isn't a contact yet still gets a next step after a WhatsApp", async () => {
  const { S, A } = await start(), t = Number(S.db.prepare("INSERT INTO todos(title,note,due,go,done_at) VALUES('WhatsApp Jackie Test about cleaning','Hi Jackie','2027-01-01','wa:07700900999','')").run().lastInsertRowid);
  const r = (await S.req("/api/admin/todo", A({ id: t, done: true, said: "sent" }))).j; assert.equal(r.who, "Jackie"); assert.deepEqual({ ...S.one("SELECT title,go FROM todos WHERE id=?", r.next) }, { title: "Did Jackie reply?", go: "wa:07700900999" });
});
test("a WhatsApp from outside a job marks them contacted and asks in two days if they replied", async () => {
  const { S, A } = await start(), id = Number(S.db.prepare("INSERT INTO contacts(kind,name,phone,status,created_at,updated_at) VALUES('cleaner','Tina Test','07700 900888','new','2027-01-01','2027-01-01')").run().lastInsertRowid);
  for (let n = 0; n < 2; n++) assert.equal((await S.req("/api/admin/todo", A({ messaged: "447700900888" }))).j.who, "Tina");
  assert.equal(S.one("SELECT status FROM contacts WHERE id=?", id).status, "contacted"); assert.equal(S.all("SELECT 1 x FROM todos WHERE go=? AND title='Did Tina reply?'", `c:${id}`).length, 1);
});
test("who someone is can be written down, and only Adrian can", async () => {
  const S = await app(), admin = await S.admin(), id = Number(S.db.prepare("INSERT INTO contacts(kind,name,status,created_at,updated_at) VALUES('cleaner','Jo Test','new','2027-01-01','2027-01-01')").run().lastInsertRowid);
  assert.equal((await S.req("/api/admin/about", { body: { id, who: "x" } })).status, 401);
  assert.equal((await S.req("/api/admin/about", { cookie: admin, body: { id, who: "Runs a team of six", team: "6", nope: "1" } })).j.ok, true);
  assert.deepEqual(JSON.parse(S.one("SELECT about FROM contacts WHERE id=?", id).about), { who: "Runs a team of six", team: "6" });
});
