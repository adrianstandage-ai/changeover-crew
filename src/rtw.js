/* Right to work: the law since 1 October 2026 for matching services, self-employed cleaners included.
   No cleaner is offered a clean, confirms one or shows on the public Teams page until their check is filled in,
   and any permission end date must cover the day of the clean. Kept on contacts:
   rtw ("yes"), rtw_date, rtw_how, rtw_until (blank = no end date), rtw_by.
   Only those facts are stored here. Never add share codes or passport copies: the proof is kept outside the app. */
import { json } from "./worker.js";

export const HOW = ["share", "passport", "papers", "company"];
export const NEED = "Check their right to work first.";
export const plusDays = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
/* A company with its own team checks its own people. It counts once both have signed the company agreement (contacts.firm:
   {name, no, signed}) and its insurance certificate, typed into contacts.ins, is in date. Single cleaners are checked one by one. */
const read = s => { try { return JSON.parse(s) || null; } catch { return null; } };
export const firmOf = c => { const f = c && read(c.firm); return f && f.name ? f : null; };
export const covers = (c, date) => {
  const f = firmOf(c), i = f && read(c.ins);
  if (f) return !!(f.signed && f.signed <= date && i && i.until >= date);
  return !!(c && c.rtw === "yes" && c.rtw_date && c.rtw_how && (!c.rtw_until || c.rtw_until >= date));
};
const tail = p => { const d = String(p || "").replace(/\D/g, ""); return d.length > 9 ? d.slice(-10) : ""; };
/* The same person can be a contact and an app login. They are matched by email, or by the phone on their app profile, as the admin does. */
/* Checks follow the email someone signs in with, and nothing else. A cleaner types their own phone number, so matching on it
   would let anyone who knows a checked cleaner's number borrow their checks. */
const mine = (list, u) => list.filter(c => c.email && c.email === u.email);
const CHECKED = "SELECT lower(trim(email)) email,phone,rtw,rtw_date,rtw_how,rtw_until,firm,ins FROM contacts WHERE kind='cleaner' AND (rtw='yes' OR COALESCE(firm,'')!='')";
const PHONE = "(SELECT json_extract(data,'$.phone') FROM profiles WHERE user_id=u.id ORDER BY id DESC LIMIT 1) phone";

/* Jobs are for over-18s only: they tick it when they join, or Adrian ticks it for them. No date of birth is kept. */
export async function grown(env, uid) {
  const [u, c, p] = await env.DB.batch([env.DB.prepare(`SELECT lower(u.email) email,${PHONE} FROM users u WHERE u.id=?`).bind(uid), env.DB.prepare("SELECT id,lower(trim(email)) email,phone FROM contacts WHERE kind='cleaner'"),
    env.DB.prepare("SELECT user_id,contact_id,json_extract(data,'$.adult') adult FROM profiles WHERE json_extract(data,'$.adult') IS NOT NULL")]);
  if (!u.results[0]) return false;
  const ids = new Set(mine(c.results, u.results[0]).map(x => x.id));
  const theirs = p.results.filter(x => x.user_id === uid || ids.has(x.contact_id));
  // "no" = we know they're under 18, so filling the form in again doesn't undo it. Only Adrian's tick does.
  return theirs.some(x => x.adult === "yes") && !theirs.some(x => x.adult === "no");
}

export async function canWork(env, uid, date) {
  if (!(await grown(env, uid))) return false;
  const [u, c] = await env.DB.batch([env.DB.prepare(`SELECT lower(u.email) email,${PHONE} FROM users u WHERE u.id=?`).bind(uid), env.DB.prepare(CHECKED)]);
  return !!u.results[0] && mine(c.results, u.results[0]).some(x => covers(x, date));
}

/* What a cleaner is told about their own checks: yes or no only, never dates or details. */
export async function checksOf(env, uid) {
  const [u, c] = await env.DB.batch([env.DB.prepare(`SELECT lower(u.email) email,${PHONE} FROM users u WHERE u.id=?`).bind(uid), env.DB.prepare("SELECT lower(trim(email)) email,phone,rtw,rtw_date,rtw_how,rtw_until,firm,ins,chk_ins,chk_ref,EXISTS(SELECT 1 FROM docs WHERE contact_id=contacts.id AND seen='') cert FROM contacts WHERE kind='cleaner'")]);
  const day = plusDays(0), l = u.results[0] ? mine(c.results, u.results[0]) : [];
  const insured = x => { let i = null; try { i = JSON.parse(x.ins); } catch {} return i ? i.until >= day : x.chk_ins === "verified"; };
  return { rtw: l.some(x => covers(x, day)), ins: l.some(insured), cert: l.some(x => x.cert), ref: l.some(x => x.chk_ref === "verified") };
}

/* Lines for the morning email: booked cleans that nobody checked, and permissions that end within 30 days. Nothing is cancelled. */
export async function rtwNotes(env, today) {
  const [jobs, c, ends] = await env.DB.batch([
    env.DB.prepare(`SELECT j.date,p.name pname,lower(u.email) email,COALESCE(u.name,u.email) who,${PHONE} FROM jobs j JOIN users u ON u.id=j.team_id JOIN properties p ON p.id=j.property_id WHERE j.date>=? AND j.status IN ('offered','accepted') ORDER BY j.date`).bind(today),
    env.DB.prepare(CHECKED),
    env.DB.prepare("SELECT name,rtw_until FROM contacts WHERE kind='cleaner' AND rtw='yes' AND rtw_until!='' AND rtw_until<=? AND status!='lost' ORDER BY rtw_until").bind(plusDays(30))
  ]);
  return jobs.results.filter(j => !mine(c.results, j).some(x => covers(x, j.date))).map(j => `- ${j.who}: booked at ${j.pname} on ${j.date}, right to work not checked for that day`)
    .concat(ends.results.map(x => `- ${x.name}: permission to work ${x.rtw_until < today ? "ended" : "ends"} ${x.rtw_until}, check it again`));
}

/* Marks a cleaner as a company with its own team. `signed` is the day the agreement was signed by both, or empty until then. */
export async function saveFirm(env, d) {
  const id = Number(d.id) || 0, cut = (v, n) => String(v || "").trim().slice(0, n);
  let v = "";
  if (!d.clear) {
    const name = cut(d.name, 120), signed = cut(d.signed, 10);
    if (!name) return json({ error: "Add the company's name." }, 400);
    if (signed && (!/^\d{4}-\d{2}-\d{2}$/.test(signed) || signed > plusDays(1))) return json({ error: "The signed day can't be in the future." }, 400);
    v = JSON.stringify({ name, no: cut(d.no, 20), signed });
  }
  const r = await env.DB.prepare("UPDATE contacts SET firm=?,updated_at=? WHERE id=? AND kind='cleaner' RETURNING firm,updated_at").bind(v, new Date().toISOString(), id).first();
  return r ? json({ ok: true, row: r }) : json({ error: "This person has been deleted." }, 404);
}

/* Saved on its own, never half filled in. */
export async function saveCheck(env, d) {
  const id = Number(d.id) || 0, day = v => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : ""), now = new Date().toISOString();
  let v = ["", "", "", "", ""];
  if (!d.clear) {
    const date = day(d.date), until = day(d.until), by = String(d.by || "").trim().slice(0, 80);
    if (!HOW.includes(d.how)) return json({ error: "Pick how you checked." }, 400);
    if (!date || date > plusDays(1)) return json({ error: "Add the day you checked. It can't be in the future." }, 400);
    if (d.until && (!until || until < date)) return json({ error: "The end date is before the day you checked." }, 400);
    if (!by) return json({ error: "Add who checked it." }, 400);
    if (d.seen !== true) return json({ error: "Tick the box to say it's really them and you've kept a copy." }, 400);
    v = ["yes", date, d.how, until, by];
  }
  const r = await env.DB.prepare("UPDATE contacts SET rtw=?,rtw_date=?,rtw_how=?,rtw_until=?,rtw_by=?,updated_at=? WHERE id=? AND kind='cleaner' RETURNING *").bind(...v, now, id).first();
  return r ? json({ ok: true, row: r }) : json({ error: "This person has been deleted." }, 404);
}
