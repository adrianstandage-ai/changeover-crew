/* Cleaner home: notice board, thank-you notes, cover asks, earnings, "message Adrian". */
import { notifyUser } from "./push.js";
import { clip } from "./worker.js";

let ready = false;
export async function crewInit(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS notices(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, title TEXT, body TEXT, at TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS notice_rsp(notice_id INTEGER, user_id INTEGER, yes INTEGER, PRIMARY KEY(notice_id,user_id))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS crew_msgs(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, body TEXT, at TEXT)")
  ]);
  try { await env.DB.prepare("ALTER TABLE jobs ADD COLUMN price REAL").run(); } catch (e) { /* already there */ }
  ready = true;
}

export async function crewMe(env, uid) {
  await crewInit(env);
  const n = await env.DB.prepare("SELECT n.id,n.kind,n.title,n.body,n.at,(SELECT yes FROM notice_rsp WHERE notice_id=n.id AND user_id=?) mine FROM notices n ORDER BY n.id DESC LIMIT 8").bind(uid).all();
  const ms = new Date().toISOString().slice(0, 7) + "-01";
  const a = await env.DB.prepare("SELECT COUNT(*) n, COALESCE(SUM(price),0) s, COALESCE(SUM(CASE WHEN date>=? THEN price END),0) ms, SUM(CASE WHEN date>=? THEN 1 ELSE 0 END) mn FROM jobs WHERE team_id=? AND status='done'").bind(ms, ms, uid).first();
  return { notices: n.results, earn: { done: a.n || 0, total: a.s || 0, month: a.ms || 0, monthDone: a.mn || 0 } };
}

export async function crewReply(env, uid, d) {
  await crewInit(env);
  await env.DB.prepare("INSERT INTO notice_rsp(notice_id,user_id,yes) VALUES(?,?,?) ON CONFLICT(notice_id,user_id) DO UPDATE SET yes=excluded.yes").bind(Number(d.id) || 0, uid, d.yes ? 1 : 0).run();
}
export async function crewMsg(env, uid, text) {
  await crewInit(env);
  const b = clip(text, 1500); if (!b) return false;
  await env.DB.prepare("INSERT INTO crew_msgs(user_id,body,at) VALUES(?,?,?)").bind(uid, b, new Date().toISOString()).run();
  return true;
}

export async function crewAdminData(env) {
  await crewInit(env);
  const notices = (await env.DB.prepare("SELECT * FROM notices ORDER BY id DESC LIMIT 15").all()).results;
  for (const n of notices) {
    const r = await env.DB.prepare("SELECT r.yes, u.name, u.email FROM notice_rsp r JOIN users u ON u.id=r.user_id WHERE r.notice_id=?").bind(n.id).all();
    n.yes = r.results.filter(x => x.yes).map(x => x.name || x.email); n.no = r.results.filter(x => !x.yes).map(x => x.name || x.email);
  }
  const msgs = (await env.DB.prepare("SELECT m.id,m.body,m.at,u.name,u.email FROM crew_msgs m JOIN users u ON u.id=m.user_id ORDER BY m.id DESC LIMIT 30").all()).results;
  const jobs = (await env.DB.prepare("SELECT j.id,j.date,j.status,j.price,p.name pname,u.name tname,u.email temail FROM jobs j JOIN properties p ON p.id=j.property_id JOIN users u ON u.id=j.team_id WHERE j.team_id IS NOT NULL AND j.status IN ('accepted','done') ORDER BY j.date DESC LIMIT 40").all()).results;
  return { notices, msgs, jobs };
}
export async function crewPost(env, d) {
  await crewInit(env);
  const kind = ["thanks", "cover", "notice"].includes(d.kind) ? d.kind : "notice";
  const title = clip(d.title, 120), body = clip(d.body, 1500);
  if (!title) return false;
  await env.DB.prepare("INSERT INTO notices(kind,title,body,at) VALUES(?,?,?,?)").bind(kind, title, body, new Date().toISOString()).run();
  const t = await env.DB.prepare("SELECT id FROM users WHERE role='team'").all();
  const head = kind === "thanks" ? "A thank-you from Adrian" : kind === "cover" ? "Can you cover? Tap to reply" : "News from the Crew";
  for (const u of t.results) await notifyUser(env, u.id, head, title, "home");
  return true;
}
export async function crewPrice(env, d) {
  await crewInit(env);
  const v = d.price === "" || d.price == null ? null : Number(d.price);
  if (v !== null && !(v >= 0 && v < 10000)) return false;
  await env.DB.prepare("UPDATE jobs SET price=? WHERE id=?").bind(v, Number(d.job_id) || 0).run();
  return true;
}
