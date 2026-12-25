/* A cleaner's insurance certificate, sent from the "what's missing" page or the app.
   The file goes in the private bucket (binding BACKUPS, under certs/) and only the signed-in admin can open it. The row in `docs` says whose it is.
   `seen` is empty until Adrian looks: then it's the day he saved it, or "no" if he asked for a better one.
   Insurance only. Right to work papers and ID must never come this way: see src/rtw.js. */
import { json, over, same, clip } from "./worker.js";
import { mail } from "./app.js";
import { PEOPLE, linkKey, whole } from "./need.js";

/* Photos are made smaller on the phone first, so this is only ever reached by a big PDF. Three kept each. */
export const MAX_DOC = 5e6, KEEP = 3;
/* What the file really is, from its first bytes. What the sender calls it doesn't count. */
const kindOf = b => (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? ["image/jpeg", "jpg"] : b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? ["image/png", "png"] : b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d ? ["application/pdf", "pdf"] : null);

/* user = the signed-in cleaner, when it comes from the app. Otherwise the signed link says who it is. */
export async function docApi(env, req, url, user) {
  if (await over(env, "doc:" + (req.headers.get("cf-connecting-ip") || "x"), 12, 3600e3)) return json({ error: "Too many tries. Please wait a few minutes." }, 429);
  const [id, sig] = (url.searchParams.get("c") || "").split("-");
  if (!user && (!/^\d+$/.test(id) || !same(sig || "", await linkKey(env, id)))) return json({ error: "Please ask Adrian for a new link." }, 400);
  const c = await env.DB.prepare(PEOPLE + (user ? " AND u.id=? ORDER BY c.id DESC LIMIT 1" : " AND c.id=?")).bind(user ? user.id : Number(id)).first();
  if (!c) return json({ error: "Please send it to Adrian on WhatsApp instead." }, 400);
  const big = () => json({ error: "That file is too big. Please send a photo of it instead." }, 413);
  if (Number(req.headers.get("content-length") || 0) > MAX_DOC) return big();
  const buf = await req.arrayBuffer(); if (buf.byteLength > MAX_DOC) return big();
  const k = kindOf(new Uint8Array(buf.slice(0, 8))); if (!k) return json({ error: "Please send a photo or a PDF." }, 400);
  if (await over(env, "docs:" + c.id, 10, 3600e3)) return json({ error: "Too many tries. Please wait a few minutes." }, 429);
  const D = env.DB, now = new Date().toISOString(), key = `certs/${c.id}/${crypto.randomUUID()}.${k[1]}`, ins = JSON.stringify({ ins: "yes" });
  await env.BACKUPS.put(key, buf, { httpMetadata: { contentType: k[0] } });
  const [, old] = await D.batch([
    D.prepare("INSERT INTO docs(contact_id,key,type,size,at) VALUES(?,?,?,?,?)").bind(c.id, key, k[0], buf.byteLength, now),
    D.prepare("DELETE FROM docs WHERE contact_id=?1 AND id NOT IN (SELECT id FROM docs WHERE contact_id=?1 ORDER BY id DESC LIMIT ?2) RETURNING key").bind(c.id, KEEP),
    // Sending it is saying "yes, I'm insured".
    D.prepare("UPDATE profiles SET data=json_patch(data,?) WHERE id=(SELECT MAX(id) FROM profiles WHERE contact_id=?)").bind(ins, c.id),
    ...(c.uid ? [D.prepare("UPDATE profiles SET data=json_patch(data,?) WHERE id=(SELECT MAX(id) FROM profiles WHERE user_id=?)").bind(ins, c.uid)] : [])
  ]);
  if (old.results.length) await env.BACKUPS.delete(old.results.map(o => o.key));
  await mail(env, env.ADMIN_EMAIL, `${clip(c.name, 80) || "A cleaner"} sent their insurance certificate`, `Open it, copy the details in and save. It takes about a minute.\n\nSee it: ${env.SITE_URL}/admin#crew`);
  const x = await whole(env, { ...c, cert: now }); return json({ ok: true, need: x.need });
}
/* The admin opens one. Nothing in the file can run or be kept by the browser. */
export async function docFile(env, url) {
  const r = await env.DB.prepare("SELECT key,type FROM docs WHERE id=?").bind(Number(url.searchParams.get("id")) || 0).first(), f = r && await env.BACKUPS.get(r.key);
  return f ? new Response(f.body, { headers: { "content-type": r.type, "content-disposition": "inline; filename=certificate", "cache-control": "private, no-store" } }) : json({ error: "That file has gone." }, 404);
}
/* Not clear enough: it goes back to "missing", so the next message asks for it again. */
export async function docNo(env, d) { await env.DB.prepare("UPDATE docs SET seen='no' WHERE contact_id=? AND seen=''").bind(Number(d.id) || 0).run(); return json({ ok: true }); }
/* When someone is deleted, their files go too. */
export async function dropDocs(env, id) { const r = await env.DB.prepare("DELETE FROM docs WHERE contact_id=? RETURNING key").bind(id).all(); if (r.results.length && env.BACKUPS) await env.BACKUPS.delete(r.results.map(x => x.key)); }
