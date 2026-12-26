/* A line for every email that goes to a host or cleaner, so Adrian can always see who got what, and when.
   Lines wait here while a visit runs and are saved in one go at the end (the free plan allows 50 database calls a visit).
   Only the subject is kept, never the text. Emails to Adrian aren't listed. */
import { json, clip, firstName } from "./worker.js";
import { mail } from "./app.js";
const WAIT = [];
export const KEEP_SENT = 365;
/* kind: "auto" went by itself, "you" and "c_need_you" = Adrian pressed send, "login" = a sign-in code they asked for, or the name of a message in need.js. */
export const noted = (to, subject, ok, kind = "auto") => { WAIT.push([new Date().toISOString(), String(to).trim().toLowerCase(), kind, subject, ok ? 1 : 0]); };
export async function saveNoted(env) {
  const l = WAIT.splice(0); if (!l.length) return;
  try { await env.DB.prepare("INSERT INTO outbox(at,email,kind,subject,ok) SELECT value->>0,value->>1,value->>2,value->>3,value->>4 FROM json_each(?)").bind(JSON.stringify(l)).run(); }
  catch (e) { console.error("Sent list not saved:", e && e.name); }
}
/* Adrian writes an email in the admin and it goes from here, so nothing depends on his phone opening a mail app.
   Claimed in the list first, so a double tap or a retry can't send it twice. */
export async function writeTo(env, d) {
  const text = clip(d.text, 3000), subject = clip(d.subject, 120).replace(/\s+/g, " ") || "Changeover Crew", id = Number(d.id) || 0, uid = Number(d.uid) || 0;
  if (!text) return json({ error: "Write a few words first." }, 400);
  const x = id ? await env.DB.prepare("SELECT id,email FROM contacts WHERE id=?").bind(id).first() : await env.DB.prepare("SELECT NULL id,email FROM users WHERE id=? AND off=0").bind(uid).first();
  if (!x) return json({ error: "This person has been deleted." }, 404);
  const to = String(x.email || "").trim().toLowerCase(), now = Date.now(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return json({ error: "We don't have a working email for them." }, 400);
  const n = await env.DB.prepare("INSERT INTO outbox(at,email,contact_id,kind,subject) SELECT ?,?,?,'you',? WHERE NOT EXISTS(SELECT 1 FROM outbox WHERE email=? AND kind='you' AND at>? AND COALESCE(ok,1)=1) RETURNING id").bind(new Date(now).toISOString(), to, x.id, subject, to, new Date(now - 60e3).toISOString()).first("id");
  if (!n) return json({ error: "You emailed them less than a minute ago. That one went, so this one hasn't been sent." }, 409);
  const ok = await mail(env, to, subject, text, { unlisted: true });
  await env.DB.prepare("UPDATE outbox SET ok=? WHERE id=?").bind(ok ? 1 : 0, n).run();
  return ok ? json({ ok: true }) : json({ error: "It didn't go. Nothing was sent, so please try again." }, 502);
}
const WHO = "COALESCE((SELECT name FROM contacts WHERE id=o.contact_id),(SELECT name FROM users WHERE email=o.email),(SELECT name FROM contacts WHERE lower(trim(email))=o.email ORDER BY id DESC LIMIT 1),'') name";
export const sentList = async env => json({ sent: (await env.DB.prepare(`SELECT o.id,o.at,o.email,o.contact_id,o.kind,o.subject,o.ok,${WHO} FROM outbox o ORDER BY o.id DESC LIMIT 200`).all()).results });
/* For the Today screen: how many went by themselves in the last day, and how many of those didn't get through. */
export const sentCount = env => env.DB.prepare("SELECT COUNT(*) n,COALESCE(SUM(ok=0),0) bad FROM outbox WHERE kind NOT IN ('login','you','c_need_you') AND at>?").bind(new Date(Date.now() - 864e5).toISOString());
/* For the back office's morning email: one line each, first names only. */
export async function sentLines(env, now = Date.now()) {
  const r = await env.DB.prepare(`SELECT o.subject,o.ok,${WHO} FROM outbox o WHERE o.kind NOT IN ('login','you','c_need_you') AND o.at>? ORDER BY o.id LIMIT 40`).bind(new Date(now - 864e5).toISOString()).all();
  return r.results.map(x => `${firstName(x.name).replace(/^there$/, "Someone")}: ${x.subject}${x.ok === 0 ? " (it didn't get through)" : ""}`);
}
