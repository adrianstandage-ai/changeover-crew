/* Adrian's own to-dos, for anything that isn't tied to one clean. They sit in "Needs you" with a due date,
   and the morning email mentions each one every day until it's ticked. `go` = "ask" opens the messages to cleaners who still owe us something,
   and "wa:" with a phone number opens WhatsApp with the note as the message. */
import { json, clip } from "./worker.js";
export const listTodos = env => env.DB.prepare("SELECT id,title,note,due,go FROM todos WHERE COALESCE(done_at,'')='' ORDER BY due,id LIMIT 100");
export async function saveTodo(env, d) {
  const id = Number(d.id) || 0, now = new Date().toISOString(), D = env.DB;
  if (d.del) { await D.prepare("DELETE FROM todos WHERE id=?").bind(id).run(); return json({ ok: true }); }
  if ("done" in d) { const r = await D.prepare("UPDATE todos SET done_at=? WHERE id=? RETURNING id").bind(d.done ? now : "", id).first(); return r ? json({ ok: true }) : json({ error: "That one has gone. Refresh and have another look." }, 404); }
  const title = clip(d.title, 140), note = clip(d.note, 500), due = String(d.due || "");
  if (!title) return json({ error: "Write what needs doing." }, 400);
  if (!/^20\d\d-\d\d-\d\d$/.test(due) || Number.isNaN(Date.parse(due))) return json({ error: "Pick a day." }, 400);
  if (id) { const r = await D.prepare("UPDATE todos SET title=?,note=?,due=? WHERE id=? RETURNING id").bind(title, note, due, id).first(); return r ? json({ ok: true, id }) : json({ error: "That one has gone. Refresh and have another look." }, 404); }
  return json({ ok: true, id: (await D.prepare("INSERT INTO todos(title,note,due,go,made_at,done_at) VALUES(?,?,?,'',?,'') RETURNING id").bind(title, note, due, now).first()).id });
}
