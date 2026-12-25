/* "Are your days the same next week?" Asked once a week, answered with one tap, no sign-in needed.
   An answer belongs to one person and one week (table `weeks`, by its Monday) and wins over their usual days.
   The email starts OFF like every automatic message: Adrian turns on "Same days next week?" in the admin. */
import { json, sign, same, limited } from "./worker.js";
import { mail } from "./app.js";
import { isOn } from "./news.js";
import { notifyUsers } from "./push.js";
import { PEOPLE, whole } from "./need.js";
import { covers } from "./rtw.js";

export const WEEK = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const add = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10), london = (t = Date.now()) => new Date(t).toLocaleDateString("en-CA", { timeZone: "Europe/London" });
export const monday = d => add(d, -((new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7));
const isWeek = w => /^20\d\d-\d\d-\d\d$/.test(w || "") && !Number.isNaN(Date.parse(w)) && monday(w) === w;
/* This week and the next few can be answered. A week that's over can't. */
const open = w => isWeek(w) && w >= monday(london()) && w <= add(monday(london()), 28);

const NAMES = { en: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], ro: ["luni", "marți", "miercuri", "joi", "vineri", "sâmbătă", "duminică"] };
const list = (l, and) => (l.length > 1 ? l.slice(0, -1).join(", ") + and + l.at(-1) : l[0] || "");
const span = (w, l) => { const f = (d, o) => new Date(d + "T12:00:00Z").toLocaleDateString(l === "ro" ? "ro-RO" : "en-GB", { ...o, timeZone: "UTC" }), z = add(w, 6), m = { day: "numeric", month: "long" }; return `${f(w, w.slice(5, 7) === z.slice(5, 7) ? { day: "numeric" } : m)} ${l === "ro" ? "–" : "to"} ${f(z, m)}`; };
/* x: {first, week, days, link}. `text` is the plain email, `html` the same with two buttons, `wa` the version for WhatsApp. */
export function weekLetter(x, lang = "en") {
  const l = lang === "ro" ? "ro" : "en", named = x.first && x.first !== "there" ? x.first : "", d = list(x.days.map(k => NAMES[l][WEEK.indexOf(k)]), l === "ro" ? " și " : " and "), s = span(x.week, l), hi = named ? " " + named : "";
  const w = l === "ro"
    ? { title: `${named ? named + ", a" : "A"}celeași zile și săptămâna viitoare?`, a: `Bună${hi},`, b: `De obicei poți lucra ${d}.`, c: `Rămâne la fel săptămâna viitoare (${s})?`, yes: "Da, la fel", no: "Nu, schimb zilele", e: "Sau răspunde direct la acest email.", wa: `Apasă da sau schimbă zilele aici:\n${x.link}\n\nSau răspunde-mi aici.`, th: "Mulțumim," }
    : { title: `${named ? named + ", s" : "S"}ame days next week?`, a: `Hi${hi},`, b: `You're usually free on ${d}.`, c: `Is next week (${s}) the same?`, yes: "Yes, same days", no: "No, change them", e: "Or just reply to this email.", wa: `Tap yes or change your days here:\n${x.link}\n\nOr just reply here.`, th: "Thanks," };
  const e = v => String(v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]), p = v => `<p style="margin:0 0 16px">${e(v)}</p>`, btn = (h, t, st) => `<a href="${e(h)}" style="display:block;text-align:center;text-decoration:none;font-weight:700;font-size:20px;padding:18px 20px;border-radius:40px;margin:0 0 12px;${st}">${e(t)}</a>`;
  return { title: w.title, short: `${w.b} ${w.c}`, text: `${w.a}\n\n${w.b}\n\n${w.c}\n\n${w.yes}:\n${x.link}&a=yes\n\n${w.no}:\n${x.link}\n\n${w.e}\n\n${w.th}\nAdrian\nChangeover Crew`, wa: `${w.a}\n\n${w.b} ${w.c}\n\n${w.wa}\n\n${w.th}\nAdrian, Changeover Crew`,
    html: `<!doctype html><html lang="${l}"><body style="margin:0;background:#FBF7F0"><div style="max-width:480px;margin:0 auto;padding:28px 22px;font:18px/1.5 Arial,sans-serif;color:#10282A">${p(w.a)}${p(w.b)}<p style="margin:0 0 22px;font-size:22px;line-height:1.35;font-weight:700">${e(w.c)}</p>${btn(x.link + "&a=yes", w.yes, "background:#17744f;color:#ffffff")}${btn(x.link, w.no, "background:#f0e5d2;color:#10282A")}<p style="margin:22px 0 16px">${e(w.e)}</p><p style="margin:0">${e(w.th)}<br>Adrian<br>Changeover Crew</p></div></body></html>` };
}
export function sampleWeek() { return { first: "Maria", week: add(monday(london()), 7), days: ["mon", "wed", "fri"], link: "https://changeovercrew.co.uk/week?c=example" }; }

const key = async (env, id, w) => (await sign(env, `week${id}/${w}`)).slice(0, 24);
export const weekLink = async (env, id, w) => `${env.SITE_URL}/week?c=${id}-${w}-${await key(env, id, w)}`;
const usualOf = p => WEEK.filter(d => ((p.avail || {})[d] || []).length);
/* What we'd expect that week if they said nothing: their usual days, minus any they've marked off. */
const plan = (usual, off, w) => usual.filter(d => !off.includes(add(w, WEEK.indexOf(d))));

/* Everything about one person's week. x is a person from need.js. */
async function look(env, x, w) {
  const D = env.DB, [row, off, jobs] = await D.batch([D.prepare("SELECT days,same FROM weeks WHERE contact_id=? AND week=?").bind(x.id, w), D.prepare("SELECT date FROM team_off WHERE user_id=? AND date BETWEEN ? AND ?").bind(x.uid || 0, w, add(w, 6)), D.prepare("SELECT date FROM jobs WHERE team_id=? AND status IN ('accepted','done') AND date BETWEEN ? AND ?").bind(x.uid || 0, w, add(w, 6))]);
  const usual = usualOf(x.p), said = row.results[0], booked = WEEK.filter((_, i) => jobs.results.some(j => j.date === add(w, i)));
  return { usual, booked, plan: plan(usual, off.results.map(o => o.date), w), said: said ? { days: JSON.parse(said.days), same: !!said.same } : null };
}
/* d: {same:true} or {days:["mon",...]}. A day with a clean they've said yes to stays: getting out of that goes through Adrian. */
async function save(env, x, w, d, by) {
  const s = await look(env, x, w), want = d.same ? s.plan : Array.isArray(d.days) ? WEEK.filter(k => d.days.includes(k)) : null; if (!want) return null;
  const days = WEEK.filter(k => want.includes(k) || s.booked.includes(k)), like = String(days) === String(WEEK.filter(k => s.usual.includes(k) || s.booked.includes(k))) ? 1 : 0, D = env.DB, off = x.uid ? s.usual.filter(k => !days.includes(k)) : [];
  await D.batch([
    D.prepare("INSERT INTO weeks(contact_id,week,days,same,by,at) VALUES(?,?,?,?,?,?) ON CONFLICT(contact_id,week) DO UPDATE SET days=excluded.days,same=excluded.same,by=excluded.by,at=excluded.at").bind(x.id, w, JSON.stringify(days), like, by, new Date().toISOString()),
    ...(x.uid ? [D.prepare("DELETE FROM team_off WHERE user_id=? AND date BETWEEN ? AND ?").bind(x.uid, w, add(w, 6)), ...off.map(k => D.prepare("INSERT OR IGNORE INTO team_off(user_id,date) VALUES(?,?)").bind(x.uid, add(w, WEEK.indexOf(k))))] : [])
  ]);
  return { days, same: !!like };
}
const person = async (env, where, v) => { const c = await env.DB.prepare(PEOPLE + where).bind(v).first(); return c ? whole(env, c) : null; };
const byUser = (env, uid) => person(env, " AND u.id=? ORDER BY c.id DESC LIMIT 1", uid);

/* The page behind the email. Opening it shows the question; nothing is saved until the page itself asks. */
export async function weekApi(env, req, url) {
  if (await limited(env, req, "week", 60, 600e3)) return json({ error: "Too many tries. Please wait a few minutes." }, 429);
  const m = /^(\d+)-(\d{4}-\d\d-\d\d)-(\w{24})$/.exec(url.searchParams.get("c") || ""), bad = json({ error: "This link doesn't work. Please message Adrian." }, 400);
  if (!m || !same(m[3], await key(env, m[1], m[2]))) return bad;
  if (!open(m[2])) return json({ error: "That week has passed. Thank you anyway." }, 400);
  const x = await person(env, " AND c.id=?", Number(m[1])); if (!x) return bad;
  if (req.method === "POST") { let b; try { b = await req.json(); } catch { b = null; } if (!b || !(await save(env, x, m[2], b, "link"))) return json({ error: "That didn't save. Please try again." }, 400); }
  return json({ ok: true, first: x.first, lang: x.lang, week: m[2], app: !!x.uid, ...(await look(env, x, m[2])) });
}
/* From inside the app. */
export async function weekApp(env, uid, d) {
  if (!open(d.week)) return json({ error: "That week has passed. Thank you anyway." }, 400);
  const x = await byUser(env, uid), r = x && await save(env, x, d.week, d, "app"); return r ? json({ ok: true, ...r }) : json({ error: "That didn't save. Please try again." }, 400);
}
/* For the app: what they've said for this week and after. null when they aren't on our people list, so there's nothing to answer. */
export async function weeksOf(env, email) {
  const r = await env.DB.prepare("SELECT c.id,w.week,w.days,w.same FROM (SELECT id FROM contacts WHERE kind='cleaner' AND status!='lost' AND lower(trim(email))=lower(trim(?)) ORDER BY id DESC LIMIT 1) c LEFT JOIN weeks w ON w.contact_id=c.id AND w.week>=?").bind(email, monday(london())).all();
  return r.results.length ? r.results.filter(x => x.week).map(x => ({ week: x.week, days: JSON.parse(x.days), same: !!x.same })) : null;
}
/* A single day off, marked or cleared on the calendar, keeps that week's answer right too. */
export function dayChanged(env, uid, date, off) {
  const k = WEEK[(new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7];
  return env.DB.prepare(`UPDATE weeks SET same=0,days=(SELECT json_group_array(value) FROM (SELECT value FROM json_each(weeks.days) WHERE value!=?1${off ? "" : " UNION ALL SELECT ?1"})) WHERE week=?2 AND contact_id=(SELECT c.id FROM contacts c JOIN users u ON u.email=lower(trim(c.email)) WHERE u.id=?3 AND c.kind='cleaner' AND c.status!='lost' ORDER BY c.id DESC LIMIT 1)`).bind(k, monday(date), uid);
}
/* Adrian fills it in for someone who told him on WhatsApp or the phone. */
export async function weekAdmin(env, d) {
  if (!open(d.week)) return json({ error: "That week has passed." }, 400);
  const x = await person(env, " AND c.id=?", Number(d.id) || 0); if (!x) return json({ error: "This person has been deleted." }, 404);
  if (d.clear) { await env.DB.prepare("DELETE FROM weeks WHERE contact_id=? AND week=?").bind(x.id, d.week).run(); return json({ ok: true }); }
  const r = await save(env, x, d.week, d, "you"); return r ? json({ ok: true, ...r }) : json({ error: "Pick their days." }, 400);
}
/* The WhatsApp message for next week, ready to send from the admin. */
export async function weekAsk(env, x, off = []) { const w = add(monday(london()), 7), days = plan(usualOf(x.p), off, w); return days.length ? weekLetter({ first: x.first, week: w, days, link: await weekLink(env, x.id, w) }, x.lang).wa : ""; }

/* Thursday at 11:00 in London, about the week that starts on Monday. Only to cleaners who are ready to work and haven't answered yet. Once a week each. */
export const thursday = t => { const [d, h] = new Date(t).toLocaleString("sv-SE", { timeZone: "Europe/London" }).split(" "); return new Date(d + "T00:00:00Z").getUTCDay() === 4 && ["11", "12"].includes(h.slice(0, 2)); };
export async function weekRound(env, t = Date.now()) {
  if (!(await isOn(env, "c_week"))) return 0;
  const T = london(t), w = add(monday(T), 7), D = env.DB, since = new Date(t - 5 * 864e5).toISOString();
  const [ps, offs] = await D.batch([D.prepare(PEOPLE + " AND trim(COALESCE(c.email,''))!='' AND NOT EXISTS(SELECT 1 FROM weeks WHERE contact_id=c.id AND week=?) AND NOT EXISTS(SELECT 1 FROM outbox WHERE contact_id=c.id AND kind='c_week' AND at>?) ORDER BY c.id LIMIT 500").bind(w, since), D.prepare("SELECT user_id,date FROM team_off WHERE date BETWEEN ? AND ?").bind(w, add(w, 6))]);
  const go = [];
  for (const c of ps.results) { if (go.length >= 14) break; const x = await whole(env, c), days = plan(usualOf(x.p), offs.results.filter(o => o.user_id === x.uid).map(o => o.date), w); if (x.need.length || !x.seen || !covers(x, w) || !days.length) continue; go.push({ x, email: x.email.trim().toLowerCase(), m: weekLetter({ first: x.first, week: w, days, link: await weekLink(env, x.id, w) }, x.lang) }); }
  if (!go.length) return 0;
  // Written down first, so two runs can't ask the same person twice.
  const got = await D.batch(go.map(g => D.prepare("INSERT INTO outbox(at,email,contact_id,kind,subject) SELECT ?,?,?,'c_week',? WHERE NOT EXISTS(SELECT 1 FROM outbox WHERE contact_id=? AND kind='c_week' AND at>?) RETURNING id").bind(new Date(t).toISOString(), g.email, g.x.id, g.m.title, g.x.id, since)));
  const mine = go.map((g, i) => ({ ...g, n: got[i].results[0]?.id })).filter(g => g.n); if (!mine.length) return 0;
  const ok = await Promise.all(mine.map(g => mail(env, g.email, g.m.title, g.m.text, { unlisted: true, html: g.m.html })));
  await D.batch(mine.map((g, i) => D.prepare("UPDATE outbox SET ok=? WHERE id=?").bind(ok[i] ? 1 : 0, g.n)));
  await notifyUsers(env, mine.filter(g => g.x.uid).map(g => ({ id: g.x.uid, title: g.m.title, body: g.m.short, tab: "home" })), 25);
  return mine.length;
}
