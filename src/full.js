/* The full-price route: for halls and businesses that want one invoice. We send it, for the whole price, and pay the cleaner ourselves.
   The other route is the usual one: the cleaner bills the customer and we only charge our fee.
   A customer's route is contacts.route ("full", or empty for the usual one). A quote, an offered clean and an invoice each keep the route they started with,
   so changing a customer only changes what comes next.
   What our share is, and what the cleaner gets, is only ever shown to Adrian. Rules: payment-model/full-price-route.md in the project files.
   On this route the work is our responsibility, so a clean can't be offered until gapsFor() finds nothing missing. */
import { json, clip } from "./worker.js";

const V = "4", isDay = s => /^\d{4}-\d{2}-\d{2}$/.test(s || ""), today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const LIVE = "COALESCE(json_extract(l.value,'$.state'),'')=''";
/* SQL: a customer's route, from the users row `h`. */
export const ROUTE = "COALESCE((SELECT c.route FROM contacts c WHERE c.kind='host' AND lower(trim(c.email))=h.email AND COALESCE(c.route,'')!='' LIMIT 1),'')";
/* SQL: a clean's route, from the jobs row `j` and its host `h`. Fixed once it's been offered to a cleaner. */
export const JOB_ROUTE = `CASE WHEN j.status IN ('offered','accepted','done') OR COALESCE(j.late,'')!='' THEN COALESCE(j.route,'') ELSE ${ROUTE} END`;
/* SQL: the route a clean takes when it's offered. If it's already on an invoice, that one decides. */
export const FIX_ROUTE = `COALESCE((SELECT COALESCE(i.route,'') FROM invoices i,json_each(i.lines) l WHERE ${LIVE} AND json_extract(l.value,'$.job')=jobs.id LIMIT 1),(SELECT c.route FROM contacts c JOIN users h ON h.id=jobs.host_id WHERE c.kind='host' AND lower(trim(c.email))=h.email AND COALESCE(c.route,'')!='' LIMIT 1),'')`;
/* Cancelled with less than 48 hours' notice, after a cleaner said yes. The database notices by itself, whichever way it was cancelled. jobs.late:
   "ask"  = still charged and the cleaner still paid, until Adrian has looked    "keep" = the same, and he has looked
   "crew" = we cancelled, so the customer gets it back but the cleaner is still paid
   "off"  = the cleaner found other work, or the customer had an emergency: nobody pays */
export const CHARGED = "COALESCE(j.late,'') IN ('ask','keep')", OWED = "COALESCE(j.late,'') IN ('ask','keep','crew')";
const START = "COALESCE(julianday(NEW.date||' '||NULLIF(NEW.checkout_time,'')),julianday(NEW.date||' 09:00'))";
export const LATE = [
  `CREATE TRIGGER IF NOT EXISTS late_on AFTER UPDATE OF status ON jobs WHEN NEW.status='cancelled' AND OLD.status='accepted' AND NEW.route='full' AND ${START}-julianday('now')<2 BEGIN UPDATE jobs SET late='ask' WHERE id=NEW.id; END`,
  "CREATE TRIGGER IF NOT EXISTS late_back AFTER UPDATE OF status ON jobs WHEN OLD.status='cancelled' AND NEW.status<>'cancelled' AND COALESCE(OLD.late,'')<>'' BEGIN UPDATE jobs SET late='' WHERE id=NEW.id; END"
];
export async function setLate(env, d, tell) { // tell = tellTeams, handed in because app.js already loads this file
  if (!["keep", "crew", "off"].includes(d.late)) return json({ error: "Pick one first." }, 400);
  const r = await env.DB.prepare("UPDATE jobs SET late=?,updated_at=? WHERE id=? AND status='cancelled' AND COALESCE(late,'')!='' AND late!=? AND COALESCE(crew_paid,'')='' RETURNING id,team_id,date,(SELECT name FROM properties WHERE id=property_id) pname").bind(d.late, new Date().toISOString(), Number(d.id) || 0, d.late).first();
  if (r && d.late === "off") await tell(env, [{ ...r, kind: "unpaid" }]); // we told them they'd be paid, so tell them that's changed
  return r ? json({ ok: true }) : json({ error: "That clean has changed. Refresh and try again." }, 409);
}
export const PAYS = ["", "two", "after"]; // four weeks ahead, two weeks ahead, after each month
const PAY_LINE = { "": "You pay four weeks ahead. Each invoice is due in 7 days and before the first clean it covers.", two: "You pay two weeks ahead. Each invoice is due in 7 days and before the first clean it covers.", after: "We invoice you after each month. Each invoice is due in 14 days." };
export const big = n => "£" + Number(n || 0).toLocaleString("en-GB");

/* ---------- the two agreements ---------- */
/* DRAFTS. Adrian reads them in the admin and switches them on. Nobody can agree to either before that. Change the words, raise V. */
export const customerTerms = (lim, pay) => [
  "Your agreement is with Adrian Standage, trading as Changeover Crew. We're responsible for the cleaning.",
  "We use self-employed cleaners. We check their right to work and see their insurance before they start. We may send a different cleaner, who will have passed the same checks.",
  "The price, days and what gets cleaned are in your quote. We agree any changes in writing.",
  (PAY_LINE[pay] || PAY_LINE[""]) + " If a payment is 14 days late, we may pause the cleans.",
  "Tell us within 48 hours if something isn't right, with photos if you can. We'll come back and put it right at no cost. If we can't, we'll refund a fair part of that clean's price. This doesn't take away your legal rights.",
  `If something is damaged, tell us as soon as you can and keep it for us to see. Our responsibility for damage is limited to ${lim} for any one event. We never limit our responsibility for death or injury caused by carelessness, or for fraud.`,
  "You tell us about hazards, alarms and anything fragile, and provide a safe place to work.",
  "Cancel a single clean with at least 48 hours' notice and we'll move it or refund it, whichever you prefer. With less than 48 hours' notice, that clean is still charged, because your cleaner has kept the time free. If they find other work for that time, or you had to close for an emergency, we'll move it or refund it. If we cancel, you choose: we move it or refund it. Either of us can end the agreement with four weeks' notice, and we refund any cleans you've paid for after the end date.",
  "If you want to employ or book our cleaner directly within 6 months of their last clean, talk to us first.",
  "The law of England and Wales applies."
];
export const cleanerTerms = lim => [
  "You run your own business. You're not our employee. You can work for anyone else, and say no to any job.",
  "You agree a price for each job with us before you start. We never charge you for finding work.",
  "We agree the result with you. How you do it is up to you, using your own kit and products unless the job says otherwise.",
  "You can send someone else, as long as we've checked their right to work first and your insurance covers them.",
  `You keep public liability insurance of at least ${lim} that covers cleaning. You show us the certificate before you start and each time it renews. Tell us the same day if it's cancelled or changed.`,
  "If a customer reports a real problem with your work within 48 hours, you put it right free of charge, or we take a fair amount off that clean's price.",
  "You're responsible for damage, injury or loss caused by you or anyone you send, including what we have to pay a customer because of it.",
  "Report any accident, damage or lost key to us the same day. Don't admit fault or agree money with the customer.",
  "We pay you weekly by bank transfer. Each payment covers cleans finished at least 48 hours earlier. We pay for good work even if the customer pays us late.",
  "You look after your own income tax. For some jobs, like halls and offices, the law may say we have to take National Insurance from your pay. If so, we tell you before you say yes, take only what the law says, and show you how much. You deal with us, not the customer, about price and payment.",
  "Either of us can end this at any time. For jobs you've already accepted, please give 48 hours' notice.",
  "If we or the customer cancel a clean with less than 48 hours' notice, we still pay you your price for it, unless you find other work for that time or the customer had to close for an emergency. If we or the customer cancel with 48 hours' notice or more, or if you cancel, we don't pay you for that clean."
];

/* ---------- our own cover, and whether the route is switched on ---------- */
const COVER = "SELECT v FROM settings WHERE k='cover'";
const read = r => { try { return JSON.parse(r && r.v) || {}; } catch { return {}; } };
export const coverOf = async env => read(await env.DB.prepare(COVER).first());
export const coverQuery = env => env.DB.prepare(COVER);
export const coverRow = r => read(r.results[0]);
/* What an agreement is stored as. If our limit changes, people agree again. */
export const agreed = c => `${V}, limit ${big(c.lim)}`;
export const isOn = c => !!(c.lim > 0 && c.on && c.onv === V);
const save = (env, c) => env.DB.prepare("INSERT INTO settings(k,v) VALUES('cover',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(JSON.stringify(c)).run();
const limit = v => { const n = Math.round(Number(String(v ?? "").replace(/[£,\s]/g, ""))); return n >= 1e5 && n <= 1e8 ? n : 0; };
export async function saveCover(env, d) {
  const old = await coverOf(env);
  if (d.tax !== undefined) { // what HMRC said, about "ni" (National Insurance) or "cis" (after-builders cleans): "not" ours to run, "todo" = ours but not set up, "run" = ours and it is
    const k = d.tax === "cis" ? "cis" : "ni", v = ["not", "todo", "run"].includes(d.said) ? d.said : ""; if (v && (!isDay(d.day) || d.day > today())) return json({ error: "Add the day they told you." }, 400);
    const c = { ...old, [k]: v, [k + "on"]: v ? d.day : "" }; await save(env, c); return json({ ok: true, cover: c });
  }
  if (d.on !== undefined) { // the terms have been read
    if (d.on && !(old.lim > 0)) return json({ error: "Add your insurance first. Your cover limit goes in the terms." }, 400);
    const c = { ...old, on: d.on ? today() : "", onv: d.on ? V : "" }; await save(env, c); return json({ ok: true, cover: c });
  }
  const c = { who: clip(d.who, 80), no: clip(d.no, 60), lim: limit(d.lim), from: d.from, until: d.until, sub: d.sub === true, el: ["bought", "not"].includes(d.el) ? d.el : "", elon: isDay(d.elon) ? d.elon : "" };
  if (!c.who || !c.no) return json({ error: "Add the insurer and the policy number." }, 400);
  if (!c.lim) return json({ error: "Add the public liability limit in pounds, like 1000000." }, 400);
  if (!isDay(c.from) || !isDay(c.until) || c.until <= c.from) return json({ error: "Check the start and end dates." }, 400);
  if (c.el && (!c.elon || c.elon > today())) return json({ error: "Add the day they told you about employers' liability." }, 400);
  if (!c.el) c.elon = "";
  const all = { ...c, ni: old.ni || "", nion: old.nion || "", cis: old.cis || "", cison: old.cison || "", on: old.on || "", onv: old.onv || "" }; await save(env, all); return json({ ok: true, cover: all });
}

/* ---------- a cleaner's insurance ---------- */
/* contacts.ins (JSON): who, lim, until, on (the day we saw it), and yes/no answers that only warn: ip (it protects us too), work (the thing being cleaned), keys. */
export async function saveIns(env, d) {
  const id = Number(d.id) || 0, now = new Date().toISOString(), yn = v => (["yes", "no"].includes(v) ? v : ""); let v = "", chk = "";
  if (!d.clear) {
    const i = { who: clip(d.who, 80), lim: limit(d.lim), until: d.until, on: today(), ip: yn(d.ip), work: yn(d.work), keys: yn(d.keys) };
    if (!i.who) return json({ error: "Add the insurer's name." }, 400);
    if (!i.lim) return json({ error: "Add the limit in pounds, like 1000000." }, 400);
    if (!isDay(i.until) || i.until < today()) return json({ error: "Add the end date. It can't be in the past." }, 400);
    if (d.seen !== true) return json({ error: "Tick the box to say you've seen the certificate." }, 400);
    v = JSON.stringify(i); chk = "verified";
  }
  const r = await env.DB.prepare("UPDATE contacts SET ins=?,chk_ins=?,updated_at=? WHERE id=? AND kind='cleaner' RETURNING ins,chk_ins,updated_at").bind(v, chk, now, id).first();
  if (r && v) await env.DB.prepare("UPDATE docs SET seen=? WHERE contact_id=? AND seen=''").bind(today(), id).run();
  return r ? json({ ok: true, row: r }) : json({ error: "This person has been deleted." }, 404);
}
const insOf = x => { try { return JSON.parse(x.ins) || null; } catch { return null; } };
const insOk = (i, c, date) => !!(i && i.until >= date && i.lim >= (c.lim || 0));

/* ---------- what's missing before a full-price clean ---------- */
const taxOk = v => v === "not" || v === "run";
/* The inside clean when building work finishes is in the Construction Industry Scheme (HMRC manual CISR14110). If the customer pays us in full and we pay the cleaner,
   Adrian might have to run it, so those stay fee-only until HMRC has answered. Spotted from the words in the quote or the clean's notes. */
export const builders = s => /\bafter[- ]?(the )?(build|refurb|renovat|construction)|\bpost[- ]?(build|construction|refurb|renovation)|\bbuilders?['’]?s?['’]? (final )?clean|\bnew[- ]?build|\bconstruction clean|\bsparkle clean|\bbuilding work/i.test(String(s || ""));
export const buildersOk = c => taxOk(c.cis);
const tail = p => { const d = String(p || "").replace(/\D/g, ""); return d.length > 9 ? d.slice(-10) : ""; };
/* jobs: [{id, date, host_id, team_id}]. Gives back { id: [{k, t}] }, only for cleans with something missing. */
export async function gapsFor(env, jobs) {
  const out = {}; if (!jobs.length) return out;
  const [cv, hosts, teams, people, words] = await env.DB.batch([coverQuery(env),
    env.DB.prepare("SELECT id,fterms FROM users WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify([...new Set(jobs.map(j => j.host_id))])),
    env.DB.prepare("SELECT u.id,lower(u.email) email,(SELECT json_extract(data,'$.phone') FROM profiles WHERE user_id=u.id ORDER BY id DESC LIMIT 1) phone FROM users u WHERE u.id IN (SELECT value FROM json_each(?))").bind(JSON.stringify([...new Set(jobs.map(j => j.team_id).filter(Boolean))])),
    env.DB.prepare("SELECT lower(trim(email)) email,phone,ins FROM contacts WHERE kind='cleaner' AND COALESCE(ins,'')!=''"),
    env.DB.prepare("SELECT j.id,COALESCE(j.notes,'')||' '||COALESCE((SELECT group_concat(what,' ') FROM quotes WHERE job_id=j.id),'') w FROM jobs j WHERE j.id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(jobs.map(j => j.id)))]);
  const c = coverRow(cv);
  for (const j of jobs) {
    const g = [], add = (k, t) => g.push({ k, t });
    if (!(c.lim > 0)) add("cover", "Your own public liability insurance");
    else {
      if (!c.sub) add("cover", "Your insurer's written yes to self-employed cleaners");
      if (j.date < c.from || j.date > c.until) add("cover", "Your insurance doesn't cover this day");
    }
    if (!c.el) add("cover", "An answer on employers' liability insurance");
    // Someone who cleans anything but a private home can be treated as employed for National Insurance, even when self-employed (HMRC manual ESM4018).
    if (!taxOk(c.ni)) add("ni", c.ni === "todo" ? "Payroll, set up for National Insurance" : "HMRC's answer on National Insurance");
    if (!taxOk(c.cis) && builders((words.results.find(w => w.id === j.id) || {}).w)) add("cis", c.cis === "todo" ? "The Construction Industry Scheme, set up for after-builders cleans" : "HMRC's answer on after-builders cleans. Until then, keep it fee-only");
    if (!isOn(c)) add("read", "Read the two agreements and switch them on");
    else if ((hosts.results.find(h => h.id === j.host_id) || {}).fterms !== agreed(c)) add("cust", "Their yes to your terms, from a one-invoice quote");
    if (j.team_id) {
      const u = teams.results.find(t => t.id === j.team_id), t = u && tail(u.phone), all = u ? people.results.filter(p => (p.email && p.email === u.email) || (t && tail(p.phone) === t)).map(insOf).filter(Boolean) : [];
      if (!all.some(i => insOk(i, c, j.date))) add("ins", !all.length ? "The cleaner's insurance certificate" : all.some(i => i.until >= j.date) ? `The cleaner's insurance limit is lower than yours, ${big(c.lim)}` : "The cleaner's insurance runs out before this day");
    }
    if (g.length) out[j.id] = g;
  }
  return out;
}
/* True only when both our insurance and theirs are on record for that day. Nothing else may say anyone is insured. */
export async function bothInsured(env, teamId, date) {
  if (!teamId) return false;
  const g = (await gapsFor(env, [{ id: 0, date, host_id: 0, team_id: teamId }]))[0] || [];
  return !g.some(x => x.k === "cover" || x.k === "ins");
}

/* ---------- Adrian's side ---------- */
export async function saveRoute(env, d) {
  const id = Number(d.id) || 0, route = d.route === "full" ? "full" : "", pay = route && PAYS.includes(d.pay) ? d.pay : "", now = new Date().toISOString();
  // The same customer can be on the list twice, so every entry with their email changes together.
  const r = await env.DB.prepare("UPDATE contacts SET route=?,pay_when=?,updated_at=? WHERE kind='host' AND (id=? OR (trim(COALESCE(email,''))!='' AND lower(trim(email))=(SELECT lower(trim(email)) FROM contacts WHERE id=? AND kind='host')))").bind(route, pay, now, id, id).run();
  return r.meta.changes ? json({ ok: true }) : json({ error: "This person has been deleted." }, 404);
}
/* Marks what we owe a cleaner as paid, or not. It only keeps the record: Adrian pays from his bank. */
export async function crewPaid(env, d) {
  const ids = JSON.stringify((Array.isArray(d.ids) ? d.ids : []).map(Number).filter(Boolean).slice(0, 200)), now = new Date().toISOString();
  const r = d.undo
    ? await env.DB.prepare("UPDATE jobs SET crew_paid='',updated_at=? WHERE id IN (SELECT value FROM json_each(?)) AND COALESCE(crew_paid,'')!='' RETURNING id,price").bind(now, ids).all()
    : await env.DB.prepare("UPDATE jobs SET crew_paid=?,updated_at=? WHERE id IN (SELECT value FROM json_each(?)) AND (status='done' OR (status='cancelled' AND COALESCE(late,'') IN ('ask','keep','crew'))) AND route='full' AND price>0 AND COALESCE(crew_paid,'')='' AND COALESCE(hold,'')='' RETURNING id,price").bind(today(), now, ids).all();
  return r.results.length ? json({ ok: true, total: Math.round(r.results.reduce((t, x) => t + (x.price || 0), 0) * 100) / 100 }) : json({ error: "Nothing changed. Refresh and have another look." }, 409);
}
/* The customer reported a problem: the cleaner's money waits until it's put right. */
export async function holdJob(env, d) {
  const r = await env.DB.prepare("UPDATE jobs SET hold=?,updated_at=? WHERE id=? AND route='full' AND COALESCE(crew_paid,'')=''").bind(d.off ? "" : clip(d.why, 300) || "Problem reported", new Date().toISOString(), Number(d.id) || 0).run();
  return r.meta.changes ? json({ ok: true }) : json({ error: "That clean has changed. Refresh and try again." }, 409);
}
