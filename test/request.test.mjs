import { test } from "node:test";
import assert from "node:assert/strict";
import { app } from "./harness.mjs";

const biz = { kind: "business", type: "Office", name: "Test Person", business: "Test Ltd", pref: "whatsapp", how: "07700 900123", place: "RG21 1AA", lines: [["Place", "Office"], ["Anything special", "Ring 07700 900123 or a@b.test, RG21 1AA"]] };
const send = (S, body, o = {}) => S.req("/api/request", { body, ...o });
const PART = 10 * 1024 * 1024;
const step = (S, name, up, o = {}) => S.req(`/api/request/video/${name}?u=${up}` + (o.n ? "&n=" + o.n : ""), o);
const piece = (S, up, n, size) => step(S, "part", up, { n, body: "x".repeat(size), headers: { "content-type": "application/octet-stream", "content-length": String(size) } });
const begin = (S, up, size, type = "video/mp4") => step(S, "start", up, { body: { size, type } });
async function movie(S, up, size = 5) {
  const s = await begin(S, up, size); if (s.status !== 200) return s;
  const parts = [], count = Math.ceil(size / PART);
  for (let n = 1; n <= count; n++) parts.push((await piece(S, up, n, n === count ? size - PART * (n - 1) : PART)).j.etag);
  return step(S, "done", up, { body: { parts } });
}

test("a business sends the quote link: saved, emailed, one private video", async () => {
  const S = await app(), r = await send(S, biz);
  assert.equal(r.status, 200); assert.ok(r.j.up);
  assert.equal(S.one("SELECT route FROM contacts").route, "full");
  assert.match(S.mails.at(-1).subject, /New business cleaning enquiry: Test Person/);
  assert.equal((await begin(S, r.j.up, 5, "text/html")).status, 400);
  assert.equal((await movie(S, r.j.up)).status, 200);
  assert.equal((await begin(S, r.j.up, 5)).status, 404); // one for each request
  assert.equal((await S.req("/api/admin/video?id=1")).status, 401);
  const admin = await S.admin(), v = await S.req("/api/admin/video?id=1", { cookie: admin });
  assert.equal(v.status, 200); assert.equal(v.headers.get("content-type"), "video/mp4");
  assert.match((await S.req("/admin/requests", { cookie: admin })).text, /Watch their video/);
  S.db.prepare("UPDATE requests SET vat='2000-01-01'").run(); await S.cron("0 8 * * *");
  assert.equal(S.one("SELECT vkey FROM requests").vkey, ""); assert.ok(![...S.files.keys()].some(k => k.startsWith("video/")));
});

test("videos stop at the total, and a huge one is refused", async () => {
  const S = await app(), a = (await send(S, biz)).j.up;
  assert.equal((await begin(S, a, 400e6 + 1)).status, 413);
  S.db.prepare("INSERT INTO requests(t,vkey,vsize,vat) VALUES('z','video/old',7999999999,'2999')").run();
  assert.equal((await begin(S, a, 5)).status, 409);
});

test("a long video goes in pieces, a dropped piece can be sent again, and half-sent ones are cleared", async () => {
  const S = await app(), up = (await send(S, biz)).j.up, size = PART * 2 + 7;
  assert.equal((await begin(S, up, size)).j.part, PART);
  assert.equal((await piece(S, up, 1, 100)).status, 400); // not its share
  assert.equal((await piece(S, up, 4, 7)).status, 400);
  S.badPart = 1; assert.equal((await piece(S, up, 1, PART)).j.retry, true);
  const tags = []; for (const [n, z] of [[1, PART], [2, PART], [3, 7]]) tags.push((await piece(S, up, n, z)).j.etag);
  const admin = await S.admin();
  assert.equal((await S.req("/api/admin/video?id=1", { cookie: admin })).status, 404); // not finished
  assert.equal((await step(S, "done", up, { body: { parts: tags } })).status, 200);
  assert.equal((await S.req("/api/admin/video?id=1", { cookie: admin })).status, 200);
  assert.equal([...S.files.values()][0].length, size);
  const b = (await send(S, biz)).j.up; await begin(S, b, size);
  S.db.prepare("UPDATE requests SET vat='2000-01-01' WHERE vmpu<>''").run(); await S.cron("0 8 * * *");
  assert.equal(S.mpu.size, 0); assert.equal(S.one("SELECT vsize FROM requests WHERE id=2").vsize, 0);
});

test("a video too big for the page is flagged for Adrian", async () => {
  const S = await app(), r = await send(S, { ...biz, vwa: true });
  assert.match(S.mails.at(-1).body, /coming on WhatsApp/);
  const admin = await S.admin();
  assert.match((await S.req("/admin/requests", { cookie: admin })).text, /coming on WhatsApp/);
  await step(S, "whatsapp", r.j.up, { body: {} }); assert.equal(S.one("SELECT vwa FROM requests").vwa, 1);
});

test("Adrian fills one in, the customer checks it, nothing private is shared", async () => {
  const S = await app(), admin = await S.admin();
  const id = (await S.req("/api/admin/save", { cookie: admin, body: { kind: "host", name: "Pat Example", phone: "07700 900999", place: "Hook" } })).j.row.id;
  const info = (await S.req("/api/admin/requestlink?c=" + id, { cookie: admin })).j, c = info.link.split("c=")[1];
  assert.equal((await S.req("/api/request/name?c=" + c)).j.first, "Pat");
  assert.equal((await S.req("/api/request/name?c=" + id + "-wrong")).j.first, "");
  assert.equal((await send(S, { ...biz, byUs: true, c })).status, 401);
  const before = S.mails.length, r = (await send(S, { ...biz, name: "Pat", how: "", place: "", byUs: true, c }, { cookie: admin })).j;
  assert.equal(S.mails.length, before); assert.equal(r.phone, "07700 900999"); assert.equal(S.all("SELECT 1 FROM contacts").length, 1);
  const p = "/s/" + r.link.split("/s/")[1], page = (await S.req(p)).text;
  assert.match(page, /Yes, that's right/); for (const x of ["07700", "a@b.test", "RG21", "Pat", "Hook"]) assert.ok(!page.includes(x), x);
  const form = body => S.req(p, { body, headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://crew.test" } });
  assert.equal((await form("a=change&note=Add+the+stairs")).status, 303); assert.equal(S.one("SELECT status FROM requests").status, "change");
  assert.equal((await form("a=yes")).status, 303); assert.equal(S.one("SELECT status FROM requests").status, "yes");
  assert.match(S.mails.at(-1).subject, /says that's right/);
  await S.req("/api/admin/delete", { cookie: admin, body: { id } });
  assert.equal(S.all("SELECT 1 FROM requests").length, 0);
});

test("a home goes in as before, with Adrian's hours kept off the shared page", async () => {
  const S = await app(), r = await send(S, { kind: "home", name: "Sam", pref: "email", how: "sam@example.test", place: "Hook", kit: "host", mine: "For Adrian: about 3 hours.", lines: [["Home", "2-bed home"]] });
  assert.equal(r.status, 200);
  const c = S.one("SELECT source,route,kit,details FROM contacts"); assert.deepEqual([c.source, c.route, c.kit], ["Home cleaning page", "", "host"]); assert.match(c.details, /about 3 hours/);
  assert.ok(!(await S.req("/s/" + S.one("SELECT t FROM requests").t)).text.includes("about 3 hours"));
});

test("they pick how to hear back, and Adrian sees it first", async () => {
  const S = await app();
  assert.equal((await send(S, { ...biz, pref: "app" })).status, 400); // the app needs an email
  assert.equal((await send(S, { ...biz, pref: "" })).status, 400);
  await send(S, { ...biz, pref: "app", how: "Who@example.test" });
  assert.match(S.mails.at(-1).body, /^Wants a reply by the app: Who@example.test\nhttps:\/\/crew.test\/admin#p-1/);
  assert.equal(S.one("SELECT role FROM users WHERE email='who@example.test'").role, "host");
  await send(S, biz);
  const admin = await S.admin(), page = (await S.req("/admin/requests", { cookie: admin })).text;
  assert.match(page, /Reply on WhatsApp/); assert.match(page, /Reply in the app/); assert.ok(page.includes("wa.me/447700900123"));
});
