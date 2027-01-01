function ctry(s) { s = String(s || "").toLowerCase().trim(); if (!s) return ""; if (/^(uk|gb|united kingdom|england|scotland|wales|britain|great britain|northern ireland)/.test(s)) return "uk"; if (/romania|românia/.test(s)) return "ro"; if (/ital/.test(s) || /sardin/.test(s)) return "it"; return s.slice(0, 30); }
/* Changeover Crew: enquiry form + small CRM (D1) + passwordless admin login (magic link by email).
   Bindings: DB (D1), MAIL (send_email, one verified destination = the owner), ASSETS (static site). */
import { EmailMessage } from "cloudflare:email";
export { Plan } from "./plan.js";
import { adminHtml } from "./admin.js";
import { ensure } from "./schema.js";
import { backup } from "./backup.js";
import { publicAreas } from "./areas.js";
import { evening, morning, noteOnce, queuedTests, round } from "./news.js";
import { docApi, docFile, docNo, MAX_DOC } from "./docs.js";
import { jobApi } from "./joblink.js";
import { practiceApi } from "./practice.js";
import { askNow, askRound, finishApi, needList, saveKit, saveAdult } from "./need.js";
import { halfTen, readyRound } from "./ready.js";
import { thursday, weekAdmin, weekApi, weekRound } from "./week.js";
import { saveTodo } from "./todo.js";
import { KEEP_SENT, saveNoted, writeTo } from "./outbox.js";
import { areaPage, sitemap } from "./areapage.js";
import { complain, tick } from "./plan.js";
import { eight, hello } from "./hello.js";
import { rtwNotes, saveCheck, saveFirm, plusDays } from "./rtw.js";
import { adminPhotos, oldPhotos } from "./photos.js";
import { quoteApi, quoteHtml, quoteOff, saveQuote } from "./quotes.js";
import { linkInfo, linkName, oldVideos, requestsPage, sendRequest, sendVideo, sharedPage, video } from "./request.js";
import { saveCover, saveIns, saveRoute, crewPaid, holdJob, setLate } from "./full.js";
import { makeInvoice, changeInvoice, sendInvoice, feeFor } from "./invoices.js";
import { handleApp, syncAll, appAdmin, profileComplete, erasePerson, mail, tellTeams, SKILLS, kitRide } from "./app.js";

export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const hex = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(b => b.toString(16).padStart(2, "0")).join(""); };
export const json = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store", ...h } });
const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/.{1,76}/g, "$&\r\n");
const encH = s => `=?UTF-8?B?${btoa(unescape(encodeURIComponent(s)))}?=`;
const STATUSES = ["new", "contacted", "matched", "won", "lost"];
const KINDS = ["host", "cleaner"];

let key; // read once per Worker copy; it never changes
export async function secret(env) {
  if (key) return key;
  await env.DB.prepare("INSERT OR IGNORE INTO settings(k,v) VALUES('secret',?)").bind(hex(32)).run();
  return key = await env.DB.prepare("SELECT v FROM settings WHERE k='secret'").first("v");
}
export async function sign(env, msg) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(await secret(env)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg)))].map(b => b.toString(16).padStart(2, "0")).join("");
}
export const same = (a, b) => { a = String(a); b = String(b); if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
const skillSig = async (env, id) => (await sign(env, "sk" + id)).slice(0, 24);
/* The admin login carries a version number. Logging out raises it, which ends that login on every phone. */
const adminVer = async env => (await env.DB.prepare("SELECT v FROM settings WHERE k='adm_sv'").first("v")) || "";
const adminSig = async (env, exp, v) => sign(env, "s" + exp + (v ? "." + v : ""));
/* When this login ends, or 0 if there isn't one. */
async function authed(env, req) {
  const m = /(?:^|; )cc_s=([^;]+)/.exec(req.headers.get("cookie") || "");
  if (!m) return 0;
  const [exp, sig] = m[1].split(".");
  return Number(exp) > Date.now() && same(sig || "", await adminSig(env, exp, await adminVer(env))) ? Number(exp) : 0;
}
/* A login lasts 30 days, and starts again each day the admin is opened (see stay). */
const STAY = 30 * 864e5;
async function adminCookie(env) { const exp = Date.now() + STAY; return `cc_s=${exp}.${await adminSig(env, exp, await adminVer(env))}; Path=/; Max-Age=${STAY / 1000}; HttpOnly; Secure; SameSite=Lax`; }
/* Opening the app keeps you signed in: once a login is more than a day old, it's swapped for a fresh one. */
export async function stay(r, exp, full, fresh) { if (r.status === 200 && exp - Date.now() < full - 864e5) r.headers.append("set-cookie", await fresh()); return r; }
export async function sendMail(env, to, subject, text, html) {
  const from = env.FROM_EMAIL, bd = "b" + hex(8);
  const raw = [`From: ${encH(env.SITE_NAME)} <${from}>`, `To: <${to}>`, `Subject: ${encH(subject)}`, `Message-ID: <${hex(12)}@${from.split("@")[1]}>`, `Date: ${new Date().toUTCString()}`, "MIME-Version: 1.0",
    ...(html ? [`Content-Type: multipart/alternative; boundary="${bd}"`, "", ...[["plain", text], ["html", html]].flatMap(([k, v]) => ["--" + bd, `Content-Type: text/${k}; charset="UTF-8"`, "Content-Transfer-Encoding: base64", "", b64(v)]), `--${bd}--`, ""]
      : ['Content-Type: text/plain; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", b64(text)])].join("\r\n");
  await env.MAIL.send(new EmailMessage(from, to, raw));
}
/* True once `key` has been used `max` times inside the window. One database call, and safe when many arrive together. */
export async function over(env, key, max, windowMs) {
  const now = Date.now();
  const r = await env.DB.batch([
    env.DB.prepare("DELETE FROM rl WHERE ts < ?").bind(now - 3600e3),
    env.DB.prepare("INSERT INTO rl(k,ts) SELECT ?,? WHERE (SELECT COUNT(*) FROM rl WHERE k=? AND ts>?) < ?").bind(key, now, key, now - windowMs, max)
  ]);
  return !r[1].meta.changes;
}
export const limited = (env, req, key, max, windowMs) => over(env, key + ":" + (req.headers.get("cf-connecting-ip") || "x"), max, windowMs);
const PAGE = { "content-type": "text/html;charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex", "referrer-policy": "same-origin" };
/* The page behind an emailed login link. It waits for a tap, because email scanners open links and would use them up. */
export function tapPage(action, t, lang = "en") {
  const w = { ro: ["Autentificare", "Apasă ca să intri.", "Intră"], it: ["Accedi", "Tocca per entrare.", "Entra"] }[lang] || ["Sign in", "One tap and you're in.", "Sign in"];
  return new Response(`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${w[0]} | Changeover Crew</title><meta name="robots" content="noindex"><meta name="theme-color" content="#10282A"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Figtree:wght@400;600;700&display=swap" rel="stylesheet"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/ui.css"><link rel="stylesheet" href="/app.css"></head><body class="app"><div id="root"><div class="login"><div class="ph"></div><div class="tx"><div class="brand">Changeover<i>.</i>Crew</div><div><h1>${w[0]}</h1></div></div><div class="cd1"><div><p class="m">${w[1]}</p><form method="post" action="${action}" style="display:block"><input type="hidden" name="t" value="${esc(t)}"><button class="b2 c w" style="min-height:62px;font-size:20px">${w[2]}</button></form></div></div></div></div></body></html>`, { headers: PAGE });
}
export const formToken = async req => { try { return String((await req.formData()).get("t") || ""); } catch { return ""; } };

// Changes with every deploy. The admin page reloads itself when it sees a new one.
const version = env => (env.VER && env.VER.id) || "dev";
export const clip = (v, n) => String(v ?? "").trim().slice(0, n);


/* ---------- saving a person ---------- */
/* Other screens and the back office write to the same people, so an edit only touches the fields that were changed,
   and only if each still holds what the screen was showing (`was`). Otherwise nothing is saved and the screen is told. */
const cut = n => v => clip(v, n), amount = v => Number(v) || 0, pick = (l, other) => v => (l.includes(v) ? v : other), check = pick(["requested", "verified"], "");
const PERSON = {
  kind: pick(KINDS, "host"), status: pick(STATUSES, "new"), name: cut(120), business: cut(160), email: cut(200), phone: cut(60), place: cut(160), country: cut(80),
  details: cut(2000), source: cut(80), matched_with: cut(200), notes: cut(4000), follow_up: cut(10), currency: v => clip(v, 3).toUpperCase(),
  job_value: amount, fee_due: amount, fee_paid: amount, kit: pick(["host", "cleaner", "unsure", "yes", "no"], ""), hourly: v => (/^\d{1,3}(\.\d{1,2})?$/.test(v) ? String(v) : ""),
  pub: v => (v ? 1 : 0), pub_area: cut(80), pub_exp: cut(400), area: v => (/^\d{1,9}$/.test(v) ? String(v) : ""), // set by hand; empty = worked out from their postcode
  photo: v => (/^(https:\/\/|img\/)/.test(clip(v, 300)) ? clip(v, 300) : ""), chk_id: check, chk_ins: check, chk_ref: check
};
const blank = k => (["job_value", "fee_due", "fee_paid", "pub"].includes(k) ? 0 : "");
async function savePerson(env, d) {
  const now = new Date().toISOString(), was = d.was || {}, keys = Object.keys(PERSON).filter(k => !d.id || d[k] !== undefined), v = keys.map(k => PERSON[k](d[k]));
  const row = id => env.DB.prepare(`SELECT id,${Object.keys(PERSON)},updated_at FROM contacts WHERE id=?`).bind(id).first();
  let id = Number(d.id) || 0;
  if (d.id) {
    if (!keys.length) return json({ error: "Nothing to save" }, 400);
    const seen = keys.filter(k => was[k] !== undefined), old = k => (blank(k) === 0 ? amount(was[k]) : String(was[k] ?? ""));
    const same = seen.map(k => ` AND COALESCE(${k},${blank(k) === 0 ? 0 : "''"}) IN (?,?)`).join(""); // already the new value is fine too: a save sent twice
    const r = await env.DB.prepare(`UPDATE contacts SET ${keys.map(k => k + "=?")},updated_at=? WHERE id=?${same}`).bind(...v, now, id, ...seen.flatMap(k => [old(k), PERSON[k](d[k])])).run();
    if (!r.meta.changes) {
      const c = await row(id); if (!c) return json({ error: "gone" }, 404);
      return json({ error: "changed", fields: seen.filter(k => ![old(k), PERSON[k](d[k])].includes(c[k] ?? blank(k))), row: c }, 409);
    }
  } else id = (await env.DB.prepare(`INSERT INTO contacts(${keys},created_at,updated_at) VALUES(${keys.map(() => "?")},?,?)`).bind(...v, now, now).run()).meta.last_row_id;
  if (d.job_value !== undefined || d.fee_due !== undefined) await env.DB.prepare("UPDATE contacts SET fee_due=ROUND(job_value*?)/100 WHERE id=? AND COALESCE(fee_due,0)=0 AND job_value>0").bind(Number(env.FEE_PCT || 10), id).run();
  return json({ ok: true, row: await row(id) });
}
/* Who someone is, in Adrian's words, so he can tell people apart. Kept on the contact, which the person never sees in their app. */
const ABOUT = { who: 600, team: 80, exp: 200, travel: 200, likes: 300, bday: 20 };
async function saveAbout(env, d) {
  const a = {}; for (const k in ABOUT) { const v = clip(d[k], ABOUT[k]); if (v) a[k] = v; }
  const r = await env.DB.prepare("UPDATE contacts SET about=?,updated_at=? WHERE id=? RETURNING id").bind(Object.keys(a).length ? JSON.stringify(a) : "", new Date().toISOString(), Number(d.id) || 0).first();
  return r ? json({ ok: true }) : json({ error: "This person has been deleted." }, 404);
}
const LEDGER_STATUSES = ["Doing", "Waiting on Ade", "Parked (cost)", "Parked (later)", "Done", "Said no"];
/* A first name we can safely put in an email: letters only, so nobody can use a form to send a link in our name. */
/* What a cleaner gets straight after the join form: [subject, text]. */
const welcome = (n, lang) => (lang === "ro"
  ? ["Am primit datele tale, Changeover Crew", `Bună${n === "there" ? "" : " " + n},\n\nÎți mulțumim că te-ai înscris la Changeover Crew. Am primit datele tale.\n\nAdrian te va contacta pe WhatsApp sau prin telefon în cel mult 48 de ore. Ce urmează: o scurtă discuție la telefon, două referințe și o curățenie de probă plătită. Suntem la început, așa că nu putem promite câte lucrări vor fi.\n\nDacă se schimbă ceva, răspunde la acest email.\n\nChangeover Crew\nhello@changeovercrew.co.uk`]
  : ["We have your details, Changeover Crew", `Hi ${n},\n\nThanks for applying to Changeover Crew. We have your details.\n\nAdrian will be in touch by WhatsApp or phone within 48 hours. Next steps: a quick call, two references, and one paid trial clean. We can't promise any amount of work yet, as we're just starting.\n\nIf anything changes, reply to this email.\n\nChangeover Crew\nhello@changeovercrew.co.uk`]);
export const firstName = n => (String(n).trim().split(/\s+/)[0].match(/^[\p{L}'’-]{1,30}$/u) || ["there"])[0];
const MAX_BODY = 200000;
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' https: data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
/* public/_headers only covers files, so pages and answers made here get the same protection. */
function guard(r) {
  r = new Response(r.body, r); const h = r.headers;
  h.set("x-content-type-options", "nosniff"); h.set("x-frame-options", "DENY"); h.set("content-security-policy", CSP); if (!h.has("referrer-policy")) h.set("referrer-policy", "strict-origin-when-cross-origin");
  return r;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    if (p === "/join-ro") return new Response(null, { status: 302, headers: { location: "/join?lang=ro", "x-robots-tag": "noindex" } }); // printed and posted, so keep it working
    if (!(p.startsWith("/api/") || p.startsWith("/admin") || p.startsWith("/app/") || p.startsWith("/areas/") || p.startsWith("/q/") || p.startsWith("/s/") || p === "/sitemap.xml")) return env.ASSETS.fetch(req);
    try { return guard(await route(req, env, url, p)); }
    catch (e) { console.error("Failed:", req.method, p, e && (e.stack || e.message)); return guard(json({ error: "Something went wrong. Please try again." }, 500)); }
    finally { await saveNoted(env); }
  },

  // daily nudge: anyone with a follow-up date today or earlier who isn't won/lost
  async scheduled(event, env) { await ensure(env); try { await timed(event, env); } finally { await saveNoted(env); } }
};
async function timed(event, env) {
    if (event.cron === "*/30 * * * *") {
      await queuedTests(env); await noteOnce(env);
      if (eight(event.scheduledTime || Date.now())) { await hello(env, event.scheduledTime || Date.now()); return; } // the calendars wait for the next visit
      if (!evening(event.scheduledTime || Date.now())) { if (morning(event.scheduledTime || Date.now())) await askRound(env, event.scheduledTime || Date.now()); if (halfTen(event.scheduledTime || Date.now()) && await readyRound(env, event.scheduledTime || Date.now())) return; if (thursday(event.scheduledTime || Date.now()) && await weekRound(env, event.scheduledTime || Date.now())) return; await syncAll(env); return; } // a visit that sends the weekly question leaves the calendars for the next one
      await round(env); await nag(env); return;
    }
    await nag(env);
    try { await oldPhotos(env); } catch (e) { console.error("Old photos not deleted:", e && e.message); }
    try { await oldVideos(env); } catch (e) { console.error("Old videos not deleted:", e && e.message); }
    let saved = true; try { await backup(env); } catch (e) { saved = false; console.error("Backup failed:", e && e.message); }
    try { await env.DB.batch([env.DB.prepare("DELETE FROM outbox WHERE at<?").bind(new Date(Date.now() - KEEP_SENT * 864e5).toISOString()), env.DB.prepare("DELETE FROM weeks WHERE week<?").bind(new Date(Date.now() - KEEP_SENT * 864e5).toISOString().slice(0, 10))]); } catch (e) { console.error("Sent list not tidied:", e && e.name); }
    if (!saved) await sendMail(env, env.ADMIN_EMAIL, "Changeover Crew: backup didn't save", "Today's backup did NOT save. Please tell Claude.");
}

/* A reminder that fails must never stop the backup or the messages. */
const nag = async env => { try { await complain(env); } catch (e) { console.error("Reminder not sent:", e && e.message); } };

const READS = ["/api/admin/photos", "/api/admin/match", "/api/admin/list", "/api/admin/ledger", "/api/admin/app", "/api/admin/app/cleans", "/api/admin/app/crew", "/api/admin/app/story", "/api/admin/app/sent", "/api/admin/app/msgs", "/api/admin/doc", "/api/admin/video", "/api/admin/requestlink", "/admin/requests"];
async function route(req, env, url, p) {
    await ensure(env);
    if (req.method !== "GET" && req.method !== "HEAD") {
      const from = req.headers.get("origin");
      if (from && from !== url.origin) return json({ error: "not allowed" }, 403);
      if (p.startsWith("/api/request/video/")) return req.method === "POST" ? sendVideo(env, req, url) : json({ error: "not found" }, 404); // streamed, so it is never held in memory
      const long = () => json({ error: "That is too long to send." }, 413);
      const max = p === "/api/doc" || p === "/api/app/team/doc" ? MAX_DOC : MAX_BODY; // only a certificate can be bigger
      if (Number(req.headers.get("content-length") || 0) > max) return long();
      const body = await req.arrayBuffer(); if (body.byteLength > max) return long();
      req = new Request(req.url, { method: req.method, headers: req.headers, body });
    }

    if (p.startsWith("/q/")) return new Response(quoteHtml(version(env)), { headers: { "content-type": "text/html;charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow", "referrer-policy": "no-referrer" } });
    if (p.startsWith("/s/")) return sharedPage(env, req, p);
    if (p === "/api/request" && req.method === "POST") return sendRequest(env, req, !!await authed(env, req));
    if (p === "/api/request/name" && req.method === "GET") return await limited(env, req, "rname", 60, 600e3) ? json({ error: "Too many tries." }, 429) : linkName(env, url);
    { const qr = await quoteApi(env, req, url, p); if (qr) return qr; }
    const ar = await handleApp(env, req, url); if (ar) return ar;

    // public enquiry (host or cleaning team)
    if (p === "/api/teams" && req.method === "GET") {
      if (await limited(env, req, "teams", 60, 600e3)) return json({ error: "Too many requests." }, 429);
      const r = await env.DB.prepare("SELECT id,name,pub_area,pub_exp,photo,chk_id,chk_ins,chk_ref FROM contacts WHERE kind='cleaner' AND status='won' AND pub=1 AND rtw='yes' AND (rtw_until='' OR rtw_until>=?) ORDER BY id LIMIT 60").bind(plusDays(0)).all();
      return json({ ok: true, teams: r.results.map(t => ({ id: t.id, first: String(t.name || "").trim().split(/\s+/)[0], area: t.pub_area || "", exp: t.pub_exp || "", photo: t.photo || "", id_chk: t.chk_id || "", ins: t.chk_ins || "", ref: t.chk_ref || "" })) });
    }
    if (p.startsWith("/areas/")) return areaPage(env, url, p);
    if (p === "/sitemap.xml") return sitemap(env, req);
    if (p === "/api/areas" && req.method === "GET") return publicAreas(env);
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
      if (!d.over18) return json({ error: "Please tick to say you’re 18 or over. We can only give work to adults." }, 400);
      if (!d.consent) return json({ error: "Please tick the box so we can store your details." }, 400);
      const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"], SL = ["morning", "afternoon", "evening"];
      const av = {}; for (const k of DAYS) { const a = Array.isArray(d.avail && d.avail[k]) ? d.avail[k].filter(s => SL.includes(s)) : []; if (a.length) av[k] = a; }
      const pick = (v, list) => (list.includes(v) ? v : "");
      const pr = { adult: "yes", name, phone, email, area, country: clip(d.country, 40), langs: clip(d.langs, 120), avail: av, cant: clip(d.cant, 300), extra: pick(d.extra, ["0-5", "5-10", "10-20", "20+"]), load: pick(d.load, ["quiet", "some", "busy", "full"]), rate: clip(d.rate, 80), dbs: pick(d.dbs, ["yes", "no", "applying"]), dbsdate: clip(d.dbsdate, 10), sk: (Array.isArray(d.sk) ? d.sk : []).filter(k => SKILLS.includes(k)), laundry: pick(d.laundry, ["yes", "no"]), ins: pick(d.ins, ["yes", "no", "soon"]), pid: pick(d.pid, ["yes", "no"]), exp: pick(d.exp, ["none", "<1", "1-3", "3+"]), expnote: clip(d.expnote, 400), weekly: pick(d.weekly, ["0", "1-5", "5-10", "10+"]), rate1: clip(d.rate1, 40), rate2: clip(d.rate2, 40), hourly: clip(d.hourly, 20), r1n: clip(d.r1n, 80), r1p: clip(d.r1p, 40), r2n: clip(d.r2n, 80), r2p: clip(d.r2p, 40), refby: refby, ...kitRide(d) };
      // Specialist work they've done before. "none" only counts on its own.
      const spec = ["ovens", "carpets", "mould", "hoarding", "builders"].filter(k => Array.isArray(d.spec) && d.spec.includes(k));
      if (spec.length || (Array.isArray(d.spec) && d.spec.includes("none"))) pr.spec = spec.length ? spec : ["none"];
      const dayTxt = Object.keys(av).map(k => k[0].toUpperCase() + k.slice(1) + " " + av[k].map(s => s[0]).join("/").toUpperCase()).join(", ") || "no days given";
      const syn = [name.split(" ")[0], area, pr.ride && pr.ride !== "own" ? { lift: "gets a lift", bus: "by bus", foot: "walks or cycles" }[pr.ride] : pr.drives === "yes" ? "drives" : pr.drives === "no" ? "no car" : "", dayTxt + " (M/A/E)", pr.extra ? "wants " + pr.extra + " h/wk" : "", pr.load ? "workload: " + pr.load : "", pr.weekly ? "changeovers/wk " + pr.weekly : "", pr.rate1 || pr.rate2 ? "1 bed " + (pr.rate1 || "?") + " / 2 bed " + (pr.rate2 || "?") : (pr.rate ? "rate: " + pr.rate : ""), pr.hourly ? pr.hourly + " an hour" : "", (pr.r1n && pr.r1p ? 1 : 0) + (pr.r2n && pr.r2p ? 1 : 0) + " refs", pr.laundry === "yes" ? "does laundry" : "", pr.dbs === "yes" ? "DBS" : pr.dbs === "applying" ? "DBS applying" : "", pr.kits && pr.kits.length ? "kit: " + pr.kits.join(", ") : pr.kit === "yes" ? "own kit" : pr.kit === "no" ? "no kit" : "", pr.sk && pr.sk.length ? pr.sk.length + "/11 Airbnb skills" : "", refby ? "referred by " + refby : "", pr.ins === "yes" ? "says insured" : pr.ins === "soon" ? "insurance soon" : "no insurance yet", pr.pid === "yes" ? "ID ready" : "", pr.exp ? "exp " + pr.exp : ""].filter(Boolean).join(" · ");
      if (d.lang === "ro") pr.lang = "ro"; // the form was in Romanian, so what we send them is too
      const now = new Date().toISOString();
      const r = await env.DB.prepare("INSERT INTO contacts(kind,name,email,phone,place,country,details,source,created_at,updated_at,kit) VALUES('cleaner',?,?,?,?,?,?,?,?,?,?)").bind(name, email, phone, area, pr.country, clip(syn + (pr.cant ? " · can't: " + pr.cant : "") + (pr.expnote ? " · " + pr.expnote : ""), 2000), "join form", now, now, pr.kit).run();
      const cid = r.meta.last_row_id;
      await env.DB.prepare("INSERT INTO profiles(contact_id,data,created_at) VALUES(?,?,?)").bind(cid, JSON.stringify(pr), now).run();
      if (email) { const w = welcome(firstName(name), pr.lang); try { await mail(env, email, w[0], w[1]); } catch (e) { /* the form still worked */ } }
      try { await sendMail(env, env.ADMIN_EMAIL, "New cleaner profile: " + name + " (" + area + ")", syn + "\n\nPhone: " + phone + "\nEmail: " + email + "\n\nSee them: " + env.SITE_URL + "/admin#crew"); } catch (e) { /* saved anyway */ }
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
      const now = new Date().toISOString(), hall = kind === "host" && d.site === "hall", what = hall ? "hall or office" : kind === "host" && d.site === "builders" ? "after-builders clean" : kind === "host" && d.site === "home" ? "home cleaning" : kind; // from /halls: they want one invoice. Adrian can change it on the person
      const r = await env.DB.prepare("INSERT INTO contacts(kind,name,business,email,phone,place,country,details,source,created_at,updated_at,kit,route) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(kind, c.name, c.business, c.email, c.phone, c.place, c.country, c.details, c.source, now, now, ["host", "cleaner", "unsure"].includes(d.kit) ? d.kit : "", hall ? "full" : "").run();
      if (c.email && kind === "host") await env.DB.prepare("INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind("asked:" + c.email.toLowerCase(), now).run(); // their app says we have it
      try {
        await sendMail(env, env.ADMIN_EMAIL, `New ${what} enquiry: ${c.name}${c.place ? " (" + c.place + ")" : ""}`,
          `New ${what} enquiry #${r.meta.last_row_id}\n\nName: ${c.name}\nBusiness: ${c.business}\nEmail: ${c.email}\nPhone: ${c.phone}\nWhere: ${c.place} ${c.country}\nHow they found us: ${c.source}\n\n${c.details}\n\nOpen the list: ${env.SITE_URL}/admin`);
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

    if (p === "/api/finish" && (req.method === "GET" || req.method === "POST")) return finishApi(env, req, url);
    if (p === "/api/doc" && req.method === "POST") return docApi(env, req, url);
    if (p === "/api/practice" && req.method === "GET") return practiceApi(env, url);
    if (p === "/api/job" && (req.method === "GET" || req.method === "POST")) return jobApi(env, req, url);
    if (p === "/api/week" && (req.method === "GET" || req.method === "POST")) return weekApi(env, req, url);

    // admin login by emailed link
    if (p === "/api/admin/login" && req.method === "POST") {
      if (await limited(env, req, "alogin", 5, 600e3)) return json({ error: "Too many tries. Wait a few minutes." }, 429);
      const n = hex(12); let d = {}; try { d = await req.json(); } catch {}
      if (String(d.email || "").trim().toLowerCase() === env.ADMIN_EMAIL.toLowerCase()) {
        const t = hex(24), code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e8).padStart(8, "0");
        await env.DB.batch([env.DB.prepare("DELETE FROM tokens WHERE exp < ?").bind(Date.now()), env.DB.prepare("INSERT INTO tokens(t,exp,code,n) VALUES(?,?,?,?)").bind(t, Date.now() + 15 * 60e3, code, n)]);
        try { await sendMail(env, env.ADMIN_EMAIL, "Your Changeover Crew login link", `Your code: ${code.slice(0, 4)} ${code.slice(4)}\n\nType it where you asked for it. Or tap this instead:\n${env.SITE_URL}/admin/verify?t=${t}\n\nThe code and link run out in 15 minutes. Your login doesn't. Once you're in, you stay in, as long as you open the admin once a month.`); } catch (e) { return json({ error: "Could not send the email yet. Check Email Routing is set up." }, 500); }
      }
      return json({ ok: true }, 200, { "set-cookie": `cc_n=${n}; Path=/api/admin; Max-Age=900; HttpOnly; Secure; SameSite=Strict` });
    }
    /* The code from the same email signs in the browser or app that asked for it, wherever the link would open. Three tries per email. */
    if (p === "/api/admin/code" && req.method === "POST") {
      if (await limited(env, req, "acoden", 15, 600e3)) return json({ error: "Too many tries. Please wait a few minutes." }, 429);
      let d = {}; try { d = await req.json(); } catch {}
      const n = (/(?:^|; )cc_n=(\w{24})/.exec(req.headers.get("cookie") || "") || [])[1] || "", code = String(d.code || "").replace(/\D/g, "");
      const row = n && await env.DB.prepare("UPDATE tokens SET tries=tries+1 WHERE n=? AND exp>? AND tries<3 RETURNING t,code").bind(n, Date.now()).first();
      if (!row || await over(env, "acodeall", 20, 3600e3)) return json({ error: "That code has run out. Ask for a new one." }, 400);
      if (code.length !== 8 || !same(row.code || "", code)) return json({ error: "That code isn't right. Check the newest email." }, 400);
      const used = await env.DB.prepare("DELETE FROM tokens WHERE t=? RETURNING t").bind(row.t).first();
      return used ? json({ ok: true }, 200, { "set-cookie": await adminCookie(env) }) : json({ error: "That code has run out. Ask for a new one." }, 400);
    }
    if (p === "/admin/verify") {
      // Already signed in here? Then an old email link just opens the admin. A dead one goes to the sign-in page, which says why.
      const go = to => new Response(null, { status: 303, headers: { location: to, "cache-control": "no-store" } });
      if (await authed(env, req)) return go("/admin");
      if (req.method !== "POST") { const t = clip(url.searchParams.get("t"), 80); return await env.DB.prepare("SELECT 1 FROM tokens WHERE t=? AND exp>?").bind(t, Date.now()).first() ? tapPage("/admin/verify", t) : go("/admin#old"); }
      const row = await env.DB.prepare("DELETE FROM tokens WHERE t=? AND exp>? RETURNING t").bind(await formToken(req), Date.now()).first();
      if (!row) return go("/admin#old");
      const r = go("/admin"); r.headers.set("set-cookie", await adminCookie(env)); return r;
    }
    if (p === "/admin" || p === "/admin/match" || p === "/admin/crew") return new Response(adminHtml(version(env)), { headers: { "content-type": "text/html;charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });

    // everything below needs login
    const until = await authed(env, req);
    if (!until) return json({ error: "login" }, 401);
    if (req.method !== "POST" && !READS.includes(p)) return json({ error: "not found" }, 404);
    if (p === "/api/admin/logout") { await env.DB.prepare("INSERT INTO settings(k,v) VALUES('adm_sv',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(hex(8)).run(); return json({ ok: true }, 200, { "set-cookie": "cc_s=; Path=/; Max-Age=0; HttpOnly; Secure" }); }
    if (p === "/admin/requests") return requestsPage(env, url);
    if (p === "/api/admin/video") return video(env, req, url);
    if (p === "/api/admin/requestlink") return linkInfo(env, url);
    if (p === "/api/admin/match") {
      const day = url.searchParams.get("day") || "", slot = url.searchParams.get("slot") || "", area = (url.searchParams.get("area") || "").toLowerCase().trim();
      const rs = await env.DB.prepare("SELECT p.id,p.contact_id,p.user_id,p.data,p.created_at,c.status FROM profiles p LEFT JOIN contacts c ON c.id=p.contact_id ORDER BY p.id DESC LIMIT 500").all();
      const out = [];
      for (const r of rs.results) { let d; try { d = JSON.parse(r.data); } catch { continue; }
        if (area && !String(d.area || "").toLowerCase().includes(area)) continue;
        if (day) { const a = (d.avail || {})[day]; if (!a || (slot && !a.includes(slot))) continue; }
        if (r.contact_id && !r.status) continue; // the contact was deleted
        out.push({ contact_id: r.contact_id, user_id: r.user_id, status: r.status, created_at: r.created_at, p: d }); }
      const us = await env.DB.prepare("SELECT u.id,u.name,u.email,u.created_at,(SELECT data FROM profiles WHERE user_id=u.id ORDER BY id DESC LIMIT 1) pd FROM users u WHERE u.role='team' AND u.off=0 ORDER BY u.id").all();
      const teams = us.results.map(u => { let d = null; try { d = u.pd ? JSON.parse(u.pd) : null; } catch { /* none */ } return { id: u.id, name: u.name || u.email, email: u.email, complete: profileComplete(d), since: String(u.created_at || "").slice(0, 10) }; });
      const hs = await env.DB.prepare("SELECT u.id,u.name,u.email,u.created_at,(SELECT COUNT(*) FROM properties WHERE user_id=u.id AND gone=0) np,(SELECT MIN(date) FROM jobs WHERE host_id=u.id AND date>=? AND status!='cancelled') nx FROM users u WHERE u.role='host' AND u.off=0 ORDER BY u.id DESC LIMIT 200").bind(new Date().toISOString().slice(0, 10)).all();
      return json({ rows: out, teams, hosts: hs.results.map(h => ({ name: h.name || h.email, email: h.email, props: h.np, next: h.nx || "", since: String(h.created_at || "").slice(0, 10) })) });
    }
    if (p === "/api/admin/list") {
      const r = await env.DB.prepare("SELECT c.*, (SELECT data FROM profiles WHERE contact_id=c.id ORDER BY id DESC LIMIT 1) pd FROM contacts c ORDER BY c.id DESC LIMIT 1000").all();
      const rows = r.results.map(x => { let d = {}; try { d = JSON.parse(x.pd || "{}"); } catch (e) { /* none */ } delete x.pd; x.pf = d; x.rate1 = d.rate1 || d.rate || ""; x.rate2 = d.rate2 || ""; x.pd_lau = d.laundry || ""; x.pd_exp = d.exp || ""; x.pd_kit = d.kit || ""; x.pd_dbs = d.dbs || ""; x.pd_dbsdate = d.dbsdate || ""; x.pd_sk = Array.isArray(d.sk) ? d.sk : null; return x; });
      const nd = await needList(env); for (const x of rows) if (nd[x.id]) x.nd = nd[x.id];
      for (const x of rows) if (x.kind === "cleaner" && x.pf.name) x.skl = `${env.SITE_URL}/skills?c=${x.id}-${await skillSig(env, x.id)}`;
      return json({ rows, statuses: STATUSES, ver: version(env) });
    }
    if (p === "/api/admin/todo" && req.method === "POST") return saveTodo(env, await req.json());
    if (p === "/api/admin/kit" && req.method === "POST") return saveKit(env, await req.json());
    if (p === "/api/admin/about" && req.method === "POST") return saveAbout(env, await req.json());
    if (p === "/api/admin/adult" && req.method === "POST") return saveAdult(env, await req.json());
    if (p === "/api/admin/write" && req.method === "POST") return writeTo(env, await req.json());
    if (p === "/api/admin/ask" && req.method === "POST") return askNow(env, await req.json());
    if (p === "/api/admin/doc" && req.method === "GET") return docFile(env, url);
    if (p === "/api/admin/docno" && req.method === "POST") return docNo(env, await req.json());
    if (p === "/api/admin/week" && req.method === "POST") return weekAdmin(env, await req.json());
    if (p === "/api/admin/rtw" && req.method === "POST") return saveCheck(env, await req.json());
    if (p === "/api/admin/firm" && req.method === "POST") return saveFirm(env, await req.json());
    if (p === "/api/admin/photos" && req.method === "GET") return adminPhotos(env, url);
    if (p === "/api/admin/route" && req.method === "POST") return saveRoute(env, await req.json());
    if (p === "/api/admin/cover" && req.method === "POST") return saveCover(env, await req.json());
    if (p === "/api/admin/ins" && req.method === "POST") return saveIns(env, await req.json());
    if (p === "/api/admin/crewpaid" && req.method === "POST") return crewPaid(env, await req.json());
    if (p === "/api/admin/late" && req.method === "POST") return setLate(env, await req.json(), tellTeams);
    if (p === "/api/admin/tick" && req.method === "POST") return tick(env, await req.json());
    if (p === "/api/admin/hold" && req.method === "POST") return holdJob(env, await req.json());
    if (p === "/api/admin/quote" && req.method === "POST") return saveQuote(env, await req.json(), feeFor);
    if (p === "/api/admin/quote/off" && req.method === "POST") return quoteOff(env, await req.json());
    if (p === "/api/admin/invoice" && req.method === "POST") return makeInvoice(env, await req.json());
    if (p === "/api/admin/invoice/send" && req.method === "POST") return sendInvoice(env, await req.json());
    if (p === "/api/admin/invoice/set" && req.method === "POST") return changeInvoice(env, await req.json());
    if (p === "/api/admin/save" && req.method === "POST") return savePerson(env, await req.json());
    if (p === "/api/admin/delete") { await erasePerson(env, Number((await req.json()).id) || 0); return json({ ok: true }); }
    if (p === "/api/admin/ledger") { const r = await env.DB.prepare("SELECT * FROM ledger ORDER BY date DESC, id DESC LIMIT 500").all(); return json({ rows: r.results, statuses: LEDGER_STATUSES }); }
    if (p === "/api/admin/ledger/save" && req.method === "POST") {
      const d = await req.json(), st = LEDGER_STATUSES.includes(d.status) ? d.status : "Doing", now = new Date().toISOString();
      const dt = /^\d{4}-\d{2}-\d{2}$/.test(d.date || "") ? d.date : now.slice(0, 10);
      if (d.id) await env.DB.prepare("UPDATE ledger SET date=?,item=?,status=?,note=?,updated_at=? WHERE id=?").bind(dt, clip(d.item, 300), st, clip(d.note, 600), now, d.id).run();
      else await env.DB.prepare("INSERT INTO ledger(date,item,status,note,updated_at) VALUES(?,?,?,?,?)").bind(dt, clip(d.item, 300), st, clip(d.note, 600), now).run();
      return json({ ok: true });
    }
    if (p === "/api/admin/ledger/delete" && req.method === "POST") { const d = await req.json(); await env.DB.prepare("DELETE FROM ledger WHERE id=?").bind(d.id).run(); return json({ ok: true }); }
    { const r2 = await appAdmin(env, req, url); if (r2) return p === "/api/admin/app" ? stay(r2, until, STAY, () => adminCookie(env)) : r2; }
    return json({ error: "not found" }, 404);
}
