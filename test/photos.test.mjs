/* Room photos and companies with their own team, with made-up people. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { app, day, pair } from "./harness.mjs";
const JPG = Uint8Array.from("\u00ff\u00d8\u00ff\u00e0 made-up photo", c => c.charCodeAt(0));

test("only the people on a clean and Adrian see its photos, and a first clean asks for a referral once", async () => {
  const S = await app(), p = await pair(S), other = await S.signin("nosy@example.test");
  await S.req("/api/app/job", { cookie: p.host, body: { property_id: p.prop, date: day(0) } });
  const id = S.one("SELECT MAX(id) i FROM jobs").i, add = (cookie, room, stage = "after") => S.raw(`/api/app/photo?job=${id}&room=${room}&stage=${stage}`, JPG, cookie);
  assert.equal((await add(p.team, "kitchen")).status, 403, "not theirs yet");
  assert.equal((await add(p.host, "kitchen", "before")).status, 200);
  await S.req("/api/admin/app/assign", { cookie: p.admin, body: { job_id: id, team_id: S.one("SELECT id FROM users WHERE email='clean@example.test'").id } });
  await S.req("/api/app/team/respond", { cookie: p.team, body: { id, accept: true } });
  const job = async () => (await S.req("/api/app/me", { cookie: p.team })).j.jobs.find(j => j.id === id);
  assert.deepEqual([(await job()).first, (await job()).shots], [1, 0]);
  assert.equal((await add(p.team, "kitchen")).status, 200);
  assert.equal(S.one("SELECT COUNT(*) n FROM todos WHERE title LIKE 'Look at%'").n, 0);
  const r = await add(p.team, "bathroom"); assert.equal(r.j.photos.length, 3); assert.equal((await job()).shots, 2);
  await add(p.team, "bathroom");
  assert.equal(S.one("SELECT COUNT(*) n FROM todos WHERE title LIKE 'Look at%'").n, 1);
  const t = S.one("SELECT note FROM todos WHERE title LIKE 'Look at%'").note; assert.match(t, /\n---\nHi .*know anyone else/); assert.match(t, new RegExp("photos\\?job=" + id));
  const pic = "/api/app/photo?id=" + r.j.photos[0].id;
  for (const c of [p.host, p.team]) assert.equal((await S.req(pic, { cookie: c })).status, 200);
  assert.equal((await S.req(pic, { cookie: other })).status, 404); assert.equal((await S.req(pic)).status, 401);
  assert.equal((await add(other, "kitchen")).status, 403);
  assert.equal((await S.req("/api/admin/photos?job=" + id, { cookie: p.team })).status, 401);
  assert.match((await S.req("/api/admin/photos?job=" + id, { cookie: p.admin })).text, /Kitchen, before/);
  assert.equal((await S.req("/api/app/photo/delete?id=" + r.j.photos[0].id, { cookie: p.team, body: {} })).status, 404, "not the cleaner's to remove");
  assert.equal((await S.req("/api/app/photo/delete?id=" + r.j.photos[1].id, { cookie: p.team, body: {} })).status, 200);
  assert.equal((await S.raw(`/api/app/photo?job=${id}&room=kitchen&stage=after`, Uint8Array.from([60, 104]), p.team)).status, 400);
});

test("a company passes on a signed agreement and insurance in date, not before", async () => {
  const S = await app(), p = await pair(S), A = body => ({ cookie: p.admin, body });
  await S.req("/api/admin/rtw", A({ id: p.cid, clear: true }));
  await S.req("/api/app/job", { cookie: p.host, body: { property_id: p.prop, date: day(5) } });
  const id = S.one("SELECT MAX(id) i FROM jobs").i, team = S.one("SELECT id FROM users WHERE email='clean@example.test'").id;
  const offer = async () => (await S.req("/api/admin/app/assign", A({ job_id: id, team_id: team }))).status;
  const firm = signed => S.req("/api/admin/firm", A({ id: p.cid, name: "Example Cleaning Ltd", no: "00000000", signed }));
  assert.notEqual(await offer(), 200);
  await S.req("/api/admin/ins", A({ id: p.cid, who: "Acme", lim: "5000000", until: day(200), seen: true }));
  assert.equal((await firm("")).status, 200); assert.notEqual(await offer(), 200, "agreement not signed");
  await firm(day(0)); S.db.prepare("UPDATE contacts SET ins=? WHERE id=?").run(JSON.stringify({ until: day(2) }), p.cid); assert.notEqual(await offer(), 200, "insurance runs out before the clean");
  await S.req("/api/admin/ins", A({ id: p.cid, who: "Acme", lim: "5000000", until: day(200), seen: true })); assert.equal(await offer(), 200);
  assert.equal((await S.req("/api/app/me", { cookie: p.team })).j.checks.rtw, true);
  await S.req("/api/admin/firm", A({ id: p.cid, clear: true })); await S.req("/api/app/team/respond", { cookie: p.team, body: { id, accept: false } });
  assert.notEqual(await offer(), 200, "on their own again, so they need their own check");
});
