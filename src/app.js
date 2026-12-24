/* Changeover Crew app: hosts + cleaning teams. Properties, jobs, iCal sync, team days off.
   Auth: emailed link per user, cookie cc_u = uid.exp.sig. Emails to non-admin people need RESEND_API_KEY (else only the owner gets email). */
import { notifyUser, pushRoutes } from "./push.js";
import { crewMe, crewReply, crewMsg, crewAdminData, crewPost, crewPrice } from "./crew.js";
import { json, hex, sign, same, clip, sendMail, limited } from "./worker.js";

const LANGS = ["en", "ro", "it"];
const today = () => new Date().toISOString().slice(0, 10);
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || "");

/* Sends one email and says whether it was accepted.
   Ade's own emails always go through Cloudflare (free, his address is verified there), so his alerts and logins never depend on Resend.
   Everyone else needs the RESEND_API_KEY secret. Without it Cloudflare is tried, which only reaches other people on Workers Paid. */
export async function mail(env, to, subject, text) {
  const viaResend = env.RESEND_API_KEY && String(to).toLowerCase() !== String(env.ADMIN_EMAIL).toLowerCase();
  try {
    if (!viaResend) { await sendMail(env, to, subject, text); return true; }
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: "Bearer " + env.RESEND_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ from: `${env.SITE_NAME} <${env.FROM_EMAIL}>`, to: [to], subject, text }) });
    if (r.ok) return true;
    const why = await r.json().catch(() => ({}));
    console.error("Email not sent by Resend:", r.status, why.name || ""); // no addresses in the logs
  } catch (e) { console.error("Email not sent:", (e && (e.code || e.name)) || "unknown"); }
  return false;
}

export const SKILLS = ["bed", "linen", "restock", "turn", "photos", "dmg", "keys", "tub", "deep", "fin", "out"];
export function cleanProfile(d) {
  const c = (s, n) => String(s == null ? "" : s).trim().slice(0, n), pick = (v, l) => (l.includes(v) ? v : "");
  const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"], SL = ["morning", "afternoon", "evening"], av = {};
  for (const k of DAYS) { const x = Array.isArray(d.avail && d.avail[k]) ? d.avail[k].filter(s => SL.includes(s)) : []; if (x.length) av[k] = x; }
  return { name: c(d.name, 120), phone: c(d.phone, 40), email: c(d.email, 200), area: c(d.area, 80), country: c(d.country, 40), langs: c(d.langs, 120), drives: pick(d.drives, ["yes", "no"]), avail: av, cant: c(d.cant, 300), extra: pick(d.extra, ["0-5", "5-10", "10-20", "20+"]), load: pick(d.load, ["quiet", "some", "busy", "full"]), rate: c(d.rate, 80), kit: pick(d.kit, ["yes", "no"]), dbs: pick(d.dbs, ["yes", "no", "applying"]), dbsdate: c(d.dbsdate, 10), sk: (Array.isArray(d.sk) ? d.sk : []).filter(k => SKILLS.includes(k)), laundry: pick(d.laundry, ["yes", "no"]), ins: pick(d.ins, ["yes", "no", "soon"]), pid: pick(d.pid, ["yes", "no"]), exp: pick(d.exp, ["none", "<1", "1-3", "3+"]), expnote: c(d.expnote, 400), weekly: pick(d.weekly, ["0", "1-5", "5-10", "10+"]), rate1: c(d.rate1, 40), rate2: c(d.rate2, 40), hourly: c(d.hourly, 20), r1n: c(d.r1n, 80), r1p: c(d.r1p, 40), r2n: c(d.r2n, 80), r2p: c(d.r2p, 40) };
}
/* Only overwrite answers that were actually sent, so saving one screen never wipes the rest. */
function mergeProfile(old, d) { const n = cleanProfile(d), out = { ...(old || {}) }; for (const k in n) if (k in d || !(k in out)) out[k] = n[k]; return out; }
export function profileComplete(d) { return !!(d && d.name && d.phone && d.area && d.avail && Object.keys(d.avail).length && d.extra && d.load && (d.rate || d.rate1 || d.rate2 || d.hourly) && d.ins && d.drives); }
const notifyAdmin = (env, s, t) => mail(env, env.ADMIN_EMAIL, s, t + `\n\n${env.SITE_URL}/admin`);

async function user(env, req) {
  const m = /(?:^|; )cc_u=([^;]+)/.exec(req.headers.get("cookie") || "");
  if (!m) return null;
  const [uid, exp, sig] = m[1].split(".");
  if (!(Number(exp) > Date.now()) || !same(sig || "", await sign(env, "u" + uid + "." + exp))) return null;
  return await env.DB.prepare("SELECT * FROM users WHERE id=?").bind(uid).first();
}

/* ---------- iCal ---------- */
export function parseIcal(text) {
  const t = text.replace(/\r?\n[ \t]/g, "");
  const ev = [];
  for (const blk of t.split("BEGIN:VEVENT").slice(1)) {
    const g = k => { const m = new RegExp("^" + k + "[^:\\n]*:(.*)$", "m").exec(blk); return m ? m[1].trim() : ""; };
    const d = s => { const m = /(\d{4})(\d{2})(\d{2})/.exec(s); return m ? `${m[1]}-${m[2]}-${m[3]}` : ""; };
    ev.push({ uid: g("UID"), start: d(g("DTSTART")), end: d(g("DTEND")), summary: g("SUMMARY") });
  }
  return ev.filter(e => e.start && e.end);
}
const blocked = s => /not available|blocked|unavailable|closed/i.test(s || "") && !/reserved|booking|booked/i.test(s || "");

export async function syncProperty(env, p) {
  const note = async (n, ok) => env.DB.prepare("UPDATE properties SET last_sync=?, sync_note=? WHERE id=?").bind(new Date().toISOString(), n, p.id).run();
  if (!p.ical_url) return;
  let u; try { u = new URL(p.ical_url); } catch { return note("Link not valid"); }
  if (u.protocol !== "https:" && !env.DEV_LINKS) return note("Link must start with https");
  if (!env.DEV_LINKS && (/^[\d.]+$/.test(u.hostname) || u.hostname.includes(":") || u.hostname === "localhost" || !u.hostname.includes(".") || u.port)) return note("That link is not allowed");
  let txt;
  try {
    const r = await fetch(u.toString(), { headers: { "user-agent": "ChangeoverCrew/1.0" } });
    if (!r.ok) return note("Calendar link returned " + r.status);
    txt = (await r.text()).slice(0, 1500000);
  } catch (e) { return note("Could not reach the calendar link"); }
  if (!txt.includes("BEGIN:VCALENDAR")) return note("That link is not a calendar");
  const events = parseIcal(txt).filter(e => !blocked(e.summary));
  const tdy = today();
  const seen = new Set(); let added = 0;
  for (const e of events) {
    if (e.end < tdy) continue;
    seen.add(e.uid);
    const next = events.filter(x => x.start >= e.end).sort((a, b) => a.start.localeCompare(b.start))[0];
    const nextCheckin = next && next.start === e.end ? "same day" : (next ? next.start : "");
    const ex = await env.DB.prepare("SELECT id,date,status FROM jobs WHERE property_id=? AND ical_uid=?").bind(p.id, e.uid).first();
    const now = new Date().toISOString();
    if (ex) {
      if (ex.date !== e.end && ex.status !== "done") await env.DB.prepare("UPDATE jobs SET date=?, next_checkin=?, updated_at=? WHERE id=?").bind(e.end, nextCheckin, now, ex.id).run();
      else await env.DB.prepare("UPDATE jobs SET next_checkin=? WHERE id=?").bind(nextCheckin, ex.id).run();
    } else {
      await env.DB.prepare("INSERT INTO jobs(property_id,host_id,date,checkout_time,next_checkin,status,source,ical_uid,created_at,updated_at) VALUES(?,?,?,?,?,'requested','ical',?,?,?)")
        .bind(p.id, p.user_id, e.end, p.checkout_time || "11:00", nextCheckin, e.uid, now, now).run(); added++;
    }
  }
  // bookings removed from the calendar: flag, don't silently delete
  const ours = await env.DB.prepare("SELECT id,ical_uid,status,notes FROM jobs WHERE property_id=? AND source='ical' AND date>=? AND status NOT IN ('done','cancelled')").bind(p.id, tdy).all();
  for (const j of ours.results) if (!seen.has(j.ical_uid) && !(j.notes || "").includes("[gone]"))
    await env.DB.prepare("UPDATE jobs SET notes=?, status=CASE WHEN status IN ('requested','offered') THEN 'cancelled' ELSE status END WHERE id=?").bind(((j.notes || "") + " [gone] Booking no longer in the calendar").trim(), j.id).run();
  await note(`OK, ${events.length} bookings read` + (added ? `, ${added} new cleans` : ""));
  if (added) await notifyAdmin(env, `${added} new clean(s) from calendar: ${p.name}`, `${added} new changeover job(s) were created from the calendar of ${p.name}.`);
}
export async function syncAll(env) {
  const r = await env.DB.prepare("SELECT * FROM properties WHERE ical_url IS NOT NULL AND ical_url!=''").all();
  for (const p of r.results) { try { await syncProperty(env, p); } catch (e) { /* next */ } }
}

/* ---------- public app API ---------- */
export async function handleApp(env, req, url) {
  const p = url.pathname;
  if (p === "/api/app/login" && req.method === "POST") {
    if (await limited(env, req, "alog", 5, 600e3)) return json({ error: "Too many tries. Please wait a few minutes." }, 429);
    let d = {}; try { d = await req.json(); } catch {}
    const email = clip(d.email, 200).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Please enter a valid email." }, 400);
    const lang = LANGS.includes(d.lang) ? d.lang : "en";
    if (await limited(env, req, "alog-" + email, 2, 600e3)) return json({ ok: true, sent: true });
    let u = await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first();
    if (!u) { await env.DB.prepare("INSERT INTO users(email,role,lang,created_at) VALUES(?,'host',?,?)").bind(email, lang, new Date().toISOString()).run(); u = await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first(); }
    const t = hex(24);
    await env.DB.prepare("DELETE FROM app_tokens WHERE exp < ?").bind(Date.now()).run();
    await env.DB.prepare("INSERT INTO app_tokens(t,email,exp) VALUES(?,?,?)").bind(t, email, Date.now() + 15 * 60e3).run();
    const link = `${env.SITE_URL}/app/verify?t=${t}`;
    const ul = u.lang || lang, ro = ul === "ro", itl = ul === "it";
    const sent = await mail(env, email, ro ? "Linkul tău de autentificare Changeover Crew" : itl ? "Il tuo link di accesso a Changeover Crew" : "Your Changeover Crew login link",
      ro ? `Apasă ca să intri (valabil 15 minute, o singură dată):\n${link}` : itl ? `Tocca per accedere (valido 15 minuti, una sola volta):\n${link}` : `Tap to sign in (works for 15 minutes, once):\n${link}`);
    return json({ ok: true, sent, ...(env.DEV_LINKS ? { link } : {}) });
  }
  if (p === "/app/verify") {
    const t = url.searchParams.get("t") || "";
    const row = await env.DB.prepare("SELECT email FROM app_tokens WHERE t=? AND exp>?").bind(t, Date.now()).first();
    if (!row) return new Response("This link has expired. Go back to /app and ask for a new one.", { status: 400, headers: { "content-type": "text/plain" } });
    await env.DB.prepare("DELETE FROM app_tokens WHERE t=?").bind(t).run();
    const u = await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(row.email).first();
    const exp = Date.now() + 60 * 864e5;
    return new Response(null, { status: 302, headers: { location: "/app", "set-cookie": `cc_u=${u.id}.${exp}.${await sign(env, "u" + u.id + "." + exp)}; Path=/; Max-Age=${60 * 86400}; HttpOnly; Secure; SameSite=Lax` } });
  }
  if (!p.startsWith("/api/app/")) return null;
  const u = await user(env, req);
  if (!u) return json({ error: "login" }, 401);
  const now = new Date().toISOString();
  const body = async () => { try { return await req.json(); } catch { return {}; } };
  { const pr = await pushRoutes(env, p, req, u, body, json); if (pr) return pr; }

  if (p === "/api/app/me") {
    if (u.role === "team") {
      const jobs = await env.DB.prepare("SELECT j.*, p.name pname, p.address, p.city, p.notes pnotes FROM jobs j JOIN properties p ON p.id=j.property_id WHERE j.team_id=? AND j.date>=? AND j.status NOT IN ('cancelled') ORDER BY j.date").bind(u.id, new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10)).all();
      const off = await env.DB.prepare("SELECT date FROM team_off WHERE user_id=? AND date>=?").bind(u.id, today()).all();
      const pr = await env.DB.prepare("SELECT data FROM profiles WHERE user_id=? ORDER BY id DESC LIMIT 1").bind(u.id).first();
      let pd = null; try { pd = pr ? JSON.parse(pr.data) : null; } catch { /* none */ }
      const jr = jobs.results.map(j => (j.status === "accepted" || j.status === "done") ? j : { ...j, address: "", pnotes: "" });
      return json({ user: { id: u.id, role: u.role, name: u.name, email: u.email, lang: u.lang }, jobs: jr, off: off.results.map(x => x.date), profile: pd, complete: profileComplete(pd), crew: await crewMe(env, u.id) });
    }
    const props = await env.DB.prepare("SELECT * FROM properties WHERE user_id=? ORDER BY id").bind(u.id).all();
    const jobs = await env.DB.prepare("SELECT j.*, p.name pname FROM jobs j JOIN properties p ON p.id=j.property_id WHERE j.host_id=? AND j.date>=? ORDER BY j.date").bind(u.id, new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10)).all();
    return json({ user: { id: u.id, role: u.role, name: u.name, email: u.email, lang: u.lang }, properties: props.results, jobs: jobs.results });
  }
  if (p === "/api/app/lang") { const d = await body(); if (LANGS.includes(d.lang)) await env.DB.prepare("UPDATE users SET lang=? WHERE id=?").bind(d.lang, u.id).run(); return json({ ok: true }); }
  if (p === "/api/app/logout") return json({ ok: true }, 200, { "set-cookie": "cc_u=; Path=/; Max-Age=0; HttpOnly; Secure" });
  if (p === "/api/app/profile") { const d = await body(); await env.DB.prepare("UPDATE users SET name=? WHERE id=?").bind(clip(d.name, 120), u.id).run(); return json({ ok: true }); }

  if (u.role === "host") {
    if (p === "/api/app/property") {
      const d = await body();
      const f = [clip(d.name, 120), clip(d.address, 300), clip(d.city, 120), clip(d.country, 80), clip(d.ical_url, 800), clip(d.checkout_time, 5) || "11:00", clip(d.notes, 1500)];
      if (!f[0]) return json({ error: "Please name the property." }, 400);
      let id = d.id;
      if (id) { const own = await env.DB.prepare("SELECT id FROM properties WHERE id=? AND user_id=?").bind(id, u.id).first(); if (!own) return json({ error: "not found" }, 404);
        await env.DB.prepare("UPDATE properties SET name=?,address=?,city=?,country=?,ical_url=?,checkout_time=?,notes=? WHERE id=?").bind(...f, id).run(); }
      else { const r = await env.DB.prepare("INSERT INTO properties(user_id,name,address,city,country,ical_url,checkout_time,notes,created_at) VALUES(?,?,?,?,?,?,?,?,?)").bind(u.id, ...f, now).run(); id = r.meta.last_row_id; }
      const prop = await env.DB.prepare("SELECT * FROM properties WHERE id=?").bind(id).first();
      if (prop.ical_url) await syncProperty(env, prop);
      return json({ ok: true, id });
    }
    if (p === "/api/app/property/delete") { const d = await body(); await env.DB.prepare("DELETE FROM jobs WHERE property_id=? AND host_id=? AND status IN ('requested','cancelled')").bind(d.id, u.id).run(); await env.DB.prepare("DELETE FROM properties WHERE id=? AND user_id=?").bind(d.id, u.id).run(); return json({ ok: true }); }
    if (p === "/api/app/property/sync") { const d = await body(); const prop = await env.DB.prepare("SELECT * FROM properties WHERE id=? AND user_id=?").bind(d.id, u.id).first(); if (prop) await syncProperty(env, prop); return json({ ok: true }); }
    if (p === "/api/app/job") {
      const d = await body();
      const prop = await env.DB.prepare("SELECT * FROM properties WHERE id=? AND user_id=?").bind(d.property_id, u.id).first();
      if (!prop || !isDate(d.date)) return json({ error: "Choose a property and a date." }, 400);
      await env.DB.prepare("INSERT INTO jobs(property_id,host_id,date,checkout_time,status,source,notes,created_at,updated_at) VALUES(?,?,?,?,'requested','manual',?,?,?)").bind(prop.id, u.id, d.date, clip(d.checkout_time, 5) || prop.checkout_time, clip(d.notes, 1000), now, now).run();
      await notifyAdmin(env, `New clean requested: ${prop.name}, ${d.date}`, `${u.name || u.email} asked for a clean at ${prop.name} (${prop.city || ""}) on ${d.date}.`);
      return json({ ok: true });
    }
    if (p === "/api/app/job/cancel") { const d = await body(); await env.DB.prepare("UPDATE jobs SET status='cancelled', updated_at=? WHERE id=? AND host_id=? AND status!='done'").bind(now, d.id, u.id).run(); await notifyAdmin(env, "Clean cancelled by host", `${u.name || u.email} cancelled job #${d.id}.`); return json({ ok: true }); }
  }
  if (u.role === "team") {
    if (p === "/api/app/team/respond") {
      const d = await body();
      const j = await env.DB.prepare("SELECT j.*, p.name pname FROM jobs j JOIN properties p ON p.id=j.property_id WHERE j.id=? AND j.team_id=?").bind(d.id, u.id).first();
      if (!j) return json({ error: "not found" }, 404);
      if (d.accept) { const pr = await env.DB.prepare("SELECT data FROM profiles WHERE user_id=? ORDER BY id DESC LIMIT 1").bind(u.id).first(); let pd = null; try { pd = pr ? JSON.parse(pr.data) : null; } catch { /* none */ } if (!profileComplete(pd)) return json({ error: "Please finish your profile first, then you can accept jobs.", code: "profile" }, 400); }
      await env.DB.prepare("UPDATE jobs SET status=?, team_id=CASE WHEN ?='accepted' THEN team_id ELSE NULL END, updated_at=? WHERE id=?").bind(d.accept ? "accepted" : "requested", d.accept ? "accepted" : "x", now, j.id).run();
      if (d.accept) await notifyUser(env, j.host_id, "Cleaner confirmed", `${j.pname}, ${j.date}`, "cal");
      await notifyAdmin(env, `${u.name || u.email} ${d.accept ? "accepted" : "declined"} a clean`, `${j.pname}, ${j.date}.`);
      return json({ ok: true });
    }
    if (p === "/api/app/team/profile") {
      const d = await body();
      const ex = await env.DB.prepare("SELECT id,data FROM profiles WHERE user_id=? ORDER BY id DESC LIMIT 1").bind(u.id).first();
      let old = null; try { old = ex ? JSON.parse(ex.data) : null; } catch { /* none */ }
      const pr = mergeProfile(old, d);
      if (!pr.name || !pr.phone || !pr.area) return json({ error: "Please give your name, phone and area." }, 400);
      if (ex) await env.DB.prepare("UPDATE profiles SET data=? WHERE id=?").bind(JSON.stringify(pr), ex.id).run();
      else await env.DB.prepare("INSERT INTO profiles(user_id,data,created_at) VALUES(?,?,?)").bind(u.id, JSON.stringify(pr), now).run();
      if (!u.name) await env.DB.prepare("UPDATE users SET name=? WHERE id=?").bind(pr.name, u.id).run();
      if (profileComplete(pr)) await notifyAdmin(env, `${pr.name} finished their profile`, `${pr.area}. Match view: ${env.SITE_URL}/admin/match`);
      return json({ ok: true, complete: profileComplete(pr) });
    }
    if (p === "/api/app/team/notice-reply") { await crewReply(env, u.id, await body()); await notifyAdmin(env, `${u.name || u.email} replied to a notice`, "See Crew home: " + env.SITE_URL + "/admin/crew"); return json({ ok: true }); }
    if (p === "/api/app/team/msg") { const d = await body(); const ok = await crewMsg(env, u.id, d.body); if (ok) await notifyAdmin(env, `Message from ${u.name || u.email}`, clip(d.body, 1500) + "\n\n" + env.SITE_URL + "/admin/crew"); return json({ ok }); }
    if (p === "/api/app/team/done") { const d = await body(); await env.DB.prepare("UPDATE jobs SET status='done', updated_at=? WHERE id=? AND team_id=? AND status='accepted'").bind(now, d.id, u.id).run(); return json({ ok: true }); }
    if (p === "/api/app/team/off") { const d = await body(); if (!isDate(d.date)) return json({ error: "date" }, 400);
      if (d.on) await env.DB.prepare("INSERT OR IGNORE INTO team_off(user_id,date) VALUES(?,?)").bind(u.id, d.date).run(); else await env.DB.prepare("DELETE FROM team_off WHERE user_id=? AND date=?").bind(u.id, d.date).run(); return json({ ok: true }); }
  }
  return json({ error: "not found" }, 404);
}

/* ---------- admin side (already authenticated by worker.js) ---------- */
export async function appAdmin(env, req, url) {
  const p = url.pathname;
  if (!p.startsWith("/api/admin/app")) return null;
  const body = async () => { try { return await req.json(); } catch { return {}; } };
  if (p === "/api/admin/app") {
    const users = await env.DB.prepare("SELECT id,email,role,name,lang FROM users ORDER BY id").all();
    const jobs = await env.DB.prepare("SELECT j.*, p.name pname, p.city, p.country, p.address, h.email hemail, h.name hname FROM jobs j JOIN properties p ON p.id=j.property_id LEFT JOIN users h ON h.id=j.host_id WHERE j.date>=? OR j.status IN ('requested','offered') ORDER BY j.date LIMIT 500").bind(new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)).all();
    const off = await env.DB.prepare("SELECT user_id,date FROM team_off WHERE date>=?").bind(today()).all();
    return json({ users: users.results, jobs: jobs.results, off: off.results });
  }
  if (p === "/api/admin/app/user") {
    const d = await body(); const email = clip(d.email, 200).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Valid email needed" }, 400);
    const role = d.role === "team" ? "team" : "host";
    await env.DB.prepare("INSERT INTO users(email,role,name,lang,created_at) VALUES(?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET role=excluded.role, name=COALESCE(NULLIF(excluded.name,''),name)").bind(email, role, clip(d.name, 120), LANGS.includes(d.lang) ? d.lang : "en", new Date().toISOString()).run();
    return json({ ok: true });
  }
  if (p === "/api/admin/app/assign") {
    const d = await body(); const now = new Date().toISOString();
    const j = await env.DB.prepare("SELECT j.*, p.name pname FROM jobs j JOIN properties p ON p.id=j.property_id WHERE j.id=?").bind(d.job_id).first();
    if (!j) return json({ error: "not found" }, 404);
    if (!d.team_id) { await env.DB.prepare("UPDATE jobs SET team_id=NULL, status='requested', updated_at=? WHERE id=?").bind(now, j.id).run(); return json({ ok: true }); }
    const off = await env.DB.prepare("SELECT 1 x FROM team_off WHERE user_id=? AND date=?").bind(d.team_id, j.date).first();
    await env.DB.prepare("UPDATE jobs SET team_id=?, status='offered', updated_at=? WHERE id=?").bind(d.team_id, now, j.id).run();
    const t = await env.DB.prepare("SELECT email,lang FROM users WHERE id=?").bind(d.team_id).first();
    if (t) await mail(env, t.email, t.lang === "ro" ? "Lucrare nouă oferită" : t.lang === "it" ? "Nuova pulizia proposta" : "New clean offered", (t.lang === "ro" ? `Ai o lucrare nouă: ${j.pname}, ${j.date}. Deschide aplicația: ` : t.lang === "it" ? `Hai una nuova pulizia: ${j.pname}, ${j.date}. Apri l'app: ` : `You have a new clean: ${j.pname}, ${j.date}. Open the app: `) + env.SITE_URL + "/app");
    await notifyUser(env, d.team_id, "New clean offered", `${j.pname}, ${j.date}`, "cal");
    return json({ ok: true, warning: off ? "That team marked this day off." : undefined });
  }
  if (p === "/api/admin/app/crew") return json(await crewAdminData(env));
  if (p === "/api/admin/app/notice") { const ok = await crewPost(env, await body()); return ok ? json({ ok: true }) : json({ error: "Headline needed" }, 400); }
  if (p === "/api/admin/app/price") return json({ ok: await crewPrice(env, await body()) });
  if (p === "/api/admin/app/sync") { await syncAll(env); return json({ ok: true }); }
  return null;
}
