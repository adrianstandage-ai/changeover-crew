/* Planning ahead: what each clean still needs, by when, and who it lands on if it's forgotten.
   Most steps clear by themselves, because the app can see they're done. The rest Adrian ticks off. Both live here, so the admin, the emails and
   the back office all say the same thing.
   The deadlines: a cleaner needs their week about a week ahead, so a yes, the checks and the way in are due 7 days before, and picking someone 10 days
   before. Payment is due 4 days before, so there are still two clear days to put a clean on hold and let the cleaner take other work.
   A clean booked late gets shorter deadlines, never one that had already gone when it was booked.
   Emails only ever go to Adrian. Nothing here writes to a host or a cleaner, and nothing here reads out an address or a door code. */
import { WorkerEntrypoint } from "cloudflare:workers";
import { json, sendMail } from "./worker.js";
import { ensure } from "./schema.js";
import { listTodos } from "./todo.js";
import { sentLines } from "./outbox.js";
import { helloOn } from "./hello.js";
import { isHome } from "./app.js";
import { canWork, grown, covers } from "./rtw.js";
import { notifyUser } from "./push.js";
import { tellAbout } from "./news.js";
import { JOB_ROUTE, gapsFor } from "./full.js";

const DAY = 864e5, SEE = 24, BACK = 7, SOON = 14; // cleans this far ahead and behind; things due this soon
const add = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10), gap = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / DAY);
export const london = t => new Date(t).toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const say = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const near = (d, T) => { const n = gap(d, T); return n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : say(d); };
const first = (n, or) => String(n || "").trim().split(/[\s@]+/)[0].slice(0, 40) || or;
const tail = p => { const d = String(p || "").replace(/\D/g, ""); return d.length > 9 ? d.slice(-10) : ""; };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const HOLD = c => `If you hear nothing by two days before, tell ${c} it's on hold so they can take other work.`;

/* One entry per step. t = what to do, no = what's wrong, why = who it lands on, now = what to do about it at that point (l = days to go).
   must = can't be ticked by hand, because the real thing is one tap away in the app and ticking would hide a problem.
   Ticking "yes" or "after" does the real thing: it records the cleaner's yes, or marks the clean done. */
const STEPS = {
  who: { days: 10, must: () => 1, t: () => "Pick a cleaner", no: x => `Nobody is booked to clean ${x.place}`, why: x => x.full || x.home ? `${x.h} would have nobody cleaning that day.` : `${x.h}'s next guests would walk into a dirty place.`,
    now: (x, l) => l > 3 ? "Offer it today, so there's time to ask someone else if they say no." : l > 1 ? "Offer it, then ring them. If it's a no, go straight to the next one." : `Ring round now. If nobody can do it, tell ${x.h} today so they can find someone.` },
  yes: { days: 7, must: x => x.full, t: x => `Get a yes from ${x.c}`, no: x => `${x.c} hasn't said yes to ${x.place}`, why: x => `If it's a no, you need time to find someone else, or ${x.h} has no cleaner.`,
    now: (x, l) => l > 3 ? `Nudge ${x.c}. No answer by tomorrow? Offer it to someone else.` : `Ring ${x.c}, don't text. No answer in a couple of hours? Offer it to someone else.` },
  rtw: { days: 7, must: () => 1, t: x => `Check ${x.c}'s right to work`, no: x => `${x.c}'s right to work isn't checked for that day`, why: x => `${x.c} can't do the clean until it is, and ${x.h} would be left without one.`, now: (x, l) => l > 3 ? "It takes a few minutes once you have what you need." : "Do it today, or give the clean to someone who's checked." },
  ins: { days: 7, t: x => `See ${x.c}'s insurance`, no: x => x.s.ins === "out" ? `${x.c}'s insurance runs out before that day` : `You haven't seen ${x.c}'s insurance`, why: x => `If something gets broken, ${x.h} and ${x.c} could be left to argue over who pays.`, now: () => "Ask for a photo of the certificate." },
  paper: { days: 10, must: () => 1, t: () => "Finish the paperwork", no: x => `Paperwork is missing for ${x.place}`, why: x => `On one invoice the work is down to you, so it can't go ahead without it. Still missing: ${x.s.paper}.`, now: () => "Open the clean and it takes you to each one." },
  way: { days: 7, t: x => x.s.way === "addr" ? "Get the address" : "Get the way in", no: x => x.s.way === "addr" ? `There's no address for ${x.place}` : `Nobody's told us how to get in to ${x.place}`, why: x => `${x.c || "Your cleaner"} could be stood outside a locked door.`,
    now: (x, l) => l > 3 ? `Message ${x.h}. ${HOLD(x.c || "your cleaner")}` : l > 1 ? `Ring ${x.h}, don't text. ${HOLD(x.c || "your cleaner")}` : `Ring ${x.h} now. No answer? Tell ${x.c || "your cleaner"} before they set off.` },
  terms: { days: 7, t: x => `Get ${x.h} to agree the terms`, no: x => `${x.h} hasn't agreed the terms`, why: x => `Nothing's settled on the fee, and ${x.c || "the cleaner"} won't get ${x.h}'s number in the app.`, now: (x, l) => l > 3 ? "They agree when they book in the app, so ask them to look." : `Ring ${x.h} and talk it through.` },
  pay: { days: x => x.s.pay === "none" ? 7 : 4, must: x => x.s.pay !== "none", t: x => x.s.pay === "none" ? `Send ${x.h} the invoice` : x.s.pay === "told" ? `Check ${x.h}'s payment is in` : `Get paid by ${x.h}`,
    no: x => x.s.pay === "none" ? `${x.h} hasn't had an invoice for ${x.place}` : x.s.pay === "told" ? `${x.h} says they've paid, and you haven't checked` : `${x.h} hasn't paid yet`, why: x => `It isn't booked until it's paid, and ${x.c} is keeping the day free.`,
    now: (x, l) => x.s.pay === "none" ? "Send it now. It takes a minute." : x.s.pay === "told" ? "Look in your bank, then tap It's in." : l > 3 ? `Message ${x.h}. ${HOLD(x.c)}` : `Ring ${x.h}. ${l > 1 ? HOLD(x.c) : `Then decide today if it goes ahead, and tell ${x.c}.`}` },
  told: { days: 2, t: x => `Tell ${x.c} where they're going`, no: x => `${x.c} doesn't know if they're working ${x.when}`, why: x => `They'll be wondering, or taking another job. Then ${x.h} has no cleaner.`, now: () => "Send them their plan on WhatsApp. It's already written." },
  after: { days: -1, t: () => "Check it got done", no: x => `Nobody has marked ${x.place} as done`, why: x => `If ${x.c} didn't turn up, you want to know before ${x.h} rings you.`, now: x => `Ask ${x.c}, then tick it off.` }
};
const ORDER = ["who", "yes", "paper", "rtw", "ins", "way", "terms", "pay", "told", "after"];
/* A tick belongs to the day and the person it was about. Move the clean or change the cleaner, and it needs doing again. */
const mark = (k, j) => (["ins", "told"].includes(k) ? `${j.date}/${j.team_id}` : "");

const JOBS = `SELECT j.id,j.date,j.status,j.team_id,j.host_id,j.property_id,j.created_at,${JOB_ROUTE} rt,p.name place,
  CASE WHEN trim(COALESCE(p.address,''))='' THEN 'addr' WHEN trim(COALESCE(p.notes,''))='' AND trim(COALESCE(j.notes,''))='' THEN 'in' ELSE '' END way,
  h.name hname,h.email hemail,h.terms,${isHome("j.host_id")} home,t.name tname,lower(t.email) temail,t.off toff,
  (SELECT json_extract(data,'$.phone') FROM profiles WHERE user_id=t.id AND json_valid(data) ORDER BY id DESC LIMIT 1) tphone,
  (SELECT c.pay_when FROM contacts c WHERE c.kind='host' AND lower(trim(c.email))=h.email AND c.route='full' LIMIT 1) pay_when,
  (SELECT CASE WHEN i.status='sent' AND COALESCE(i.told_on,'')!='' THEN 'told' ELSE i.status END FROM invoices i,json_each(i.lines) l WHERE i.host_id=j.host_id AND i.status IN ('sent','paid','free') AND COALESCE(json_extract(l.value,'$.state'),'')='' AND json_extract(l.value,'$.job')=j.id LIMIT 1) inv,
  EXISTS(SELECT 1 FROM contacts c WHERE c.kind='host' AND lower(trim(c.email))=h.email AND instr(COALESCE(c.notes,''),'CC-'||printf('%04d',j.id)||' invoiced')>0) noted,
  (SELECT MAX(at) FROM news n WHERE n.job_id=j.id AND n.kind='offered') offered_at,(SELECT MAX(at) FROM news n WHERE n.job_id=j.id AND n.kind='yes') yes_at,(SELECT MAX(at) FROM news n WHERE n.job_id=j.id AND n.kind='moved') moved_at
  FROM jobs j JOIN properties p ON p.id=j.property_id LEFT JOIN users h ON h.id=j.host_id LEFT JOIN users t ON t.id=j.team_id
  WHERE j.date>=? AND j.date<=? AND (j.status='accepted' OR (j.date>=? AND j.status IN ('requested','offered'))) ORDER BY j.date,j.id LIMIT 400`;

const insured = (l, d) => { let out = ""; for (const x of l) { let i = null; try { i = JSON.parse(x.ins); } catch { /* none typed in */ } if (i ? i.until >= d : x.chk_ins === "verified") return "ok"; if (i) out = "out"; } return out; };

/* Every clean from a week ago to three weeks ahead, with its steps. ok = done; hand = Adrian ticked it; wait = not its turn yet. */
export async function planFor(env, now = Date.now()) {
  const T = london(now), [js, people, ticks, sw] = await env.DB.batch([
    env.DB.prepare(JOBS).bind(add(T, -BACK), add(T, SEE), T),
    env.DB.prepare("SELECT lower(trim(email)) email,phone,rtw,rtw_date,rtw_how,rtw_until,ins,chk_ins FROM contacts WHERE kind='cleaner'"),
    env.DB.prepare("SELECT k.job_id,k.k,k.fp FROM ticks k JOIN jobs j ON j.id=k.job_id WHERE j.date>=? AND k.k NOT LIKE 'mail:%'").bind(add(T, -BACK)),
    env.DB.prepare("SELECT json_extract(v,'$.c_day') d FROM settings WHERE k='msgs'")
  ]);
  const jobs = js.results, by = new Set(ticks.results.map(x => `${x.job_id}|${x.k}|${x.fp}`)), auto = !!(sw.results[0] && sw.results[0].d);
  const gaps = await gapsFor(env, jobs.filter(j => j.rt === "full" && j.date >= T)), groups = {};
  const list = jobs.map(j => {
    const left = gap(j.date, T), full = j.rt === "full", yes = j.status === "accepted", c = j.team_id ? first(j.tname || j.temail, "the cleaner") : "";
    const mine = people.results.filter(p => (p.email && p.email === j.temail) || (tail(j.tphone) && tail(p.phone) === tail(j.tphone)));
    const s = { ins: j.team_id ? insured(mine, j.date) : "", way: j.way, pay: j.noted ? "paid" : j.inv === "sent" ? "sent" : j.inv || "none", paper: (gaps[j.id] || []).map(g => g.t.charAt(0).toLowerCase() + g.t.slice(1)).join(", ") };
    const x = { place: j.place, when: near(j.date, T), h: first(j.hname || j.hemail, "the host"), c, s, full, home: j.home };
    const keys = left < 0 ? ["after"] : ORDER.filter(k => k !== "after" && (k === "paper" || !["ins", "terms"].includes(k) || !full) && (k !== "paper" || full) && !(k === "pay" && full && j.pay_when === "after"));
    const seen = { who: !!j.team_id, yes, rtw: mine.some(p => covers(p, j.date)), ins: s.ins === "ok", paper: !gaps[j.id], way: !j.way, terms: Number(j.terms) >= 4, pay: s.pay === "paid" || s.pay === "free", told: auto, after: false };
    const from = { yes: j.offered_at, pay: j.yes_at, told: j.yes_at }, steps = keys.map(k => {
      const d = STEPS[k], must = d.must && d.must(x), hand = !must && !seen[k] && by.has(`${j.id}|${k}|${mark(k, j)}`), ok = seen[k] || hand;
      const wait = !ok && (["yes", "rtw", "ins"].includes(k) ? !j.team_id : ["pay", "told"].includes(k) ? !yes : false);
      let days = typeof d.days === "function" ? d.days(x) : d.days, due = add(j.date, -days);
      // Never due before there was a fair chance to do it: a day after it was booked, moved, offered or confirmed.
      const since = [j.created_at, j.moved_at, from[k]].filter(Boolean).sort().at(-1); if (left >= 0 && since) { const fair = add(london(since), 1); if (fair > due) due = fair < j.date ? fair : j.date > T || k === "who" ? add(j.date, -1) : j.date; }
      return { k, t: k === "yes" && ok ? `${c} said yes` : d.t({ ...x, c: c || "the cleaner" }), ok, ...(hand && { hand: 1 }), ...(wait && { wait: 1 }), ...(must && { must: 1 }), due, ...(!ok && !wait && { late: Math.max(0, gap(T, due)), no: d.no(x), why: d.why(x), now: d.now(x, left) }) };
    });
    // One problem that touches many cleans is one thing to do. It's shown on the first of them.
    const heads = [];
    for (const st of steps) {
      if (st.ok || st.wait) continue;
      const g = { way: "p" + j.property_id, terms: "h" + j.host_id, pay: `h${j.host_id}${j.rt}${s.pay}`, rtw: "t" + j.team_id, ins: "t" + j.team_id + s.ins, told: "t" + j.team_id }[st.k], key = g && st.k + g, was = key && groups[key];
      if (was && (st.k !== "told" || gap(j.date, was.date) < 7)) { was.st.also.push(j.id); continue; }
      st.also = []; if (key) groups[key] = { st, date: j.date }; heads.push(st.k);
    }
    return { id: j.id, date: j.date, left, place: j.place, when: x.when, team_id: j.team_id, steps, heads };
  });
  return { today: T, jobs: list };
}
/* The steps worth showing now, soonest first: [{j, st}]. */
const open = plan => plan.jobs.flatMap(j => j.steps.filter(st => j.heads.includes(st.k) && gap(st.due, plan.today) <= SOON).map(st => ({ j, st }))).sort((a, b) => (a.st.due < b.st.due ? -1 : a.st.due > b.st.due ? 1 : a.j.date < b.j.date ? -1 : 1));
/* Urgent: overdue with three days or less to go, or not sorted the day before. "" means the morning email has it. */
const stage = ({ j, st }) => (j.left < 0 ? "" : j.left === 0 ? "today" : j.left === 1 ? "last" : j.left <= 3 && st.late > 0 ? "close" : "");

export async function tick(env, d) {
  const id = Number(d.id) || 0, k = String(d.k || ""), plan = await planFor(env), j = plan.jobs.find(x => x.id === id), st = j && j.steps.find(x => x.k === k);
  if (!st || (!st.ok && st.wait)) return json({ error: "That clean has changed. Refresh and have another look." }, 409);
  if (st.must) return json({ error: "This one clears by itself once it's filled in." }, 400);
  if (["yes", "after"].includes(k) && !d.on) return json({ error: "That's saved on the clean now." }, 400);
  if (k === "yes" && st.ok || k === "after" && st.ok) return json({ ok: true, n: 1 });
  if (k === "yes") { // they told Adrian themselves, so it's saved as if they'd tapped Yes
    if (!(await grown(env, j.team_id))) return json({ error: "Tick 18 or over on their page first." }, 400);
    if (!(await canWork(env, j.team_id, j.date))) return json({ error: "Check their right to work first." }, 400);
    const r = await env.DB.prepare("UPDATE jobs SET status='accepted',updated_at=? WHERE id=? AND team_id=? AND status='offered' RETURNING host_id").bind(new Date().toISOString(), id, j.team_id).first();
    if (!r) return json({ error: "That clean has changed. Refresh and have another look." }, 409);
    await notifyUser(env, r.host_id, "Cleaner confirmed", `${j.place}, ${j.date}`, "cal"); await tellAbout(env, "h_yes", [id]);
    return json({ ok: true, n: 1 });
  }
  if (k === "after") {
    const r = await env.DB.prepare("UPDATE jobs SET status='done',updated_at=? WHERE id=? AND status='accepted' RETURNING id").bind(new Date().toISOString(), id).first();
    return r ? json({ ok: true, n: 1 }) : json({ error: "That clean has changed. Refresh and have another look." }, 409);
  }
  const ids = [id, ...(d.on && st.also || [])], rows = (await env.DB.prepare("SELECT id,date,team_id FROM jobs WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(ids)).all()).results;
  await env.DB.batch(rows.map(r => d.on ? env.DB.prepare("INSERT OR IGNORE INTO ticks(job_id,k,fp,at) VALUES(?,?,?,?)").bind(r.id, k, mark(k, r), new Date().toISOString()) : env.DB.prepare("DELETE FROM ticks WHERE job_id=? AND k=? AND fp=?").bind(r.id, k, mark(k, r))));
  return json({ ok: true, n: rows.length });
}

/* ---------- emails, to Adrian only ---------- */
const more = st => (st.also && st.also.length ? ` (and ${st.also.length} more ${st.also.length === 1 ? "clean" : "cleans"})` : "");
const line = (T, { j, st }) => st.late > 0 ? `${st.no}${more(st)}. The clean ${j.left < 0 ? "was" : "is"} ${near(j.date, T)}, and this is ${st.late === 1 ? "a day" : st.late + " days"} late. ${st.why}` : `${st.t}${st.t.includes(j.place) ? "" : ", " + j.place}${more(st)}. By ${near(st.due, T)}, for the clean on ${say(j.date)}.`;
/* The routine half, for the one morning email: what's late but not urgent yet, and what's due in the next week. Repeats daily until it's done. */
export async function routine(env, now) {
  const plan = await planFor(env, now), l = open(plan).filter(o => !stage(o)), T = plan.today, mine = (await listTodos(env).all()).results.map(t => ({ ...t, n: gap(t.due, T), dot: /[.?!]$/.test(t.title) ? "" : "." })), why = t => (t.note && !/^wa:/.test(t.go) ? " " + t.note : "");
  const late = mine.filter(t => t.n < 0).map(t => `${t.title}${t.dot} You were going to do this ${t.n === -1 ? "yesterday" : "by " + say(t.due)}, and it still isn't done. Why?${why(t)}`), soon = mine.filter(t => t.n >= 0 && t.n < 7).map(t => `${t.title}${t.dot} ${t.n ? "By " + near(t.due, T) : "Today"}.${why(t)}`);
  return { late: late.concat(l.filter(o => o.st.late > 0).sort((a, b) => a.j.left - b.j.left).map(o => line(plan.today, o))), soon: soon.concat(l.filter(o => !o.st.late && gap(o.st.due, plan.today) < 7).map(o => line(plan.today, o))) };
}
/* The clean steps due by today, for our own morning email. The urgent ones have an email of their own. */
export async function dueNow(env, now) {
  const plan = await planFor(env, now); return open(plan).filter(o => !stage(o) && o.st.due <= plan.today).map(({ j, st }) => ({ t: `${st.t}${st.t.includes(j.place) ? "" : ", " + j.place}${more(st)}`, why: st.why, late: st.late || 0, to: "clean-" + j.id }));
}
const OPENER = { close: "These should be done by now and they're not. What's stopping you?", last: "It's tomorrow, and this still isn't done. Why? Please stop and sort it now.", today: "It's today, and this still isn't done. Drop everything else." };
/* The urgent half. Each problem is emailed once at each stage: overdue and close, the day before, and on the day. */
export async function complain(env, now = Date.now()) {
  const plan = await planFor(env, now), T = plan.today, all = open(plan).map(o => ({ ...o, s: stage(o) })).filter(o => o.s);
  if (!all.length) return 0;
  const at = new Date(now).toISOString(), fp = o => `${o.j.date}/${o.j.team_id || ""}/${o.st.t}`;
  const got = await env.DB.batch(all.map(o => env.DB.prepare("INSERT OR IGNORE INTO ticks(job_id,k,fp,at) VALUES(?,?,?,?) RETURNING job_id").bind(o.j.id, `mail:${o.s}:${o.st.k}`, fp(o), at)));
  const l = all.filter((_, i) => got[i].results.length); if (!l.length) return 0;
  const rank = ["today", "last", "close"], worst = rank.find(s => l.some(o => o.s === s)), top = l.filter(o => o.s === worst)[0], cleans = [...new Set(l.map(o => o.j))].sort((a, b) => a.left - b.left);
  const body = cleans.map(j => `${j.place.toUpperCase()}, ${cap(near(j.date, T))}${j.left > 1 ? ` (${j.left} days to go)` : ""}\n\n` + l.filter(o => o.j === j).map(({ st }) => `${st.no}${more(st)}.${st.late > 0 ? ` This was due ${near(st.due, T)}.` : ""}\nWho it hurts: ${st.why}\nDo this: ${st.now}`).join("\n\n") + `\n\nOpen it: ${env.SITE_URL}/admin#clean-${j.id}`).join("\n\n----------\n\n");
  const subject = `${worst === "close" ? `${top.j.left} days to go` : cap(near(top.j.date, T))}: ${top.st.no}${l.length > 1 ? `, and ${l.length - 1} more` : ""}`;
  try { await sendMail(env, env.ADMIN_EMAIL, subject, `Adrian,\n\n${OPENER[worst]}\n\n${body}\n\n----------\n\nAlready sorted? Open it and tick it off, and I'll stop asking.`); }
  catch (e) { await env.DB.batch(l.map(o => env.DB.prepare("DELETE FROM ticks WHERE job_id=? AND k=? AND fp=?").bind(o.j.id, `mail:${o.s}:${o.st.k}`, fp(o)))); throw e; } // not sent, so it can go next time
  return l.length;
}

/* The back office reads the routine half through this. `own` = our eight o'clock email has it, so theirs leaves it out. Only our own Workers can call it. No addresses, door codes or prices. */
export class Plan extends WorkerEntrypoint {
  async morning() { await ensure(this.env); const r = await routine(this.env); try { r.sent = await sentLines(this.env); } catch { r.sent = []; } try { if (await helloOn(this.env)) r.own = true; } catch { /* they keep it */ } return r; }
}
