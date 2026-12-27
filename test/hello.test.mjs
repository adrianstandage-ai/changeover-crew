/* The eight o'clock email. Made-up people only. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { app } from "./harness.mjs";
const { eight } = await import("../src/hello.js");
const day = n => new Date(Date.now() + n * 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/London" });
async function start() {
  const S = await app(); await S.req("/api/config"); await S.admin(); S.mails.length = 0;
  const todo = (title, due, go = "", note = "") => S.db.prepare("INSERT INTO todos(title,note,due,go,done_at) VALUES(?,?,?,?,'')").run(title, note, due, go).lastInsertRowid;
  const who = (name, x = {}) => { const id = S.db.prepare("INSERT INTO contacts(kind,status,name,email,phone,follow_up,created_at) VALUES(?,?,?,?,'07700900301',?,?)").run(x.kind || "cleaner", x.status || "contacted", name, x.email || "", x.follow || "", new Date().toISOString()).lastInsertRowid; S.db.prepare("INSERT INTO profiles(contact_id,data,created_at) VALUES(?,'{\"name\":\"x\"}','x')").run(id); return id; };
  return { S, todo, who };
}
test("one job today: who it's about, why, and a button that opens it, once a day", async () => {
  const { S, todo, who } = await start(), id = who("Maria Test"), t = todo("Ask Maria about right to work", day(0), "c:" + id, "Hi Maria"); todo("Later on", day(1));
  await S.eight(); await S.eight(); assert.equal(S.mails.length, 1); const m = S.mails[0];
  assert.equal(m.to, "boss@example.test"); assert.equal(m.subject, "Ask Maria about right to work"); assert.match(m.body, /^Morning Ade, it's Changeover Crew\.\n\nCan you log in\? We've got 1 thing to do today\./); assert.match(m.body, /The message is written/); assert.match(m.body, new RegExp("/admin#todo-" + t)); assert.doesNotMatch(m.body, /Later on|Hi Maria/);
  const html = Buffer.from(/text\/html[^]*?\r\n\r\n([^-]+)/.exec(m.raw)[1], "base64").toString(); assert.match(m.raw, /multipart\/alternative/); assert.match(html, new RegExp(`href="https://crew\\.test/admin#todo-${t}"[^>]*>Open it</a>`));
});
test("nothing due means no email, and the back office is told who has the jobs", async () => {
  const { S, todo } = await start(); assert.equal((await S.morning()).own, true); todo("Later on", day(2)); await S.eight(); assert.equal(S.mails.length, 0); assert.equal((await S.morning()).own, true);
});
test("if it can't be sent, the back office keeps the jobs the next day", async () => {
  const { S, todo } = await start(); todo("Ring the insurer", day(0)); S.nomail = "boss@example.test"; await S.eight().catch(() => {}); assert.equal((await S.morning()).own, undefined); assert.match((await S.morning()).soon.join(), /Ring the insurer/);
  S.nomail = ""; await S.eight(1); assert.equal(S.mails.length, 1); assert.match(S.mails[0].body, /It was for yesterday/); assert.equal((await S.morning()).own, true);
});
test("the reasons are fresh, and hosts' follow-ups are left to the other email", async () => {
  const { S, todo, who } = await start(), id = who("Maria Test"); todo("Ask Maria for what's missing", day(-2), "need:" + id); todo("Ring <the> insurer", day(0)); who("Holly Host", { kind: "host", follow: day(0) }); who("Zed Host", { kind: "host", status: "new" }); who("Ann Test", { follow: day(-1) }); who("Bo Test", { status: "new" });
  S.db.prepare("INSERT INTO outbox(at,email,contact_id,kind,subject,ok) VALUES(?,'x@example.test',?,'auto','s',1)").run(new Date().toISOString(), id);
  await S.eight(); const m = S.mails[0]; assert.equal(m.subject, "Ask Maria for what's missing, and 4 more"); assert.match(m.body, /waiting 2 days\. We're still missing an email address, insurance/); assert.match(m.body, /Ring <the> insurer/); assert.match(m.body, /and 1 more/); assert.doesNotMatch(m.body, /Holly/);
  const l = (await S.morning()); assert.ok(l.late.length, "the full lists are still there for the back office");
});
test("eight means eight in London, summer and winter", () => {
  assert.ok(eight(Date.parse("2026-12-28T08:00:00Z"))); assert.ok(eight(Date.parse("2027-07-01T07:00:00Z"))); assert.ok(!eight(Date.parse("2027-07-01T08:00:00Z"))); assert.ok(!eight(Date.parse("2026-12-28T08:30:00Z")));
});
