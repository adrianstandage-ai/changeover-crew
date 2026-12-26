/* Quotes a host can say yes to. Adrian shares /q/<secret>; the host agrees the terms there and the clean is booked:
   their login, their place, the clean and a note of which terms they agreed to are all made in one go.
   The page never names the cleaner. status: sent, yes, no, off (Adrian called it off).
   A full-price quote (route "full", see src/full.js) shows one price. `price` is still what the cleaner gets and `fee` our share, and neither may ever reach the customer.
   They can only say yes to one once Adrian has read the two agreements and switched them on. Until then they can say they like it. */
import { json, hex, clip, limited, over } from "./worker.js";
import { bookCleans, mail } from "./app.js";
import { PAYS, agreed, big, bothInsured, builders, buildersOk, coverOf, customerTerms, isOn } from "./full.js";

export const TERMS = "4"; // the version printed on public/host-terms.html. A test keeps them the same.
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const isDay = s => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
const pounds = n => "£" + (n % 1 ? n.toFixed(2) : n), dayText = s => new Date(s + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const totalOf = q => Math.round((q.price + q.fee) * 100) / 100;
const mailOk = s => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);

export const listQuotes = env => env.DB.prepare("SELECT * FROM quotes ORDER BY id DESC LIMIT 300");

/* ---------- Adrian's side ---------- */
export async function saveQuote(env, d, feeFor) {
  const price = Math.round((Number(d.price) || 0) * 100) / 100, hrs = Number(d.hrs) || 0, now = new Date().toISOString();
  if (!(price > 0 && price < 1e4) || !(hrs > 0 && hrs <= 24) || !isDay(d.day) || d.day < today()) return json({ error: "Check the day, the hours and the price." }, 400);
  const full = d.route === "full", total = Math.round((Number(d.total) || 0) * 100) / 100;
  if (full && !(total > price && total < 1e4)) return json({ error: "The customer's price has to be more than the cleaner's." }, 400);
  if (full && builders(d.what) && !buildersOk(await coverOf(env))) return json({ error: "After-builders cleans stay fee-only until HMRC has answered. Quote it with a fee instead, or add their answer in Money." }, 400);
  if (full) d.free = false;
  const team = Number(d.team_id) || null, r = await env.DB.prepare("INSERT INTO quotes(t,to_name,place,day,hrs,price,fee,free,team_id,status,created_at,route,pay,often,what) VALUES(?,?,?,?,?,?,?,?,?,'sent',?,?,?,?,?) RETURNING *")
    .bind(hex(12), clip(d.to, 120), clip(d.place, 120), d.day, hrs, price, d.free ? 0 : full ? Math.round((total - price) * 100) / 100 : feeFor(price), d.free ? 1 : 0, team, now, full ? "full" : "", full && PAYS.includes(d.pay) ? d.pay : "", full ? clip(d.often, 120) : "", full ? clip(d.what, 600) : "").first();
  return json({ ok: true, quote: r, link: `${env.SITE_URL}/q/${r.t}` });
}
export async function quoteOff(env, d) {
  await env.DB.prepare("UPDATE quotes SET status='off' WHERE id=? AND status='sent'").bind(Number(d.id) || 0).run();
  return json({ ok: true });
}

/* ---------- the host's side ---------- */
export async function quoteApi(env, req, url, p) {
  if (!p.startsWith("/api/quote")) return null;
  if (req.method !== "POST") return json({ error: "not found" }, 404);
  if (await limited(env, req, "quote", 40, 600e3)) return json({ error: "Too many tries. Please wait a few minutes." }, 429);
  let d; try { d = await req.json(); } catch { d = {}; }
  const t = /^[0-9a-f]{24}$/.test((d && d.t) || "") ? d.t : "", q = t && await env.DB.prepare("SELECT * FROM quotes WHERE t=?").bind(t).first();
  if (!q) return json({ error: "We can't find that quote. Please check the link, or email hello@changeovercrew.co.uk." }, 404);
  const over_ = q.status === "sent" && q.day < today(), full = q.route === "full", cv = full ? await coverOf(env) : null;
  if (p === "/api/quote") {
    if (q.status === "sent" && !q.seen_at) await env.DB.prepare("UPDATE quotes SET seen_at=? WHERE id=? AND seen_at IS NULL").bind(new Date().toISOString(), q.id).run();
    if (full) return json({ ok: true, full: true, state: over_ ? "old" : q.status, to: q.to_name, place: q.place, day: q.day, hrs: q.hrs, total: totalOf(q), often: q.often || "", what: q.what || "", pay: q.pay || "", liked: !!q.liked_on, insured: await bothInsured(env, q.team_id, q.day),
      ...(isOn(cv) ? { ready: true, terms: agreed(cv), legal: customerTerms(big(cv.lim), q.pay) } : { ready: false }) });
    return json({ ok: true, state: over_ ? "old" : q.status, to: q.to_name, place: q.place, day: q.day, hrs: q.hrs, price: q.price, fee: q.fee, total: totalOf(q), free: !!q.free, terms: TERMS });
  }
  if (q.status !== "sent" || over_) return json({ error: over_ ? "That day has passed. Email hello@changeovercrew.co.uk and we'll quote you again." : "This quote has already been answered." }, 409);
  if (p === "/api/quote/like" && full) { // they want it, but the agreements aren't switched on yet
    const r = await env.DB.prepare("UPDATE quotes SET liked_on=? WHERE id=? AND liked_on IS NULL").bind(new Date().toISOString(), q.id).run();
    if (r.meta.changes) await mail(env, env.ADMIN_EMAIL, `${q.to_name || "A customer"} is happy with the ${pounds(totalOf(q))} quote`, `${q.place || "No place given"}, first clean ${dayText(q.day)}.\n\nIt isn't booked yet. Finish your insurance and the two agreements in the admin, then the same link lets them say yes.\n${env.SITE_URL}/admin/money`);
    return json({ ok: true });
  }
  if (p === "/api/quote/no") {
    const r = await env.DB.prepare("UPDATE quotes SET status='no',answered_at=?,why=? WHERE id=? AND status='sent'").bind(new Date().toISOString(), clip(d.why, 300), q.id).run();
    if (r.meta.changes) await mail(env, env.ADMIN_EMAIL, `${q.to_name || "A host"} said no to the ${pounds(totalOf(q))} quote`, `${dayText(q.day)}${q.place ? ", " + q.place : ""}.\n${d.why ? "They said: " + clip(d.why, 300) : "They didn't say why."}\n\n${env.SITE_URL}/admin`);
    return json({ ok: true });
  }
  if (p === "/api/quote/yes") return full && !isOn(cv) ? json({ error: "We're finishing the paperwork. We'll agree your start date as soon as it's in place." }, 409) : yes(env, q, d, cv);
  return json({ error: "not found" }, 404);
}
async function yes(env, q, d, cv) {
  const D = env.DB, full = q.route === "full", tag = full ? agreed(cv) : TERMS, org = full ? clip(d.org, 160) : "", bill = full ? clip(d.bill, 200).replace(/\s*[\r\n]+\s*/g, ", ") : "", now = new Date().toISOString(), name = clip(d.name, 120), email = clip(d.email, 200).toLowerCase(), phone = clip(d.phone, 40), place = clip(d.place, 120), address = clip(d.address, 300), code = clip(d.postcode, 10).toUpperCase(), out = /^([01]\d|2[0-3]):[0-5]\d$/.test(d.out || "") ? d.out : "11:00";
  if (!name) return json({ error: "Please add your name.", at: "name" }, 400);
  if (full && !org) return json({ error: "Please add the name of your organisation.", at: "org" }, 400);
  if (!mailOk(email)) return json({ error: "Please check your email address.", at: "email" }, 400);
  if (!place) return json({ error: "Please add the name of the place.", at: "place" }, 400);
  if (!address) return json({ error: "Please add the address.", at: "address" }, 400);
  if (!/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/.test(code)) return json({ error: "Please check the postcode.", at: "postcode" }, 400);
  if (String(d.terms) !== tag) return json({ error: "Please tick the box to agree to the terms.", at: "terms" }, 400);
  if (await over(env, "qmail:" + email, 5, 3600e3)) return json({ error: "Please try again in an hour, or email hello@changeovercrew.co.uk." }, 429);
  const had = await D.prepare("SELECT id,role,off FROM users WHERE email=?").bind(email).first();
  if (had && (had.role !== "host" || had.off)) return json({ error: "Please use another email, or write to hello@changeovercrew.co.uk and we'll book it for you.", at: "email" }, 400);
  const mine = await D.prepare("UPDATE quotes SET status='yes',answered_at=?,terms=? WHERE id=? AND status='sent'").bind(now, tag, q.id).run(); // claimed first, so two taps book one clean
  if (!mine.meta.changes) return json({ error: "This quote has already been answered." }, 409);
  try {
    const where = address.toUpperCase().replace(/\s/g, "").includes(code.replace(/\s/g, "")) ? address : `${address}, ${code}`;
    await D.batch([
      D.prepare("INSERT INTO users(email,role,name,lang,created_at) VALUES(?,'host',?,'en',?) ON CONFLICT(email) DO UPDATE SET name=COALESCE(NULLIF(name,''),excluded.name)").bind(email, name, now),
      D.prepare(`UPDATE users SET ${full ? "fterms=?,fterms_on=?" : "terms=?,terms_on=?"} WHERE email=?`).bind(tag, now, email),
      D.prepare("INSERT INTO contacts(kind,status,name,email,phone,place,currency,source,created_at,updated_at) SELECT 'host','won',?,?,?,?,'GBP','quote',?,? WHERE NOT EXISTS(SELECT 1 FROM contacts WHERE kind='host' AND lower(trim(email))=?)").bind(name, email, phone, code, now, now, email),
      D.prepare("UPDATE contacts SET status='won',phone=COALESCE(NULLIF(phone,''),?),updated_at=? WHERE kind='host' AND lower(trim(email))=?").bind(phone, now, email),
      // How they're charged from now on is what this quote said.
      D.prepare("UPDATE contacts SET route=?,pay_when=?,business=COALESCE(NULLIF(business,''),?),bill_addr=COALESCE(NULLIF(?,''),bill_addr) WHERE kind='host' AND lower(trim(email))=?").bind(full ? "full" : "", full ? q.pay || "" : "", org, bill, email),
      D.prepare("INSERT INTO properties(user_id,name,address,city,country,ical_url,checkout_time,notes,created_at) SELECT u.id,?,?,'','UK','',?,'',? FROM users u WHERE u.email=? AND NOT EXISTS(SELECT 1 FROM properties WHERE user_id=u.id AND gone=0 AND lower(name)=lower(?))").bind(place, where, out, now, email, place)
    ]);
    const u = await D.prepare("SELECT id FROM users WHERE email=?").bind(email).first(), prop = await D.prepare("SELECT * FROM properties WHERE user_id=? AND gone=0 AND lower(name)=lower(?) ORDER BY id LIMIT 1").bind(u.id, place).first();
    await bookCleans(env, u, prop, [q.day], { checkout_time: out, notes: clip([full ? q.what : "", d.notes].filter(Boolean).join("\n"), 1000) }, now); // a day that's already booked there keeps its clean
    const j = await D.prepare("SELECT id FROM jobs WHERE property_id=? AND date=? AND status IN ('requested','offered','accepted') ORDER BY id DESC LIMIT 1").bind(prop.id, q.day).first();
    await D.batch([D.prepare("UPDATE jobs SET price=COALESCE(price,?) WHERE id=?").bind(q.price, j.id), D.prepare("UPDATE quotes SET job_id=?,email=? WHERE id=?").bind(j.id, email, q.id)]);
  } catch (e) {
    console.error("Quote not booked:", e && e.message);
    await D.prepare("UPDATE quotes SET status='sent',answered_at=NULL,terms=NULL WHERE id=? AND job_id IS NULL").bind(q.id).run();
    return json({ error: "That didn't go through. Please try again." }, 500);
  }
  const hi = name.split(/\s+/)[0].match(/^[\p{L}'’-]{1,30}$/u)?.[0] || "there";
  const mailed = full ? await mail(env, email, `We're on it: ${place}, ${dayText(q.day)}`, [`Hi ${hi},`, "", "Thanks for saying yes. Here's what you agreed:", `- ${pounds(totalOf(q))} a clean, about ${q.hrs} ${q.hrs === 1 ? "hour" : "hours"}`, `- First clean: ${dayText(q.day)}`, ...(q.often ? [`- Days: ${q.often}`] : []), ...(q.what ? [`- What gets cleaned: ${q.what}`] : []), "- One invoice from Changeover Crew. There's nothing to pay the cleaner", "",
    `We're lining up your cleaner now. We'll tell you when they say yes${q.pay === "after" ? ", and then you're booked. We invoice you after each month." : " and send your invoice. You're booked once it's paid."} If we can't find anyone, we'll tell you and you pay nothing.`, "",
    `See how it's going (sign in with this email): ${env.SITE_URL}/app`, "", "The terms you agreed:", ...customerTerms(big(cv.lim), q.pay).map((t, i) => `${i + 1}. ${t}`), "", "Not booking for a business or an organisation? You can cancel your agreement with us within 14 days. Just reply to this email.", "", "Adrian Standage, trading as Changeover Crew"].join("\n")) : await mail(env, email, `We're on it: ${place}, ${dayText(q.day)}`, [`Hi ${hi},`, "", `Thanks for saying yes. Here's what you agreed:`, `- ${dayText(q.day)}, about ${q.hrs} ${q.hrs === 1 ? "hour" : "hours"}`, `- ${pounds(q.price)} to your cleaner, paid direct on the day`, q.free ? "- No fee to us, because of our launch offer" : `- ${pounds(q.fee)} to us, our booking fee`, "",
    `We're lining up your cleaner now. ${q.free ? "We'll tell you as soon as they say yes, and then you're booked." : `As soon as they say yes we'll tell you, and send the details for the ${pounds(q.fee)}. You're booked once that's paid.`} If we can't find anyone, we'll tell you and you pay us nothing.`, "",
    `Your cleaner confirms their price once they've seen the place. If it changes, we'll tell you the new total before you go ahead.`, "",
    `See how it's going (sign in with this email): ${env.SITE_URL}/app`, `The terms you agreed, version ${TERMS}: ${env.SITE_URL}/host-terms`, "", "Not booking for a business? You can cancel your agreement with us within 14 days. Just reply to this email.", "", "Adrian", "Changeover Crew"].join("\n"));
  await mail(env, env.ADMIN_EMAIL, `${full ? org : name} said yes: ${pounds(totalOf(q))}, ${dayText(q.day)}`, `${place}, ${code}. They agreed to the ${full ? `one-invoice terms, version ${tag}` : `host terms, version ${TERMS}`}.${mailed ? "" : full ? "\n\nOur email to them didn't go, so please message them. They can cancel within 14 days if they're not booking for a business or an organisation." : `\n\nOur email to them didn't go, so please message them the terms: ${env.SITE_URL}/host-terms. They can cancel within 14 days if they're not booking for a business.`}\n\nNext: offer it to your cleaner.\n${env.SITE_URL}/admin`);
  return json({ ok: true, state: "yes", mailed });
}

export const quoteHtml = v => `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Your quote | Changeover Crew</title><meta name="description" content="Your clean, priced. Tap yes and we find your cleaner."><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta name="theme-color" content="#10282A"><meta property="og:title" content="Your quote from Changeover Crew"><meta property="og:description" content="See the price and say yes."><meta property="og:image" content="https://changeovercrew.co.uk/img/bed2.webp"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Figtree:wght@400;600;700&display=swap" rel="stylesheet">
${["style", "ui", "app", "quote"].map(f => `<link rel="stylesheet" href="/${f}.css?v=${v}">`).join("")}</head><body class="app qpage"><div id="root"><div class="splash"><span class="brand">Changeover<i>.</i>Crew</span></div></div><script src="/quote.js?v=${v}"></script></body></html>`;
