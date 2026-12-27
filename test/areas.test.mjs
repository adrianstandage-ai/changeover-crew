/* Areas: who belongs where, setting one up, and what the public can see. Made-up people only. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { app, pair } from "./harness.mjs";
const { FIRST } = await import("../src/areas.js"); // after the harness, which stands in for Cloudflare

const CCA = new Function(readFileSync(new URL("../public/areas.js", import.meta.url), "utf8") + ";return CCA")();
const areas = FIRST.map(([name, codes, towns], i) => ({ id: i + 1, name, codes, towns })), all = s => CCA.all(s, areas).map(a => a.name), one = (a, c) => (CCA.one(a, c, areas) || {}).name;

test("postcodes are read however they're written", () => {
  for (const [s, want] of [["RG217RU", "RG21"], ["Rg249re", "RG24"], ["RG21 7bS", "RG21"], ["Rg20-22", "RG20,RG21,RG22"], ["SO21 to SO23", "SO21,SO22,SO23"], ["Gu52/Rg27", "GU52,RG27"], ["RG21, 22, 23", "RG21,RG22,RG23"], ["RG2 7AB", "RG2"], ["SW1A 1AA", "SW1A"], ["12 London Road", ""], ["", ""], [null, ""]]) assert.equal(CCA.codes(s).join(), want, String(s));
});
test("people land in the right area, and a cleaner can cover two", () => {
  for (const [s, want] of [["RG217RU", ["Basingstoke"]], ["Gu52/Rg27", ["Basingstoke", "Fleet and Farnborough"]], ["Rg20-27", ["Basingstoke", "Newbury"]], ["Winklebury, Basingstoke", ["Basingstoke"]], ["hook", ["Basingstoke"]], ["Hookwood", []], ["Whitchurch SY13 1AA", []], ["RG2 7AB", []], ["Newbury and Andover", ["Andover", "Newbury"]], ["", []]]) assert.deepEqual(all(s).sort(), want.sort(), s);
});
test("a home is in one area: postcode, then town, then the last town in its address", () => {
  assert.deepEqual([one("5 Winchester Road, RG21 8UU", ""), one("5 Winchester Road", "Basingstoke"), one("5 Winchester Road, Basingstoke", ""), one("A30, Hook", ""), one("1 High St", "Whitby"), one("", "")], ["Basingstoke", "Basingstoke", "Basingstoke", "Basingstoke", undefined, undefined]);
});
test("no two of the first areas claim the same postcode", () => { const c = areas.flatMap(a => CCA.codes(a.codes)); assert.equal(new Set(c).size, c.length); assert.ok(c.length > 20); });

test("the first areas are there from the start, and a new one is just a form", async () => {
  const S = await app(), cookie = await S.admin(), get = async () => (await S.req("/api/admin/app", { cookie })).j.areas, post = (p, body) => S.req("/api/admin/app/area" + p, { cookie, body });
  assert.deepEqual((await get()).map(a => [a.name, a.stage, a.want_c, a.want_h])[0], ["Basingstoke", "on", 5, 3]); assert.equal((await get()).length, 6);
  const id = (await post("", { name: "Reading", codes: "rg1-2", towns: "Caversham", stage: "nonsense", want_c: 0, want_h: 200 })).j.id, me = async () => (await get()).find(a => a.id === id);
  assert.deepEqual([(await me()).codes, (await me()).stage, (await me()).want_c, (await me()).want_h, (await me()).opened_at], ["RG1-2", "next", 5, 3, null]);
  assert.equal((await post("", { name: "reading" })).status, 400); assert.equal((await post("", { name: " " })).status, 400); assert.equal((await post("", { id: 999, name: "Ghost" })).status, 404);
  await post("", { id, name: "Reading", codes: "RG1-2", stage: "open", want_c: 4, want_h: 2 }); const day = (await me()).opened_at; assert.ok(day);
  await post("", { id, done: ["who", "fb"] }); assert.deepEqual([(await me()).done, (await me()).name, (await me()).opened_at], ['["who","fb"]', "Reading", day]);
  const c = (await S.req("/api/admin/save", { cookie, body: { kind: "host", name: "Holly", area: String(id) } })).j.row; assert.equal(c.area, String(id));
  await post("/delete", { id }); assert.equal(await me(), undefined); assert.equal(S.one("SELECT area FROM contacts WHERE id=?", c.id).area, "");
});
test("an area Ade deletes stays deleted after the next update", async () => {
  const S = await app(), cookie = await S.admin(); await S.req("/api/admin/app/area/delete", { cookie, body: { id: 6 } });
  S.db.exec("UPDATE settings SET v='1' WHERE k='schema'"); const T = await app({ db: S.db }); await T.req("/api/areas");
  assert.equal(S.one("SELECT COUNT(*) n FROM areas").n, 5);
});
test("the public sees running areas only, and nobody else can change one", async () => {
  const S = await app(), p = await pair(S), r = await S.req("/api/areas");
  assert.deepEqual(r.j.areas.map(a => a.name), ["Basingstoke"]); assert.deepEqual(Object.keys(r.j.areas[0]).sort(), ["codes", "name", "stage", "towns"]);
  for (const cookie of [undefined, p.host, p.team]) for (const x of ["", "/delete"]) assert.equal((await S.req("/api/admin/app/area" + x, { cookie, body: { id: 1, name: "Mine" } })).status, 401);
});
test("money in is split by person, so it can be split by area", async () => {
  const S = await app(), cookie = await S.admin(); await S.req("/api/areas");
  S.db.exec("INSERT INTO contacts(id,kind,name,currency) VALUES(1,'host','A','GBP'),(2,'host','B','EUR'),(3,'host','C','')"); const now = new Date().toISOString();
  for (const [id, n] of [[1, 6], [1, 4], [2, 99], [3, 7]]) S.db.prepare("INSERT INTO money(contact_id,kind,amount,at) VALUES(?,'paid',?,?)").run(id, n, now);
  const j = (await S.req("/api/admin/app", { cookie })).j; assert.deepEqual(j.cameBy, [{ id: 1, month: 10, year: 10 }, { id: 3, month: 7, year: 7 }]); assert.equal(j.came.month, 17);
});
test("a running area gets its own page and sitemap line, a planned one doesn't", async () => {
  const shell = '<title>Old</title><meta name="description" content="Old"><link rel="stylesheet" href="style.css"><section>old</section><footer><a href="faq.html">Q</a></footer>';
  const S = await app({ vars: { ASSETS: { fetch: r => new Response(r.url.endsWith(".xml") ? "<urlset></urlset>" : shell) } } }), cookie = await S.admin(), get = async s => S.req("/areas/" + s), post = body => S.req("/api/admin/app/area", { cookie, body });
  const b = await get("basingstoke"); assert.equal(b.status, 200); assert.match(b.text, /cleaners in Basingstoke/); assert.match(b.text, /RG21 to RG29/); assert.match(b.text, /Join the list/); assert.match(b.text, /href="\/style\.css"/); assert.match(b.text, /href="\/faq\.html"/); assert.doesNotMatch(b.text, />old<|Old/);
  for (const s of ["winchester", "nowhere", ""]) { const r = await get(s); assert.equal(r.status, 302); assert.doesNotMatch(r.text, /Winchester/); }
  await post({ name: "Bath & <b>Wells", codes: "BA1-5", stage: "open" }); const w = await get("bath-b-wells"); assert.equal(w.status, 200); assert.doesNotMatch(w.text, /<b>Wells/); assert.match(w.text, /Get a cleaner/);
  const m = (await S.req("/sitemap.xml")).text; assert.match(m, /areas\/basingstoke</); assert.match(m, /areas\/bath-b-wells</); assert.doesNotMatch(m, /winchester/);
});
test("a hall's enquiry lands with the hosts, set to one invoice; an ordinary one doesn't", async () => {
  const S = await app(), send = body => S.req("/api/enquiry", { body: { name: "Pat", phone: "07700 900123", place: "Test Hall, Hook", details: "Cleaning for: Hall or community centre. ", ...body } });
  assert.equal((await send({ kind: "host", site: "hall" })).status, 200); assert.equal((await send({ kind: "host" })).status, 200); assert.equal((await send({ kind: "cleaner", site: "hall" })).status, 200);
  assert.deepEqual(S.all("SELECT kind,COALESCE(route,'') r FROM contacts ORDER BY id").map(x => x.kind + ":" + x.r), ["host:full", "host:", "cleaner:"]);
  assert.match(S.mails[0].subject, /hall or office/); assert.match(S.mails[1].subject, /New host/);
  assert.equal((await send({ kind: "host", site: "builders" })).status, 200); // /after-builders: fee only, never one invoice
  assert.equal(S.all("SELECT COALESCE(route,'') r FROM contacts ORDER BY id DESC LIMIT 1")[0].r, ""); assert.match(S.mails[3].subject, /after-builders clean/);
  assert.equal((await send({ kind: "host", site: "home", kit: "host" })).status, 200); // /home-cleaning: fee only too, and it keeps whose hoover it is
  assert.deepEqual({ ...S.all("SELECT kind,COALESCE(route,'') r,kit FROM contacts ORDER BY id DESC LIMIT 1")[0] }, { kind: "host", r: "", kit: "host" }); assert.match(S.mails[4].subject, /home cleaning/);
});
