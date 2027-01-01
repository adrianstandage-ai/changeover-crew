/* What each cleaner still has to give us before we can offer them a clean, and the one message that asks for it.
   The link in it opens /finish, which shows only what's missing for that person.
   Starts OFF like every automatic message: Adrian turns on "What we still need from you" in the admin. */
import { json, sign, same, limited, clip, firstName } from "./worker.js";
import { plusDays } from "./rtw.js";
import { mail, kitRide } from "./app.js";
import { isOn } from "./news.js";
import { weekAsk } from "./week.js";

const parse = s => { try { return JSON.parse(s) || {}; } catch { return {}; } };
const full = v => v !== "" && v !== null && v !== undefined && !(typeof v === "object" && !Object.keys(v).length);
/* An hourly rate counts wherever they wrote it, like "£15 an hour" in the notes box. Same rule as hourly() in public/admin.js. */
const perHour = p => /\d/.test(String(p.hourly || "")) || [p.rate, p.rate1, p.rate2].some(r => /\d(?:\.\d+)?\s*(?:p\/?h|\/\s*h(?:r|our)?|h(?:r|our)?|(?:an|per) hour)\b/i.test(String(r || "")));
const refs = p => (p.r1n && p.r1p ? 1 : 0) + (p.r2n && p.r2p ? 1 : 0);
/* c = the person (contacts), p = their answers. "insp" = they say they're insured and we haven't seen the certificate.
   c.cert = one they've sent that Adrian hasn't looked at yet: nothing more to ask them, but they can't work until he has (see `seen`). */
export const insSeen = c => { const i = parse(c.ins); return i.until ? i.until >= plusDays(0) : c.chk_ins === "verified"; };
export function needsOf(c, p) {
  const o = [], seen = insSeen(c) || c.cert;
  if (!String(c.email || "").trim()) o.push("email");
  if (!seen) o.push(p.ins === "yes" ? "insp" : "ins");
  if (!p.rate1 || !p.rate2) o.push("price");
  if (!c.hourly && !perHour(p)) o.push("hourly");
  if (!Object.keys(p.avail || {}).length) o.push("days");
  if (!(c.kit || p.kit)) o.push("kit");
  if (!p.drives) o.push("drives");
  if (c.chk_ref !== "verified" && refs(p) < 2) o.push("refs");
  return o;
}
const ASK = {
  en: { email: "Your email address, for the app", ins: "Public liability insurance. You need this before your first job", insp: "A photo of your public liability insurance certificate", price: "Your price for a 1 bed and a 2 bed clean", hourly: "Your hourly rate for regular cleaning, like halls and offices", days: "The days and times you can work", kit: "What cleaning kit you have. Some of it is fine", drives: "How you'd get to a clean. A lift or the bus is fine", refs: "Two people we can ring who know your cleaning", ref1: "One more person we can ring who knows your cleaning" },
  ro: { email: "Adresa ta de email, pentru aplicație", ins: "Asigurarea de răspundere civilă (public liability). Ai nevoie de ea înainte de prima lucrare", insp: "O poză cu certificatul tău de asigurare de răspundere civilă (public liability)", price: "Prețul tău pentru curățenie între oaspeți, la 1 dormitor și la 2 dormitoare", hourly: "Tariful tău pe oră pentru curățenie regulată, de exemplu săli comunitare și birouri", days: "Zilele și orele în care poți lucra", kit: "Ce echipament de curățenie ai. E în regulă și dacă nu ai tot", drives: "Cum ai ajunge la o lucrare. E în regulă și cu autobuzul, și dacă te duce cineva cu mașina", refs: "Două persoane pe care le putem suna și care știu cum lucrezi", ref1: "Încă o persoană pe care o putem suna și care știe cum lucrezi" }
};
const TEXT = {
  en: x => [`${x.to}ere's what we need before your first job`, `Hi${x.hi},\n\n${x.lead || "Thanks for joining Changeover Crew. Before we can give you a job, we still need:"}\n\n${x.list}\n\nIt takes about two minutes. Tap here and fill in what's missing:\n${x.link}`,
    x.wa ? "You can add the photo of your insurance certificate on that page too, or send it here." : "You can add the photo of your insurance certificate on that page too, or reply to this email with it.",
    "We also have to check your right to work before your first job. It's the law and we do it for everyone. Adrian will arrange it with you, so please don't send any ID yet.",
    `Nothing's booked yet. I'm out finding customers now, and once I've got your bits you'll be ready when a job comes in. We can only offer jobs to people who have given us all of this.\n\nAlready sent something? Thank you, just ignore that part.${x.wa ? "" : " Changed your mind? Reply and tell us, and we won't write again."}\n\nThanks,\nAdrian\nChangeover Crew`],
  ro: x => [`${x.hi ? x.first + ", i" : "I"}ată ce ne trebuie înainte de prima ta lucrare`, `Bună${x.hi},\n\n${x.lead || "Mulțumim că te-ai înscris la Changeover Crew. Înainte să îți putem da o lucrare, mai trebuie să ne trimiți sau să ne spui:"}\n\n${x.list}\n\nDurează cam două minute. Apasă aici și completează ce lipsește:\n${x.link}`,
    x.wa ? "Poți adăuga poza cu certificatul de asigurare tot pe pagina aceea sau o poți trimite aici." : "Poți adăuga poza cu certificatul de asigurare tot pe pagina aceea sau o poți trimite ca răspuns la acest email.",
    "Trebuie să verificăm și dacă ai dreptul de a munci în UK înainte de prima lucrare. Așa cere legea și facem asta pentru toată lumea. Adrian va stabili detaliile cu tine, așa că te rugăm să nu trimiți încă niciun act.",
    `Încă nu avem nicio lucrare programată. Acum caut clienți, iar după ce îmi trimiți ce lipsește, vei fi gata când apare o lucrare. Putem oferi lucrări doar celor care ne-au dat toate aceste informații.\n\nAi trimis deja ceva? Mulțumim, ignoră partea aceea.${x.wa ? "" : " Te-ai răzgândit? Răspunde-ne și nu îți mai scriem."}\n\nMulțumim,\nAdrian\nChangeover Crew`]
};
/* One extra question about a town, for a host we're talking to. It's on while the settings line `ask_town` holds a town, and never counts as missing. */
const TOWN = { en: t => `One quick extra: would you travel to ${t} for a clean? There's a yes or no for it on the same page.`, ro: t => `Încă o întrebare scurtă: ai merge până la ${t} pentru o lucrare de curățenie? Poți răspunde cu da sau nu pe aceeași pagină.` };
/* Someone Adrian is already talking to can have their own opening: the settings line `ask_lead` holds {"<contact id>": {title, text}}, used for their first ask only. */
/* x: {first, need, refs, link, rtw, town, lead, subject}. wa = the version for WhatsApp, when there's no email to send it to. */
export function letterFor(x, lang = "en", wa = false) {
  const l = ASK[lang] ? lang : "en", named = x.first && x.first !== "there", [title, open, photo, rtw, end] = TEXT[l]({ ...x, wa, hi: named ? " " + x.first : "", to: named ? x.first + ", h" : "H", list: x.need.map(k => "- " + ASK[l][k === "refs" && x.refs === 1 ? "ref1" : k]).join("\n") });
  return { title: x.subject || title, text: [open, ...(x.town ? [TOWN[l](x.town)] : []), ...(x.need.includes("insp") ? [photo] : []), ...(x.rtw || x.firm ? [] : [rtw]), end].join("\n\n"), short: x.subject || title };
}
export const SAMPLE_ASK = { first: "Maria", need: ["insp", "hourly", "kit", "refs"], refs: 0, link: "https://changeovercrew.co.uk/finish?c=example" };

export const PEOPLE = `SELECT c.id,c.name,c.email,c.phone,c.kit,c.hourly,c.chk_ins,c.chk_ref,c.ins,c.rtw,c.rtw_date,c.rtw_how,c.rtw_until,c.firm,c.created_at,(SELECT data FROM profiles WHERE contact_id=c.id ORDER BY id DESC LIMIT 1) pd,u.id uid,u.lang,(SELECT data FROM profiles WHERE user_id=u.id ORDER BY id DESC LIMIT 1) ud,
  (SELECT COUNT(*) FROM outbox WHERE contact_id=c.id AND kind IN ('c_need','c_need_you') AND COALESCE(ok,1)=1) asked,(SELECT MAX(at) FROM outbox WHERE contact_id=c.id AND kind IN ('c_need','c_need_you') AND COALESCE(ok,1)=1) asked_on,
  (SELECT id FROM docs WHERE contact_id=c.id ORDER BY id DESC LIMIT 1) doc,(SELECT at FROM docs WHERE contact_id=c.id AND seen='' ORDER BY id DESC LIMIT 1) cert,(SELECT v FROM settings WHERE k='ask_town') town,(SELECT json_extract(v,'$."'||c.id||'"') FROM settings WHERE k='ask_lead') own
  FROM contacts c LEFT JOIN users u ON u.role='team' AND u.off=0 AND u.email=lower(trim(c.email)) WHERE c.kind='cleaner' AND c.status!='lost'`;
export const linkKey = async (env, id) => (await sign(env, "fin" + id)).slice(0, 24);
/* Someone on the app keeps their answers there, so those win over what they first wrote on the join form. */
export async function whole(env, c) {
  const p = parse(c.pd), ud = parse(c.ud); for (const k in ud) if (full(ud[k])) p[k] = ud[k];
  const lang = c.lang === "ro" || (!c.lang && (p.lang === "ro" || (/rom[aâ]n/i.test(p.langs || "") && !/engl/i.test(p.langs || "")))) ? "ro" : "en";
  const own = c.asked ? {} : parse(c.own);
  return { ...c, p, lead: own.text || "", subject: own.title || "", town: c.town && !(p.towns || {})[c.town] ? c.town : "", lang, first: firstName(c.name || p.name || ""), need: needsOf(c, p), seen: insSeen(c), refs: refs(p), link: `${env.SITE_URL}/finish?c=${c.id}-${await linkKey(env, c.id)}` };
}
/* For the admin: what's missing for everyone, and the message ready to send. By contact id. */
export async function needList(env) {
  const o = {}, off = (await env.DB.prepare("SELECT user_id,date FROM team_off WHERE date>=?").bind(plusDays(0)).all()).results; for (const c of (await env.DB.prepare(PEOPLE + " ORDER BY c.id DESC LIMIT 500").all()).results) { const x = await whole(env, c); o[c.id] = { need: x.need, towns: x.p.towns || {}, doc: x.doc || 0, cert: x.cert || "", link: x.link, insq: x.p.insq || "", asked: x.asked, asked_on: x.asked_on || "", wk: await weekAsk(env, x, off.filter(d => d.user_id === x.uid).map(d => d.date)), ...(x.need.length ? { mail: letterFor(x, x.lang), wa: letterFor(x, x.lang, true).text } : {}) }; }
  return o;
}
/* Claimed in the sent list first, so two runs or a double tap can't email someone twice. */
async function sendTo(env, x, gapMs, byHand) {
  const w = letterFor(x, x.lang), email = x.email.trim().toLowerCase(), now = Date.now();
  const n = await env.DB.prepare("INSERT INTO outbox(at,email,contact_id,kind,subject) SELECT ?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM outbox WHERE contact_id=? AND kind IN ('c_need','c_need_you') AND at>? AND COALESCE(ok,1)=1) RETURNING id").bind(new Date(now).toISOString(), email, x.id, byHand ? "c_need_you" : "c_need", w.title, x.id, new Date(now - gapMs).toISOString()).first("id");
  if (!n) return null;
  const ok = await mail(env, email, w.title, w.text, { unlisted: true });
  await env.DB.prepare("UPDATE outbox SET ok=? WHERE id=?").bind(ok ? 1 : 0, n).run(); return ok;
}
/* Once a day, mid-morning in London: the day after they join, and once more a week later. Never a third time. */
export async function askRound(env, t = Date.now()) {
  if (!(await isOn(env, "c_need"))) return 0;
  const l = (await env.DB.prepare(PEOPLE + " AND trim(COALESCE(c.email,''))!='' AND c.created_at<? ORDER BY c.id LIMIT 500").bind(new Date(t - 20 * 36e5).toISOString()).all()).results; let n = 0;
  for (const c of l) { if (n >= 10) break; if (c.asked > 1 || (c.asked_on && Date.parse(c.asked_on) > t - 6.5 * 864e5)) continue; const x = await whole(env, c); if (x.need.length && await sendTo(env, x, 6 * 864e5) !== null) n++; }
  return n;
}
const one = async (env, id) => { const c = await env.DB.prepare(PEOPLE + " AND c.id=?").bind(id).first(); return c ? whole(env, c) : null; };
export const missingFor = async (env, id) => ((await one(env, id)) || { need: [] }).need;
/* Adrian asks one person from their page in the admin. `wa` = he says he's sent it by WhatsApp, which we can't see, so it's only noted down. */
export async function askNow(env, d) {
  if (d.wa) {
    const c = await env.DB.prepare(PEOPLE + " AND c.id=?").bind(Number(d.id) || 0).first(); if (!c) return json({ error: "This person has been deleted." }, 404);
    await env.DB.prepare("INSERT INTO outbox(at,email,contact_id,kind,subject,ok) SELECT ?,'',?,'c_need_you','What we still need, by WhatsApp',1 WHERE NOT EXISTS(SELECT 1 FROM outbox WHERE contact_id=? AND kind='c_need_you' AND at>? AND COALESCE(ok,1)=1)").bind(new Date().toISOString(), c.id, c.id, new Date(Date.now() - 10 * 60e3).toISOString()).run();
    return json({ ok: true });
  }
  if (Array.isArray(d.ids)) { // everyone he was shown, each with their own message. Anyone emailed in the last few days is left alone.
    const ids = [...new Set(d.ids.map(Number))].slice(0, 12), l = (await env.DB.prepare(PEOPLE + " AND trim(COALESCE(c.email,''))!='' AND c.id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(ids)).all()).results;
    const r = await Promise.all(l.map(async c => { const x = await whole(env, c); return { id: x.id, ok: x.need.length ? await sendTo(env, x, 5 * 864e5, true) : null }; })); return json({ ok: true, sent: r.filter(v => v.ok === true).length, bad: r.filter(v => v.ok === false).length, list: r });
  }
  const x = await one(env, Number(d.id) || 0); if (!x) return json({ error: "This person has been deleted." }, 404);
  if (!x.need.length) return json({ error: "Nothing is missing for them now." }, 400);
  if (!String(x.email || "").trim()) return json({ error: "They haven't given an email. Use WhatsApp." }, 400);
  const ok = await sendTo(env, x, 10 * 60e3, true); return ok === null ? json({ error: "You asked them a few minutes ago." }, 409) : json({ ok });
}

const KITW = { mop: "mop and bucket", cloths: "cloths and brushes", gloves: "gloves", prods: "cleaning products", hoover: "hoover" }, RIDEW = { own: "own car", lift: "someone gives them a lift", bus: "bus", foot: "walks or cycles" };
/* A plain "no" from the old form is worth asking about once more: it often means a mop but no hoover, or a friend who drives. It never counts as missing. */
const more = x => ({ kit: x.p.kit === "no" && !x.p.kits, ride: x.p.drives === "no" && !x.p.ride });
/* Their newest answers, on the join form's copy and the app's. */
const answers = (D, x, n) => [D.prepare("UPDATE profiles SET data=json_patch(data,?) WHERE id=(SELECT MAX(id) FROM profiles WHERE contact_id=?)").bind(JSON.stringify(n), x.id),
  ...(x.uid ? [D.prepare("UPDATE profiles SET data=json_patch(data,?) WHERE id=(SELECT MAX(id) FROM profiles WHERE user_id=?) AND COALESCE(contact_id,0)!=?").bind(JSON.stringify(n), x.uid, x.id)] : [])];
const firstRow = (D, x, now) => D.prepare("INSERT INTO profiles(contact_id,data,created_at) SELECT ?,json_object('name',?,'phone',?),? WHERE NOT EXISTS(SELECT 1 FROM profiles WHERE contact_id=?)").bind(x.id, x.name || "", x.phone || "", now, x.id);
/* Adrian fills in what they told him on the phone. */
export async function saveKit(env, d) {
  const x = await one(env, Number(d.id) || 0), k = kitRide({ kits: d.kits, ride: d.ride }), n = {}, now = new Date().toISOString(), D = env.DB; if (!x) return json({ error: "This person has been deleted." }, 404);
  if (k.kits) { n.kits = k.kits; n.kit = k.kit; } if (k.ride) { n.ride = k.ride; n.drives = k.drives; }
  if (!Object.keys(n).length) return json({ error: "Tick what they told you." }, 400);
  await D.batch([firstRow(D, x, now), ...answers(D, x, n), D.prepare("UPDATE contacts SET kit=COALESCE(?,kit),updated_at=? WHERE id=?").bind(n.kit || null, now, x.id)]); return json({ ok: true });
}

export async function saveAdult(env, d) {
  const x = await one(env, Number(d.id) || 0), now = new Date().toISOString(), D = env.DB; if (!x) return json({ error: "This person has been deleted." }, 404);
  await D.batch([firstRow(D, x, now), ...answers(D, x, { adult: "yes" })]); return json({ ok: true });
}

/* The page behind the link. It says what's missing and saves the answers, and never shows what they've already told us.
   Only missing answers can be filled in, so an old link can't change anyone's prices. */
export async function finishApi(env, req, url) {
  if (await limited(env, req, "finish", 40, 600e3)) return json({ error: "Too many tries. Please wait a few minutes." }, 429);
  const [id, sig] = (url.searchParams.get("c") || "").split("-");
  if (!/^\d+$/.test(id) || !same(sig || "", await linkKey(env, id))) return json({ error: "Please ask Adrian for a new link." }, 400);
  const x = await one(env, Number(id)); if (!x) return json({ error: "Please ask Adrian for a new link." }, 400);
  const show = y => ({ ok: true, first: y.first, lang: y.lang, need: y.need, town: y.town, refs: y.refs, more: more(y), told: !!y.p.insq, r1: !y.p.rate1, r2: !y.p.rate2 });
  if (req.method !== "POST") return json(show(x));
  let b; try { b = await req.json(); } catch { b = null; } if (!b || typeof b !== "object") return json({ error: "That didn't save. Please try again." }, 400);
  const has = k => x.need.includes(k), pick = (v, l) => (l.includes(v) ? v : ""), day = v => (/^20\d\d-\d\d-\d\d$/.test(v || "") ? v : ""), n = {}, c = {}, said = [];
  if (has("email") && clip(b.email, 200)) {
    const e = clip(b.email, 200).toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return json({ error: "Please enter a valid email." }, 400);
    if (e === env.ADMIN_EMAIL.toLowerCase() || await env.DB.prepare("SELECT 1 FROM contacts WHERE lower(trim(email))=? UNION SELECT 1 FROM users WHERE email=?").bind(e, e).first()) return json({ error: "We already have that email for someone else. Please ask Adrian." }, 400);
    c.email = e; n.email = e; said.push("Email: " + e);
  }
  if (has("ins") && pick(b.ins, ["yes", "no", "soon"])) { n.ins = b.ins; said.push("Insurance: " + { yes: "yes", no: "not yet", soon: "getting it" + (day(b.insby) ? " by " + b.insby : "") }[b.ins]); n.insq = b.ins === "soon" && day(b.insby) ? "Getting it by " + b.insby : ""; }
  if ((has("insp") || n.ins === "yes") && (clip(b.inswho, 80) || day(b.insuntil))) { n.insq = [clip(b.inswho, 80), day(b.insuntil) && "ends " + b.insuntil].filter(Boolean).join(", "); said.push("Insurer: " + n.insq); }
  for (const [k, need, w] of [["rate1", "price", "1 bed"], ["rate2", "price", "2 bed"], ["hourly", "hourly", "An hour"]]) if (has(need) && !x.p[k] && clip(b[k], 20)) { if (!/\d/.test(b[k])) return json({ error: "Please write your prices as numbers." }, 400); n[k] = clip(b[k], 20); said.push(`${w}: ${n[k]}`); }
  if (has("days") && b.avail && typeof b.avail === "object") { const a = {}; for (const d of ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]) { const s = Array.isArray(b.avail[d]) ? ["morning", "afternoon", "evening"].filter(v => b.avail[d].includes(v)) : []; if (s.length) a[d] = s; } if (Object.keys(a).length) { n.avail = a; said.push("Days: " + Object.keys(a).join(", ")); } }
  const k = kitRide(b), m = more(x);
  if ((has("kit") || m.kit) && k.kit) { n.kit = c.kit = k.kit; if (k.kits) n.kits = k.kits; said.push("Kit: " + (k.kits ? k.kits.map(v => KITW[v]).join(", ") || "none yet" : k.kit)); }
  if ((has("drives") || m.ride) && k.drives) { n.drives = k.drives; if (k.ride) n.ride = k.ride; said.push("Getting there: " + (RIDEW[k.ride] || (k.drives === "yes" ? "drives" : "no car"))); }
  if (x.town && pick(b.town, ["yes", "no"])) { n.towns = { [x.town]: b.town }; said.push(`Would travel to ${x.town}: ${b.town}`); }
  if (has("refs") && Array.isArray(b.refs)) {
    const free = [["r1n", "r1p"], ["r2n", "r2p"]].filter(([a, z]) => !(x.p[a] && x.p[z]));
    for (const r of b.refs.slice(0, free.length)) { const a = clip(r && r.n, 80), z = clip(r && r.p, 40); if (!a && !z) continue; if (!a || z.replace(/\D/g, "").length < 10) return json({ error: "Please give a name and a full phone number for each person." }, 400); const [k, q] = free.shift(); n[k] = a; n[q] = z; said.push(`Reference: ${a}, ${z}`); }
  }
  if (!said.length && b.doc) return json(show(x)); // they only sent the certificate, which is already here
  if (!said.length) return json({ error: "Nothing filled in yet." }, 400);
  const now = new Date().toISOString(), D = env.DB;
  await D.batch([
    firstRow(D, x, now), ...answers(D, x, n),
    ...Object.keys(c).map(k => D.prepare(`UPDATE contacts SET ${k}=?,updated_at=? WHERE id=?`).bind(c[k], now, x.id))
  ]);
  const y = await one(env, x.id) || x;
  await mail(env, env.ADMIN_EMAIL, `${x.name || "A cleaner"} sent what was missing`, `${said.join("\n")}\n\n${y.need.length ? "Still missing:\n" + y.need.map(k => "- " + ASK.en[k === "refs" && y.refs === 1 ? "ref1" : k]).join("\n") : "Nothing is missing from them now."}\n\nSee them: ${env.SITE_URL}/admin#crew`);
  return json(show(y));
}
