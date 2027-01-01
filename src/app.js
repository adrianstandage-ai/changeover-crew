/* Changeover Crew app: hosts + cleaning teams. Properties, jobs, iCal sync, team days off.
   Auth: emailed link per user, cookie cc_u = uid.exp.sig. Emails to non-admin people need RESEND_API_KEY (else only the owner gets email). */
import { dropVideos } from "./request.js";
import { planFor } from "./plan.js";
import { findCleans } from "./find.js";
import { notifyUser, notifyUsers, pushRoutes } from "./push.js";
import { newsAdmin, tell, tellAbout, told } from "./news.js";
import { crewMe, crewTalk, crewReply, crewMsg, crewAdminData, crewPost, crewPrice } from "./crew.js";
import { noted, sentCount, sentList } from "./outbox.js";
import { listTodos } from "./todo.js";
import { areaAdmin } from "./areas.js";
import { canWork, grown, checksOf, NEED } from "./rtw.js";
import { listQuotes, TERMS } from "./quotes.js";
import { listInvoices, shapeAll, strandedJobs, hostInvoices, hostSaysPaid } from "./invoices.js";
import { FIX_ROUTE, JOB_ROUTE, ROUTE, agreed, cleanerTerms, customerTerms, big, coverOf, coverQuery, coverRow, gapsFor, isOn, OWED } from "./full.js";
import { jobLink } from "./joblink.js";
import { docApi, dropDocs } from "./docs.js";
import { photoApi, FIRST, SHOTS } from "./photos.js";
import { dayChanged, monday, weekApp, weeksOf } from "./week.js";
import { json, hex, sign, same, clip, sendMail, limited, over, tapPage, formToken, stay } from "./worker.js";

const LANGS = ["en", "ro", "it"];
const today = () => new Date().toISOString().slice(0, 10);
const ahead = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const london = (t = Date.now()) => new Date(t).toLocaleDateString("en-CA", { timeZone: "Europe/London" });
/* When a London day starts, as the database writes times. In summer that is 11pm UTC the night before. */
export const dayStart = d => { const t = Date.parse(d + "T00:00:00Z"); return new Date(t - (london(t - 36e5) === d ? 36e5 : 0)).toISOString(); };
/* What came in this month and since 6 April, added up in the database so a long history can't leave anything out. Pounds only. */
export const cameIn = (D, day = london(), each = false) => {
  const y = Number(day.slice(0, 4)) - (day.slice(5) < "04-06" ? 1 : 0), m = dayStart(day.slice(0, 8) + "01"), t = dayStart(y + "-04-06"), sum = "ROUND(COALESCE(SUM(CASE WHEN m.at>=? THEN m.amount END),0),2)";
  return D.prepare(`SELECT ${each ? "m.contact_id id, " : ""}${sum} month, ${sum} year FROM money m LEFT JOIN contacts c ON c.id=m.contact_id WHERE m.kind='paid' AND m.at>=? AND COALESCE(c.currency,'') IN ('','GBP')${each ? " GROUP BY m.contact_id" : ""}`).bind(m, t, m < t ? m : t);
};
const isDate = s => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s || "")) return false; const d = new Date(s + "T00:00:00Z"); return !isNaN(d) && d.toISOString().slice(0, 10) === s; };
const clock = s => (/^([01]\d|2[0-3]):[0-5]\d$/.test(s || "") ? s : "");
const num = v => (Number.isSafeInteger(Number(v)) && typeof v !== "object" ? Number(v) : 0);
const HOUR = 3600e3, MAX_PROPS = 50;

/* Sends one email and says whether it was accepted.
   Ade's own emails always go through Cloudflare (free, his address is verified there), so his alerts and logins never depend on Resend.
   Everyone else needs the RESEND_API_KEY secret. Without it Cloudflare is tried, which only reaches other people on Workers Paid. */
/* like: send it the way a customer's goes, even to Ade. kind and unlisted: see src/outbox.js. */
export async function mail(env, to, subject, text, { like, kind, unlisted, html } = {}) {
  const ok = await post(env, to, subject, text, like, html);
  if (!unlisted && String(to).toLowerCase() !== String(env.ADMIN_EMAIL).toLowerCase()) noted(to, subject, ok, kind);
  return ok;
}
async function post(env, to, subject, text, like, html) {
  const viaResend = env.RESEND_API_KEY && (like || String(to).toLowerCase() !== String(env.ADMIN_EMAIL).toLowerCase());
  try {
    if (!viaResend) { await sendMail(env, to, subject, text); return true; }
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: "Bearer " + env.RESEND_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ from: `${env.SITE_NAME} <${env.FROM_EMAIL}>`, to: [to], subject, text, ...(html && { html }) }) });
    if (r.ok) return true;
    const why = await r.json().catch(() => ({}));
    console.error("Email not sent by Resend:", r.status, why.name || ""); // no addresses in the logs
  } catch (e) { console.error("Email not sent:", (e && (e.code || e.name)) || "unknown"); }
  return false;
}

export const SKILLS = ["bed", "linen", "restock", "turn", "photos", "dmg", "keys", "tub", "deep", "fin", "out"];
/* What they've got and how they get there. The old yes or no is worked out from these, so answers from before still count and nothing else has to change. */
export const KITS = ["mop", "cloths", "gloves", "prods", "hoover"], RIDES = ["own", "lift", "bus", "foot"];
/* A home customer has no guests and no booking calendar. They came through the home cleaning page, or signed in at /app#home. */
export function isHome(id) { return `(EXISTS(SELECT 1 FROM settings WHERE k='home:'||${id}) OR EXISTS(SELECT 1 FROM users hu JOIN contacts hc ON lower(trim(hc.email))=hu.email WHERE hu.id=${id} AND hc.kind='host' AND hc.source='Home cleaning page'))`; }
export function kitRide(d) {
  const all = Array.isArray(d.kits) ? d.kits : [], kits = KITS.filter(k => all.includes(k)), ride = RIDES.includes(d.ride) ? d.ride : "", yn = v => (["yes", "no"].includes(v) ? v : "");
  return { ...(kits.length || all.includes("none") ? { kits } : {}), ...(ride && { ride }), kit: kits.length ? "yes" : all.includes("none") ? "no" : yn(d.kit), drives: ride ? (ride === "own" ? "yes" : "no") : yn(d.drives) };
}
export function cleanProfile(d) {
  const c = (s, n) => String(s == null ? "" : s).trim().slice(0, n), pick = (v, l) => (l.includes(v) ? v : "");
  const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"], SL = ["morning", "afternoon", "evening"], av = {};
  for (const k of DAYS) { const x = Array.isArray(d.avail && d.avail[k]) ? d.avail[k].filter(s => SL.includes(s)) : []; if (x.length) av[k] = x; }
  return { name: c(d.name, 120), phone: c(d.phone, 40), email: c(d.email, 200), area: c(d.area, 80), country: c(d.country, 40), langs: c(d.langs, 120), avail: av, cant: c(d.cant, 300), extra: pick(d.extra, ["0-5", "5-10", "10-20", "20+"]), load: pick(d.load, ["quiet", "some", "busy", "full"]), rate: c(d.rate, 80), dbs: pick(d.dbs, ["yes", "no", "applying"]), dbsdate: c(d.dbsdate, 10), sk: (Array.isArray(d.sk) ? d.sk : []).filter(k => SKILLS.includes(k)), laundry: pick(d.laundry, ["yes", "no"]), ins: pick(d.ins, ["yes", "no", "soon"]), pid: pick(d.pid, ["yes", "no"]), exp: pick(d.exp, ["none", "<1", "1-3", "3+"]), expnote: c(d.expnote, 400), weekly: pick(d.weekly, ["0", "1-5", "5-10", "10+"]), rate1: c(d.rate1, 40), rate2: c(d.rate2, 40), hourly: c(d.hourly, 20), r1n: c(d.r1n, 80), r1p: c(d.r1p, 40), r2n: c(d.r2n, 80), r2p: c(d.r2p, 40), ...kitRide(d) };
}
/* Only overwrite answers that were actually sent, so saving one screen never wipes the rest. */
function mergeProfile(old, d) { const n = cleanProfile(d), out = { ...(old || {}) }; for (const k in n) if (k in d || !(k in out) || (k === "kit" && n.kits) || (k === "drives" && n.ride)) out[k] = n[k]; return out; }
export function profileComplete(d) { return !!(d && d.name && d.phone && d.area && d.avail && Object.keys(d.avail).length && d.extra && d.load && (d.rate || d.rate1 || d.rate2 || d.hourly) && d.ins && d.drives); }
const notifyAdmin = (env, s, t) => mail(env, env.ADMIN_EMAIL, s, t + `\n\n${env.SITE_URL}/admin`);

/* `sv` goes up when access is removed, which ends every login that person has. */
const userSig = (env, u, exp) => sign(env, "u" + u.id + "." + exp + (u.sv ? "." + u.sv : ""));
async function user(env, req) {
  const m = /(?:^|; )cc_u=([^;]+)/.exec(req.headers.get("cookie") || "");
  if (!m) return null;
  const [uid, exp, sig] = m[1].split(".");
  if (!(Number(exp) > Date.now()) || !/^\d+$/.test(uid)) return null;
  const u = await env.DB.prepare("SELECT * FROM users WHERE id=? AND off=0").bind(Number(uid)).first();
  return u && same(sig || "", await userSig(env, u, exp)) ? u : null;
}
/* A login lasts 60 days, and starts again each day the app is opened. */
const STAY = 60 * 864e5;
async function session(env, u) { const exp = Date.now() + STAY; return `cc_u=${u.id}.${exp}.${await userSig(env, u, exp)}; Path=/; Max-Age=${STAY / 1000}; HttpOnly; Secure; SameSite=Lax`; }
/* Uses up every waiting login for this person, so an old email can't be used later. */
async function signedIn(env, email) {
  await env.DB.prepare("DELETE FROM app_tokens WHERE email=?").bind(email).run();
  return env.DB.prepare("SELECT * FROM users WHERE email=? AND off=0").bind(email).first();
}
/* Someone who joined as a cleaner signs in as a cleaner, never as a host. Only when nothing says they're a host: no host record, no places. */
const CLEANER = "EXISTS(SELECT 1 FROM contacts WHERE kind='cleaner' AND lower(trim(email))=users.email) AND NOT EXISTS(SELECT 1 FROM contacts WHERE kind='host' AND lower(trim(email))=users.email)";
const rightSide = (env, email) => env.DB.prepare(`UPDATE users SET role='team',name=COALESCE(NULLIF(name,''),(SELECT name FROM contacts WHERE kind='cleaner' AND lower(trim(email))=users.email ORDER BY id DESC LIMIT 1)) WHERE email=? AND role='host' AND ${CLEANER} AND NOT EXISTS(SELECT 1 FROM properties WHERE user_id=users.id)`).bind(email);
/* A cleaner who filled in the join form keeps those answers in the app. Matched on the email they sign in with. */
const linkProfile = (env, uid, email) => env.DB.prepare("UPDATE profiles SET user_id=? WHERE id=(SELECT p.id FROM profiles p JOIN contacts c ON c.id=p.contact_id WHERE c.kind='cleaner' AND lower(c.email)=? AND p.user_id IS NULL ORDER BY p.id DESC LIMIT 1) AND NOT EXISTS(SELECT 1 FROM profiles WHERE user_id=?)").bind(uid, email, uid).run();
const profileOf = async (env, uid) => { const r = await env.DB.prepare("SELECT id,data FROM profiles WHERE user_id=? ORDER BY id DESC LIMIT 1").bind(uid).first(); let d = null; try { d = r ? JSON.parse(r.data) : null; } catch { /* unreadable */ } return { id: r && r.id, d }; };

/* ---------- telling a cleaner their clean changed ---------- */
const NEWS = {
  offered: { en: ["New clean offered", "You have a new clean"], ro: ["Lucrare nouă oferită", "Ai o lucrare nouă"], it: ["Nuova pulizia proposta", "Hai una nuova pulizia"] },
  moved: { en: ["Clean moved, please confirm", "The date changed. Please say yes or no to the new day"], ro: ["Curățenie mutată, te rugăm să confirmi", "Data s-a schimbat. Spune da sau nu pentru ziua nouă"], it: ["Pulizia spostata, conferma", "La data è cambiata. Rispondi sì o no per il nuovo giorno"] },
  off: { en: ["Clean cancelled", "This clean is no longer yours, so please don't go"], ro: ["Curățenie anulată", "Această curățenie nu mai este a ta, te rugăm să nu mergi"], it: ["Pulizia annullata", "Questa pulizia non è più tua, non andare"] },
  unpaid: { en: ["We can't pay for this one", "The customer had an emergency, or you found other work for that time, so we don't pay for this cancelled clean. Not right? Message Adrian"], ro: ["Nu putem plăti această curățenie", "Clientul a avut o urgență sau ai găsit altă lucrare pentru acel interval, așa că nu plătim această curățenie anulată. Nu e corect? Scrie-i lui Adrian"], it: ["Non possiamo pagare questa pulizia", "Il cliente ha avuto un'emergenza, oppure hai trovato un altro lavoro per quell'orario, quindi non paghiamo questa pulizia annullata. Non è così? Scrivi ad Adrian"] }
};
const STILL = { en: "They cancelled with less than 48 hours' notice, so we still pay you for this one. The only exceptions are if you find other work for that time, or they had to close for an emergency. We'll tell you if that happens. Found other work? Please let us know.", ro: "Au anulat cu mai puțin de 48 de ore înainte, așa că te plătim oricum pentru aceasta. Singurele excepții: dacă găsești altă lucrare pentru acel interval sau dacă au închis din cauza unei urgențe. Te anunțăm dacă se întâmplă. Ai găsit altă lucrare? Te rugăm să ne spui.", it: "Hanno annullato con meno di 48 ore di preavviso, quindi ti paghiamo comunque questa. Le uniche eccezioni: se trovi un altro lavoro per quell'orario o se hanno dovuto chiudere per un'emergenza. In quel caso ti avvisiamo. Hai trovato un altro lavoro? Faccelo sapere." };
/* The link answers that one clean without signing in. */
export const SAY = { en: "Say yes or no here: ", ro: "Spune da sau nu aici: ", it: "Rispondi sì o no qui: " };
/* One offer, as it reads in the email. */
export const offerLetter = (kind, x, link, l) => { const w = NEWS[kind][l] || NEWS[kind].en; return { title: w[0], text: `${w[1]}: ${x.pname}, ${longDay(x.date, l)}.\n${SAY[l] || SAY.en}${link}` }; };
const longDay = (d, l) => new Date(d + "T12:00:00Z").toLocaleDateString({ ro: "ro-RO", it: "it-IT" }[l] || "en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
/* List of {team_id, kind, pname, date}. One email each, plus a buzz on their phone. */
export async function tellTeams(env, list) {
  list = list.filter(x => x.team_id); if (!list.length) return;
  const off = list.filter(x => x.kind === "off").map(x => x.id).filter(Boolean), late = new Set(off.length ? (await env.DB.prepare(`SELECT j.id FROM jobs j WHERE j.id IN (SELECT value FROM json_each(?)) AND j.status='cancelled' AND ${OWED}`).bind(JSON.stringify(off)).all()).results.map(j => j.id) : []);
  const us = (await env.DB.prepare("SELECT id,email,lang FROM users WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify([...new Set(list.map(x => x.team_id))])).all()).results, alerts = [];
  for (const u of us) {
    const mine = list.filter(x => x.team_id === u.id), w = x => NEWS[x.kind][u.lang] || NEWS[x.kind].en;
    const open = u.lang === "ro" ? "Deschide aplicația: " : u.lang === "it" ? "Apri l'app: " : "Open the app: ";
    const links = await Promise.all(mine.map(x => ((x.kind === "offered" || x.kind === "moved") && x.id ? jobLink(env, x.id, u.id) : "")));
    const ok = await mail(env, u.email, w(mine[0])[0], mine.map((x, i) => links[i] ? offerLetter(x.kind, x, links[i], u.lang).text + "\n" : `${w(x)[1]}: ${x.pname}, ${longDay(x.date, u.lang)}.${x.kind === "off" && late.has(x.id) ? " " + (STILL[u.lang] || STILL.en) : ""}`).join("\n") + `\n\n${open}${env.SITE_URL}/app`);
    await told(env, mine[0].kind, mine.map(x => ({ job_id: x.job_id || x.id, who: u.id, date: x.date, ok })));
    alerts.push({ id: u.id, title: w(mine[0])[0], body: mine.length > 1 ? mine.length + ({ ro: mine.length > 19 ? " de curățenii" : " curățenii", it: " pulizie" }[u.lang] || " cleans") : `${mine[0].pname}, ${longDay(mine[0].date, u.lang)}`, tab: "home" });
  }
  await notifyUsers(env, alerts);
}

/* ---------- iCal ---------- */
export function parseIcal(text) {
  const t = text.replace(/\r?\n[ \t]/g, "");
  const ev = [];
  for (const blk of t.split("BEGIN:VEVENT").slice(1)) {
    const g = k => { const m = new RegExp("^" + k + "[^:\\n]*:(.*)$", "m").exec(blk); return m ? m[1].trim() : ""; };
    const d = s => { const m = /(\d{4})(\d{2})(\d{2})/.exec(s); return m ? `${m[1]}-${m[2]}-${m[3]}` : ""; };
    const e = { uid: g("UID").slice(0, 300), start: d(g("DTSTART")), end: d(g("DTEND")), summary: g("SUMMARY") };
    if (isDate(e.start) && isDate(e.end)) { e.uid = e.uid || e.start + "_" + e.end; ev.push(e); }
  }
  return ev;
}
const blocked = s => /not available|blocked|unavailable|closed/i.test(s || "") && !/reserved|booking|booked/i.test(s || "");
const GONE = "[gone] Booking no longer in the calendar";
const ungone = n => String(n || "").replace(GONE, "").trim();
const MAX_CAL = 1500000;

/* Reads one calendar link. Returns {events} or {note} saying what went wrong. Never throws. */
async function readCalendar(env, link) {
  let u; try { u = new URL(link); } catch { return { note: "Link not valid" }; }
  if (u.protocol !== "https:" && !env.DEV_LINKS) return { note: "Link must start with https" };
  if (!env.DEV_LINKS && (/^[\d.]+$/.test(u.hostname) || u.hostname.includes(":") || u.hostname === "localhost" || !u.hostname.includes(".") || u.port)) return { note: "That link is not allowed" };
  let txt = "";
  try {
    const r = await fetch(u.toString(), { headers: { "user-agent": "ChangeoverCrew/1.0" }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return { note: "Calendar link returned " + r.status };
    const rd = r.body.getReader(), dec = new TextDecoder();
    for (;;) { const { done, value } = await rd.read(); if (done) break; txt += dec.decode(value, { stream: true }); if (txt.length > MAX_CAL) { await rd.cancel(); return { note: "That calendar is too big" }; } }
  } catch (e) { return { note: "Could not reach the calendar link" }; }
  if (!txt.includes("BEGIN:VCALENDAR") || !txt.includes("END:VCALENDAR")) return { note: "That link is not a calendar" };
  // Booking.com writes "CLOSED - Not available" on real bookings too, so there every entry counts.
  const all = /(^|\.)booking\.com$/i.test(u.hostname);
  return { events: parseIcal(txt).filter(e => all || !blocked(e.summary)) };
}

const MOVED = `UPDATE invoices SET lines=(SELECT json_group_array(CASE WHEN json_extract(l.value,'$.job')=? AND COALESCE(json_extract(l.value,'$.state'),'')='' THEN json_set(l.value,'$.date',?) ELSE json(l.value) END) FROM json_each(invoices.lines) l),updated_at=? WHERE host_id=? AND EXISTS(SELECT 1 FROM json_each(invoices.lines) l WHERE json_extract(l.value,'$.job')=?)`;
/* Works out what changed for one property. Adds database lines to `sql` and news to `out`. */
function compare(env, p, cal, jobs, sql, out) {
  const now = new Date().toISOString(), tdy = today(), line = (q, ...a) => sql.push(env.DB.prepare(q).bind(...a));
  const note = n => line("UPDATE properties SET last_sync=?, sync_note=? WHERE id=?", now, n, p.id);
  if (cal.note) return note(cal.note);
  const by = new Map(jobs.map(j => [j.ical_uid, j])), seen = new Set(), starts = cal.events.map(e => e.start).sort();
  const upcoming = cal.events.filter(e => e.end >= tdy);
  // Tomorrow onwards only: some calendars drop a booking on its last morning, and that clean still has to happen.
  const open = jobs.filter(j => j.date > tdy && (j.status === "requested" || j.status === "offered" || j.status === "accepted"));
  if (!cal.events.length && open.length > 1) return note("The calendar came back empty, so we changed nothing. Please check the link.");
  let added = 0;
  for (const e of upcoming) {
    if (seen.has(e.uid)) continue; seen.add(e.uid);
    const nx = starts.find(s => s >= e.end), next = nx === e.end ? "same day" : nx || "", j = by.get(e.uid);
    if (!j) { added++; line("INSERT INTO jobs(property_id,host_id,date,checkout_time,next_checkin,status,source,ical_uid,created_at,updated_at) VALUES(?,?,?,?,?,'requested','ical',?,?,?) ON CONFLICT DO NOTHING", p.id, p.user_id, e.end, p.checkout_time || "11:00", next, e.uid, now, now); continue; }
    const gone = String(j.notes || "").includes("[gone]");
    if (j.status === "done" || (j.status === "cancelled" && !gone)) continue; // finished, or the host cancelled it on purpose
    const moved = j.date !== e.end, status = j.status === "cancelled" ? "requested" : j.status === "accepted" && moved ? "offered" : j.status;
    if (moved && j.team_id && j.status !== "cancelled") { out.teams.push({ id: j.id, team_id: j.team_id, kind: "moved", pname: p.name, date: e.end }); out.admin.push(`${p.name}: moved from ${j.date} to ${e.end}. The cleaner has been asked to confirm the new day.`); }
    if (moved || gone || status !== j.status || next !== (j.next_checkin || "")) line("UPDATE jobs SET date=?, next_checkin=?, status=?, team_id=CASE WHEN ?='requested' THEN NULL ELSE team_id END, notes=?, updated_at=? WHERE id=? AND status=?", e.end, next, status, status, ungone(j.notes), now, j.id, j.status);
    if (moved) sql.push(env.DB.prepare(MOVED).bind(j.id, e.end, now, p.user_id, j.id)); // its invoice shows the new day too
  }
  for (const j of open) if (!seen.has(j.ical_uid) && !String(j.notes || "").includes("[gone]")) {
    line("UPDATE jobs SET notes=?, status=CASE WHEN status IN ('requested','offered') THEN 'cancelled' ELSE status END, updated_at=? WHERE id=?", (String(j.notes || "") + " " + GONE).trim(), now, j.id);
    if (j.status === "offered") out.teams.push({ id: j.id, team_id: j.team_id, kind: "off", pname: p.name, date: j.date });
    if (j.status === "accepted") out.admin.push(`${p.name}, ${j.date}: the booking has gone from the calendar but a cleaner is confirmed. Check with the host, then take the cleaner off in Jobs if it isn't needed.`);
  }
  note(`OK, ${upcoming.length} bookings read` + (added ? `, ${added} new cleans` : ""));
  if (added) out.admin.push(`${p.name}: ${added} new clean${added > 1 ? "s" : ""} from the calendar.`);
}

/* Any number of properties, in a handful of database calls (the free plan allows 50 per visit). */
async function syncProps(env, props) {
  props = props.filter(p => p.ical_url && !p.gone); if (!props.length) return;
  const cals = []; let i = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { while (i < props.length) { const n = i++; cals[n] = await readCalendar(env, props[n].ical_url); } }));
  const jobs = (await env.DB.prepare("SELECT id,property_id,team_id,date,next_checkin,status,ical_uid,notes FROM jobs WHERE source='ical' AND property_id IN (SELECT value FROM json_each(?)) AND date>=?").bind(JSON.stringify(props.map(p => p.id)), ahead(-60)).all()).results;
  const sql = [], out = { teams: [], admin: [] };
  props.forEach((p, n) => compare(env, p, cals[n], jobs.filter(j => j.property_id === p.id), sql, out));
  await env.DB.batch(sql);
  await tellTeams(env, out.teams);
  if (out.admin.length) await notifyAdmin(env, out.admin.length === 1 ? "Calendar change: " + out.admin[0].split(":")[0] : `${out.admin.length} calendar changes`, out.admin.join("\n"));
}
export const syncProperty = (env, p) => syncProps(env, [p]);
/* The ones waiting longest go first, up to 40 a run (the free plan allows 50 outside calls), so everyone gets a turn. */
export async function syncAll(env) {
  const r = await env.DB.prepare("SELECT * FROM properties WHERE gone=0 AND ical_url IS NOT NULL AND ical_url!='' ORDER BY COALESCE(last_sync,'') LIMIT 40").all();
  await syncProps(env, r.results);
}

/* ---------- removing people ---------- */
/* Ends every login, frees their cleans and stops their alerts. Finished cleans stay on record. */
export async function removeAccess(env, uid) {
  const u = await env.DB.prepare("SELECT id,email,role FROM users WHERE id=?").bind(uid).first(); if (!u) return null;
  const now = new Date().toISOString(), D = env.DB;
  const told = u.role === "host" ? (await D.prepare("SELECT j.id,j.team_id,j.date,p.name pname FROM jobs j JOIN properties p ON p.id=j.property_id WHERE j.host_id=? AND j.status IN ('offered','accepted') AND j.date>=?").bind(uid, today()).all()).results : [];
  await D.batch([
    D.prepare("UPDATE users SET off=1, sv=sv+1 WHERE id=?").bind(uid),
    D.prepare("UPDATE jobs SET team_id=NULL, status='requested', updated_at=? WHERE team_id=? AND status IN ('offered','accepted')").bind(now, uid),
    D.prepare("UPDATE jobs SET status='cancelled', updated_at=? WHERE host_id=? AND status IN ('requested','offered','accepted')").bind(now, uid),
    D.prepare("UPDATE properties SET ical_url='' WHERE user_id=?").bind(uid),
    D.prepare("DELETE FROM push_subs WHERE user_id=?").bind(uid), D.prepare("DELETE FROM alerts WHERE user_id=?").bind(uid), D.prepare("DELETE FROM app_tokens WHERE email=?").bind(u.email)
  ]);
  await tellTeams(env, told.map(j => ({ ...j, kind: "off" })));
  return u;
}
/* Deletes someone from the people list. If this was their only entry, their app account and details go too.
   Finished cleans keep only the date, place name and price, which the tax records need. */
export async function erasePerson(env, id) {
  const D = env.DB, c = await D.prepare("SELECT id,lower(email) email FROM contacts WHERE id=?").bind(id).first(); if (!c) return;
  const u = c.email ? await D.prepare("SELECT id FROM users WHERE email=? AND NOT EXISTS(SELECT 1 FROM contacts WHERE lower(email)=? AND id!=?)").bind(c.email, c.email, id).first() : null;
  if (u) {
    await removeAccess(env, u.id);
    await D.batch([
      D.prepare("UPDATE properties SET gone=1, address='', ical_url='', notes='' WHERE user_id=?").bind(u.id), D.prepare("UPDATE jobs SET notes='' WHERE host_id=?").bind(u.id),
      ...["profiles", "team_off", "crew_msgs", "notice_rsp"].map(t => D.prepare(`DELETE FROM ${t} WHERE user_id=?`).bind(u.id)), D.prepare("DELETE FROM users WHERE id=?").bind(u.id)
    ]);
  }
  await dropDocs(env, id);
  await dropVideos(env, "contact_id=?", id);
  await D.prepare("DELETE FROM requests WHERE contact_id=?").bind(id).run();
  await D.batch([D.prepare("DELETE FROM contacts WHERE id=?").bind(id), D.prepare("DELETE FROM weeks WHERE contact_id=?").bind(id), D.prepare("DELETE FROM outbox WHERE contact_id=? OR (?!='' AND email=?)").bind(id, c.email || "", c.email || ""), D.prepare("DELETE FROM profiles WHERE contact_id=? AND user_id IS NULL").bind(id), ...(c.email ? [D.prepare("DELETE FROM quotes WHERE lower(email)=?").bind(c.email)] : []), D.prepare("UPDATE invoices SET bill_to='',bill_addr='',lines=(SELECT json_group_array(json_remove(l.value,'$.place','$.was.place')) FROM json_each(invoices.lines) l) WHERE contact_id=?").bind(id), D.prepare("UPDATE profiles SET contact_id=NULL WHERE contact_id=?").bind(id)]);
}

/* Every clean a host asks for is made here: once, or on up to 12 days at a time. One row per day, always "requested".
   A day that already has a clean at that place is left alone. Gives back the days that were booked. */
export async function bookCleans(env, u, prop, dates, d, now) {
  const time = clock(clip(d.checkout_time, 5)) || prop.checkout_time || "11:00", notes = clip(d.notes, 1000);
  const r = await env.DB.batch(dates.map(day => env.DB.prepare("INSERT INTO jobs(property_id,host_id,date,checkout_time,status,source,notes,created_at,updated_at) SELECT ?,?,?,?,'requested','manual',?,?,? WHERE NOT EXISTS(SELECT 1 FROM jobs WHERE property_id=? AND date=? AND status IN ('requested','offered','accepted'))").bind(prop.id, u.id, day, time, notes, now, now, prop.id, day)));
  return dates.filter((_, i) => r[i].meta.changes);
}

/* What a host owes us and what they've paid, for the signed-in host only. */
async function feesOf(env, email) {
  const mine = "SELECT id FROM contacts WHERE kind='host' AND lower(trim(email))=? AND COALESCE(currency,'') IN ('','GBP')";
  const [a, b] = await env.DB.batch([
    env.DB.prepare(`SELECT ROUND(SUM(MAX(COALESCE(fee_due,0)-COALESCE(fee_paid,0),0)),2) owed FROM contacts WHERE id IN (${mine})`).bind(email),
    env.DB.prepare(`SELECT kind,amount,at FROM money WHERE contact_id IN (${mine}) ORDER BY at DESC,id DESC LIMIT 60`).bind(email)
  ]);
  return { owed: a.results[0].owed || 0, log: b.results };
}

/* The host and the cleaner meet here: each sees the other's first name and number, so the cleaner can send their own invoice.
   Only once the cleaner has said yes, the host has agreed the terms that say so, and our fee for that clean is paid (or there isn't one). It goes again the week after.
   fee: paid, free, due (invoiced, not paid yet), later (they pay after the cleans) or "" (not invoiced yet).
   On the full-price route nobody is introduced: the customer and the cleaner each deal with us. */
const SHARES = 4; // the first version of the host terms that says names and numbers are shared
const firstOf = n => String(n || "").trim().split(/[\s@]+/)[0].slice(0, 40);
async function meetings(env, where, uid) {
  const r = await env.DB.prepare(`SELECT j.id,h.name hname,t.name tname,h.terms,${JOB_ROUTE} rt,
    (SELECT c.pay_when FROM contacts c WHERE c.kind='host' AND lower(trim(c.email))=h.email AND c.route='full' LIMIT 1) pay_when,
    (SELECT i.status FROM invoices i,json_each(i.lines) l WHERE i.host_id=j.host_id AND i.status IN ('sent','paid','free') AND COALESCE(json_extract(l.value,'$.state'),'')='' AND json_extract(l.value,'$.job')=j.id LIMIT 1) inv,
    (SELECT c.phone FROM contacts c WHERE c.kind='host' AND lower(trim(c.email))=h.email AND COALESCE(c.phone,'')!='' ORDER BY c.id DESC LIMIT 1) hphone,
    COALESCE((SELECT c.phone FROM contacts c WHERE c.kind='cleaner' AND lower(trim(c.email))=t.email AND COALESCE(c.phone,'')!='' ORDER BY c.id DESC LIMIT 1),(SELECT json_extract(p.data,'$.phone') FROM profiles p WHERE p.user_id=t.id AND json_valid(p.data) ORDER BY p.id DESC LIMIT 1)) tphone
    FROM jobs j JOIN users h ON h.id=j.host_id JOIN users t ON t.id=j.team_id WHERE ${where} AND j.status IN ('accepted','done') AND j.date>=?`).bind(uid, ahead(-7)).all();
  return new Map(r.results.map(x => { const fee = { sent: "due", paid: "paid", free: "free" }[x.inv] || "", full = x.rt === "full"; return [x.id, { ...x, fee: full && x.pay_when === "after" && fee !== "paid" ? "later" : fee, met: !full && Number(x.terms) >= SHARES && (fee === "paid" || fee === "free") }]; }));
}

/* Everything the app shows one person. */
async function me(env, u) {
  if (u.role === "team") {
    const jobs = await env.DB.prepare(`SELECT j.id,${FIRST} first,${SHOTS} shots,j.date,j.checkout_time,j.next_checkin,j.status,j.notes,j.price,CASE WHEN j.route='full' THEN 1 ELSE 0 END "full",CASE WHEN j.route='full' THEN COALESCE(j.crew_paid,'') ELSE '' END crew_paid,p.name pname,p.address,p.city,p.notes pnotes,${isHome("j.host_id")} home FROM jobs j JOIN properties p ON p.id=j.property_id WHERE j.team_id=? AND j.date>=? AND (j.status!='cancelled' OR ${OWED}) ORDER BY j.date`).bind(u.id, ahead(-400)).all();
    const meet = await meetings(env, "j.team_id=?", u.id);
    const off = await env.DB.prepare("SELECT date FROM team_off WHERE user_id=? AND date>=?").bind(u.id, ahead(-1)).all();
    let pr = await profileOf(env, u.id);
    if (!pr.id) { await linkProfile(env, u.id, u.email); pr = await profileOf(env, u.id); }
    // Address only once it's theirs. Notes can hold a door code, so they go again the day after the clean.
    const jr = jobs.results.filter(j => j.status !== "cancelled").map(j => { const mine = j.status === "accepted" || j.status === "done", soon = mine && j.date >= ahead(-1); const m = meet.get(j.id); return { ...j, ...(m && { fee: m.fee, host: m.met ? { name: firstOf(m.hname), phone: m.hphone || "" } : null }), address: mine ? j.address : "", notes: soon ? j.notes : "", pnotes: soon ? j.pnotes : "" }; });
    // A full-price clean on offer needs the agreement between them and us, unless they've already said yes to it.
    const cv = jr.some(j => j.full && j.status === "offered") ? await coverOf(env) : null, sub = cv && isOn(cv) && u.sterms !== agreed(cv) ? { v: agreed(cv), list: cleanerTerms(big(cv.lim)) } : null;
    return json({ sub, user: { id: u.id, role: u.role, name: u.name, email: u.email, lang: u.lang }, jobs: jr, late: jobs.results.filter(j => j.status === "cancelled").map(j => ({ id: j.id, date: j.date, pname: j.pname, price: j.price, crew_paid: j.crew_paid })), off: off.results.map(x => x.date), profile: pr.d, complete: profileComplete(pr.d), checks: await checksOf(env, u.id), crew: await crewMe(env, u.id), msgs: await crewTalk(env, u.id), weeks: await weeksOf(env, u.email) });
  }
  const props = await env.DB.prepare("SELECT id,name,address,city,country,ical_url,checkout_time,notes,last_sync,sync_note FROM properties WHERE user_id=? AND gone=0 ORDER BY id").bind(u.id).all();
  const jobs = await env.DB.prepare(`SELECT j.id,j.property_id,j.date,j.checkout_time,j.next_checkin,j.status,j.source,j.notes,j.price,p.name pname,CASE WHEN ${JOB_ROUTE}='full' THEN 1 ELSE 0 END "full" FROM jobs j JOIN properties p ON p.id=j.property_id JOIN users h ON h.id=j.host_id WHERE j.host_id=? AND p.gone=0 AND j.date>=? ORDER BY j.date`).bind(u.id, ahead(-400)).all();
  const meet = await meetings(env, "j.host_id=?", u.id);
  // When each step happened. Never who: a cleaner is only named by meetings(), once the clean is really booked.
  const log = await env.DB.prepare("SELECT n.job_id,n.kind,MAX(n.at) at FROM news n JOIN jobs j ON j.id=n.job_id WHERE j.host_id=? AND j.date>=? AND n.kind IN ('booked','offered','yes','done','moved') GROUP BY n.job_id,n.kind").bind(u.id, ahead(-30)).all();
  // The fee history would show a full-price customer what our share is, so they only get their invoices.
  const way = await env.DB.prepare(`SELECT ${isHome("h.id")} home,${ROUTE} rt,EXISTS(SELECT 1 FROM invoices WHERE host_id=h.id AND route='full') had FROM users h WHERE h.id=?`).bind(u.id).first(), full = way.rt === "full";
  const asked = await env.DB.prepare("SELECT v FROM settings WHERE k=?").bind("asked:" + u.email).first("v"); // when they sent us an enquiry, see /api/enquiry
  return json({ asked, user: { id: u.id, role: u.role, name: u.name, email: u.email, lang: u.lang, full, home: !!way.home }, properties: props.results, jobs: jobs.results.map(({ price, ...j }) => ({ ...j, ...(m => m && { fee: m.fee, ...(m.met && !full && !j.full && price > 0 && { pay: price }), who: m.met ? { name: firstOf(m.tname), phone: m.tphone || "" } : null })(meet.get(j.id)), log: log.results.filter(n => n.job_id === j.id).map(({ kind, at }) => ({ k: kind, at })) })), msgs: await crewTalk(env, u.id), terms: TERMS, fees: full || way.had ? { owed: 0, log: [] } : await feesOf(env, u.email), invoices: await hostInvoices(env, u.id) });
}

/* A cleaner says yes or no to a clean on offer, from the app or from the link in their email (src/joblink.js). d: {id, accept, sub} */
export async function answer(env, u, d) {
  const now = new Date().toISOString(), who = u.name || u.email;
  if (d.accept && !profileComplete((await profileOf(env, u.id)).d)) return json({ error: "Please finish your profile first, then you can accept jobs.", code: "profile" }, 400);
  const on = d.accept && await env.DB.prepare("SELECT date FROM jobs WHERE id=? AND team_id=? AND status='offered'").bind(num(d.id), u.id).first("date");
  if (on && !(await canWork(env, u.id, on))) {
    if (!(await over(env, "rtw-" + u.id, 1, 3600e3))) await notifyAdmin(env, `${who} wants a clean, right to work check needed`, `${who} tried to accept a clean on ${on}. Check their right to work, then they can accept it. The offer is still open.`);
    return json({ error: { ro: "Avem nevoie de o verificare rapidă a dreptului de muncă înainte. Adrian te va contacta. Oferta rămâne deschisă.", it: "Prima dobbiamo fare un breve controllo del diritto al lavoro. Adrian ti contatterà. L'offerta resta aperta." }[u.lang] || "We need to do a quick right to work check with you first. Adrian will be in touch. The offer stays open.", code: "rtw" }, 400);
  }
  const fj = d.accept && await env.DB.prepare("SELECT id,date,host_id,team_id FROM jobs WHERE id=? AND team_id=? AND status='offered' AND route='full'").bind(num(d.id), u.id).first();
  if (fj) {
    const cv = await coverOf(env), tag = agreed(cv);
    if ((await gapsFor(env, [fj]))[fj.id]) {
      if (!(await over(env, "gap-" + u.id, 1, 3600e3))) await notifyAdmin(env, `${who} wants a full-price clean, something's missing`, `${who} tried to accept a clean on ${fj.date}. Open it in the admin to see what's missing. The offer is still open.`);
      return json({ error: "We need to finish some paperwork first. Adrian will be in touch. The offer stays open.", code: "gap" }, 400);
    }
    if (u.sterms !== tag) {
      if (d.sub !== tag) return json({ error: "Please read our agreement first, then say yes.", code: "sub" }, 400);
      await env.DB.prepare("UPDATE users SET sterms=?,sterms_on=? WHERE id=?").bind(tag, now, u.id).run();
    }
  }
  // Only a clean that is still on offer to this cleaner can change, even if the host cancels at the same moment.
  const j = await env.DB.prepare(`UPDATE jobs SET status=?, ${d.accept ? "" : "team_id=NULL, "}updated_at=? WHERE id=? AND team_id=? AND status='offered' RETURNING host_id,date,property_id`).bind(d.accept ? "accepted" : "requested", now, num(d.id), u.id).first();
  if (!j) return json({ error: "That clean is no longer on offer.", code: "stale" }, 400);
  const pname = await env.DB.prepare("SELECT name FROM properties WHERE id=?").bind(j.property_id).first("name");
  if (d.accept) { await notifyUser(env, j.host_id, "Cleaner confirmed", `${pname}, ${j.date}`, "cal"); await tellAbout(env, "h_yes", [num(d.id)]); }
  else await env.DB.prepare("UPDATE news SET kind='declined' WHERE id=(SELECT MAX(id) FROM news WHERE job_id=? AND kind='off' AND who=?)").bind(num(d.id), u.id).run();
  await notifyAdmin(env, `${who} ${d.accept ? "accepted" : "declined"} a clean`, `${pname}, ${j.date}.`);
  return json({ ok: true });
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
    if (await over(env, "alogm:" + email, 5, HOUR)) return json({ error: "We have already sent you a few links. Please check your inbox and spam, or try again in an hour." }, 429);
    await env.DB.batch([env.DB.prepare("INSERT INTO users(email,role,lang,created_at) VALUES(?,'host',?,?) ON CONFLICT(email) DO NOTHING").bind(email, lang, new Date().toISOString()), rightSide(env, email)]);
    const u = await env.DB.prepare("SELECT lang,off FROM users WHERE email=?").bind(email).first();
    if (u.off) return json({ ok: true, sent: true }); // access was removed; say nothing different
    const t = hex(24), code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, "0");
    await env.DB.batch([env.DB.prepare("DELETE FROM app_tokens WHERE exp < ?").bind(Date.now()), env.DB.prepare("INSERT INTO app_tokens(t,email,exp,code) VALUES(?,?,?,?)").bind(t, email, Date.now() + 15 * 60e3, code)]);
    const link = `${env.SITE_URL}/app/verify?t=${t}`;
    const ul = u.lang || lang, ro = ul === "ro", itl = ul === "it";
    const sent = await mail(env, email, ro ? "Linkul tău de autentificare Changeover Crew" : itl ? "Il tuo link di accesso a Changeover Crew" : "Your Changeover Crew login link",
      ro ? `Codul tău: ${code}\n\nScrie-l unde l-ai cerut. Sau apasă aici:\n${link}\n\nCodul și linkul expiră în 15 minute. Autentificarea nu: după ce intri, rămâi autentificat.` : itl ? `Il tuo codice: ${code}\n\nScrivilo dove l'hai chiesto. Oppure tocca qui:\n${link}\n\nIl codice e il link scadono dopo 15 minuti. L'accesso no: una volta entrato, resti dentro.` : `Your code: ${code}\n\nType it where you asked for it. Or tap this instead:\n${link}\n\nThe code and link run out in 15 minutes. Your login doesn't: once you're in, you stay in.`, { kind: "login" });
    return json({ ok: true, sent, ...(env.DEV_LINKS ? { link, code } : {}) });
  }
  /* The code from the same email. It signs in the app itself, which a link can't always do on an iPhone. Three tries per email. */
  if (p === "/api/app/code" && req.method === "POST") {
    if (await limited(env, req, "acode", 15, 600e3)) return json({ error: "Too many tries. Please wait a few minutes." }, 429);
    let d = {}; try { d = await req.json(); } catch {}
    const email = clip(d.email, 200).toLowerCase(), code = String(d.code || "").replace(/\D/g, "");
    const rows = (await env.DB.prepare("UPDATE app_tokens SET tries=tries+1 WHERE email=? AND exp>? AND tries<3 RETURNING code").bind(email, Date.now()).all()).results;
    const u = code.length === 6 && rows.some(r => same(r.code || "", code)) ? await signedIn(env, email) : null;
    return u ? json({ ok: true }, 200, { "set-cookie": await session(env, u) }) : json({ error: rows.length ? "That code isn't right. Check the newest email." : "That code has run out. Ask for a new one." }, 400);
  }
  if (p === "/app/verify") {
    // An old link just opens the app if they're signed in here. If not, the sign-in page says what happened.
    const dead = async () => new Response(null, { status: 303, headers: { location: await user(env, req) ? "/app" : "/app#old", "cache-control": "no-store" } });
    if (req.method !== "POST") {
      const t = clip(url.searchParams.get("t"), 80), r = await env.DB.prepare("SELECT u.lang FROM app_tokens a JOIN users u ON u.email=a.email WHERE a.t=? AND a.exp>?").bind(t, Date.now()).first();
      return r ? tapPage("/app/verify", t, r.lang || "en") : dead();
    }
    const row = await env.DB.prepare("DELETE FROM app_tokens WHERE t=? AND exp>? RETURNING email").bind(await formToken(req), Date.now()).first();
    const u = row && await signedIn(env, row.email);
    if (!u) return dead();
    return new Response(null, { status: 303, headers: { location: "/app", "cache-control": "no-store", "set-cookie": await session(env, u) } });
  }
  if (!p.startsWith("/api/app/")) return null;
  const u = await user(env, req);
  if (!u) return json({ error: "login" }, 401);
  if (req.method !== "POST" && !["/api/app/me", "/api/app/push/key", "/api/app/alert", "/api/app/photo"].includes(p)) return json({ error: "not found" }, 404); // changes are never made by a plain link
  const now = new Date().toISOString(), who = u.name || u.email;
  if (p === "/api/app/me") return stay(await me(env, u), Number(/(?:^|; )cc_u=\d+\.(\d+)/.exec(req.headers.get("cookie"))[1]), STAY, () => session(env, u));
  if (p === "/api/app/photo" || p.startsWith("/api/app/photo")) return photoApi(env, req, url, u);
  const body = async () => { try { const d = await req.json(); return d && typeof d === "object" ? d : {}; } catch { return {}; } };
  { const pr = await pushRoutes(env, p, req, u, body, json); if (pr) return pr; }

  if (p === "/api/app/msg" || p === "/api/app/team/msg") { // the second is what the app called it before
    const d = await body(); if (await over(env, "msg:" + u.id, 20, HOUR)) return json({ error: "That's a lot of messages. Please try again later." }, 429);
    const ok = await crewMsg(env, u.id, d.body); if (ok) await notifyAdmin(env, `Message from ${who}`, clip(d.body, 1500) + "\n\nReply in the app: " + env.SITE_URL + "/admin#inbox"); return json({ ok, msgs: await crewTalk(env, u.id) });
  }
  if (p === "/api/app/msg/seen") { await env.DB.prepare("UPDATE crew_msgs SET seen=1 WHERE user_id=? AND us=1").bind(u.id).run(); return json({ ok: true }); }
  if (p === "/api/app/lang") { const d = await body(); if (LANGS.includes(d.lang)) await env.DB.prepare("UPDATE users SET lang=? WHERE id=?").bind(d.lang, u.id).run(); return json({ ok: true }); }
  if (p === "/api/app/logout") return json({ ok: true }, 200, { "set-cookie": "cc_u=; Path=/; Max-Age=0; HttpOnly; Secure" });
  if (p === "/api/app/profile") { const d = await body(); await env.DB.prepare("UPDATE users SET name=? WHERE id=?").bind(clip(d.name, 120), u.id).run(); return json({ ok: true }); }

  if (u.role === "host") {
    if (p === "/api/app/home") { await env.DB.prepare("INSERT OR IGNORE INTO settings(k,v) VALUES(?,'1')").bind("home:" + u.id).run(); return json({ ok: true }); }
    if (p === "/api/app/invoice/paid") return hostSaysPaid(env, u, await body());
    const mine = id => env.DB.prepare("SELECT * FROM properties WHERE id=? AND user_id=? AND gone=0").bind(num(id), u.id).first();
    if (p === "/api/app/property") {
      const d = await body(), time = clock(clip(d.checkout_time, 5)) || "11:00";
      const f = [clip(d.name, 120), clip(d.address, 300), clip(d.city, 120), clip(d.country, 80), clip(d.ical_url, 800), time, clip(d.notes, 1500)];
      if (!f[0]) return json({ error: "Please name the property." }, 400);
      let id = num(d.id);
      if (d.id) {
        const was = await mine(id); if (!was) return json({ error: "not found" }, 404);
        await env.DB.batch([env.DB.prepare("UPDATE properties SET name=?,address=?,city=?,country=?,ical_url=?,checkout_time=?,notes=? WHERE id=? AND user_id=?").bind(...f, id, u.id),
          env.DB.prepare("UPDATE jobs SET checkout_time=? WHERE property_id=? AND source='ical' AND date>=? AND status IN ('requested','offered','accepted')").bind(time, id, today())]);
        if (was.checkout_time !== time || (was.notes || "") !== f[6] || (was.address || "") !== f[1] || (was.city || "") !== f[2]) await tellAbout(env, "c_change", (await env.DB.prepare("SELECT id FROM jobs WHERE property_id=? AND status='accepted' AND date>=? ORDER BY date LIMIT 6").bind(id, today()).all()).results.map(j => j.id));
      } else {
        const r = await env.DB.prepare("INSERT INTO properties(user_id,name,address,city,country,ical_url,checkout_time,notes,created_at) SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM properties WHERE user_id=? AND gone=0)<?").bind(u.id, ...f, now, u.id, MAX_PROPS).run();
        if (!r.meta.changes) return json({ error: "That's the most properties one login can have. Please message us to add more." }, 400);
        id = r.meta.last_row_id;
      }
      await syncProperty(env, await mine(id));
      return json({ ok: true, id });
    }
    if (p === "/api/app/property/delete") {
      const prop = await mine((await body()).id); if (!prop) return json({ error: "not found" }, 404);
      const left = await env.DB.prepare("UPDATE jobs SET status='cancelled', updated_at=? WHERE property_id=? AND status IN ('requested','offered','accepted') RETURNING id,team_id,date").bind(now, prop.id).all();
      await env.DB.prepare("UPDATE properties SET gone=1, ical_url='', notes='' WHERE id=?").bind(prop.id).run(); // finished cleans keep their place name
      const told = left.results.filter(j => j.team_id && j.date >= today()).map(j => ({ ...j, kind: "off", pname: prop.name }));
      await tellTeams(env, told);
      await notifyAdmin(env, `Property deleted: ${prop.name}`, `${who} deleted ${prop.name}. ${told.length ? told.length + " booked clean(s) cancelled, and the cleaner has been told." : "No cleaner was booked."}`);
      return json({ ok: true });
    }
    if (p === "/api/app/property/sync") {
      const prop = await mine((await body()).id); if (!prop) return json({ error: "not found" }, 404);
      if (await over(env, "sync:" + u.id, 20, HOUR)) return json({ error: "Checked a few times already. Please try again later." }, 429);
      await syncProperty(env, prop); return json({ ok: true });
    }
    if (p === "/api/app/job") {
      const d = await body(), prop = await mine(d.property_id), dates = [...new Set(Array.isArray(d.dates) ? d.dates.slice(0, 13) : [d.date])].sort();
      if (!prop || !dates.length || !dates.every(isDate)) return json({ error: "Choose a property and a date." }, 400);
      if (dates.length > 12) return json({ error: "You can book up to 12 cleans at a time." }, 400);
      if (dates[0] < ahead(-1) || dates.at(-1) > ahead(730)) return json({ error: "Please choose a day from today onwards." }, 400);
      if (await over(env, "job:" + u.id, 40, HOUR)) return json({ error: "That's a lot of bookings at once. Please message us and we'll add them for you." }, 429);
      const last = d.again ? await env.DB.prepare("SELECT j.date,t.name FROM jobs j LEFT JOIN users t ON t.id=j.team_id WHERE j.id=? AND j.host_id=?").bind(num(d.again), u.id).first() : null;
      if (last && last.name && d.same) d.notes = [`Same cleaner as ${new Date(last.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}, please.`, clip(d.notes, 900)].filter(Boolean).join("\n");
      const got = await bookCleans(env, u, prop, dates, d, now), n = got.length;
      if (n && String(d.terms) === TERMS) await env.DB.prepare("UPDATE users SET terms=?,terms_on=? WHERE id=?").bind(TERMS, now, u.id).run();
      if (!n) return json({ error: dates.length > 1 ? "There is already a clean booked there on all of those days." : "There is already a clean booked there that day." }, 400);
      await notifyAdmin(env, n > 1 ? `${n} cleans requested: ${prop.name}, from ${got[0]}` : `New clean requested: ${prop.name}, ${got[0]}`, `${who} asked for ${n > 1 ? n + " cleans" : "a clean"} at ${prop.name} (${prop.city || ""}) on ${got.join(", ")}.${last && last.name && d.same ? ` They'd like ${last.name} again.` : ""}`);
      await tell(env, "h_booked", [{ id: (await env.DB.prepare("SELECT id FROM jobs WHERE property_id=? AND host_id=? AND date=? AND status='requested' ORDER BY id DESC LIMIT 1").bind(prop.id, u.id, got[0]).first("id")), who: u.id, email: u.email, lang: u.lang, pname: prop.name, date: got[0], more: n - 1 }]);
      return json({ ok: true, booked: got, taken: dates.filter(x => !got.includes(x)) });
    }
    if (p === "/api/app/job/cancel") {
      const j = await env.DB.prepare("UPDATE jobs SET status='cancelled', updated_at=? WHERE id=? AND host_id=? AND status IN ('requested','offered','accepted') RETURNING id,team_id,date,property_id").bind(now, num((await body()).id), u.id).first();
      if (!j) return json({ error: "That clean is already finished or cancelled." }, 400);
      const { pname, late } = await env.DB.prepare(`SELECT p.name pname,${OWED} late FROM jobs j JOIN properties p ON p.id=j.property_id WHERE j.id=?`).bind(j.id).first();
      await tellTeams(env, [{ ...j, kind: "off", pname }]);
      await notifyAdmin(env, `Clean cancelled by host: ${pname}, ${j.date}`, `${who} cancelled the clean at ${pname} on ${j.date}.${j.team_id ? " The cleaner has been told." : ""}${late ? `\n\nThat's less than 48 hours' notice, so it's still charged and you still pay the cleaner. If the cleaner found other work, or they had an emergency, change it in the admin: ${env.SITE_URL}/admin` : ""}`);
      return json({ ok: true });
    }
  }
  if (u.role === "team") {
    if (p === "/api/app/team/respond") return answer(env, u, await body());
    if (p === "/api/app/team/doc") return docApi(env, req, url, u);
    if (p === "/api/app/team/profile") {
      const d = await body(), ex = await profileOf(env, u.id), pr = mergeProfile(ex.d, d);
      if (!pr.name || !pr.phone || !pr.area) return json({ error: "Please give your name, phone and area." }, 400);
      if (ex.id) await env.DB.prepare("UPDATE profiles SET data=? WHERE id=?").bind(JSON.stringify(pr), ex.id).run();
      else await env.DB.prepare("INSERT INTO profiles(user_id,data,created_at) VALUES(?,?,?)").bind(u.id, JSON.stringify(pr), now).run();
      if (!u.name) await env.DB.prepare("UPDATE users SET name=? WHERE id=?").bind(pr.name, u.id).run();
      if (profileComplete(pr) && !profileComplete(ex.d)) await notifyAdmin(env, `${pr.name} finished their profile`, `${pr.area}. See them: ${env.SITE_URL}/admin#crew`);
      return json({ ok: true, complete: profileComplete(pr) });
    }
    /* School cleaning: would they, and have they a DBS check. Asked once their insurance and right to work are sorted, and never before.
       There's no school work yet, so nothing here may promise any or tell them to pay for a check. */
    if (p === "/api/app/team/school") {
      const d = await body(), ex = await profileOf(env, u.id), ok = await checksOf(env, u.id), n = {}; if (!ex.id || !ok.rtw || !ok.ins) return json({ error: "Please send us everything else first." }, 400);
      if (["yes", "no"].includes(d.want)) n.school = d.want;
      if (["yes", "no"].includes(d.dbs) && !(d.dbs === "no" && ex.d.dbs === "applying")) { n.dbs = d.dbs; n.dbskind = d.dbs === "yes" && ["basic", "enhanced"].includes(d.kind) ? d.kind : ""; n.dbsdate = d.dbs === "yes" && isDate(d.date) && d.date <= today() ? d.date : ""; }
      if (!Object.keys(n).length) return json({ error: "Pick one first." }, 400);
      await env.DB.prepare("UPDATE profiles SET data=json_patch(data,?) WHERE id=?").bind(JSON.stringify(n), ex.id).run(); return json({ ok: true });
    }
    if (p === "/api/app/team/notice-reply") { const ok = await crewReply(env, u.id, await body()); if (ok) await notifyAdmin(env, `${who} replied to a notice`, "See who said what: " + env.SITE_URL + "/admin#inbox"); return json({ ok }); }
    if (p === "/api/app/team/done") {
      const j = await env.DB.prepare("UPDATE jobs SET status='done', updated_at=? WHERE id=? AND team_id=? AND status='accepted' AND date<=? RETURNING id,host_id,date,property_id").bind(now, num((await body()).id), u.id, ahead(1)).first();
      if (!j) return json({ error: "That clean can't be marked as done." }, 400);
      const pname = await env.DB.prepare("SELECT name FROM properties WHERE id=?").bind(j.property_id).first("name");
      await notifyUser(env, j.host_id, "Clean finished", `${pname}, ${j.date}`, "cal"); await tellAbout(env, "h_done", [j.id]);
      await notifyAdmin(env, `Clean done: ${pname}, ${j.date}`, `${who} marked the clean at ${pname} as done.`);
      return json({ ok: true });
    }
    if (p === "/api/app/team/off") { const d = await body(); if (!isDate(d.date)) return json({ error: "date" }, 400);
      await env.DB.batch([env.DB.prepare(d.on ? "INSERT OR IGNORE INTO team_off(user_id,date) VALUES(?,?)" : "DELETE FROM team_off WHERE user_id=? AND date=?").bind(u.id, d.date), dayChanged(env, u.id, d.date, !!d.on)]); return json({ ok: true }); }
    if (p === "/api/app/team/week") return weekApp(env, u.id, await body());
  }
  return json({ error: "not found" }, 404);
}

/* Hosts the back office thinks could use a website: [{crew: contacts.id, due, link}]. If it's slow or down, the admin just goes without. */
const OFFICE = "https://back-office.adrianstandage.workers.dev/";
async function websites(env) {
  if (!env.WEBSITES) return [];
  let t; try { const l = await Promise.race([env.WEBSITES.todo(), new Promise((_, no) => { t = setTimeout(() => no(new Error("slow")), 2000); })]); return l.filter(x => Number.isInteger(x.crew) && String(x.link).startsWith(OFFICE)).slice(0, 20).map(x => ({ crew: x.crew, due: String(x.due), link: x.link })); }
  catch (e) { console.error("Back office not reached:", e && e.message); return []; } finally { clearTimeout(t); }
}

/* ---------- admin side (already authenticated by worker.js) ---------- */
export async function appAdmin(env, req, url) {
  const p = url.pathname;
  if (!p.startsWith("/api/admin/app")) return null;
  const body = async () => { try { return await req.json(); } catch { return {}; } };
  if (p === "/api/admin/app") {
    const sites = websites(env), D = env.DB, [users, jobs, off, props, money, came, each, areas, invoices, stranded, quotes, news, cover, sent, todos, weeks, weekOn] = await D.batch([
      D.prepare("SELECT id,email,role,name,lang,terms,terms_on,fterms,fterms_on,sterms,sterms_on FROM users WHERE off=0 ORDER BY id"),
      D.prepare(`SELECT j.*, p.name pname, p.city, p.country, p.address, h.email hemail, h.name hname, ${isHome("j.host_id")} home, ${JOB_ROUTE} rt FROM jobs j JOIN properties p ON p.id=j.property_id LEFT JOIN users h ON h.id=j.host_id WHERE j.date>=? OR (j.route='full' AND (j.status='done' OR ${OWED}) AND COALESCE(j.crew_paid,'')='') ORDER BY j.date LIMIT 2000`).bind(ahead(-60)),
      D.prepare("SELECT user_id,date FROM team_off WHERE date>=?").bind(today()),
      D.prepare("SELECT id,user_id,name,address,city,country,checkout_time,notes,last_sync,sync_note,CASE WHEN COALESCE(ical_url,'')='' THEN 0 ELSE 1 END cal FROM properties WHERE gone=0 ORDER BY name LIMIT 2000"),
      D.prepare("SELECT contact_id,kind,amount,at FROM money ORDER BY at DESC,id DESC LIMIT 1000"),
      cameIn(D), cameIn(D, london(), true),
      D.prepare("SELECT * FROM areas ORDER BY CASE stage WHEN 'open' THEN 0 WHEN 'on' THEN 1 ELSE 2 END, id"),
      listInvoices(env), strandedJobs(env), listQuotes(env),
      D.prepare("SELECT n.id,n.job_id,n.at,n.kind,n.who,n.note,n.day,n.ok,p.name pname,j.date,u.name wname FROM news n JOIN jobs j ON j.id=n.job_id JOIN properties p ON p.id=j.property_id LEFT JOIN users u ON u.id=n.who ORDER BY n.id DESC LIMIT 80"), coverQuery(env), sentCount(env), listTodos(env),
      D.prepare("SELECT contact_id id,week,days,same,by,at FROM weeks WHERE week>=? LIMIT 2000").bind(monday(london())), D.prepare("SELECT json_extract(v,'$.c_week') v FROM settings WHERE k='msgs'")
    ]);
    const cv = coverRow(cover), lim = cv.lim ? big(cv.lim) : "£ (your insurance limit goes here)", soon = jobs.results.filter(j => j.rt === "full" && j.date >= today() && ["requested", "offered", "accepted"].includes(j.status)).slice(0, 300);
    const asks = await Promise.all(jobs.results.map(j => (j.status === "offered" && j.team_id && j.date >= today() ? jobLink(env, j.id, j.team_id) : ""))); // to send on WhatsApp
    return json({ users: users.results, jobs: jobs.results.map((j, i) => (asks[i] ? { ...j, ask: asks[i] } : j)), off: off.results, props: props.results, money: money.results, came: came.results[0], cameBy: each.results, areas: areas.results, invoices: shapeAll(invoices.results), stranded: stranded.results.map(j => j.id), quotes: quotes.results, news: news.results, sent: sent.results[0], todos: todos.results, sites: await sites, weekOn: !!weekOn.results[0]?.v, weeks: weeks.results.map(w => ({ ...w, days: JSON.parse(w.days) })),
      cover: { ...cv, ready: isOn(cv), v: agreed(cv) }, gaps: await gapsFor(env, soon), plan: await planFor(env), full: { customer: customerTerms(lim, ""), cleaner: cleanerTerms(lim) } });
  }
  { const r = await areaAdmin(env, p, body); if (r) return r; }
  { const r = await newsAdmin(env, p, req, url, body); if (r) return r; }
  if (p === "/api/admin/app/sent") return sentList(env);
  if (p === "/api/admin/app/cleans") return findCleans(env, url);
  if (p === "/api/admin/app/user") {
    const d = await body(); const email = clip(d.email, 200).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Valid email needed" }, 400);
    const role = d.role === "team" ? "team" : "host";
    await env.DB.prepare("INSERT INTO users(email,role,name,lang,created_at) VALUES(?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET role=excluded.role, off=0, name=COALESCE(NULLIF(excluded.name,''),name)").bind(email, role, clip(d.name, 120), LANGS.includes(d.lang) ? d.lang : "en", new Date().toISOString()).run();
    if (role === "team") await linkProfile(env, await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first("id"), email);
    return json({ ok: true });
  }
  if (p === "/api/admin/app/remove") return json({ ok: !!(await removeAccess(env, num((await body()).user_id))) });
  if (p === "/api/admin/app/assign") {
    const d = await body(); const now = new Date().toISOString();
    const j = await env.DB.prepare(`SELECT j.id,j.team_id,j.host_id,j.date,j.status,p.name pname,COALESCE((SELECT COALESCE(i.route,'') FROM invoices i,json_each(i.lines) l WHERE COALESCE(json_extract(l.value,'$.state'),'')='' AND json_extract(l.value,'$.job')=j.id LIMIT 1),${ROUTE}) rt FROM jobs j JOIN properties p ON p.id=j.property_id JOIN users h ON h.id=j.host_id WHERE j.id=?`).bind(num(d.job_id)).first();
    if (!j) return json({ error: "not found" }, 404);
    const to = num(d.team_id), t = to ? await env.DB.prepare("SELECT id FROM users WHERE id=? AND role='team' AND off=0").bind(to).first() : null;
    if (to && !t) return json({ error: "That cleaner isn't on the app." }, 400);
    if (to && to === j.team_id && j.status !== "requested") return json({ ok: true });
    if (to && !(await grown(env, to))) return json({ error: "Tick 18 or over on their page first.", code: "age" }, 400);
    if (to && !(await canWork(env, to, j.date))) return json({ error: NEED + " If it's done, make sure their page has the email they sign in with.", code: "rtw" }, 400);
    if (to && j.rt === "full") { const g = (await gapsFor(env, [{ ...j, team_id: to }]))[j.id]; if (g) return json({ error: "This one can't be offered yet. Still missing: " + g.map(x => x.t).join(". ") + ".", code: "gaps", gaps: g }, 400); }
    const done = await env.DB.prepare(`UPDATE jobs SET team_id=?, status=?, route=${FIX_ROUTE}, updated_at=? WHERE id=? AND status IN ('requested','offered','accepted')`).bind(to || null, to ? "offered" : "requested", now, j.id).run();
    if (!done.meta.changes) return json({ error: "That clean is finished or cancelled." }, 400);
    const news = []; if (j.team_id && j.team_id !== to) news.push({ id: j.id, team_id: j.team_id, kind: "off", pname: j.pname, date: j.date });
    if (to) news.push({ id: j.id, team_id: to, kind: "offered", pname: j.pname, date: j.date });
    await tellTeams(env, news);
    const off = to && await env.DB.prepare("SELECT 1 x FROM team_off WHERE user_id=? AND date=?").bind(to, j.date).first();
    return json({ ok: true, warning: off ? "That team marked this day off." : undefined });
  }
  if (p === "/api/admin/app/crew") return json(await crewAdminData(env));
  if (p === "/api/admin/app/notice") { const ok = await crewPost(env, await body()); return ok ? json({ ok: true }) : json({ error: "Headline needed" }, 400); }
  if (p === "/api/admin/app/price") return json({ ok: await crewPrice(env, await body()) });
  if (p === "/api/admin/app/sync") { await syncAll(env); return json({ ok: true }); }
  return null;
}
