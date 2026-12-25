/* Cleaner home: notice board, thank-you notes, cover asks, earnings, "message Adrian". */
import { notifyUsers } from "./push.js";
import { clip } from "./worker.js";

/* Anyone can fill in the join form, so the board is for people Adrian has taken on: past "new", checked, or given a clean. */
const TAKEN_ON = "(NOT EXISTS(SELECT 1 FROM contacts c WHERE c.kind='cleaner' AND lower(trim(c.email))=users.email) OR EXISTS(SELECT 1 FROM contacts c WHERE c.kind='cleaner' AND lower(trim(c.email))=users.email AND (c.status NOT IN ('new','lost') OR c.rtw='yes')) OR EXISTS(SELECT 1 FROM jobs WHERE team_id=users.id))";
export async function crewMe(env, uid) {
  const n = await env.DB.prepare(`SELECT n.id,n.kind,n.title,n.body,n.at,(SELECT yes FROM notice_rsp WHERE notice_id=n.id AND user_id=?) mine FROM notices n WHERE EXISTS(SELECT 1 FROM users WHERE id=? AND ${TAKEN_ON}) ORDER BY n.id DESC LIMIT 8`).bind(uid, uid).all();
  const ms = new Date().toISOString().slice(0, 7) + "-01";
  const a = await env.DB.prepare("SELECT COUNT(*) n, COALESCE(SUM(price),0) s, COALESCE(SUM(CASE WHEN date>=? THEN price END),0) ms, SUM(CASE WHEN date>=? THEN 1 ELSE 0 END) mn FROM jobs WHERE team_id=? AND status='done'").bind(ms, ms, uid).first();
  return { notices: n.results, earn: { done: a.n || 0, total: a.s || 0, month: a.ms || 0, monthDone: a.mn || 0 } };
}

export async function crewReply(env, uid, d) {
  const r = await env.DB.prepare("INSERT INTO notice_rsp(notice_id,user_id,yes) SELECT id,?,? FROM notices WHERE id=? ON CONFLICT(notice_id,user_id) DO UPDATE SET yes=excluded.yes").bind(uid, d.yes ? 1 : 0, Number(d.id) || 0).run();
  return r.meta.changes > 0;
}
export async function crewMsg(env, uid, text) {
  const b = clip(text, 1500); if (!b) return false;
  await env.DB.prepare("INSERT INTO crew_msgs(user_id,body,at) VALUES(?,?,?)").bind(uid, b, new Date().toISOString()).run();
  return true;
}

/* One person's messages with Adrian, oldest first. */
export const crewTalk = async (env, uid) => (await env.DB.prepare("SELECT id,body,at,us,seen FROM crew_msgs WHERE user_id=? ORDER BY id DESC LIMIT 60").bind(uid).all()).results.reverse();

export async function crewAdminData(env) {
  const notices = (await env.DB.prepare("SELECT * FROM notices ORDER BY id DESC LIMIT 15").all()).results;
  const rsp = (await env.DB.prepare("SELECT r.notice_id, r.yes, u.name, u.email FROM notice_rsp r JOIN users u ON u.id=r.user_id WHERE r.notice_id IN (SELECT id FROM notices ORDER BY id DESC LIMIT 15)").all()).results;
  for (const n of notices) { const said = y => rsp.filter(r => r.notice_id === n.id && !!r.yes === y).map(r => r.name || r.email); n.yes = said(true); n.no = said(false); }
  const msgs = (await env.DB.prepare("SELECT m.id,m.user_id,m.body,m.at,m.us,m.seen,u.name,u.email,u.role FROM crew_msgs m JOIN users u ON u.id=m.user_id ORDER BY m.id DESC LIMIT 400").all()).results;
  const jobs = (await env.DB.prepare("SELECT j.id,j.date,j.status,j.price,p.name pname,u.name tname,u.email temail FROM jobs j JOIN properties p ON p.id=j.property_id JOIN users u ON u.id=j.team_id WHERE j.team_id IS NOT NULL AND j.status IN ('accepted','done') ORDER BY j.date DESC LIMIT 40").all()).results;
  return { notices, msgs, jobs };
}
export async function crewPost(env, d) {
  const kind = ["thanks", "cover", "notice"].includes(d.kind) ? d.kind : "notice";
  const title = clip(d.title, 120), body = clip(d.body, 1500);
  if (!title) return false;
  await env.DB.prepare("INSERT INTO notices(kind,title,body,at) VALUES(?,?,?,?)").bind(kind, title, body, new Date().toISOString()).run();
  const t = await env.DB.prepare(`SELECT id,lang FROM users WHERE role='team' AND off=0 AND ${TAKEN_ON}`).all();
  const HEAD = { thanks: ["A thank-you from Adrian", "Un mulțumesc de la Adrian"], cover: ["Can you cover? Tap to reply", "Poți lucra? Apasă ca să răspunzi"], notice: ["News from the Crew", "Noutăți de la Crew"] }[kind];
  await notifyUsers(env, t.results.map(u => ({ id: u.id, title: HEAD[u.lang === "ro" ? 1 : 0], body: title, tab: "home" })));
  return true;
}
export async function crewPrice(env, d) {
  const v = d.price === "" || d.price == null ? null : Number(d.price);
  if (v !== null && !(v >= 0 && v < 10000)) return false;
  // On a full-price invoice the cleaner's price and our share are already worked out, so it stays put.
  const r = await env.DB.prepare("UPDATE jobs SET price=? WHERE id=? AND COALESCE(crew_paid,'')='' AND NOT EXISTS(SELECT 1 FROM invoices i,json_each(i.lines) l WHERE i.route='full' AND COALESCE(json_extract(l.value,'$.state'),'')='' AND json_extract(l.value,'$.job')=jobs.id) RETURNING id").bind(v, Number(d.job_id) || 0).first();
  return !!r;
}
