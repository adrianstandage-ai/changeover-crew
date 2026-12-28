/* The story of every clean, and the messages people get about it.
   `news` fills itself: database triggers below write a line whenever a clean is booked, offered, confirmed, moved, cancelled or done.
   A 'told' line is one message we sent: who to, about which day, and whether the email was accepted (ok). It holds no wording or address. */
import { json, clip, firstName } from "./worker.js";
import { notifyUsers } from "./push.js";
import { mail, SAY, isHome } from "./app.js";
import { jobLink } from "./joblink.js";
import { letterFor, SAMPLE_ASK } from "./need.js";
import { weekLetter, sampleWeek } from "./week.js";
import { readyLetter, sampleReady } from "./ready.js";

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const on = (name, when, kind, who = "NEW.team_id", note = "''") => `CREATE TRIGGER IF NOT EXISTS news_${name} AFTER ${when} BEGIN INSERT INTO news(job_id,at,kind,who,note,day) VALUES(NEW.id,${NOW},'${kind}',${who},${note},NEW.date); END`;
export const STORY = [
  on("booked", "INSERT ON jobs", "booked", "NEW.host_id", "COALESCE(NEW.source,'')"),
  on("moved", "UPDATE OF date ON jobs WHEN NEW.date IS NOT OLD.date", "moved", "NEW.team_id", "COALESCE(OLD.date,'')"),
  on("offered", "UPDATE OF status,team_id ON jobs WHEN NEW.status='offered' AND NEW.date IS OLD.date AND (OLD.status<>'offered' OR NEW.team_id IS NOT OLD.team_id)", "offered"),
  on("yes", "UPDATE OF status ON jobs WHEN NEW.status='accepted' AND OLD.status<>'accepted'", "yes"),
  on("off", "UPDATE OF status,team_id ON jobs WHEN NEW.status='requested' AND OLD.status IN ('offered','accepted')", "off", "OLD.team_id"),
  on("back", "UPDATE OF status ON jobs WHEN NEW.status='requested' AND OLD.status='cancelled'", "back"),
  on("cancelled", "UPDATE OF status ON jobs WHEN NEW.status='cancelled' AND OLD.status<>'cancelled'", "cancelled", "OLD.team_id"),
  on("done", "UPDATE OF status ON jobs WHEN NEW.status='done' AND OLD.status<>'done'", "done")
];

/* ---------- messages ---------- */
/* Every new automatic message starts OFF. Adrian turns each one on in the admin, under Messages. `at: 1` ones go out in the early evening. */
const app = "https://changeovercrew.co.uk/app";
const day = (d, l = "en") => new Date(d + "T12:00:00Z").toLocaleDateString({ ro: "ro-RO", it: "it-IT" }[l] || "en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
export const MSGS = {
  c_need: { to: "team", name: "What we still need from you", when: "The morning after they join, and once more a week later. Only if something's missing", whole: letterFor, sample: () => SAMPLE_ASK },
  c_ready: { to: "team", name: "You're ready, here's the app", when: "The morning after nothing's missing and you've checked their right to work. It gives them their app login too", whole: readyLetter, sample: sampleReady },
  c_week: { to: "team", name: "Same days next week?", when: "Thursday at 11am. Only to cleaners who are ready to work and haven't answered yet", whole: weekLetter, sample: sampleWeek },
  h_booked: { to: "host", name: "We've got your booking", when: "Straight after a host books",
    en: j => [`We've got your booking: ${j.pname}`, `Thanks, your clean at ${j.pname} on ${day(j.date)}${j.more ? ` and ${j.more} more` : ""} is in.\n\nWe're finding your cleaner now. We'll tell you as soon as one says yes.`] },
  h_yes: { to: "host", name: "Your cleaner is confirmed", when: "When a cleaner says yes", push: false, // their phone already buzzes for this
    en: j => [`Cleaner confirmed: ${j.pname}`, `Good news. A cleaner is confirmed for ${j.pname} on ${day(j.date)}.\n\nPlease check the door code, parking and notes are up to date in the app, so they can get straight on.`] },
  h_look: { to: "host", name: "Still looking", when: "3 days before, if nobody has said yes", at: 1,
    en: j => [`Still finding your cleaner: ${j.pname}`, `We don't have a cleaner confirmed yet for ${j.pname} on ${day(j.date)}. We're still on it.\n\nIf you have someone who could step in, please line them up just in case. We'll tell you the moment we have a yes.`] },
  h_day: { to: "host", name: "Your clean is tomorrow", when: "The evening before", at: 1,
    en: j => [`Tomorrow: your clean at ${j.pname}`, `Your cleaner is booked for ${j.pname} tomorrow, ${day(j.date)}, after your guests leave at ${j.checkout_time || "11:00"}.\n\nLast chance to check the door code and notes in the app.`] },
  h_done: { to: "host", name: "Your clean is finished", when: "When a cleaner marks it done", push: false,
    en: j => [`All done: ${j.pname}`, `Your clean at ${j.pname} is finished.\n\nHappy with it? You can book the same again in the app. If something isn't right, tell us today and we'll sort it out.`] },
  c_day: { to: "team", name: "You have a clean tomorrow", when: "The evening before", at: 1,
    en: j => [`Tomorrow: ${j.pname}`, `You have a clean tomorrow, ${day(j.date)}, at ${j.pname}. Guests are out by ${j.checkout_time || "11:00"}${j.next_checkin === "same day" ? ", and new guests arrive the same day" : ""}.\n\nThe address and notes are in the app.`],
    ro: j => [`Mâine: ${j.pname}`, `Ai o curățenie mâine, ${day(j.date, "ro")}, la ${j.pname}. Oaspeții pleacă până la ${j.checkout_time || "11:00"}${j.next_checkin === "same day" ? ", iar alți oaspeți sosesc în aceeași zi" : ""}.\n\nAdresa și notele sunt în aplicație.`],
    it: j => [`Domani: ${j.pname}`, `Hai una pulizia domani, ${day(j.date, "it")}, a ${j.pname}. Gli ospiti escono entro le ${j.checkout_time || "11:00"}${j.next_checkin === "same day" ? ", e i nuovi ospiti arrivano lo stesso giorno" : ""}.\n\nIndirizzo e note sono nell'app.`] },
  c_wait: { to: "team", name: "Please say yes or no", when: "A day after an offer, if they haven't answered", at: 1,
    en: j => [`Can you do this clean? ${j.pname}`, `We offered you a clean at ${j.pname} on ${day(j.date)} and haven't heard back. Please say yes or no below. No is fine, we just need to know.`],
    ro: j => [`Poți face această curățenie? ${j.pname}`, `Ți-am oferit o curățenie la ${j.pname}, ${day(j.date, "ro")}, și nu avem încă un răspuns. Te rugăm să spui da sau nu mai jos. Nu e nicio problemă dacă nu poți.`],
    it: j => [`Puoi fare questa pulizia? ${j.pname}`, `Ti abbiamo proposto una pulizia a ${j.pname}, ${day(j.date, "it")}, e non abbiamo ancora risposta. Rispondi sì o no qui sotto. Va bene anche un no.`] },
  c_change: { to: "team", name: "The details changed", when: "When a host changes the time, address or notes",
    en: j => [`New details: ${j.pname}`, `The host changed the details for ${j.pname}, your clean on ${day(j.date)}. Guests are out by ${j.checkout_time || "11:00"}.\n\nPlease read the notes again in the app.`],
    ro: j => [`Detalii noi: ${j.pname}`, `Gazda a schimbat detaliile pentru ${j.pname}, curățenia ta din ${day(j.date, "ro")}. Oaspeții pleacă până la ${j.checkout_time || "11:00"}.\n\nTe rugăm să citești din nou notele în aplicație.`],
    it: j => [`Nuovi dettagli: ${j.pname}`, `L'host ha cambiato i dettagli per ${j.pname}, la tua pulizia di ${day(j.date, "it")}. Gli ospiti escono entro le ${j.checkout_time || "11:00"}.\n\nRileggi le note nell'app.`] }
};
const OPEN = { en: "Open the app: ", ro: "Deschide aplicația: ", it: "Apri l'app: " };
/* A home has no guests, so the same message says when to start instead. The Romanian and Italian lines aren't checked by a native speaker yet. */
const HOMELY = [[/after your guests leave at (\S+?)\./, "from $1."], [/Guests are out by ([^,.]+)(, and new guests arrive the same day)?\./, "Start from $1."], [/Oaspeții pleacă până la ([^,]+?)(, iar alți oaspeți sosesc în aceeași zi)?\.(?=\n|$)/, "Curățenia este de la $1."], [/Gli ospiti escono entro le ([^,]+?)(, e i nuovi ospiti arrivano lo stesso giorno)?\.(?=\n|$)/, "La pulizia è dalle $1."]];
const homely = (j, t) => j.home ? HOMELY.reduce((s, [a, b]) => s.replace(a, b), t) : t;
const words = (k, j, lang) => { if (MSGS[k].whole) return MSGS[k].whole(MSGS[k].sample(), lang); const [title, raw] = (MSGS[k][lang] || MSGS[k].en)(j), text = homely(j, raw), l = MSGS[k][lang] ? lang : "en"; return { title, text: text + `\n\n${j.link ? SAY[l] + j.link : OPEN[l] + app + (j.id && MSGS[k].to === "team" ? "#job-" + j.id : "")}\n\nChangeover Crew`, short: text.split("\n")[0] }; };
const switches = async env => { try { return JSON.parse(await env.DB.prepare("SELECT v FROM settings WHERE k='msgs'").first("v") || "{}"); } catch { return {}; } };

export const isOn = async (env, k) => !!(await switches(env))[k];

/* Puts a line in the story for messages already sent. List of {job_id, who, date, ok}. */
export const told = (env, key, list) => { list = list.filter(x => x.job_id); return list.length ? env.DB.batch(list.map(x => env.DB.prepare(`INSERT INTO news(job_id,at,kind,who,note,day,ok) VALUES(?,${NOW},'told',?,?,?,?)`).bind(x.job_id, x.who ?? null, key, x.date || "", x.ok === undefined ? null : x.ok ? 1 : 0))) : null; };
/* Sends one of the messages above, but only if Adrian has it on. Never throws: a message is never worth losing a booking for.
   List of {id (the clean), who, email, lang, pname, date, ...}. Each is claimed in the story first, so it can't go twice. */
async function send(env, key, list) {
  if (!list.length) return 0;
  const m = MSGS[key], out = await Promise.all(list.map(async j => { if (key === "c_wait") j = { ...j, link: await jobLink(env, j.id, j.who) }; const w = words(key, j, j.lang || "en"); return { id: j.who, title: w.title, body: w.short, tab: "cal", ok: await mail(env, j.email, w.title, w.text), n: j.n }; }));
  if (m.push !== false) await notifyUsers(env, out, 25);
  await env.DB.batch(out.map(o => env.DB.prepare("UPDATE news SET ok=? WHERE id=?").bind(o.ok ? 1 : 0, o.n)));
  return out.length;
}
async function claim(env, key, list) {
  const r = await env.DB.batch(list.map(j => env.DB.prepare(`INSERT INTO news(job_id,at,kind,who,note,day) SELECT ?,${NOW},'told',?,?,? WHERE NOT EXISTS(SELECT 1 FROM news WHERE job_id=? AND kind='told' AND note=? AND who=? AND day=?${key === "c_change" ? ` AND at>strftime('%Y-%m-%dT%H:%M:%fZ','now','-10 minutes')` : ""}) RETURNING id`).bind(j.id, j.who, key, j.date, j.id, key, j.who, j.date)));
  return list.map((j, i) => ({ ...j, n: r[i].results[0]?.id })).filter(j => j.n);
}
export async function tell(env, key, list) {
  try { if (!list.length || !(await switches(env))[key]) return 0; return await send(env, key, await claim(env, key, list)); }
  catch (e) { console.error("Message not sent:", key, e && e.name); return 0; }
}
const JOB = `SELECT j.id,j.date,j.checkout_time,j.next_checkin,p.name pname,u.id who,u.email,u.lang,${isHome("j.host_id")} home FROM jobs j JOIN properties p ON p.id=j.property_id JOIN users u ON u.off=0 AND u.id=`;
export const tellAbout = async (env, key, ids) => { try { if (!(await switches(env))[key]) return 0; } catch { return 0; } return tell(env, key, (await env.DB.prepare(`${JOB}${MSGS[key].to === "host" ? "j.host_id" : "j.team_id"} WHERE j.id IN (SELECT value FROM json_each(?)) ORDER BY j.date LIMIT 12`).bind(JSON.stringify(ids)).all()).results); };

/* The evening round: 5:30, 6:30 and 7:30 in London, up to 14 people a time (the free plan allows 50 outside calls a visit). */
const EACH = 14, wall = t => { const [d, h] = new Date(t).toLocaleString("sv-SE", { timeZone: "Europe/London" }).split(" "); return { d, h: Number(h.slice(0, 2)), m: Number(h.slice(3, 5)) }; };
export const evening = t => { const w = wall(t); return w.h >= 17 && w.h <= 19 && w.m >= 30; };
/* When the "what we still need" emails go: 10:00 in London. */
export const morning = t => { const w = wall(t); return w.h === 10 && w.m < 30; };
export async function round(env, t = Date.now()) {
  const sw = await switches(env), T = wall(t).d, plus = n => new Date(Date.parse(T) + n * 864e5).toISOString().slice(0, 10), fresh = "NOT EXISTS(SELECT 1 FROM news n WHERE n.job_id=j.id AND n.kind='told' AND n.note=? AND n.who=u.id AND n.day=j.date)";
  const asks = {
    c_day: ["j.team_id WHERE j.status='accepted' AND j.date=?", plus(1)], h_day: ["j.host_id WHERE j.status='accepted' AND j.date=?", plus(1)],
    c_wait: ["j.team_id WHERE j.status='offered' AND j.date>=? AND j.updated_at<?", T, new Date(t - 20 * 36e5).toISOString()],
    h_look: ["j.host_id WHERE j.status IN ('requested','offered') AND j.date>=? AND j.date<=?", plus(1), plus(3)]
  };
  const keys = Object.keys(asks).filter(k => sw[k]); if (!keys.length) return 0;
  const rows = await env.DB.batch(keys.map(k => env.DB.prepare(`${JOB}${asks[k][0]} AND ${fresh} ORDER BY j.date,j.id LIMIT ${EACH}`).bind(...asks[k].slice(1), k)));
  let left = EACH, sent = 0;
  for (const [i, k] of keys.entries()) { const l = rows[i].results.slice(0, left); if (!l.length) continue; left -= l.length; sent += await tell(env, k, l); }
  return sent;
}

/* ---------- the admin ---------- */
const SAMPLE = { link: "", pname: "Seaview Flat", date: "2027-01-16", checkout_time: "11:00", next_checkin: "same day" };
/* A test only ever goes to Adrian, and takes the same road as the real one, so it proves who it comes from. */
const tryOut = (env, k) => { const w = words(k, k === "c_wait" ? { ...SAMPLE, link: "https://changeovercrew.co.uk/job?c=practice" } : SAMPLE, "en"); return mail(env, env.ADMIN_EMAIL, "Test: " + w.title, w.text, { like: true, html: w.html }); };
/* Tests asked for from outside the admin: settings row `msgs_test`, a list of messages. Taken once, on the next half hour. */
export async function queuedTests(env) {
  try {
    const v = await env.DB.prepare("DELETE FROM settings WHERE k='msgs_test' RETURNING v").first("v"); if (!v) return 0;
    const ks = JSON.parse(v).filter(k => Object.hasOwn(MSGS, k)).slice(0, 3), out = {}; for (const k of ks) out[k] = await tryOut(env, k);
    await env.DB.prepare("INSERT INTO settings(k,v) VALUES('msgs_tested',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(JSON.stringify({ at: new Date().toISOString(), out })).run();
    return ks.length;
  } catch (e) { console.error("Test not sent:", e && e.name); return 0; }
}
/* One message Adrian asked for, to people he named, at a set time. It waits in settings as `note_once`: {at, ids, subject, text}, with {first} for their name.
   Deleting that line stops it. It's taken off the list before anything is sent, so it can never go twice, and it's dropped if it's more than three hours late. */
export async function noteOnce(env, now = Date.now()) {
  try {
    const v = await env.DB.prepare("DELETE FROM settings WHERE k='note_once' AND json_extract(v,'$.at')<=? RETURNING v").bind(new Date(now).toISOString()).first("v"); if (!v) return 0;
    const n = JSON.parse(v), out = { at: new Date(now).toISOString(), sent: [], bad: [], late: now - Date.parse(n.at) > 3 * 3600e3 };
    if (!out.late) for (const c of (await env.DB.prepare("SELECT id,name,email FROM contacts WHERE id IN (SELECT value FROM json_each(?)) AND status!='lost' AND email LIKE '%@%' ORDER BY id LIMIT 20").bind(JSON.stringify(n.ids)).all()).results)
      (await mail(env, c.email.trim(), n.subject, n.text.replaceAll("{first}", firstName(c.name))) ? out.sent : out.bad).push(c.id);
    await env.DB.prepare("INSERT INTO settings(k,v) VALUES('note_sent',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(JSON.stringify(out)).run();
    return out.sent.length;
  } catch (e) { console.error("Note not sent:", e && e.name); return 0; }
}
/* These have always gone out and stay on: without them a cleaner could turn up to a clean that isn't theirs. */
const ALWAYS = [["team", "A new clean is offered", "When you pick a cleaner"], ["team", "A clean moved, please confirm", "When the booking's dates change"], ["team", "A clean was cancelled", "When it stops being theirs"], ["host", "Cleaner confirmed, phone buzz", "When a cleaner says yes"], ["host", "Clean finished, phone buzz", "When a cleaner marks it done"], ["both", "You sent a message", "When you reply in the app"]];
export async function newsAdmin(env, p, req, url, body) {
  if (p === "/api/admin/app/story") return json({ story: (await env.DB.prepare("SELECT n.*,u.name wname,u.role FROM news n LEFT JOIN users u ON u.id=n.who WHERE n.job_id=? ORDER BY n.id LIMIT 200").bind(Number(url.searchParams.get("job")) || 0).all()).results });
  if (p === "/api/admin/app/msgs" && req.method === "GET") {
    const sw = await switches(env);
    return json({ list: Object.entries(MSGS).map(([k, m]) => { const w = words(k, SAMPLE, "en"); return { k, to: m.to, name: m.name, when: m.when, on: !!sw[k], title: w.title, text: w.text }; }), always: ALWAYS.map(([to, name, when]) => ({ to, name, when })), email: !!env.RESEND_API_KEY });
  }
  if (p === "/api/admin/app/msgs") {
    const d = await body(), k = Object.hasOwn(MSGS, d.k) ? d.k : ""; if (!k) return json({ error: "No such message" }, 400);
    if (d.test) return json({ ok: await tryOut(env, k) });
    await env.DB.prepare("INSERT INTO settings(k,v) VALUES('msgs',json_object(?,json(?))) ON CONFLICT(k) DO UPDATE SET v=json_set(v,'$.'||?,json(?))").bind(k, d.on ? "true" : "false", k, d.on ? "true" : "false").run();
    return json({ ok: true, on: !!d.on });
  }
  /* Adrian writes to one person. It lands in their app, buzzes their phone and goes to their email. */
  if (p === "/api/admin/app/msg") {
    const d = await body(), text = clip(d.body, 1500), u = await env.DB.prepare("SELECT id,email,lang FROM users WHERE id=? AND off=0").bind(Number(d.user_id) || 0).first();
    if (!text) return json({ error: "Write a few words first" }, 400); if (!u) return json({ error: "They don't have the app" }, 404);
    await env.DB.batch([env.DB.prepare("INSERT INTO crew_msgs(user_id,body,at,us,seen) VALUES(?,?,?,1,0)").bind(u.id, text, new Date().toISOString()), env.DB.prepare("UPDATE crew_msgs SET seen=1 WHERE user_id=? AND us=0").bind(u.id)]);
    const sent = await mail(env, u.email, u.lang === "ro" ? "Mesaj de la Adrian, Changeover Crew" : "A message from Adrian, Changeover Crew", `${text}\n\n${OPEN[u.lang] || OPEN.en}${app}`, { kind: "you" });
    await notifyUsers(env, [{ id: u.id, title: u.lang === "ro" ? "Mesaj de la Adrian" : "Message from Adrian", body: text.slice(0, 120), tab: "msgs" }]);
    return json({ ok: true, sent });
  }
  if (p === "/api/admin/app/msg/seen") { await env.DB.prepare("UPDATE crew_msgs SET seen=1 WHERE user_id=? AND us=0").bind(Number((await body()).user_id) || 0).run(); return json({ ok: true }); }
  return null;
}
