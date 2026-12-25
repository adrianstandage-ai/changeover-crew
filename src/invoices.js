/* One invoice, for one clean or several. Two kinds, by `route`:
   empty  = our booking fee only. The cleaner bills the host for the rest. Never the cleaner's money, and never their bank details.
   "full" = the whole price (see src/full.js). `price` on a line is what we owe the cleaner and `fee` is our share, so the customer pays both added up.
            They only ever see the total. Only our share goes on fee_due and fee_paid, so the cleaner's part never counts as money we made.
   status: sent, paid, refunded, cancelled, or free (launch offer: nothing to pay, kept so the clean isn't asked about again).
   lines (JSON): [{job, prop, date, place, price, fee, state, on, was}]. state "" = live, "refunded" = given back, "off" = taken off before it was paid.
   A moved line points at its new clean and keeps the old date in `was`.
   The host's fee_due and fee_paid change in the same step, so the money history and the host's app always agree with this.
   k changes with every save: a change made from an old screen, or sent twice, does nothing. */
import { json, hex } from "./worker.js";
import { mail } from "./app.js";
import { notifyUser } from "./push.js";
import { JOB_ROUTE, CHARGED } from "./full.js";

const FEE = 10, LEAST = 3, MOST = 31; // percent, pounds, cleans on one invoice
export const numberOf = id => "CC-" + (1000 + id);
/* The same sum as split() in public/admin.js: our fee on top, total rounded up to the next pound. A test keeps them the same. */
export function feeFor(price) {
  const p = Math.round((Number(price) || 0) * 100) / 100, t = Math.ceil(Math.round((p + Math.max(LEAST, p * FEE / 100)) * 100) / 100);
  return Math.round((t - p) * 100) / 100;
}
const LIVE = "COALESCE(json_extract(l.value,'$.state'),'')=''";
const taken = n => `EXISTS(SELECT 1 FROM invoices i,json_each(i.lines) l WHERE ${LIVE} AND json_extract(l.value,'$.job') IN (${Array(n).fill("?")}))`;
const p2 = n => Math.round(n * 100) / 100, plus = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10);
const share = l => p2(l.filter(x => !x.state).reduce((t, x) => t + x.fee, 0)); // what we earn
const asks = (r, x) => (r.route === "full" ? p2(x.price + x.fee) : x.fee); // what the customer pays for one clean
const sum = (r, l) => p2(l.filter(x => !x.state).reduce((t, x) => t + asks(r, x), 0));
const shape = r => { const lines = JSON.parse(r.lines || "[]"); return { ...r, route: r.route || "", due: r.due || "", lines, share: share(lines), no: numberOf(r.id) }; };
const today = () => new Date().toISOString().slice(0, 10);
const JOB = `SELECT j.id,j.host_id,j.date,j.status,${CHARGED} late,p.id prop,p.name place,h.email,h.name,${JOB_ROUTE} rt FROM jobs j JOIN properties p ON p.id=j.property_id JOIN users h ON h.id=j.host_id WHERE j.id IN `;

export const listInvoices = env => env.DB.prepare("SELECT * FROM invoices ORDER BY id DESC LIMIT 500");
/* Cleans that were cancelled while still on an invoice: refund, move or take off. */
export const strandedJobs = env => env.DB.prepare(`SELECT DISTINCT j.id FROM invoices i,json_each(i.lines) l JOIN jobs j ON j.id=json_extract(l.value,'$.job') WHERE ${LIVE} AND j.status='cancelled' AND NOT ${CHARGED}`);
export const shapeAll = rows => rows.map(shape);

/* GOV.UK says an invoice must show the customer's name and address, and a sole trader using a business name must give an address for legal documents. */
const addrOf = v => String(v ?? "").replace(/\s*[\r\n]+\s*/g, ", ").trim().slice(0, 200);
const NEED = "Add the host's billing address.";
export async function makeInvoice(env, d) {
  const want = Array.isArray(d.jobs) ? d.jobs.slice(0, MOST + 1) : [], ids = [...new Set(want.map(x => Number(x && x.id) || 0))].filter(Boolean), now = new Date().toISOString();
  if (!ids.length) return json({ error: "Pick at least one clean." }, 400);
  if (ids.length > MOST) return json({ error: `No more than ${MOST} cleans on one invoice.` }, 400);
  const jobs = (await env.DB.prepare(`${JOB}(${ids.map(() => "?")}) ORDER BY j.date,j.id`).bind(...ids).all()).results;
  if (jobs.length !== ids.length) return json({ error: "One of those cleans is gone. Refresh and try again." }, 400);
  if (jobs.some(j => j.host_id !== jobs[0].host_id)) return json({ error: "Those cleans are for different hosts." }, 400);
  if (jobs.some(j => !["accepted", "done"].includes(j.status) && !(j.status === "cancelled" && j.late))) return json({ error: "A cleaner has to say yes first." }, 400);
  if (jobs.some(j => j.rt !== jobs[0].rt)) return json({ error: "Those cleans are charged in different ways. Make one invoice for each kind." }, 400);
  const route = jobs[0].rt, full = route === "full"; if (full) d.free = false;
  const addr = addrOf(d.addr); if (!d.free && !addr) return json({ error: NEED, at: "addr" }, 400);
  const lines = [];
  for (const j of jobs) {
    const price = Math.round((Number(want.find(x => Number(x.id) === j.id).price) || 0) * 100) / 100;
    if (!d.free && !(price > 0 && price < 1e4)) return json({ error: "Add the cleaner's price for each clean." }, 400);
    const total = full ? p2(Number(want.find(x => Number(x.id) === j.id).total) || 0) : 0;
    if (full && !(total > price && total < 1e4)) return json({ error: "The customer's price has to be more than the cleaner's." }, 400);
    lines.push({ job: j.id, prop: j.prop, date: j.date, place: j.place, price, fee: d.free ? 0 : full ? p2(total - price) : feeFor(price) });
  }
  const email = (jobs[0].email || "").trim().toLowerCase(), find = () => env.DB.prepare("SELECT id,business,pay_when FROM contacts WHERE kind='host' AND lower(trim(email))=? AND COALESCE(currency,'') IN ('','GBP') ORDER BY id LIMIT 1").bind(email).first();
  let who = await find();
  if (!who) { // they came straight to the app, so they have no record to keep the fee on yet
    await env.DB.prepare("INSERT INTO contacts(kind,status,name,email,currency,source,created_at,updated_at) SELECT 'host','won',?,?,'GBP','app',?,? WHERE NOT EXISTS(SELECT 1 FROM contacts WHERE kind='host' AND lower(trim(email))=? AND COALESCE(currency,'') IN ('','GBP'))").bind(jobs[0].name || email, email, now, now, email).run();
    who = await find();
  }
  const k = hex(12), total = sum({ route }, lines), ours = share(lines), sent = today(), name = (full && (who.business || "").trim()) || jobs[0].name || email;
  // Full price: due in 7 days and before the first clean. Customers who pay after the cleans get 14 days.
  const before = plus(jobs[0].date, -1), due = !full ? null : who.pay_when === "after" ? plus(sent, 14) : [plus(sent, 7), before < sent ? sent : before].sort()[0];
  const [r] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO invoices(contact_id,host_id,bill_to,bill_addr,status,total,lines,sent_on,k,created_at,updated_at,route,due) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT ${taken(ids.length)} RETURNING *`).bind(who.id, jobs[0].host_id, name, addr, d.free ? "free" : "sent", total, JSON.stringify(lines), sent, k, now, now, route, due, ...ids),
    env.DB.prepare("UPDATE contacts SET fee_due=ROUND(COALESCE(fee_due,0)+?,2),currency=COALESCE(NULLIF(currency,''),'GBP'),bill_addr=COALESCE(NULLIF(?,''),bill_addr),updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM invoices WHERE k=?)").bind(ours, addr, now, who.id, k),
    // The price they confirmed goes on the clean, so the cleaner sees what they'll get and their earnings add up.
    ...lines.filter(l => l.price > 0).map(l => env.DB.prepare("UPDATE jobs SET price=? WHERE id=? AND EXISTS(SELECT 1 FROM invoices WHERE k=?)").bind(l.price, l.job, k))
  ]);
  return r.results[0] ? json({ ok: true, invoice: shape(r.results[0]) }) : json({ error: "One of those cleans is already on an invoice." }, 409);
}

export async function changeInvoice(env, d) {
  const row = await env.DB.prepare("SELECT * FROM invoices WHERE id=?").bind(Number(d.id) || 0).first();
  if (!row) return json({ error: "That invoice is gone." }, 404);
  if (d.do === "addr") { // the billing address was wrong or missing. Only before it's paid: a receipt stays as it was
    const a = addrOf(d.addr); if (!a) return json({ error: NEED }, 400);
    const [r] = await env.DB.batch([env.DB.prepare("UPDATE invoices SET bill_addr=?,updated_at=? WHERE id=? AND k=? AND status='sent' RETURNING *").bind(a, new Date().toISOString(), row.id, String(d.k)), env.DB.prepare("UPDATE contacts SET bill_addr=? WHERE id=? AND EXISTS(SELECT 1 FROM invoices WHERE id=? AND k=? AND status='sent')").bind(a, row.contact_id, row.id, String(d.k))]);
    return r.results[0] ? json({ ok: true, invoice: shape(r.results[0]) }) : json({ error: "That invoice has changed since you opened it. Have another look." }, 409);
  }
  const stale = () => json({ error: "That invoice has changed since you opened it. Have another look." }, 409);
  if (row.k !== d.k) return stale();
  const lines = JSON.parse(row.lines), on = /^\d{4}-\d{2}-\d{2}$/.test(d.on || "") && d.on <= new Date(Date.now() + 864e5).toISOString().slice(0, 10) ? d.on : today(), paid = row.status === "paid";
  let status = row.status, paid_on = row.paid_on, due = 0, got = 0, free = null; // free = a clean the moved fee goes to
  const line = lines.find(l => l.job === Number(d.job) && !l.state);
  if (d.do === "paid" && status === "sent") { status = "paid"; paid_on = on; got = share(lines); }
  else if (d.do === "unpaid" && paid && !lines.some(l => l.state === "refunded")) { status = "sent"; paid_on = null; got = -share(lines); }
  else if (d.do === "notyet" && status === "sent" && row.told_on) { /* they said they paid, but it isn't in the bank */ }
  else if (d.do === "refund" && paid && line) { line.state = "refunded"; line.on = on; due = got = -line.fee; }
  else if (d.do === "off" && ["sent", "free"].includes(status) && line) { line.state = "off"; line.on = on; due = -line.fee; }
  else if (d.do === "cancel" && ["sent", "free"].includes(status)) { due = -share(lines); lines.forEach(l => { if (!l.state) { l.state = "off"; l.on = on; } }); }
  else if (d.do === "move" && ["sent", "paid", "free"].includes(status) && line) {
    const to = await env.DB.prepare(JOB + "(?)").bind(Number(d.to) || 0).first();
    if (!to || to.host_id !== row.host_id || !["requested", "offered", "accepted", "done"].includes(to.status)) return json({ error: "Pick another clean for the same host." }, 400);
    if (to.rt !== (row.route || "")) return json({ error: "That clean is charged the other way, so it needs its own invoice." }, 400);
    free = to.id; Object.assign(line, { was: { job: line.job, date: line.date, place: line.place }, job: to.id, prop: to.prop, date: to.date, place: to.place, on });
  } else return json({ error: "That can't be done to this invoice now." }, 400);
  if (!lines.some(l => !l.state)) status = paid ? "refunded" : "cancelled";
  // Taking a late-cancelled clean off the bill is between us and the customer. The cleaner is still paid, unless Adrian says otherwise on the clean itself.
  const was = JSON.parse(row.lines).filter(l => !l.state).map(l => l.job).filter(id => !lines.some(l => !l.state && l.job === id));
  const k = hex(12), now = new Date().toISOString();
  const [r] = await env.DB.batch([
    env.DB.prepare(`UPDATE invoices SET status=?,told_on=${d.do === "notyet" || d.do === "unpaid" ? "NULL" : "told_on"},paid_on=?,total=?,lines=?,k=?,updated_at=? WHERE id=? AND k=?${free ? ` AND NOT ${taken(1)}` : ""} RETURNING *`).bind(status, paid_on ?? null, sum(row, lines), JSON.stringify(lines), k, now, row.id, row.k, ...(free ? [free] : [])),
    env.DB.prepare("UPDATE contacts SET fee_due=ROUND(COALESCE(fee_due,0)+?,2),fee_paid=ROUND(COALESCE(fee_paid,0)+?,2),updated_at=? WHERE id=? AND (?!=0 OR ?!=0) AND EXISTS(SELECT 1 FROM invoices WHERE id=? AND k=?)").bind(due, got, now, row.contact_id, due, got, row.id, k),
    ...(row.route === "full" && was.length ? [env.DB.prepare("UPDATE jobs SET late='crew' WHERE id IN (SELECT value FROM json_each(?)) AND late IN ('ask','keep') AND EXISTS(SELECT 1 FROM invoices WHERE id=? AND k=?)").bind(JSON.stringify(was), row.id, k)] : []),
    ...(free && line.price > 0 ? [env.DB.prepare("UPDATE jobs SET price=COALESCE(price,?) WHERE id=? AND EXISTS(SELECT 1 FROM invoices WHERE id=? AND k=?)").bind(line.price, free, row.id, k)] : [])
  ]);
  if (r.results[0]) return json({ ok: true, invoice: shape(r.results[0]) });
  return free ? json({ error: "That clean already has its fee on an invoice." }, 409) : stale();
}

/* ---------- sending it, and the host's side ---------- */
/* Our own bank details, saved only when Adrian taps Send, and shown only to a host who has an invoice to pay. Settings are left out of the backups. */
async function bankOf(env) { try { return JSON.parse(await env.DB.prepare("SELECT v FROM settings WHERE k='bank'").first("v")) || null; } catch { return null; } }
function cleanBank(b) {
  const c = (v, n) => String((b || {})[v] ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, n), s = c("s", 20).replace(/\D/g, ""), a = c("a", 20).replace(/\D/g, ""), link = c("link", 300);
  if (!c("n", 80) || s.length !== 6 || a.length !== 8) return null;
  return { n: c("n", 80), s: s.replace(/(..)(..)(..)/, "$1-$2-$3"), a, addr: addrOf((b || {}).addr), link: /^https:\/\/[^\s"'<>]+$/.test(link) ? link : "" };
}
const pounds = n => "£" + (n % 1 ? n.toFixed(2) : n), dayText = s => new Date(s + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
/* A full-price invoice: one price, no mention of our share or what the cleaner gets. */
function fullLetter(env, v, b) {
  const l = v.lines.filter(x => !x.state).sort((x, y) => (x.date < y.date ? -1 : 1)), one = l.length === 1, a = l[0], z = l[l.length - 1], each = l.every(x => asks(v, x) === asks(v, a) && x.place === a.place);
  return ["Hello,", "", `Here's invoice ${v.no} from Changeover Crew.`, "", one ? `Cleaning at ${a.place}, ${dayText(a.date)}: ${pounds(v.total)}` : each ? `${l.length} cleans at ${a.place}, ${dayText(a.date)} to ${dayText(z.date)}, at ${pounds(asks(v, a))} each: ${pounds(v.total)}` : `${l.length} cleans, ${dayText(a.date)} to ${dayText(z.date)}: ${pounds(v.total)}`,
    ...(one ? [] : l.map(x => `- ${dayText(x.date)}${each ? "" : `, ${x.place}: ${pounds(asks(v, x))}`}`)), "", `Total due: ${pounds(v.total)}. We're not VAT registered, so no VAT is charged.`, `Please pay by ${dayText(v.due)}.`, "",
    ...(b.link ? ["Pay online: " + b.link, "", "Or by bank transfer:"] : ["Pay by bank transfer:"]), "Name: " + b.n, "Sort code: " + b.s, "Account: " + b.a, "Reference: " + v.no, "",
    `Paid it? Tap "I've paid" in your app and we'll check: ${env.SITE_URL}/app`, "", "Something not right with a clean? Tell us within 48 hours and we'll put it right, or refund a fair part of the price if we can't.", "", "Any questions, just reply. Thanks, Adrian", "",
    `Billed to: ${v.bill_to}, ${v.bill_addr}`, `Invoice ${v.no}, ${dayText(v.sent_on)} ${v.sent_on.slice(0, 4)}`, "Adrian Standage, trading as Changeover Crew", b.addr, env.FROM_EMAIL].join("\n");
}
function letter(env, v, b) {
  if (v.route === "full") return fullLetter(env, v, b);
  const l = v.lines.filter(x => !x.state).sort((x, y) => (x.date < y.date ? -1 : 1)), one = l.length === 1, first = String(v.bill_to || "").split(/[\s@]/)[0];
  return [`Hi${first ? " " + first : ""},`, "", one ? `Your clean at ${l[0].place} on ${dayText(l[0].date)} has a cleaner. Our booking fee is ${pounds(v.total)}.` : `Your ${l.length} cleans have a cleaner. Our booking fees come to ${pounds(v.total)}:`,
    ...(one ? [] : l.map(x => `- ${dayText(x.date)}, ${x.place}: ${pounds(x.fee)}`)), "", ...(b.link ? ["Pay online: " + b.link, "", "Or by bank transfer:"] : ["Pay by bank transfer:"]), "Name: " + b.n, "Sort code: " + b.s, "Account: " + b.a, "Reference: " + v.no, "",
    `Paid it? Tap "I've paid" in your app and we'll check: ${env.SITE_URL}/app`, "", one ? "Your booking is confirmed once it's paid." : "Each booking is confirmed once its fee is paid.", "", "This is our fee only. You pay your cleaner separately, on the day. If a clean doesn't happen, we refund its fee or move it to another clean, whichever you prefer.", "", "Any questions, just reply. Thanks, Adrian", "",
    `Billed to: ${v.bill_to}, ${v.bill_addr}`, `Invoice ${v.no}, ${dayText(v.sent_on)} ${v.sent_on.slice(0, 4)}`, "Adrian Standage, trading as Changeover Crew", b.addr, env.FROM_EMAIL].join("\n");
}
export async function sendInvoice(env, d) {
  const b = cleanBank(d.bank); if (!b) return json({ error: "Check your bank details: a name, a 6-digit sort code and an 8-digit account number." }, 400);
  if (!b.addr) return json({ error: "Add your business address first. Customers will see it." }, 400);
  const r = await env.DB.prepare("SELECT i.*,h.email FROM invoices i JOIN users h ON h.id=i.host_id WHERE i.id=?").bind(Number(d.id) || 0).first();
  if (!r) return json({ error: "That host isn't on the app any more. Share the invoice instead." }, 404);
  if (r.k !== d.k || r.status !== "sent") return json({ error: "That invoice has changed since you opened it. Have another look." }, 409);
  if (!addrOf(r.bill_addr)) return json({ error: NEED }, 400);
  const v = shape(r), now = new Date().toISOString(), old = r.mailed_on || "";
  // Claimed before it goes, so two taps never send two emails. Sending again is fine after a minute.
  const mine = await env.DB.prepare("UPDATE invoices SET mailed_on=? WHERE id=? AND k=? AND COALESCE(mailed_on,'')<?").bind(now, r.id, r.k, new Date(Date.now() - 6e4).toISOString()).run();
  if (!mine.meta.changes) return json({ error: "It's just been sent." }, 409);
  await env.DB.prepare("INSERT INTO settings(k,v) VALUES('bank',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(JSON.stringify(b)).run();
  const ok = await mail(env, r.email, `Your Changeover Crew invoice ${v.no}: ${pounds(v.total)}`, letter(env, v, b), { kind: "you" });
  if (!ok) { await env.DB.prepare("UPDATE invoices SET mailed_on=? WHERE id=? AND mailed_on=?").bind(old, r.id, now).run(); return json({ error: "The email didn't go. Share the PDF instead, or try again." }, 502); }
  await notifyUser(env, r.host_id, `${v.route === "full" ? "Your invoice" : "Your booking fee"}: ${pounds(v.total)}`, `Invoice ${v.no}. Tap to see it and pay.`, "home");
  return json({ ok: true, invoice: shape(await env.DB.prepare("SELECT * FROM invoices WHERE id=?").bind(r.id).first()) });
}
/* What a host sees: what's to pay, what's paid, and how to pay it. */
export async function hostInvoices(env, uid) {
  const l = (await env.DB.prepare("SELECT id,status,total,lines,sent_on,paid_on,mailed_on,told_on,route,due FROM invoices WHERE host_id=? AND status IN ('sent','paid','refunded') ORDER BY id DESC LIMIT 60").bind(uid).all()).results.map(shape);
  // A clean cancelled after we billed it: they mustn't pay for it while Adrian sorts it out.
  const gone = new Set((await env.DB.prepare("SELECT id FROM jobs j WHERE host_id=? AND status='cancelled' AND NOT " + CHARGED).bind(uid).all()).results.map(j => j.id)), off = x => !x.state && gone.has(x.job);
  const pay = l.some(v => v.status === "sent" && v.mailed_on) ? await bankOf(env) : null;
  return { list: l.map(v => ({ id: v.id, no: v.no, status: v.status, total: v.total, sent_on: v.sent_on, paid_on: v.paid_on, told: !!v.told_on, open: !!v.mailed_on, full: v.route === "full", due: v.due, lines: v.lines.filter(x => x.state !== "off").map(x => ({ date: x.date, place: x.place, fee: asks(v, x), back: x.state === "refunded", gone: off(x) })) })), pay: pay && { n: pay.n, s: pay.s, a: pay.a, link: pay.link } };
}
/* The host says they've paid. It only tells Adrian to look at the bank: he marks it paid. */
export async function hostSaysPaid(env, u, d) {
  const r = await env.DB.prepare("UPDATE invoices SET told_on=? WHERE id=? AND host_id=? AND status='sent' AND told_on IS NULL RETURNING *").bind(new Date().toISOString(), Number(d.id) || 0, u.id).first();
  if (r) { const v = shape(r); await mail(env, env.ADMIN_EMAIL, `${u.name || u.email} says they've paid ${pounds(v.total)}`, `Invoice ${v.no}. Check it's in the bank, then mark it paid:\n${env.SITE_URL}/admin`); }
  return json({ ok: true });
}
