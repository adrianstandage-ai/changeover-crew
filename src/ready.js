/* The moment a cleaner has given us everything and their right to work is checked, this puts them on the app and tells them how to get in.
   Starts OFF like every automatic message: Adrian turns on "You're ready, here's the app" in the admin. Once each, ever. */
import { mail } from "./app.js";
import { isOn } from "./news.js";
import { PEOPLE, whole } from "./need.js";
import { covers } from "./rtw.js";

/* x: {first, email, link} */
export function readyLetter(x, lang = "en") {
  const ro = lang === "ro", n = x.first && x.first !== "there" ? x.first : "", hi = n ? " " + n : "";
  return ro
    ? { title: `${n ? n + ", e" : "E"}ști gata pentru prima curățenie`, text: `Bună${hi},\n\nMulțumim, am primit tot ce ne trebuia. Acum îți putem oferi curățenii.\n\nOfertele apar în aplicația noastră. Vezi ziua, locul și cât câștigi, apoi apeși pe da sau nu. Îți trimitem și un email pentru fiecare ofertă, ca să nu ratezi nimic.\n\nDeschide aplicația aici:\n${x.link}\n\nScrie adresa de email ${x.email} și îți trimitem un cod. Nu ai nevoie de parolă. Apoi apasă pe „Adaugă pe ecranul principal”, ca să se deschidă cu o singură atingere.\n\nSuntem la început, așa că nu putem promite câte lucrări vor fi.\n\nMulțumim,\nAdrian\nChangeover Crew` }
    : { title: `${n ? n + ", y" : "Y"}ou're ready for your first clean`, text: `Hi${hi},\n\nThank you, that's everything we needed. We can now offer you cleans.\n\nThey come through our app. You see the day, the place and what you'll earn, then tap yes or no. We email you about each one too, so you won't miss any.\n\nOpen the app here:\n${x.link}\n\nType in ${x.email} and we'll send you a code. You don't need a password. Then tap "Add to your home screen", so it opens with one tap.\n\nWe're just starting out, so we can't promise how much work there'll be.\n\nThanks,\nAdrian\nChangeover Crew` };
}
export function sampleReady() { return { first: "Maria", email: "maria@example.com", link: "https://changeovercrew.co.uk/app" }; }

/* 10:30 in London, a few at a time. Someone who has, or once had, an app account is left alone: that was Adrian's decision. */
export const halfTen = t => /T?10:[3-5]/.test(new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" }));
export async function readyRound(env, t = Date.now()) {
  if (!(await isOn(env, "c_ready"))) return 0;
  const D = env.DB, now = new Date(t).toISOString(), l = (await D.prepare(PEOPLE + " AND trim(COALESCE(c.email,''))!='' AND c.rtw='yes' AND NOT EXISTS(SELECT 1 FROM users WHERE email=lower(trim(c.email))) AND NOT EXISTS(SELECT 1 FROM outbox WHERE contact_id=c.id AND kind='c_ready') ORDER BY c.id LIMIT 500").all()).results; let n = 0;
  for (const c of l) {
    if (n >= 5) break; const x = await whole(env, c); if (x.need.length || !x.seen || !covers(x, now.slice(0, 10))) continue;
    const email = x.email.trim().toLowerCase(), w = readyLetter({ first: x.first, email, link: env.SITE_URL + "/app#crew" + (x.lang === "ro" ? "-ro" : "") }, x.lang);
    // The account and the note that we've written go in together, so a second run finds nothing to do.
    const [u, o] = await D.batch([D.prepare("INSERT INTO users(email,role,name,lang,created_at) VALUES(?,'team',?,?,?) ON CONFLICT(email) DO NOTHING RETURNING id").bind(email, x.name || "", x.lang, now), D.prepare("INSERT INTO outbox(at,email,contact_id,kind,subject) SELECT ?,?,?,'c_ready',? WHERE NOT EXISTS(SELECT 1 FROM outbox WHERE contact_id=? AND kind='c_ready') RETURNING id").bind(now, email, x.id, w.title, x.id)]);
    if (!u.results.length || !o.results.length) continue;
    const ok = await mail(env, email, w.title, w.text, { unlisted: true }); await D.prepare("UPDATE outbox SET ok=? WHERE id=?").bind(ok ? 1 : 0, o.results[0].id).run(); n++;
  }
  return n;
}
