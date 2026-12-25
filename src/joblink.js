/* One clean, opened straight from an email or WhatsApp: the day, the place, what they'll earn, and yes or no. No sign-in.
   The link belongs to one cleaner and one clean. It never shows the address or the notes, because links get forwarded: those stay in the app. */
import { json, limited, same, sign, firstName } from "./worker.js";
import { answer } from "./app.js";
import { plusDays } from "./rtw.js";

const key = async (env, job, uid) => (await sign(env, `job${job}/${uid}`)).slice(0, 24);
export const jobLink = async (env, job, uid) => `${env.SITE_URL}/job?c=${job}-${uid}-${await key(env, job, uid)}`;

export async function jobApi(env, req, url) {
  if (await limited(env, req, "job", 60, 600e3)) return json({ error: "Too many tries. Please wait a few minutes." }, 429);
  const m = /^(\d+)-(\d+)-(\w{24})$/.exec(url.searchParams.get("c") || ""), bad = json({ error: "This link doesn't work. Please message Adrian." }, 400);
  if (!m || !same(m[3], await key(env, m[1], m[2]))) return bad;
  const u = await env.DB.prepare("SELECT * FROM users WHERE id=? AND role='team' AND off=0").bind(Number(m[2])).first(); if (!u) return bad;
  const look = async () => { const j = await env.DB.prepare(`SELECT j.id,j.date,j.checkout_time,j.next_checkin,j.status,j.price,CASE WHEN j.route='full' THEN 1 ELSE 0 END "full",p.name pname,p.city FROM jobs j JOIN properties p ON p.id=j.property_id WHERE j.id=? AND j.team_id=?`).bind(Number(m[1]), u.id).first(); return { ok: true, first: firstName(u.name || ""), lang: u.lang === "ro" ? "ro" : "en", job: j && j.status !== "cancelled" ? { ...j, past: j.date < plusDays(0) } : null }; };
  if (req.method !== "POST") return json(await look());
  let d; try { d = await req.json(); } catch { d = null; } if (!d || typeof d.accept !== "boolean") return json({ error: "That didn't save. Please try again." }, 400);
  const now = await look(); if (!now.job || now.job.past) return json(now);
  const r = await (await answer(env, u, { id: now.job.id, accept: d.accept })).json();
  return r.error ? json(r, 400) : json({ ...(await look()), said: d.accept ? "yes" : "no" });
}
