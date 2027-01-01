/* Photos of rooms, before and after. These are inside people's homes, so only the cleaner on that job, the customer and the signed-in admin can see one.
   Files sit in the private bucket (binding BACKUPS, under photos/), made small on the phone first. The row in `photos` says which clean it belongs to.
   After a first clean the cleaner is asked for the kitchen and the bathroom. When both are in, Adrian gets a to-do to look at them and ask for a referral. */
import { json, over, clip, firstName } from "./worker.js";
import { mail } from "./app.js";
import { plusDays } from "./rtw.js";

export const ROOMS = ["kitchen", "bathroom", "bedroom", "living", "other"], STAGES = ["before", "after"];
export const MAX_PHOTO = 1e6, PER_JOB = 24, KEEP_DAYS = 90;
const TOTAL = 5e8, SEEN_DAYS = 14; // well inside the free storage, which videos and backups share
/* Who may: the customer, or the cleaner who said yes (until two weeks after the clean). */
const JOB = "SELECT j.id,j.date,j.status,j.host_id,j.team_id,j.property_id FROM jobs j WHERE j.id=?";
const may = (j, u) => !!j && j.status !== "cancelled" && (u.role === "team" ? j.team_id === u.id && (j.status === "accepted" || j.status === "done") && j.date >= plusDays(-SEEN_DAYS) : j.host_id === u.id);
const jpeg = b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff, png = b => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const hidden = { "cache-control": "private, no-store", "x-content-type-options": "nosniff" };
const LIST = "SELECT id,room,stage,user_id,at FROM photos WHERE job_id=? ORDER BY id";
const list = async (env, job, u) => (await env.DB.prepare(LIST).bind(job).all()).results.map(x => ({ id: x.id, room: x.room, stage: x.stage, mine: x.user_id === u.id }));
const file = async (env, r) => { const f = r && await env.BACKUPS.get(r.key); return f ? new Response(f.body, { headers: { "content-type": r.key.endsWith("png") ? "image/png" : "image/jpeg", ...hidden } }) : json({ error: "That photo has gone." }, 404); };

export async function photoApi(env, req, url, u) {
  const p = url.pathname, D = env.DB, q = k => url.searchParams.get(k);
  if (p === "/api/app/photo" && req.method === "GET") {
    const r = await D.prepare("SELECT key,job_id FROM photos WHERE id=?").bind(Number(q("id")) || 0).first();
    return r && may(await D.prepare(JOB).bind(r.job_id).first(), u) ? file(env, r) : json({ error: "not found" }, 404);
  }
  if (req.method !== "POST") return json({ error: "not found" }, 404);
  if (p === "/api/app/photo/delete") {
    const r = await D.prepare("DELETE FROM photos WHERE id=? AND user_id=? RETURNING key,job_id").bind(Number(q("id")) || 0, u.id).first();
    if (!r) return json({ error: "That photo has gone." }, 404);
    await env.BACKUPS.delete(r.key); return json({ ok: true, photos: await list(env, r.job_id, u) });
  }
  const j = await D.prepare(JOB).bind(Number(q("job")) || 0).first();
  if (!may(j, u)) return json({ error: "You can't add photos to that clean." }, 403);
  if (p === "/api/app/photos") return json({ ok: true, photos: await list(env, j.id, u) });
  const room = q("room"), stage = q("stage"), big = () => json({ error: "That photo is too big. Please try another." }, 413);
  if (!ROOMS.includes(room) || !STAGES.includes(stage)) return json({ error: "Pick the room first." }, 400);
  if (Number(req.headers.get("content-length") || 0) > MAX_PHOTO) return big();
  const buf = await req.arrayBuffer(); if (buf.byteLength > MAX_PHOTO) return big();
  const head = new Uint8Array(buf.slice(0, 8)); if (!jpeg(head) && !png(head)) return json({ error: "Please send a photo." }, 400);
  if (await over(env, "photo:" + u.id, 40, 3600e3)) return json({ error: "Too many tries. Please wait a few minutes." }, 429);
  const have = await D.prepare("SELECT COUNT(*) n FROM photos WHERE job_id=?").bind(j.id).first("n");
  if (have >= PER_JOB) return json({ error: "That clean has enough photos. Remove one first." }, 400);
  const used = await D.prepare("SELECT COALESCE(SUM(size),0) n FROM photos").first("n");
  if (used + buf.byteLength > TOTAL) { // the oldest make room
    const old = await D.prepare("DELETE FROM photos WHERE id IN (SELECT id FROM photos ORDER BY id LIMIT 40) RETURNING key").all();
    if (old.results.length) await env.BACKUPS.delete(old.results.map(x => x.key));
  }
  const key = `photos/${j.id}/${crypto.randomUUID()}.${png(head) ? "png" : "jpg"}`;
  await env.BACKUPS.put(key, buf, { httpMetadata: { contentType: png(head) ? "image/png" : "image/jpeg" } });
  await D.prepare("INSERT INTO photos(job_id,user_id,room,stage,key,size,at) VALUES(?,?,?,?,?,?,?)").bind(j.id, u.id, room, stage, key, buf.byteLength, new Date().toISOString()).run();
  if (u.role === "team") await firstCleanLook(env, j);
  return json({ ok: true, photos: await list(env, j.id, u) });
}

/* SQL: is the jobs row `j` the first clean at that property? */
export const FIRST = "(NOT EXISTS(SELECT 1 FROM jobs e WHERE e.property_id=j.property_id AND e.id!=j.id AND e.status IN ('accepted','done') AND (e.date<j.date OR (e.date=j.date AND e.id<j.id))))";
/* SQL: how many of the two asked-for photos the cleaner on `j` has sent. */
export const SHOTS = "(SELECT COUNT(DISTINCT room) FROM photos WHERE job_id=j.id AND user_id=j.team_id AND stage='after' AND room IN ('kitchen','bathroom'))";

/* Both photos of a first clean are in: one to-do, once, with the referral message ready. */
async function firstCleanLook(env, j) {
  const D = env.DB;
  const r = await D.prepare(`SELECT p.name pname,COALESCE(h.name,'') hname,COALESCE(t.name,'') tname,
    (SELECT c.id FROM contacts c WHERE c.kind='host' AND lower(trim(c.email))=h.email ORDER BY c.id DESC LIMIT 1) cid,
    (SELECT c.name FROM contacts c WHERE c.kind='host' AND lower(trim(c.email))=h.email ORDER BY c.id DESC LIMIT 1) cname
    FROM jobs j JOIN properties p ON p.id=j.property_id JOIN users h ON h.id=j.host_id LEFT JOIN users t ON t.id=j.team_id WHERE j.id=? AND ${FIRST} AND ${SHOTS}=2`).bind(j.id).first();
  if (!r) return;
  const once = await D.prepare("INSERT OR IGNORE INTO settings(k,v) VALUES(?,'1')").bind("shots:" + j.id).run();
  if (!once.meta.changes) return;
  const host = firstName(r.cname || r.hname), cleaner = firstName(r.tname).replace(/^there$/, "the cleaner"), title = `Look at the photos from ${cleaner}'s first clean`;
  const note = `${r.pname}, ${j.date}. See them: changeovercrew.co.uk/api/admin/photos?job=${j.id}\nIf they're great, send the message below to ${host === "there" ? "the customer" : host}. If not, don't send it.\n---\nHi ${host}, it's Adrian from Changeover Crew. I hope you were happy with your first clean. Do you know anyone else who would like a regular cleaner? You're very welcome to pass on changeovercrew.co.uk`;
  await D.prepare("INSERT INTO todos(title,note,due,go,made_at,done_at,rank) VALUES(?,?,?,?,?,'',1)").bind(clip(title, 200), note, plusDays(0), r.cid ? "c:" + r.cid : "", new Date().toISOString()).run();
  await mail(env, env.ADMIN_EMAIL, title, `The kitchen and bathroom photos are in for ${r.pname}. Open your to-do list.\n\n${env.SITE_URL}/admin`);
}

/* The admin's own page of one clean's photos. The admin sign-in has already been checked. */
export async function adminPhotos(env, url) {
  const id = Number(url.searchParams.get("id")) || 0;
  if (id) return file(env, await env.DB.prepare("SELECT key FROM photos WHERE id=?").bind(id).first());
  const job = Number(url.searchParams.get("job")) || 0, esc = s => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const j = await env.DB.prepare("SELECT j.date,p.name pname FROM jobs j JOIN properties p ON p.id=j.property_id WHERE j.id=?").bind(job).first();
  const rows = (await env.DB.prepare(LIST).bind(job).all()).results;
  const body = rows.map(x => `<figure><img alt="${x.room}, ${x.stage}" src="/api/admin/photos?id=${x.id}"><figcaption>${x.room === "living" ? "Living room" : x.room[0].toUpperCase() + x.room.slice(1)}, ${x.stage}</figcaption></figure>`).join("") || "<p>No photos yet.</p>";
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Room photos</title><style>body{font:18px/1.4 system-ui,sans-serif;margin:0 auto;padding:16px;max-width:640px;background:#f4ede3;color:#10241f}img{width:100%;border-radius:14px}figure{margin:0 0 20px}figcaption{padding-top:6px;font-weight:600}a{color:inherit}</style><p><a href="/admin">Back</a></p><h1>${esc(j && j.pname)}</h1><p>${esc(j && j.date)}</p>${body}`, { headers: { "content-type": "text/html; charset=utf-8", ...hidden } });
}

/* Once a day: photos older than three months, or whose clean has been deleted, go. */
export async function oldPhotos(env) {
  const r = await env.DB.prepare("DELETE FROM photos WHERE id IN (SELECT id FROM photos WHERE at<? OR NOT EXISTS(SELECT 1 FROM jobs WHERE jobs.id=photos.job_id) LIMIT 200) RETURNING key").bind(new Date(Date.now() - KEEP_DAYS * 864e5).toISOString()).all();
  if (r.results.length && env.BACKUPS) await env.BACKUPS.delete(r.results.map(x => x.key));
}
