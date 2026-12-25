/* Areas: where the Crew works, and where it goes next. Opening a new one is a row in this table, not new code.
   Who belongs to which area is worked out from postcodes and towns in public/areas.js. */
import { json, clip } from "./worker.js";

/* next = on the list, on = finding cleaners and hosts, open = taking bookings */
export const STAGES = ["next", "on", "open"];
/* The bar from the area playbook: 5 cleaners and 3 hosts. Each area can have its own. */
export const FIRST = [
  ["Basingstoke", "RG21-29", "Hook, Tadley, Whitchurch, Odiham, Oakley, Overton, Kempshott, Chineham, Hartley Wintney, Kingsclere", "on"],
  ["Winchester", "SO21-23", "Kings Worthy, Alresford, Hursley, Colden Common", "next"],
  ["Newbury", "RG14, RG18-20", "Thatcham, Highclere, Hungerford", "next"],
  ["Fleet and Farnborough", "GU11-14, GU17, GU46, GU51-52", "Fleet, Farnborough, Aldershot, Yateley, Church Crookham", "next"],
  ["Andover", "SP10-11", "Ludgershall, Abbotts Ann", "next"],
  ["Alton", "GU34", "Four Marks, Medstead, Selborne", "next"]
];
const q = s => "'" + s.replaceAll("'", "''") + "'";
export const SEED = `INSERT INTO areas(name,codes,towns,stage,created_at) SELECT column1,column2,column3,column4,strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM (VALUES ${FIRST.map(r => `(${r.map(q)})`)}) WHERE NOT EXISTS(SELECT 1 FROM areas)`;

const bar = (v, d) => { const n = Math.round(Number(v)); return n >= 1 && n <= 99 ? n : d; };
/* Returns a Response or null. Already signed in as the admin. */
export async function areaAdmin(env, p, body) {
  if (p === "/api/admin/app/area") {
    const d = await body(), now = new Date().toISOString(), id = Number(d.id) || 0, D = env.DB;
    if (id && Array.isArray(d.done)) { // just the set-up ticks
      const r = await D.prepare("UPDATE areas SET done=? WHERE id=?").bind(JSON.stringify(d.done.map(k => clip(k, 20)).slice(0, 20)), id).run();
      return r.meta.changes ? json({ ok: true }) : json({ error: "That area has been deleted." }, 404);
    }
    const name = clip(d.name, 60), codes = clip(d.codes, 300).toUpperCase(), towns = clip(d.towns, 600), stage = STAGES.includes(d.stage) ? d.stage : "next";
    if (!name) return json({ error: "Give the area a name." }, 400);
    if (await D.prepare("SELECT 1 x FROM areas WHERE lower(name)=lower(?) AND id!=?").bind(name, id).first()) return json({ error: "You already have an area called that." }, 400);
    const v = [name, codes, towns, stage, bar(d.want_c, 5), bar(d.want_h, 3)];
    if (id) {
      const r = await D.prepare("UPDATE areas SET name=?,codes=?,towns=?,stage=?,want_c=?,want_h=?,opened_at=CASE WHEN ?='open' THEN COALESCE(opened_at,?) END WHERE id=?").bind(...v, stage, now, id).run();
      return r.meta.changes ? json({ ok: true, id }) : json({ error: "That area has been deleted." }, 404);
    }
    const r = await D.prepare("INSERT INTO areas(name,codes,towns,stage,want_c,want_h,created_at,opened_at) VALUES(?,?,?,?,?,?,?,?)").bind(...v, now, stage === "open" ? now : null).run();
    return json({ ok: true, id: r.meta.last_row_id });
  }
  if (p === "/api/admin/app/area/delete") {
    const id = Number((await body()).id) || 0;
    await env.DB.batch([env.DB.prepare("DELETE FROM areas WHERE id=?").bind(id), env.DB.prepare("UPDATE contacts SET area='' WHERE area=?").bind(String(id))]);
    return json({ ok: true });
  }
  return null;
}
/* For the public site: only areas that are running or being built up. Ones still being planned stay private. */
export const publicAreas = async env => json({ ok: true, areas: (await env.DB.prepare("SELECT name,codes,towns,stage FROM areas WHERE stage IN ('open','on') ORDER BY stage DESC,id").all()).results }, 200, { "cache-control": "public, max-age=300" });
