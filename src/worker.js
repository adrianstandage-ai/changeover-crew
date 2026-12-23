function ctry(s) { s = String(s || "").toLowerCase().trim(); if (!s) return ""; if (/^(uk|gb|united kingdom|england|scotland|wales|britain|great britain|northern ireland)/.test(s)) return "uk"; if (/romania|românia/.test(s)) return "ro"; if (/ital/.test(s) || /sardin/.test(s)) return "it"; return s.slice(0, 30); }
/* Changeover Crew: enquiry form + small CRM (D1) + passwordless admin login (magic link by email).
   Bindings: DB (D1), MAIL (send_email, one verified destination = the owner), ASSETS (static site). */
import { EmailMessage } from "cloudflare:email";
import { adminHtml } from "./admin.js";
import { handleApp, syncAll, appAdmin, profileComplete, cleanProfile, mail, SKILLS } from "./app.js";

export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const hex = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(b => b.toString(16).padStart(2, "0")).join(""); };
export const json = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store", ...h } });
const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/.{1,76}/g, "$&\r\n");
const encH = s => `=?UTF-8?B?${btoa(unescape(encodeURIComponent(s)))}?=`;
const STATUSES = ["new", "contacted", "matched", "won", "lost"];
const KINDS = ["host", "cleaner"];

let ready;
function ensure(env) {
  return ready || (ready = env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS contacts(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', name TEXT, business TEXT, email TEXT, phone TEXT, place TEXT, country TEXT, details TEXT, source TEXT, matched_with TEXT, notes TEXT, follow_up TEXT, created_at TEXT, updated_at TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS tokens(t TEXT PRIMARY KEY, exp INTEGER)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE, role TEXT NOT NULL DEFAULT 'host', name TEXT, lang TEXT DEFAULT 'en', created_at TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS app_tokens(t TEXT PRIMARY KEY, email TEXT, exp INTEGER)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS properties(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, name TEXT, address TEXT, city TEXT, country TEXT, ical_url TEXT, checkout_time TEXT DEFAULT '11:00', notes TEXT, last_sync TEXT, sync_note TEXT, created_at TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY AUTOINCREMENT, property_id INTEGER, host_id INTEGER, team_id INTEGER, date TEXT, checkout_time TEXT, next_checkin TEXT, status TEXT DEFAULT 'requested', source TEXT DEFAULT 'manual', ical_uid TEXT, notes TEXT, created_at TEXT, updated_at TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS rl(k TEXT, ts INTEGER)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS profiles(id INTEGER PRIMARY KEY AUTOINCREMENT, contact_id INTEGER, data TEXT, created_at TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS team_off(user_id INTEGER, date TEXT, PRIMARY KEY(user_id,date))`)
  ]).then(async () => { try { await env.DB.prepare("ALTER TABLE profiles ADD COLUMN user_id INTEGER").run(); } catch (e) { /* there */ } for (const c of ["currency TEXT", "job_value REAL", "fee_due REAL", "fee_paid REAL", "pub INTEGER DEFAULT 0", "pub_area TEXT", "pub_exp TEXT", "photo TEXT", "chk_id TEXT", "chk_ins TEXT", "chk_ref TEXT", "kit TEXT", "hourly TEXT"]) { try { await env.DB.prepare("ALTER TABLE contacts ADD COLUMN " + c).run(); } catch (e) { /* already there */ } } }));
}
export async function secret(env) {
  let r = await env.DB.prepare("SELECT v FROM settings WHERE k='secret'").first();
  if (!r) { await env.DB.prepare("INSERT OR IGNORE INTO settings(k,v) VALUES('secret',?)").bind(hex(32)).run(); r = await env.DB.prepare("SELECT v FROM settings WHERE k='secret'").first(); }
  return r.v;
}
export async function sign(env, msg) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(await secret(env)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg)))].map(b => b.toString(16).padStart(2, "0")).join("");
}
export const same = (a, b) => { a = String(a); b = String(b); if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
const skillSig = async (env, id) => (await sign(env, "sk" + id)).slice(0, 24);
async function authed(env, req) {
  const m = /(?:^|; )cc_s=([^;]+)/.exec(req.headers.get("cookie") || "");
  if (!m) return false;
  const [exp, sig] = m[1].split(".");
  return Number(exp) > Date.now() && same(sig || "", await sign(env, "s" + exp));
}
export async function sendMail(env, to, subject, text) {
  const from = env.FROM_EMAIL, bd = "b" + hex(8);
  const raw = [`From: ${encH(env.SITE_NAME)} <${from}>`, `To: <${to}>`, `Subject: ${encH(subject)}`, `Message-ID: <${hex(12)}@${from.split("@")[1]}>`, `Date: ${new Date().toUTCString()}`, "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", b64(text)].join("\r\n");
  await env.MAIL.send(new EmailMessage(from, to, raw));
}
export async function limited(env, req, key, max, windowMs) {
  const ip = req.headers.get("cf-connecting-ip") || "x", k = key + ":" + ip, now = Date.now();
  await env.DB.prepare("DELETE FROM rl WHERE ts < ?").bind(now - 3600e3).run();
  const r = await env.DB.prepare("SELECT COUNT(*) c FROM rl WHERE k=? AND ts>?").bind(k, now - windowMs).first();
  if (r.c >= max) return true;
  await env.DB.prepare("INSERT INTO rl(k,ts) VALUES(?,?)").bind(k, now).run();
  return false;
}
// Changes with every deploy. The admin page reloads itself when it sees a new one.
const version = env => (env.VER && env.VER.id) || "dev";
export const clip = (v, n) => String(v ?? "").trim().slice(0, n);


const LEDGER_STATUSES = ["Doing", "Waiting on Ade", "Parked (cost)", "Parked (later)", "Done", "Said no"];
async function ledgerInit(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT, item TEXT, status TEXT, note TEXT, updated_at TEXT)").run();
  const c = await env.DB.prepare("SELECT COUNT(*) c FROM ledger").first();
  if (!c.c) {
    const seed = [["2026-12-19", "Hourly idea routine (one idea an hour, 9am to midnight UK)", "Doing", "Runs every hour; Ade's yes or no is recorded here"], ["2026-12-19", "Freddie and Ana partner page (changeovercrew.co.uk/freddie), 5% / 50-50", "Done", "Live in Romanian with EN button. Ade chats to Freddie on WhatsApp first"], ["2026-12-19", "Learn the business page (changeovercrew.co.uk/learn)", "Done", "Private, 8 short lessons"], ["2026-12-19", "Host launch offer: first 10 hosts pay no fee in month one", "Done", "On contact and how-it-works pages"], ["2026-12-19", "Forwardable cleaner WhatsApp message (RO + EN)", "Done", "In short-let-brand/launch/cleaner-forward-message.md"], ["2026-12-19", "Emergency-cover WhatsApp group for Basingstoke", "Waiting on Ade", "Ade creates the group, pinned rules ready EN+RO"], ["2026-12-19", "Cleaner-recruit post for Facebook groups and Nextdoor", "Waiting on Ade", "Ade posts it Monday 21 Dec, text ready"], ["2026-12-19", "App login emails to hosts and cleaners", "Parked (cost)", "Needs Workers Paid ($5/mo) or Resend free. Revisit when the first real user signs up"], ["2026-12-19", "Romania: payments and tax questions for accountants", "Waiting on Ade", "Before any Romanian host pays us. Notes in launch/romania.md"], ["2026-12-19", "Freddie and Ana pick their own Romanian city", "Waiting on Ade", "They choose; test with 5 cleaners"], ["2026-12-19", "Italy, Sardinia and other countries", "Parked (later)", "UK first. Needs a local-language partner + 5 cleaners"], ["2026-12-19", "Franchising", "Said no", "Ade's rule: don't go down that line"], ["2026-12-19", "Gemini check of the partner page", "Waiting on Ade", "Prompt ready on request"], ["2026-12-19", "Local partner tiers (recruiter about 3%, full partner about 5%, never over half our 10%)", "Done", "On Partners page as to be confirmed"], ["2026-12-19", "Solicitor fixed-fee check of terms", "Parked (later)", "Calendar Mon 11 Jan 2027, 10am"], ["2026-12-19", "Changeover Crew logo", "Parked (later)", "Calendarise whenever"], ["2026-12-19", "Stripe signup for payments", "Parked (later)", "Ade's one step, once there are paying hosts"]];
    await env.DB.batch(seed.map(r => env.DB.prepare("INSERT INTO ledger(date,item,status,note,updated_at) VALUES(?,?,?,?,?)").bind(r[0], r[1], r[2], r[3], new Date().toISOString())));
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    if (!(p.startsWith("/api/") || p.startsWith("/admin") || p.startsWith("/app/"))) return env.ASSETS.fetch(req);
    try { await ensure(env); } catch (e) { return json({ error: "setup" }, 500); }

    const ar = await handleApp(env, req, url); if (ar) return ar;

    // public enquiry (host or cleaning team)
    if (p === "/api/teams" && req.method === "GET") {
      if (await limited(env, req, "teams", 60, 600e3)) return json({ error: "Too many requests." }, 429);
      const r = await env.DB.prepare("SELECT id,name,pub_area,pub_exp,photo,chk_id,chk_ins,chk_ref FROM contacts WHERE kind='cleaner' AND status='won' AND pub=1 ORDER BY id LIMIT 60").all();
      return json({ ok: true, teams: r.results.map(t => ({ id: t.id, first: String(t.name || "").trim().split(/\s+/)[0], area: t.pub_area || "", exp: t.pub_exp || "", photo: t.photo || "", id_chk: t.chk_id || "", ins: t.chk_ins || "", ref: t.chk_ref || "" })) });
    }
    if (p === "/api/coverage" && req.method === "GET") {
      if (await limited(env, req, "cov", 30, 600e3)) return json({ error: "Too many checks. Please try again in a few minutes." }, 429);
      const u = new URL(req.url);
      const q = String(u.searchParams.get("q") || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
      const cc = ctry(u.searchParams.get("c"));
      const role = u.searchParams.get("role") === "cleaner" ? "cleaner" : "host";
      if (q.length < 2) return json({ error: "Type a town or postcode." }, 400);
      const pm = q.match(/^([a-z]{1,2}[0-9][a-z0-9]?)(?: ?[0-9][a-z]{2})?$/); // UK postcode: use outward code only
      const key = pm ? pm[1] : q;
      const want = role === "host" ? "cleaner" : "host";
      const rows = await env.DB.prepare("SELECT place,country FROM contacts WHERE kind=? AND status" + (want === "cleaner" ? "='won'" : " NOT IN ('lost','won')")).bind(want).all();
      let n = 0;
      for (const r of rows.results) {
        const pl = String(r.place || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ");
        if (cc && ctry(r.country) && ctry(r.country) !== cc) continue;
        const hit = pm ? pl.split(" ").includes(key) : pl.includes(key);
        if (hit) n++;
      }
      return json({ ok: true, n: n, role: role });
    }
    if (p === "/api/join" && req.method === "POST") {
      let d; try { d = await req.json(); } catch { return json({ error: "bad" }, 400); }
      if (d.website) return json({ ok: true });
      if (await limited(env, req, "join", 5, 600e3)) return json({ error: "Too many submissions from this connection. Please try again later." }, 429);
      const name = clip(d.name, 120), phone = clip(d.phone, 40), email = clip(d.email, 200), area = clip(d.area, 80);
      if (!name || !phone || !area) return json({ error: "Please give your name, mobile number and area." }, 400);
      if (phone.replace(/[^0-9]/g, "").length < 10) return json({ error: "Please give a full mobile number, with at least 10 digits." }, 400);
      const refby = clip(d.refby, 80);
      if (!(refby && !email) && (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) return json({ error: "Please give a valid email address. We need it for your app login and job alerts." }, 400);
      if (!d.consent) return json({ error: "Please tick the box so we can store your details." }, 400);
      const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"], SL = ["morning", "afternoon", "evening"];
      const av = {}; for (const k of DAYS) { const a = Array.isArray(d.avail && d.avail[k]) ? d.avail[k].filter(s => SL.includes(s)) : []; if (a.length) av[k] = a; }
      const pick = (v, list) => (list.includes(v) ? v : "");
      const pr = { name, phone, email, area, country: clip(d.country, 40), langs: clip(d.langs, 120), drives: pick(d.drives, ["yes", "no"]), avail: av, cant: clip(d.cant, 300), extra: pick(d.extra, ["0-5", "5-10", "10-20", "20+"]), load: pick(d.load, ["quiet", "some", "busy", "full"]), rate: clip(d.rate, 80), kit: pick(d.kit, ["yes", "no"]), dbs: pick(d.dbs, ["yes", "no", "applying"]), dbsdate: clip(d.dbsdate, 10), sk: (Array.isArray(d.sk) ? d.sk : []).filter(k => SKILLS.includes(k)), laundry: pick(d.laundry, ["yes", "no"]), ins: pick(d.ins, ["yes", "no", "soon"]), pid: pick(d.pid, ["yes", "no"]), exp: pick(d.exp, ["none", "<1", "1-3", "3+"]), expnote: clip(d.expnote, 400), weekly: pick(d.weekly, ["0", "1-5", "5-10", "10+"]), rate1: clip(d.rate1, 40), rate2: clip(d.rate2, 40), hourly: clip(d.hourly, 20), r1n: clip(d.r1n, 80), r1p: clip(d.r1p, 40), r2n: clip(d.r2n, 80), r2p: clip(d.r2p, 40), refby: refby };
      const dayTxt = Object.keys(av).map(k => k[0].toUpperCase() + k.slice(1) + " " + av[k].map(s => s[0]).join("/").toUpperCase()).join(", ") || "no days given";
      const syn = [name.split(" ")[0], area, pr.drives === "yes" ? "drives" : pr.drives === "no" ? "no car" : "", dayTxt + " (M/A/E)", pr.extra ? "wants " + pr.extra + " h/wk" : "", pr.load ? "workload: " + pr.load : "", pr.weekly ? "changeovers/wk " + pr.weekly : "", pr.rate1 || pr.rate2 ? "1 bed " + (pr.rate1 || "?") + " / 2 bed " + (pr.rate2 || "?") : (pr.rate ? "rate: " + pr.rate : ""), pr.hourly ? pr.hourly + " an hour" : "", (pr.r1n && pr.r1p ? 1 : 0) + (pr.r2n && pr.r2p ? 1 : 0) + " refs", pr.laundry === "yes" ? "does laundry" : "", pr.dbs === "yes" ? "DBS" : pr.dbs === "applying" ? "DBS applying" : "", pr.kit === "yes" ? "own kit" : pr.kit === "no" ? "no kit" : "", pr.sk && pr.sk.length ? pr.sk.length + "/11 Airbnb skills" : "", refby ? "referred by " + refby : "", pr.ins === "yes" ? "says insured" : pr.ins === "soon" ? "insurance soon" : "no insurance yet", pr.pid === "yes" ? "ID ready" : "", pr.exp ? "exp " + pr.exp : ""].filter(Boolean).join(" · ");
      const now = new Date().toISOString();
      const r = await env.DB.prepare("INSERT INTO contacts(kind,name,email,phone,place,country,details,source,created_at,updated_at,kit) VALUES('cleaner',?,?,?,?,?,?,?,?,?,?)").bind(name, email, phone, area, pr.country, clip(syn + (pr.cant ? " · can't: " + pr.cant : "") + (pr.expnote ? " · " + pr.expnote : ""), 2000), "join form", now, now, pr.kit).run();
      const cid = r.meta.last_row_id;
      await env.DB.prepare("INSERT INTO profiles(contact_id,data,created_at) VALUES(?,?,?)").bind(cid, JSON.stringify(pr), now).run();
      if (email) { try { await mail(env, email, "We have your details, Changeover Crew", `Hi ${name.split(" ")[0]},\n\nThanks for applying to Changeover Crew. We have your details.\n\nAdrian will be in touch by WhatsApp or phone within 48 hours. Next steps: a quick call, two references, and one paid trial clean. We can't promise any amount of work yet, as we're just starting.\n\nIf anything changes, reply to this email.\n\nChangeover Crew\nhello@changeovercrew.co.uk`); } catch (e) { /* the form still worked */ } }
      try { await sendMail(env, env.ADMIN_EMAIL, "New cleaner profile: " + name + " (" + area + ")", syn + "\n\nPhone: " + phone + "\nEmail: " + email + "\n\nMatch view: " + env.SITE_URL + "/admin/match"); } catch (e) { /* saved anyway */ }
      return json({ ok: true });
    }
    if (p === "/api/enquiry" && req.method === "POST") {
      let d; try { d = await req.json(); } catch { return json({ error: "bad" }, 400); }
      if (d.website) return json({ ok: true }); // honeypot
      if (await limited(env, req, "enq", 5, 600e3)) return json({ error: "Too many messages from this connection. Please try again later." }, 429);
      const kind = KINDS.includes(d.kind) ? d.kind : "host";
      const c = { name: clip(d.name, 120), business: clip(d.business, 160), email: clip(d.email, 200), phone: clip(d.phone, 60), place: clip(d.place, 160), country: clip(d.country, 80), details: clip(d.details, 2000), source: clip(d.source, 80) };
      if (!c.name || (!c.email && !c.phone)) return json({ error: "Please give a name and an email or phone." }, 400);
      if (c.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email)) return json({ error: "That email doesn't look right." }, 400);
      const now = new Date().toISOString();
      const r = await env.DB.prepare("INSERT INTO contacts(kind,name,business,email,phone,place,country,details,source,created_at,updated_at,kit) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(kind, c.name, c.business, c.email, c.phone, c.place, c.country, c.details, c.source, now, now, ["host", "cleaner", "unsure"].includes(d.kit) ? d.kit : "").run();
      try {
        await sendMail(env, env.ADMIN_EMAIL, `New ${kind} enquiry: ${c.name}${c.place ? " (" + c.place + ")" : ""}`,
          `New ${kind} enquiry #${r.meta.last_row_id}\n\nName: ${c.name}\nBusiness: ${c.business}\nEmail: ${c.email}\nPhone: ${c.phone}\nWhere: ${c.place} ${c.country}\nHow they found us: ${c.source}\n\n${c.details}\n\nOpen the list: ${env.SITE_URL}/admin`);
      } catch (e) { /* saved anyway; it will still be in the list */ }
      return json({ ok: true });
    }

    // a cleaner ticks their own skills, from a signed link that only opens their record
    if (p === "/api/skills" && (req.method === "GET" || req.method === "POST")) {
      if (await limited(env, req, "skills", 40, 600e3)) return json({ error: "Too many tries. Please wait a few minutes." }, 429);
      const [id, sig] = (url.searchParams.get("c") || "").split("-");
      const bad = () => json({ error: "Please ask Adrian for a new one." }, 400);
      if (!/^\d+$/.test(id) || !same(sig || "", await skillSig(env, id))) return bad();
      const r = await env.DB.prepare("SELECT p.id,p.data,c.name FROM contacts c JOIN profiles p ON p.contact_id=c.id WHERE c.id=? AND c.kind='cleaner' ORDER BY p.id DESC LIMIT 1").bind(Number(id)).first();
      if (!r) return bad();
      let d; try { d = JSON.parse(r.data); } catch { return bad(); }
      if (req.method === "GET") return json({ ok: true, first: String(r.name || "").trim().split(/\s+/)[0], sk: Array.isArray(d.sk) ? d.sk : [] });
      let b; try { b = await req.json(); } catch { return json({ error: "That didn't save. Please try again." }, 400); }
      const sk = SKILLS.filter(k => Array.isArray(b.sk) && b.sk.includes(k));
      await env.DB.prepare("UPDATE profiles SET data=json_set(data,'$.sk',json(?)) WHERE id=?").bind(JSON.stringify(sk), r.id).run();
      return json({ ok: true });
    }

    // admin login by emailed link
    if (p === "/api/admin/login" && req.method === "POST") {
      if (await limited(env, req, "alogin", 5, 600e3)) return json({ error: "Too many tries. Wait a few minutes." }, 429);
      let d = {}; try { d = await req.json(); } catch {}
      if (String(d.email || "").trim().toLowerCase() === env.ADMIN_EMAIL.toLowerCase()) {
        const t = hex(24);
        await env.DB.prepare("DELETE FROM tokens WHERE exp < ?").bind(Date.now()).run();
        await env.DB.prepare("INSERT INTO tokens(t,exp) VALUES(?,?)").bind(t, Date.now() + 15 * 60e3).run();
        try { await sendMail(env, env.ADMIN_EMAIL, "Your Changeover Crew login link", `Tap to open your list (works for 15 minutes, once):\n${env.SITE_URL}/admin/verify?t=${t}`); } catch (e) { return json({ error: "Could not send the email yet. Check Email Routing is set up." }, 500); }
      }
      return json({ ok: true });
    }
    if (p === "/admin/verify") {
      const t = url.searchParams.get("t") || "";
      const row = await env.DB.prepare("SELECT t FROM tokens WHERE t=? AND exp>?").bind(t, Date.now()).first();
      if (!row) return new Response("This link has expired. Go to /admin and ask for a new one.", { status: 400, headers: { "content-type": "text/plain" } });
      await env.DB.prepare("DELETE FROM tokens WHERE t=?").bind(t).run();
      const exp = Date.now() + 30 * 864e5;
      return new Response(null, { status: 302, headers: { location: "/admin", "set-cookie": `cc_s=${exp}.${await sign(env, "s" + exp)}; Path=/; Max-Age=${30 * 86400}; HttpOnly; Secure; SameSite=Lax` } });
    }
    if (p === "/admin" || p === "/admin/match" || p === "/admin/crew") return new Response(adminHtml(version(env)), { headers: { "content-type": "text/html;charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });

    // everything below needs login
    if (!(await authed(env, req))) return json({ error: "login" }, 401);
    if (p === "/api/admin/logout") return json({ ok: true }, 200, { "set-cookie": "cc_s=; Path=/; Max-Age=0; HttpOnly; Secure" });
    if (p === "/api/admin/match") {
      const day = url.searchParams.get("day") || "", slot = url.searchParams.get("slot") || "", area = (url.searchParams.get("area") || "").toLowerCase().trim();
      const rs = await env.DB.prepare("SELECT p.id,p.contact_id,p.user_id,p.data,p.created_at,c.status FROM profiles p LEFT JOIN contacts c ON c.id=p.contact_id ORDER BY p.id DESC LIMIT 500").all();
      const out = [];
      for (const r of rs.results) { let d; try { d = JSON.parse(r.data); } catch { continue; }
        if (area && !String(d.area || "").toLowerCase().includes(area)) continue;
        if (day) { const a = (d.avail || {})[day]; if (!a || (slot && !a.includes(slot))) continue; }
        if (r.contact_id && !r.status) continue; // the contact was deleted
        out.push({ contact_id: r.contact_id, user_id: r.user_id, status: r.status, created_at: r.created_at, p: d }); }
      const us = await env.DB.prepare("SELECT u.id,u.name,u.email,u.created_at,(SELECT data FROM profiles WHERE user_id=u.id ORDER BY id DESC LIMIT 1) pd FROM users u WHERE u.role='team' ORDER BY u.id").all();
      const teams = us.results.map(u => { let d = null; try { d = u.pd ? JSON.parse(u.pd) : null; } catch { /* none */ } return { id: u.id, name: u.name || u.email, email: u.email, complete: profileComplete(d), since: String(u.created_at || "").slice(0, 10) }; });
      const hs = await env.DB.prepare("SELECT u.id,u.name,u.email,u.created_at,(SELECT COUNT(*) FROM properties WHERE user_id=u.id) np,(SELECT MIN(date) FROM jobs WHERE host_id=u.id AND date>=? AND status!='cancelled') nx FROM users u WHERE u.role='host' ORDER BY u.id DESC LIMIT 200").bind(new Date().toISOString().slice(0, 10)).all();
      return json({ rows: out, teams, hosts: hs.results.map(h => ({ name: h.name || h.email, email: h.email, props: h.np, next: h.nx || "", since: String(h.created_at || "").slice(0, 10) })) });
    }
    if (p === "/api/admin/list") {
      const r = await env.DB.prepare("SELECT c.*, (SELECT data FROM profiles WHERE contact_id=c.id ORDER BY id DESC LIMIT 1) pd FROM contacts c ORDER BY c.id DESC LIMIT 1000").all();
      const rows = r.results.map(x => { let d = {}; try { d = JSON.parse(x.pd || "{}"); } catch (e) { /* none */ } delete x.pd; x.pf = d; x.rate1 = d.rate1 || d.rate || ""; x.rate2 = d.rate2 || ""; x.pd_lau = d.laundry || ""; x.pd_exp = d.exp || ""; x.pd_kit = d.kit || ""; x.pd_dbs = d.dbs || ""; x.pd_dbsdate = d.dbsdate || ""; x.pd_sk = Array.isArray(d.sk) ? d.sk : null; return x; });
      for (const x of rows) if (x.kind === "cleaner" && x.pf.name) x.skl = `${env.SITE_URL}/skills?c=${x.id}-${await skillSig(env, x.id)}`;
      return json({ rows, statuses: STATUSES, ver: version(env) });
    }
    if (p === "/api/admin/save" && req.method === "POST") {
      const d = await req.json(), now = new Date().toISOString();
      const f = { kind: KINDS.includes(d.kind) ? d.kind : "host", status: STATUSES.includes(d.status) ? d.status : "new", name: clip(d.name, 120), business: clip(d.business, 160), email: clip(d.email, 200), phone: clip(d.phone, 60), place: clip(d.place, 160), country: clip(d.country, 80), details: clip(d.details, 2000), source: clip(d.source, 80), currency: clip(d.currency, 3).toUpperCase(), job_value: Number(d.job_value) || 0, fee_due: Number(d.fee_due) || 0, fee_paid: Number(d.fee_paid) || 0, matched_with: clip(d.matched_with, 200), notes: clip(d.notes, 4000), follow_up: clip(d.follow_up, 10) };
      if (!f.fee_due && f.job_value > 0) f.fee_due = Math.round(f.job_value * Number(env.FEE_PCT || 10)) / 100;
      if (d.id) {
        await env.DB.prepare("UPDATE contacts SET kind=?,status=?,name=?,business=?,email=?,phone=?,place=?,country=?,details=?,source=?,matched_with=?,notes=?,follow_up=?,currency=?,job_value=?,fee_due=?,fee_paid=?,updated_at=? WHERE id=?")
          .bind(f.kind, f.status, f.name, f.business, f.email, f.phone, f.place, f.country, f.details, f.source, f.matched_with, f.notes, f.follow_up, f.currency, f.job_value, f.fee_due, f.fee_paid, now, d.id).run();
      } else {
        await env.DB.prepare("INSERT INTO contacts(kind,status,name,business,email,phone,place,country,details,source,matched_with,notes,follow_up,currency,job_value,fee_due,fee_paid,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
          .bind(f.kind, f.status, f.name, f.business, f.email, f.phone, f.place, f.country, f.details, f.source, f.matched_with, f.notes, f.follow_up, f.currency, f.job_value, f.fee_due, f.fee_paid, now, now).run();
        d.id = (await env.DB.prepare("SELECT last_insert_rowid() i").first()).i;
      }
      if (d.id && d.kit !== undefined) await env.DB.prepare("UPDATE contacts SET kit=? WHERE id=?").bind(["host", "cleaner", "unsure", "yes", "no"].includes(d.kit) ? d.kit : "", d.id).run();
      if (d.id && d.hourly !== undefined) await env.DB.prepare("UPDATE contacts SET hourly=? WHERE id=?").bind(/^\d{1,3}(\.\d{1,2})?$/.test(d.hourly) ? d.hourly : "", d.id).run();
      if (d.id && d.pub !== undefined) {
        const ck = v => (["requested", "verified"].includes(v) ? v : "");
        const ph = clip(d.photo, 300); const okPh = /^(https:\/\/|img\/)/.test(ph) ? ph : "";
        await env.DB.prepare("UPDATE contacts SET pub=?,pub_area=?,pub_exp=?,photo=?,chk_id=?,chk_ins=?,chk_ref=? WHERE id=?")
          .bind(d.pub ? 1 : 0, clip(d.pub_area, 80), clip(d.pub_exp, 400), okPh, ck(d.chk_id), ck(d.chk_ins), ck(d.chk_ref), d.id).run();
      }
      return json({ ok: true });
    }
    if (p === "/api/admin/delete" && req.method === "POST") { const d = await req.json(); await env.DB.batch([env.DB.prepare("DELETE FROM contacts WHERE id=?").bind(d.id), env.DB.prepare("DELETE FROM profiles WHERE contact_id=? AND user_id IS NULL").bind(d.id)]); return json({ ok: true }); }
    if (p === "/api/admin/ledger") { await ledgerInit(env); const r = await env.DB.prepare("SELECT * FROM ledger ORDER BY date DESC, id DESC LIMIT 500").all(); return json({ rows: r.results, statuses: LEDGER_STATUSES }); }
    if (p === "/api/admin/ledger/save" && req.method === "POST") {
      await ledgerInit(env); const d = await req.json(), st = LEDGER_STATUSES.includes(d.status) ? d.status : "Doing", now = new Date().toISOString();
      const dt = /^\d{4}-\d{2}-\d{2}$/.test(d.date || "") ? d.date : now.slice(0, 10);
      if (d.id) await env.DB.prepare("UPDATE ledger SET date=?,item=?,status=?,note=?,updated_at=? WHERE id=?").bind(dt, clip(d.item, 300), st, clip(d.note, 600), now, d.id).run();
      else await env.DB.prepare("INSERT INTO ledger(date,item,status,note,updated_at) VALUES(?,?,?,?,?)").bind(dt, clip(d.item, 300), st, clip(d.note, 600), now).run();
      return json({ ok: true });
    }
    if (p === "/api/admin/ledger/delete" && req.method === "POST") { const d = await req.json(); await env.DB.prepare("DELETE FROM ledger WHERE id=?").bind(d.id).run(); return json({ ok: true }); }
    { const r2 = await appAdmin(env, req, url); if (r2) return r2; }
    return json({ error: "not found" }, 404);
  },

  // daily nudge: anyone with a follow-up date today or earlier who isn't won/lost
  async scheduled(event, env) {
    await ensure(env);
    if (event.cron === "*/30 * * * *") { await syncAll(env); return; }
    const today = new Date().toISOString().slice(0, 10);
    const r = await env.DB.prepare("SELECT kind,name,place,follow_up FROM contacts WHERE follow_up!='' AND follow_up<=? AND status NOT IN ('won','lost') ORDER BY follow_up").bind(today).all();
    const n = new Date().toISOString().slice(0, 10) === today ? r.results : [];
    const fresh = await env.DB.prepare("SELECT COUNT(*) c FROM contacts WHERE status='new'").first();
    const inc = await env.DB.prepare("SELECT u.name,u.email,(SELECT data FROM profiles WHERE user_id=u.id ORDER BY id DESC LIMIT 1) pd FROM users u WHERE u.role='team' AND u.created_at<?").bind(new Date(Date.now() - 864e5).toISOString()).all();
    const incs = inc.results.filter(u => { let d = null; try { d = u.pd ? JSON.parse(u.pd) : null; } catch { /* none */ } return !profileComplete(d); });
    if (!n.length && !fresh.c && !incs.length) return;
    await sendMail(env, env.ADMIN_EMAIL, `Changeover Crew: ${n.length} to follow up, ${fresh.c} new${incs.length ? ", " + incs.length + " profiles unfinished" : ""}`,
      (incs.length ? "Cleaners who have not finished their app profile:\n" + incs.map(u => `- ${u.name || u.email}`).join("\n") + "\n\n" : "") + (n.length ? "Follow up today:\n" + n.map(x => `- ${x.name} (${x.kind}${x.place ? ", " + x.place : ""}) due ${x.follow_up}`).join("\n") + "\n\n" : "") + (fresh.c ? `${fresh.c} still marked New.\n\n` : "") + `Open the list: ${env.SITE_URL}/admin`);
  }
};
