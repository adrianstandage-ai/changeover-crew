/* The morning email to Adrian, in the app's own voice: how many things need him today, the first one and why, and a button that opens it.
   Written from what's in the app at eight o'clock in London, so it's never the same twice. Nothing to do means no email.
   Follow-ups on hosts are in the back office's email, and so are website jobs. Everything about running the cleaning is in this one. */
import { sendMail, firstName, clip } from "./worker.js";
import { dueNow, london } from "./plan.js";
import { listTodos } from "./todo.js";
import { missingFor } from "./need.js";
import { rtwNotes } from "./rtw.js";
import { profileComplete } from "./app.js";

export const eight = t => { const h = new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" }); return h >= "08:00" && h < "08:30"; };
const late = (d, T) => Math.max(0, Math.round((Date.parse(T) - Date.parse(d)) / 864e5));
const NEED = { email: "an email address", ins: "insurance", insp: "the insurance certificate", price: "prices", hourly: "an hourly rate", days: "the days they can work", kit: "what kit they have", drives: "how they get around", refs: "references" };
const list = l => (l.length > 1 ? l.slice(0, -1).join(", ") + " and " + l.at(-1) : l[0] || "");
/* Why a to-do matters, from what we know this morning rather than when it was written. */
async function whyTodo(env, t) {
  const m = /^need:(\d+)$/.exec(t.go || "");
  if (m) { const l = await missingFor(env, Number(m[1])); return l.length ? `We're still missing ${list(l.map(k => NEED[k]))}. The message is written, you just press send.` : "They've sent everything now. Just tap Done."; }
  if (/^(wa|c):/.test(t.go || "")) return "The message is written, you just read it and press send.";
  if (t.go === "ask") return "Each cleaner's message is written. You read them and press send once.";
  return clip(t.note, 160);
}
/* Every job due by today: right to work first because it's the law, then the longest overdue. */
export async function jobsToday(env, now) {
  const T = london(now), D = env.DB, mine = (await listTodos(env).all()).results.filter(t => t.due <= T).map(t => ({ t: t.title, late: late(t.due, T), to: "todo-" + t.id, todo: t }));
  const [ppl, team] = await D.batch([
    D.prepare(`SELECT id,kind,name,follow_up,status,created_at,(kind='cleaner' AND COALESCE(follow_up,'')!='' AND follow_up<=?) fu FROM contacts c WHERE status NOT IN ('won','lost') AND ((kind='cleaner' AND COALESCE(follow_up,'')!='' AND follow_up<=?)
      OR (status='new' AND COALESCE(follow_up,'')='' AND (kind='host' OR NOT EXISTS(SELECT 1 FROM outbox WHERE contact_id=c.id AND kind IN ('c_need','c_need_you','you'))))) ORDER BY id LIMIT 50`).bind(T, T),
    D.prepare("SELECT u.name,u.email,(SELECT data FROM profiles WHERE user_id=u.id ORDER BY id DESC LIMIT 1) pd FROM users u WHERE u.role='team' AND u.off=0 AND u.created_at<?").bind(new Date(now - 864e5).toISOString())
  ]);
  const own = (await D.prepare("SELECT go FROM todos WHERE COALESCE(done_at,'')=''").all()).results.map(x => x.go), has = id => own.includes("need:" + id) || own.includes("c:" + id);
  const people = ppl.results.filter(c => c.fu || !has(c.id)).map(c => { const f = c.name || "someone"; return c.fu ? { t: `Catch up with ${f}`, why: "You asked to be reminded.", late: late(c.follow_up, T), to: "p-" + c.id } : { t: c.kind === "host" ? `Answer ${f}` : `Say hello to ${f}`, why: c.kind === "host" ? "They asked about cleaning and nobody has replied yet." : "They've joined and haven't heard from you yet.", late: late(london(Date.parse(c.created_at)), T), to: "p-" + c.id }; });
  const rtw = (await rtwNotes(env, T)).map(x => ({ t: "Right to work: " + x.replace(/^- /, ""), why: "They can't work until it's checked. It's the law.", late: 0, to: "crew" }));
  const half = team.results.filter(u => { let d = null; try { d = u.pd ? JSON.parse(u.pd) : null; } catch { /* none */ } return !profileComplete(d); }).map(u => ({ t: `Nudge ${u.name || u.email}`, why: "They haven't finished their app profile, so we can't match them to a clean.", late: 0, to: "crew" }));
  return [...rtw, ...[...mine, ...await dueNow(env, now)].sort((a, b) => b.late - a.late), ...people, ...half];
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ago = n => (n === 1 ? "It was for yesterday." : `It's been waiting ${n} days.`);
export function letter(env, jobs, sent) {
  const j = jobs[0], n = jobs.length, url = `${env.SITE_URL}/admin#${j.to}`, dot = s => s + (/[.?!]$/.test(s) ? "" : "."), hi = "Morning Ade, it's Changeover Crew.", ask = `Can you log in? We've got ${n === 1 ? "1 thing" : n + " things"} to do today${n > 1 ? ", and this one's first" : ""}.`;
  const why = [j.late ? ago(j.late) : "", j.why].filter(Boolean).join(" "), rest = jobs.slice(1, 4).map(x => x.t), more = n - 1 - rest.length, by = sent.length ? `Since your last email from me, I've sent ${sent.length === 1 ? "one" : sent.length} for you: ${list([...new Set(sent)].slice(0, 5))}.` : "";
  const p = (s, x = "") => `<p style="margin:0 0 14px;${x}">${esc(s)}</p>`;
  return { subject: `${j.t}${n > 1 ? `, and ${n - 1} more` : ""}`,
    text: [hi, ask, `${dot(j.t)}\n${why}`.trim(), `Open it: ${url}`, rest.length ? `After that:\n${rest.map(x => "- " + x).join("\n")}${more ? `\n- and ${more} more` : ""}` : "", by].filter(Boolean).join("\n\n"),
    html: `<!doctype html><html lang="en-GB"><head><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#F6EFE3"><div style="max-width:480px;margin:0 auto;padding:22px 18px;font:18px/1.45 Arial,Helvetica,sans-serif;color:#10282A">${p(hi, "font-size:21px;font-weight:bold")}${p(ask)}<div style="background:#fff;border-radius:18px;padding:18px;margin:0 0 16px">${p(j.t, "font-size:21px;font-weight:bold;margin:0 0 8px")}${why ? p(why) : ""}<a href="${esc(url)}" style="display:block;background:#C9431F;color:#fff;text-decoration:none;text-align:center;font-weight:bold;padding:16px;border-radius:30px">Open it</a></div>${rest.length ? p("After that:", "font-weight:bold;margin:0 0 4px") + p(rest.join(", ") + (more ? `, and ${more} more` : "") + ".") : ""}${by ? p(by, "font-size:16px;color:#4b6466") : ""}</div></body></html>` };
}
/* Once a day. The day is claimed first, so it can't go twice. `ok` tells the back office whether to stand in tomorrow. */
export async function hello(env, now = Date.now()) {
  const T = london(now), D = env.DB, last = JSON.parse((await D.prepare("SELECT v FROM settings WHERE k='hello'").first("v")) || "{}"); if (last.day === T) return false;
  const c = await D.prepare("INSERT INTO settings(k,v) VALUES('hello',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v WHERE json_extract(v,'$.day')!=? RETURNING k").bind(JSON.stringify({ ...last, day: T, ok: false }), T).first(); if (!c) return false;
  const jobs = await jobsToday(env, now); let at = last.at || "";
  if (jobs.length) {
    if (jobs[0].todo) jobs[0].why = await whyTodo(env, jobs[0].todo);
    const s = (await D.prepare("SELECT COALESCE((SELECT name FROM contacts WHERE id=o.contact_id),(SELECT name FROM contacts WHERE lower(trim(email))=o.email ORDER BY id DESC LIMIT 1),(SELECT name FROM users WHERE email=o.email),'') name FROM outbox o WHERE o.kind NOT IN ('login','you','c_need_you') AND COALESCE(o.ok,1)=1 AND o.at>? ORDER BY o.id LIMIT 40").bind(at || new Date(now - 864e5).toISOString()).all()).results.map(x => firstName(x.name).replace(/^there$/, "someone"));
    const m = letter(env, jobs, s); await sendMail(env, env.ADMIN_EMAIL, m.subject, m.text, m.html); at = new Date(now).toISOString();
  }
  await D.prepare("UPDATE settings SET v=? WHERE k='hello'").bind(JSON.stringify({ day: T, ok: true, at })).run(); return jobs.length > 0;
}
/* Is this email looking after the cleaning jobs? Not if the last one failed. */
export async function helloOn(env) { const v = await env.DB.prepare("SELECT v FROM settings WHERE k='hello'").first("v"); return !v || JSON.parse(v).ok !== false; }
