/* Finding things in the admin: every clean ever booked, by words, person, place or month. People and places are searched on the phone. */
import { json } from "./worker.js";

/* What a clean can be found by. Plain words, so "sat", "2 jan", "mill cottage" and "maria done" all work. */
const MONTHS = "CASE strftime('%m',j.date) " + ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"].map((m, i) => `WHEN '${String(i + 1).padStart(2, "0")}' THEN '${m}'`).join(" ") + " END";
const DAYS = "CASE strftime('%w',j.date) " + ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].map((d, i) => `WHEN '${i}' THEN '${d}'`).join(" ") + " END";
const NAMES = "CASE j.status WHEN 'requested' THEN 'needs a cleaner' WHEN 'offered' THEN 'offered waiting' WHEN 'accepted' THEN 'confirmed' ELSE j.status END";
const HAY = `replace(' '||lower(${["p.name", "p.address", "p.city", "h.name", "h.email", "t.name", "t.email", "'cc-'||printf('%04d',j.id)", "CASE WHEN j.price>0 THEN printf('%g',j.price) END", NAMES, `CAST(strftime('%d',j.date) AS INTEGER)`, MONTHS, "strftime('%Y',j.date)", DAYS, "j.date"].map(c => `COALESCE(${c},'')`).join("||' '||")})||' ',',',' ')`;

/* Accents come off both sides, so "Stefan" finds Ștefan. */
const FOLD = Object.entries({ a: "áàâäãăå", e: "éèêë", i: "íìîï", o: "óòôöõ", u: "úùûü", c: "ç", n: "ñ", s: "șş", t: "țţ" }).flatMap(([p, l]) => [...l].flatMap(x => [[x, p], [x.toUpperCase(), p]]));
const flat = s => FOLD.reduce((t, [x, p]) => t.replaceAll(x, p), s);
const folded = c => FOLD.filter(([x]) => /[áâăéèíîóöüșşțţ]/i.test(x)).reduce((t, [x, p]) => `replace(${t},'${x}','${p}')`, c);

const MON = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
/* The same rules as public/find.js: "2 jan", "2nd of January" and "jan 2" are one date, and a lone "2" means the 2nd, not any 2. */
export function words(q) {
  const out = [], date = (d, m) => { out.push(` ${Number(d)} ${m}`); return " "; };
  const rest = flat(String(q || "").toLowerCase()).replace(/[£,]/g, " ")
    .replace(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON}`, "g"), (m, d, k) => date(d, k))
    .replace(new RegExp(`\\b${MON}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?!\\d)`, "g"), (m, k, d) => date(d, k));
  return out.concat(rest.split(/\s+/).filter(Boolean).map(w => w.replace(/^(\d{1,2})(st|nd|rd|th)$/, "$1")).map(w => (/^\d{1,2}$/.test(w) ? ` ${w} ` : w.slice(0, 60)))).slice(0, 8);
}

export async function findCleans(env, url) {
  const s = url.searchParams, where = [], v = [], id = k => Number(s.get(k)) || 0;
  for (const w of words(s.get("q"))) { where.push("instr(hay,?)>0"); v.push(w); }
  for (const [k, c] of [["host", "j.host_id"], ["team", "j.team_id"], ["place", "j.property_id"]]) if (s.has(k)) { where.push(c + "=?"); v.push(id(k)); }
  const before = /^(\d{4}-\d{2}-\d{2})\.(\d+)$/.exec(s.get("before") || ""); // the last clean already on the screen
  if (before) { where.push("(j.date<? OR (j.date=? AND j.id<?))"); v.push(before[1], before[1], Number(before[2])); }
  const until = s.get("until"); if (/^\d{4}-\d{2}-\d{2}$/.test(until || "")) { where.push("j.date<?"); v.push(until); }
  const n = 40, r = await env.DB.prepare(`SELECT * FROM (SELECT ${folded(HAY)} hay,j.id,j.property_id,j.host_id,j.team_id,j.date,j.checkout_time,j.next_checkin,j.status,j.price,COALESCE(j.route,'') rt,j.crew_paid,j.hold,j.late,j.notes,p.name pname,p.address,p.city,p.country,h.name hname,h.email hemail,t.name tname FROM jobs j JOIN properties p ON p.id=j.property_id LEFT JOIN users h ON h.id=j.host_id LEFT JOIN users t ON t.id=j.team_id) j ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY j.date DESC,j.id DESC LIMIT ${n + 1}`).bind(...v).all();
  return json({ cleans: r.results.slice(0, n).map(({ hay, ...j }) => j), more: r.results.length > n });
}
