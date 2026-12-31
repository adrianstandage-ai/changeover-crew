/* Adrian's own to-dos, for anything that isn't tied to one clean. They sit in "Needs you" with a due date,
   and the morning email mentions each one every day until it's ticked. `go` = "ask" opens the messages to cleaners who still owe us something,
   and "wa:" with a phone number opens WhatsApp with the note as the message.
   "c:" and "need:" with a contact id belong to one person: "c:" sends the note, "need:" sends the message asking for what's missing.
   `go` can also be a web address, a page of ours ("/practice-app?as=home") or "app:msgs" (a screen in the admin).
   `note` = why and how, then a line of ---, then the message to send, word for word. "c:" and "wa:" notes with no --- are all message.
   Finishing a job about a person always lines up their next one, so nobody drops off the list. */
import { json, clip, firstName } from "./worker.js";
import { plusDays } from "./rtw.js";
import { missingFor, askNow } from "./need.js";
export const listTodos = env => env.DB.prepare("SELECT id,title,note,due,go,rank FROM todos WHERE COALESCE(done_at,'')='' ORDER BY due,id LIMIT 100");
const digits = p => String(p || "").replace(/\D/g, "").slice(-10);
async function whoFor(env, go) {
  const m = /^(?:c|need):(\d+)$/.exec(go || ""); if (m) return env.DB.prepare("SELECT id,name,phone FROM contacts WHERE id=?").bind(Number(m[1])).first();
  const ph = /^wa:/.test(go || "") && digits(go); return ph ? (await env.DB.prepare("SELECT id,name,phone FROM contacts WHERE COALESCE(phone,'')!='' ORDER BY id DESC LIMIT 1000").all()).results.find(c => digits(c.phone) === ph) || null : null;
}
const SAID = { yes: "said yes", sent: "message sent, no reply yet", no: "said no for now" };
/* The note on a "did they reply?" job: why, then a short nudge they can send. */
const nudge = f => `You messaged ${f}. If there's no answer, send this.\n---\nHi ${f === "them" ? "there" : f}, just checking you got my message. Adrian, Changeover Crew`;
const line = (t, said) => `${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/London" })}: ${t.title}, ${SAID[said]}.`;
/* What comes next for this person: soon if we still need something from them, a relaxed check-in if we don't. */
async function nextFor(env, t, c, said) {
  const f = firstName(c.name).replace(/^there$/, "them"), hi = { title: `Check in with ${f}`, rank: 3, go: `c:${c.id}`, note: `Hi ${f === "them" ? "there" : f}, it's Adrian from Changeover Crew. Just checking in. Are your free days still the same?` };
  if (said === "sent") return { title: `Did ${f} reply?`, rank: 1, go: t.go, note: nudge(f), due: plusDays(2) };
  if (said === "no") return { ...hi, due: plusDays(30) };
  if (!(await missingFor(env, c.id)).length) return { ...hi, due: plusDays(14) };
  return /^need:/.test(t.go) ? { title: `Has ${f} sent what's missing?`, rank: 1, go: t.go, note: "", due: plusDays(2) } : { title: `Ask ${f} for what's missing`, rank: 1, go: `need:${c.id}`, note: "", due: plusDays(1) };
}
async function finish(env, t, said) {
  const D = env.DB, now = new Date().toISOString(), c = SAID[said] ? await whoFor(env, t.go) : null;
  const who = !c && said === "sent" && /^(wa:|https:)/.test(t.go) && (/^(?:WhatsApp|Message) (\S+)/.exec(t.title) || [])[1];
  const n = c ? await nextFor(env, t, c, said) : who ? { title: `Did ${who} reply?`, rank: 1, go: t.go, note: nudge(who), due: plusDays(2) } : t.go === "ask" && said !== "skip" ? { title: "See who still hasn't answered", rank: 2, go: "ask", note: "", due: plusDays(5) } : null;
  const r = await D.batch([D.prepare("UPDATE todos SET done_at=? WHERE id=?").bind(now, t.id),
    ...(n ? [D.prepare("INSERT INTO todos(title,note,due,go,made_at,done_at,rank) SELECT ?,?,?,?,?,'',? WHERE NOT EXISTS(SELECT 1 FROM todos WHERE go=? AND COALESCE(done_at,'')='') RETURNING id").bind(n.title, n.note, n.due, n.go, now, n.rank, n.go)] : []),
    ...(c ? [D.prepare("UPDATE contacts SET notes=trim(COALESCE(notes,'')||char(10)||?,char(10)),updated_at=? WHERE id=?").bind(line(t, said), now, c.id)] : [])]);
  if (c && said === "sent" && /^need:/.test(t.go) && c.phone) await askNow(env, { id: c.id, wa: true });
  const made = n && r[1].results[0]; return json({ ok: true, ...(made && { next: made.id, due: n.due, who: c ? firstName(c.name) : who || "" }) });
}
async function reopen(env, t, d) {
  const D = env.DB, c = SAID[d.said] ? await whoFor(env, t.go) : null;
  await D.batch([D.prepare("UPDATE todos SET done_at='' WHERE id=?").bind(t.id), ...(d.next ? [D.prepare("DELETE FROM todos WHERE id=? AND id>?").bind(Number(d.next) || 0, t.id)] : []),
    ...(c ? [D.prepare("UPDATE contacts SET notes=trim(replace(notes,?,''),char(10)) WHERE id=?").bind(line(t, d.said), c.id)] : [])]);
  return json({ ok: true });
}
/* A WhatsApp sent from anywhere but a job (a new cleaner, say) still gets its next step. */
async function messaged(env, phone) {
  const D = env.DB, now = new Date().toISOString(), ph = digits(phone), c = ph && await whoFor(env, `wa:${ph}`);
  if (!c) return json({ ok: true });
  const f = firstName(c.name).replace(/^there$/, "them");
  await D.batch([D.prepare("UPDATE contacts SET status=CASE WHEN status='new' THEN 'contacted' ELSE status END,notes=trim(COALESCE(notes,'')||char(10)||?,char(10)),updated_at=? WHERE id=?").bind(line({ title: "WhatsApp" }, "sent"), now, c.id),
    D.prepare("INSERT INTO todos(title,note,due,go,made_at,done_at,rank) SELECT ?,?,?,?,?,'',1 WHERE NOT EXISTS(SELECT 1 FROM todos WHERE go IN (?,?) AND COALESCE(done_at,'')='')").bind(`Did ${f} reply?`, nudge(f), plusDays(2), `c:${c.id}`, now, `c:${c.id}`, `need:${c.id}`)]);
  return json({ ok: true, who: f });
}
export async function saveTodo(env, d) {
  if (d.messaged) return messaged(env, d.messaged);
  const id = Number(d.id) || 0, now = new Date().toISOString(), D = env.DB;
  if (d.del) { await D.prepare("DELETE FROM todos WHERE id=?").bind(id).run(); return json({ ok: true }); }
  if ("done" in d) { const t = await D.prepare("SELECT * FROM todos WHERE id=?").bind(id).first(); return !t ? json({ error: "That one has gone. Refresh and have another look." }, 404) : !d.done ? reopen(env, t, d) : t.done_at ? json({ ok: true }) : finish(env, t, d.said); }
  if (d.later) { const day = String(d.later); if (!/^20\d\d-\d\d-\d\d$/.test(day)) return json({ error: "Pick a day." }, 400); await D.prepare("UPDATE todos SET due=? WHERE id=?").bind(day, id).run(); return json({ ok: true }); }
  const title = clip(d.title, 140), note = clip(d.note, 2000), due = String(d.due || "");
  if (!title) return json({ error: "Write what needs doing." }, 400);
  if (!/^20\d\d-\d\d-\d\d$/.test(due) || Number.isNaN(Date.parse(due))) return json({ error: "Pick a day." }, 400);
  if (id) { const r = await D.prepare("UPDATE todos SET title=?,note=?,due=? WHERE id=? RETURNING id").bind(title, note, due, id).first(); return r ? json({ ok: true, id }) : json({ error: "That one has gone. Refresh and have another look." }, 404); }
  return json({ ok: true, id: (await D.prepare("INSERT INTO todos(title,note,due,go,made_at,done_at) VALUES(?,?,?,'',?,'') RETURNING id").bind(title, note, due, now).first()).id });
}
