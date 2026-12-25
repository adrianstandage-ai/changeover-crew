/* Our booking fee, for one clean or several, on one invoice. Never the cleaner's money, and never their bank details.
   status: sent, paid, refunded, cancelled, or free (launch offer: nothing to pay, kept so the clean isn't asked about again).
   lines (JSON): [{job, date, place, price, fee, state, on, was}]. state "" = live, "refunded" = given back, "off" = taken off before it was paid.
   A moved line points at its new clean and keeps the old date in `was`.
   The host's fee_due and fee_paid change in the same step, so the money history and the host's app always agree with this.
   k changes with every save: a change made from an old screen, or sent twice, does nothing. */
import { json, hex } from "./worker.js";

const FEE = 10, LEAST = 3, MOST = 31; // percent, pounds, cleans on one invoice
export const numberOf = id => "CC-" + (1000 + id);
/* The same sum as split() in public/admin.js: our fee on top, total rounded up to the next pound. A test keeps them the same. */
export function feeFor(price) {
  const p = Math.round((Number(price) || 0) * 100) / 100, t = Math.ceil(Math.round((p + Math.max(LEAST, p * FEE / 100)) * 100) / 100);
  return Math.round((t - p) * 100) / 100;
}
const LIVE = "COALESCE(json_extract(l.value,'$.state'),'')=''";
const taken = n => `EXISTS(SELECT 1 FROM invoices i,json_each(i.lines) l WHERE ${LIVE} AND json_extract(l.value,'$.job') IN (${Array(n).fill("?")}))`;
const sum = l => Math.round(l.filter(x => !x.state).reduce((t, x) => t + x.fee, 0) * 100) / 100;
const shape = r => ({ ...r, lines: JSON.parse(r.lines || "[]"), no: numberOf(r.id) });
const today = () => new Date().toISOString().slice(0, 10);
const JOB = "SELECT j.id,j.host_id,j.date,j.status,p.name place,h.email,h.name FROM jobs j JOIN properties p ON p.id=j.property_id JOIN users h ON h.id=j.host_id WHERE j.id IN ";

export const listInvoices = env => env.DB.prepare("SELECT * FROM invoices ORDER BY id DESC LIMIT 500");
/* Cleans that were cancelled while still on an invoice: refund, move or take off. */
export const strandedJobs = env => env.DB.prepare(`SELECT DISTINCT j.id FROM invoices i,json_each(i.lines) l JOIN jobs j ON j.id=json_extract(l.value,'$.job') WHERE ${LIVE} AND j.status='cancelled'`);
export const shapeAll = rows => rows.map(shape);

export async function makeInvoice(env, d) {
  const want = Array.isArray(d.jobs) ? d.jobs.slice(0, MOST + 1) : [], ids = [...new Set(want.map(x => Number(x && x.id) || 0))].filter(Boolean), now = new Date().toISOString();
  if (!ids.length) return json({ error: "Pick at least one clean." }, 400);
  if (ids.length > MOST) return json({ error: `No more than ${MOST} cleans on one invoice.` }, 400);
  const jobs = (await env.DB.prepare(`${JOB}(${ids.map(() => "?")}) ORDER BY j.date,j.id`).bind(...ids).all()).results;
  if (jobs.length !== ids.length) return json({ error: "One of those cleans is gone. Refresh and try again." }, 400);
  if (jobs.some(j => j.host_id !== jobs[0].host_id)) return json({ error: "Those cleans are for different hosts." }, 400);
  if (jobs.some(j => !["accepted", "done"].includes(j.status))) return json({ error: "A cleaner has to say yes first." }, 400);
  const lines = [];
  for (const j of jobs) {
    const price = Math.round((Number(want.find(x => Number(x.id) === j.id).price) || 0) * 100) / 100;
    if (!d.free && !(price > 0 && price < 1e4)) return json({ error: "Add the cleaner's price for each clean." }, 400);
    lines.push({ job: j.id, date: j.date, place: j.place, price, fee: d.free ? 0 : feeFor(price) });
  }
  const email = (jobs[0].email || "").trim().toLowerCase(), find = () => env.DB.prepare("SELECT id FROM contacts WHERE kind='host' AND lower(trim(email))=? AND COALESCE(currency,'') IN ('','GBP') ORDER BY id LIMIT 1").bind(email).first("id");
  let who = await find();
  if (!who) { // they came straight to the app, so they have no record to keep the fee on yet
    await env.DB.prepare("INSERT INTO contacts(kind,status,name,email,currency,source,created_at,updated_at) SELECT 'host','won',?,?,'GBP','app',?,? WHERE NOT EXISTS(SELECT 1 FROM contacts WHERE kind='host' AND lower(trim(email))=? AND COALESCE(currency,'') IN ('','GBP'))").bind(jobs[0].name || email, email, now, now, email).run();
    who = await find();
  }
  const k = hex(12), total = sum(lines);
  const [r] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO invoices(contact_id,host_id,bill_to,status,total,lines,sent_on,k,created_at,updated_at) SELECT ?,?,?,?,?,?,?,?,?,? WHERE NOT ${taken(ids.length)} RETURNING *`).bind(who, jobs[0].host_id, jobs[0].name || email, d.free ? "free" : "sent", total, JSON.stringify(lines), today(), k, now, now, ...ids),
    env.DB.prepare("UPDATE contacts SET fee_due=ROUND(COALESCE(fee_due,0)+?,2),currency=COALESCE(NULLIF(currency,''),'GBP'),updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM invoices WHERE k=?)").bind(total, now, who, k)
  ]);
  return r.results[0] ? json({ ok: true, invoice: shape(r.results[0]) }) : json({ error: "One of those cleans is already on an invoice." }, 409);
}

export async function changeInvoice(env, d) {
  const row = await env.DB.prepare("SELECT * FROM invoices WHERE id=?").bind(Number(d.id) || 0).first();
  if (!row) return json({ error: "That invoice is gone." }, 404);
  const stale = () => json({ error: "That invoice has changed since you opened it. Have another look." }, 409);
  if (row.k !== d.k) return stale();
  const lines = JSON.parse(row.lines), on = /^\d{4}-\d{2}-\d{2}$/.test(d.on || "") && d.on <= new Date(Date.now() + 864e5).toISOString().slice(0, 10) ? d.on : today(), paid = row.status === "paid";
  let status = row.status, paid_on = row.paid_on, due = 0, got = 0, free = null; // free = a clean the moved fee goes to
  const line = lines.find(l => l.job === Number(d.job) && !l.state);
  if (d.do === "paid" && status === "sent") { status = "paid"; paid_on = on; got = row.total; }
  else if (d.do === "unpaid" && paid && !lines.some(l => l.state === "refunded")) { status = "sent"; paid_on = null; got = -row.total; }
  else if (d.do === "refund" && paid && line) { line.state = "refunded"; line.on = on; due = got = -line.fee; }
  else if (d.do === "off" && ["sent", "free"].includes(status) && line) { line.state = "off"; line.on = on; due = -line.fee; }
  else if (d.do === "cancel" && ["sent", "free"].includes(status)) { due = -row.total; lines.forEach(l => { if (!l.state) { l.state = "off"; l.on = on; } }); }
  else if (d.do === "move" && ["sent", "paid", "free"].includes(status) && line) {
    const to = await env.DB.prepare(JOB + "(?)").bind(Number(d.to) || 0).first();
    if (!to || to.host_id !== row.host_id || !["requested", "offered", "accepted", "done"].includes(to.status)) return json({ error: "Pick another clean for the same host." }, 400);
    free = to.id; Object.assign(line, { was: { job: line.job, date: line.date, place: line.place }, job: to.id, date: to.date, place: to.place, on });
  } else return json({ error: "That can't be done to this invoice now." }, 400);
  if (!lines.some(l => !l.state)) status = paid ? "refunded" : "cancelled";
  const k = hex(12), now = new Date().toISOString();
  const [r] = await env.DB.batch([
    env.DB.prepare(`UPDATE invoices SET status=?,paid_on=?,total=?,lines=?,k=?,updated_at=? WHERE id=? AND k=?${free ? ` AND NOT ${taken(1)}` : ""} RETURNING *`).bind(status, paid_on ?? null, sum(lines), JSON.stringify(lines), k, now, row.id, row.k, ...(free ? [free] : [])),
    env.DB.prepare("UPDATE contacts SET fee_due=ROUND(COALESCE(fee_due,0)+?,2),fee_paid=ROUND(COALESCE(fee_paid,0)+?,2),updated_at=? WHERE id=? AND (?!=0 OR ?!=0) AND EXISTS(SELECT 1 FROM invoices WHERE id=? AND k=?)").bind(due, got, now, row.contact_id, due, got, row.id, k)
  ]);
  if (r.results[0]) return json({ ok: true, invoice: shape(r.results[0]) });
  return free ? json({ error: "That clean already has its fee on an invoice." }, 409) : stale();
}
