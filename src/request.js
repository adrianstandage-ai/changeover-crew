/* The quote link (/quote). A home or a business tells us what needs cleaning, checks it, and can add a short video.
   Adrian can also fill one in for a customer from their video; they then check it at /s/<secret>.
   status: in (they sent it), check (Adrian filled it in, waiting for them), yes, change.
   The shared page never shows a name, address, phone number or email. Videos are only ever shown to Adrian. */
import { json, hex, clip, limited, sign, same, sendMail, esc } from "./worker.js";

/* Kept inside Cloudflare's free allowance on purpose, so videos never cost money. */
export const VIDEO_MAX = 400e6, VIDEO_TOTAL = 8e9, VIDEO_DAYS = 30, PART = 10 * 1024 * 1024; // sent in pieces: one upload can only be 100MB on the free plan
const mailOk = s => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);
const sig = async (env, id) => (await sign(env, "ql" + id)).slice(0, 20);
export const linkFor = async (env, id) => `${env.SITE_URL}/quote?c=${id}-${await sig(env, id)}`;
/* The customer a link was sent to, or nothing if it has been changed. */
async function who(env, c) {
  const [id, s] = String(c || "").split("-");
  if (!/^\d{1,9}$/.test(id) || !same(s || "", await sig(env, id))) return null;
  return env.DB.prepare("SELECT id,name FROM contacts WHERE id=?").bind(Number(id)).first();
}
const first = n => String(n || "").trim().split(/\s+/)[0];
const BY = { whatsapp: "WhatsApp", app: "the app", email: "email" };
const waNo = n => String(n || "").replace(/\D/g, "").replace(/^0/, "44");
/* Where Adrian taps to answer the way they asked. Nothing is sent until he does. */
function replyLink(env, pref, to, name, id) {
  const hi = `Hi ${first(name)}, thanks for your quote request.`;
  return pref === "whatsapp" ? `https://wa.me/${waNo(to)}?text=${encodeURIComponent(hi)}` : pref === "email" ? `mailto:${to}?subject=${encodeURIComponent("Your cleaning quote")}&body=${encodeURIComponent(hi)}` : pref === "app" ? `${env.SITE_URL}/admin#p-${id}` : "";
}
const tidyLines = l => (Array.isArray(l) ? l : []).slice(0, 20).map(x => [clip(x && x[0], 40).replace(/[\r\n:]+/g, " "), clip(x && x[1], 600)]).filter(x => x[0] && x[1]);
/* Free text can hold anything, so numbers, emails and postcodes are taken out of what gets shared. */
export const shared = s => String(s).replace(/[^\s@]+@[^\s@]+/g, "[email]").replace(/\+?\d(?:[\s().-]*\d){8,}/g, "[number]").replace(/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/gi, "[postcode]");

/* Public: send one in. `admin` is true when the person sending is signed in to the Crew app. */
export async function sendRequest(env, req, admin) {
  let d; try { d = await req.json(); } catch { return json({ error: "bad" }, 400); }
  if (d.website) return json({ ok: true });
  const byUs = !!d.byUs;
  if (byUs && !admin) return json({ error: "Please sign in to the Crew app first, then try again." }, 401);
  if (!byUs && await limited(env, req, "enq", 5, 600e3)) return json({ error: "Too many messages from this connection. Please try again later." }, 429);
  const home = d.kind === "home", lines = tidyLines(d.lines), from = await who(env, d.c);
  const name = clip(d.name, 120) || (from && from.name) || "", how = clip(d.how, 200), place = clip(d.place, 160), org = clip(d.business, 160);
  const pref = !byUs && ["whatsapp", "app", "email"].includes(d.pref) ? d.pref : "", email = mailOk(how) ? how : "", phone = email ? "" : how;
  if (!lines.length) return json({ error: "Please answer the questions first." }, 400);
  if (!name) return json({ error: "Please tell us your name." }, 400);
  if (!byUs) {
    if (!pref) return json({ error: "Please tap how you'd like to hear back." }, 400);
    if (pref === "whatsapp" ? phone.replace(/\D/g, "").length < 10 : !email) return json({ error: pref === "whatsapp" ? "Please give your full WhatsApp number." : "Please give your email address." }, 400);
    if (!from && !place) return json({ error: "Please tell us your postcode or town." }, 400);
  }
  const now = new Date().toISOString(), kit = ["host", "cleaner", "unsure"].includes(d.kit) ? d.kit : "";
  const mine = clip(d.mine, 300); // for Adrian only, never on the shared page
  const reply = pref ? `Wants a reply by ${BY[pref]}: ${how}` : "";
  const details = clip((reply ? reply + "\n" : "") + (home ? "Regular cleaning at home.\n" : "Cleaning for a business.\n") + lines.map(l => l[0] + ": " + l[1]).join("\n") + (mine ? "\n" + mine : ""), 2000);
  let id = from && from.id;
  if (id) await env.DB.prepare("UPDATE contacts SET email=COALESCE(NULLIF(email,''),?),phone=COALESCE(NULLIF(phone,''),?),place=COALESCE(NULLIF(place,''),?),business=COALESCE(NULLIF(business,''),?),updated_at=? WHERE id=?").bind(email, phone, place, org, now, id).run();
  else id = (await env.DB.prepare("INSERT INTO contacts(kind,name,business,email,phone,place,country,details,source,created_at,updated_at,kit,route) VALUES('host',?,?,?,?,?,'United Kingdom',?,?,?,?,?,?)")
    .bind(name, org, email, phone, place, details, home ? "Home cleaning page" : "Quote link", now, now, kit, !home && d.type !== "Holiday let" ? "full" : "").run()).meta.last_row_id; // businesses want one invoice, hosts pay a fee
  if (email && !byUs) await env.DB.prepare("INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind("asked:" + email.toLowerCase(), now).run(); // their app says we have it
  const t = hex(12), up = hex(16);
  await env.DB.prepare("INSERT INTO requests(t,up,contact_id,kind,name,lines,status,by_us,made_at,vwa,rpref,rto) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(t, up, id, home ? "home" : "business", name, JSON.stringify(lines), byUs ? "check" : "in", byUs ? 1 : 0, now, d.vwa ? 1 : 0, pref, pref ? how : "").run();
  // The app signs in by email, so they can be messaged there before they've ever opened it.
  if (pref === "app") await env.DB.prepare("INSERT INTO users(email,role,name,lang,created_at) VALUES(?,'host',?,'en',?) ON CONFLICT(email) DO NOTHING").bind(email.toLowerCase(), name, now).run();
  const link = `${env.SITE_URL}/s/${t}`;
  if (byUs) return json({ ok: true, link, first: first(name), phone: (await env.DB.prepare("SELECT phone FROM contacts WHERE id=?").bind(id).first("phone")) || "" });
  const what = home ? "home cleaning" : "business cleaning";
  try {
    await sendMail(env, env.ADMIN_EMAIL, `New ${what} enquiry: ${name}${place ? " (" + place + ")" : ""}`,
      `${reply}\n${replyLink(env, pref, how, name, id)}\n\nNew ${what} enquiry\n\nName: ${name}\nBusiness: ${org}\nEmail: ${email}\nPhone: ${phone}\nWhere: ${place}\n\n${details}${d.vwa ? "\n\nThey have a video that was too big to add, so it's coming on WhatsApp." : ""}\n\nSee it, and any video: ${env.SITE_URL}/admin/requests`);
  } catch (e) { /* saved anyway */ }
  return json({ ok: true, up });
}

/* Public: the video for a request just sent, in pieces. start, then each part (the file's own bytes), then done.
   `up` is only known to the page that sent the request. vmpu is filled while a video is half sent. Its whole size is
   claimed at the start, so unfinished ones count towards the total until they're cleared. */
export async function sendVideo(env, req, url) {
  const step = url.pathname.split("/").pop(), up = url.searchParams.get("u") || "";
  const no = (error, s = 400, more = {}) => json({ error, ...more }, s), again = "That didn't upload. Please send it on WhatsApp.";
  if (!/^[0-9a-f]{32}$/.test(up) || !env.BACKUPS) return no(again);
  if (await limited(env, req, step === "start" ? "vid" : "vidpart", step === "start" ? 8 : 300, 600e3)) return no("Too many tries. Please send it on WhatsApp.", 429);
  const r = await env.DB.prepare("SELECT id,vkey,vsize,vtype,vmpu FROM requests WHERE up=?").bind(up).first();
  if (!r) return no(again, 404);
  if (step === "whatsapp") { await env.DB.prepare("UPDATE requests SET vwa=1 WHERE id=?").bind(r.id).run(); return json({ ok: true }); }
  if (step === "start") {
    let d; try { d = await req.json(); } catch { d = {}; }
    const size = Math.floor(Number(d.size) || 0), type = String(d.type || "").split(";")[0];
    if (!/^video\/[\w.+-]+$/.test(type)) return no("Please choose a video.");
    if (!(size > 0) || size > VIDEO_MAX) return no("That video is too big to add here. Please send it on WhatsApp.", 413);
    await dropStale(env);
    if (r.vmpu) await dropVideos(env, "id=?", r.id); // starting again
    const key = "video/" + hex(16);
    // Claims its room first, so many arriving together can't go over the total. One video for each request.
    const c = await env.DB.prepare("UPDATE requests SET vkey=?,vsize=?,vtype=?,vat=?,vmpu='new' WHERE id=? AND vkey='' AND (SELECT COALESCE(SUM(vsize),0) FROM requests WHERE vkey<>'')+?<=?")
      .bind(key, size, type, new Date().toISOString(), r.id, size, VIDEO_TOTAL).run();
    if (!c.meta.changes) return no("We can't take the video here just now. Please send it on WhatsApp.", 409);
    try {
      const m = await env.BACKUPS.createMultipartUpload(key, { httpMetadata: { contentType: type } });
      await env.DB.prepare("UPDATE requests SET vmpu=? WHERE id=?").bind(m.uploadId, r.id).run();
    } catch (e) {
      console.error("Video not started:", e && e.message);
      await env.DB.prepare("UPDATE requests SET vkey='',vsize=0,vmpu='' WHERE id=?").bind(r.id).run();
      return no(again, 500);
    }
    return json({ ok: true, part: PART });
  }
  if (!r.vkey || !r.vmpu) return no(again, 409);
  const m = env.BACKUPS.resumeMultipartUpload(r.vkey, r.vmpu), count = Math.ceil(r.vsize / PART);
  if (step === "part") {
    const n = Number(url.searchParams.get("n")), want = n === count ? r.vsize - PART * (count - 1) : PART;
    // Each piece has to be exactly its share, so nobody can store more than they claimed.
    if (!Number.isInteger(n) || n < 1 || n > count || Number(req.headers.get("content-length") || 0) !== want) return no(again);
    try { const p = await m.uploadPart(n, req.body); return json({ ok: true, etag: p.etag }); }
    catch (e) { console.error("Video piece not saved:", e && e.message); return no("A piece didn't send.", 500, { retry: true }); }
  }
  if (step === "done") {
    let d; try { d = await req.json(); } catch { d = {}; }
    const parts = (Array.isArray(d.parts) ? d.parts : []).map((etag, i) => ({ partNumber: i + 1, etag: String(etag) }));
    if (parts.length !== count) return no(again);
    try { await m.complete(parts); }
    catch (e) { console.error("Video not finished:", e && e.message); return no("A piece didn't send.", 500, { retry: true }); }
    await env.DB.prepare("UPDATE requests SET vmpu='',up='' WHERE id=?").bind(r.id).run();
    return json({ ok: true });
  }
  return no(again, 404);
}
export async function dropVideos(env, where, ...a) {
  const l = (await env.DB.prepare(`SELECT vkey,vmpu FROM requests WHERE vkey<>'' AND ${where}`).bind(...a).all()).results;
  if (!l.length) return;
  if (env.BACKUPS) {
    for (const x of l) if (x.vmpu && x.vmpu !== "new") try { await env.BACKUPS.resumeMultipartUpload(x.vkey, x.vmpu).abort(); } catch (e) { /* already gone */ }
    await env.BACKUPS.delete(l.map(x => x.vkey));
  }
  await env.DB.prepare(`UPDATE requests SET vkey='',vsize=0,vmpu='' WHERE vkey<>'' AND ${where}`).bind(...a).run();
}
const dropStale = env => dropVideos(env, "vmpu<>'' AND vat<?", new Date(Date.now() - 6 * 36e5).toISOString());
export const oldVideos = async env => { await dropStale(env); await dropVideos(env, "vat<?", new Date(Date.now() - VIDEO_DAYS * 864e5).toISOString()); };

/* The name to show on a link sent to one customer: their first name and nothing else. */
export async function linkName(env, url) {
  const c = await who(env, url.searchParams.get("c"));
  return json({ ok: true, first: c ? first(c.name) : "" });
}

/* ---------- the page a customer checks ---------- */
const HEAD = { "content-type": "text/html;charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow", "referrer-policy": "same-origin" };
const page = (title, body, status = 200) => new Response(`<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${title} | Changeover Crew</title><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#10282A"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Figtree:wght@400;600;700&display=swap" rel="stylesheet"><link rel="stylesheet" href="/request.css"></head><body><main><p class="brand">Changeover<i>.</i>Crew</p>${body}</main></body></html>`, { status, headers: HEAD });
const list = lines => `<dl>${lines.map(l => `<div><dt>${esc(l[0])}</dt><dd>${esc(shared(l[1]))}</dd></div>`).join("")}</dl>`;
export async function sharedPage(env, req, p) {
  const t = p.slice(3), r = /^[0-9a-f]{24}$/.test(t) ? await env.DB.prepare("SELECT * FROM requests WHERE t=?").bind(t).first() : null;
  if (!r) return page("Not found", "<h1>We can't find that.</h1><p>Please check the link, or email hello@changeovercrew.co.uk.</p>", 404);
  if (req.method === "POST") {
    if (await limited(env, req, "answer", 10, 600e3)) return page("Please wait", "<h1>Please wait a few minutes.</h1>", 429);
    const f = await req.formData(), ok = f.get("a") === "yes", note = clip(f.get("note"), 600);
    if (!ok && !note) return new Response(null, { status: 303, headers: { location: `/s/${t}?say=1` } });
    const u = await env.DB.prepare("UPDATE requests SET status=?,reply=?,answered_at=? WHERE id=? AND status<>'yes'").bind(ok ? "yes" : "change", ok ? "" : note, new Date().toISOString(), r.id).run();
    if (u.meta.changes) try { await sendMail(env, env.ADMIN_EMAIL, ok ? `${r.name} says that's right` : `${r.name} wants to change something`, `${ok ? "They checked the summary and tapped Yes, that's right. You can quote now." : "They said:\n" + note}\n\n${env.SITE_URL}/admin/requests`); } catch (e) { /* it shows in the list */ }
    return new Response(null, { status: 303, headers: { location: `/s/${t}` } });
  }
  const q = new URL(req.url).searchParams.get("say");
  const end = r.status === "yes" ? `<p class="done">Thank you. You've said that's right, so we'll send your quote.</p>`
    : (r.status === "change" ? `<p class="done">Thank you. We've got your change and we'll be in touch.</p>` : "") +
      `<form method="post"><button class="go" name="a" value="yes">Yes, that's right</button><details${q ? " open" : ""}><summary>Change something</summary><label for="n">What should change?</label><textarea id="n" name="note" rows="4" maxlength="600"></textarea><button class="go line" name="a" value="change">Send the change</button></details></form>`;
  return page("Check your clean", `<h1>Is this right?</h1><p>This is what we have for your clean.</p>${list(JSON.parse(r.lines || "[]"))}${end}`);
}

/* ---------- Adrian's side (signed in) ---------- */
const STATE = { in: "They filled it in", check: "Waiting for them to check it", yes: "They said that's right", change: "They want a change" };
export async function requestsPage(env, url) {
  const c = Number(url.searchParams.get("c")) || 0;
  const rows = (await env.DB.prepare(`SELECT r.*,c.phone,c.email,c.place,c.business FROM requests r LEFT JOIN contacts c ON c.id=r.contact_id ${c ? "WHERE r.contact_id=?" : ""} ORDER BY r.id DESC LIMIT 100`).bind(...(c ? [c] : [])).all()).results;
  const one = async r => {
    const msg = `Hi ${first(r.name)}, here's what I noted for your clean. Is this right? ${env.SITE_URL}/s/${r.t}`, wa = waNo(r.phone);
    const answer = r.rpref ? `<a class="go" href="${esc(replyLink(env, r.rpref, r.rto, r.name, r.contact_id))}">Reply ${r.rpref === "whatsapp" ? "on WhatsApp" : r.rpref === "email" ? "by email" : "in the app"}</a>` : "";
    return `<section><h2>${esc(r.name)}</h2>${r.rpref ? `<p><b>Wants a reply by ${BY[r.rpref]}</b><br>${esc(r.rto)}</p>` : ""}<p class="m">${r.kind === "home" ? "Home" : esc(r.business || "Business")} · ${new Date(r.made_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/London" })} · <b>${STATE[r.status] || ""}</b></p>${r.reply ? `<p class="done">${esc(r.reply)}</p>` : ""}<p class="m">${[r.place, r.phone, r.email].filter(Boolean).map(esc).join(" · ")}</p><details><summary>What they need</summary>${`<dl>${JSON.parse(r.lines || "[]").map(l => `<div><dt>${esc(l[0])}</dt><dd>${esc(l[1])}</dd></div>`).join("")}</dl>`}</details>${r.vkey && !r.vmpu ? `<a class="go" href="/api/admin/video?id=${r.id}">Watch their video</a>` : r.vwa ? `<p class="done">Their video is coming on WhatsApp.</p>` : ""}${answer}<a class="go line" href="https://wa.me/${r.rpref === "whatsapp" ? waNo(r.rto) : wa}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">WhatsApp them the summary</a></section>`;
  };
  const top = c ? `<a class="go" href="/quote?for=${c}">Fill it in for them</a>` : `<p>Send <b>${esc(env.SITE_URL.replace(/^https?:\/\//, ""))}/quote</b> to anyone. Videos are deleted after ${VIDEO_DAYS} days.</p>`;
  return page("Quote requests", `<p><a href="/admin">← Crew app</a></p><h1>Quote requests</h1>${top}${(await Promise.all(rows.map(one))).join("") || "<p>Nothing filled in yet.</p>"}`);
}
export async function video(env, req, url) {
  const r = await env.DB.prepare("SELECT vkey,vsize,vtype FROM requests WHERE id=? AND vkey<>'' AND vmpu=''").bind(Number(url.searchParams.get("id")) || 0).first();
  if (!r || !env.BACKUPS) return json({ error: "That video has gone." }, 404);
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get("range") || ""), from = m ? Number(m[1]) : 0, to = m && m[2] ? Math.min(Number(m[2]), r.vsize - 1) : r.vsize - 1;
  const part = m && from <= to, o = await env.BACKUPS.get(r.vkey, part ? { range: { offset: from, length: to - from + 1 } } : undefined);
  if (!o) return json({ error: "That video has gone." }, 404);
  return new Response(o.body, { status: part ? 206 : 200, headers: { "content-type": r.vtype, "content-length": String(part ? to - from + 1 : r.vsize), "accept-ranges": "bytes", "cache-control": "private, no-store", ...(part ? { "content-range": `bytes ${from}-${to}/${r.vsize}` } : {}) } });
}
/* What the Crew app needs for one customer: their own link, and a name to fill the form in with. */
export async function linkInfo(env, url) {
  const c = await env.DB.prepare("SELECT id,name,business,phone FROM contacts WHERE id=?").bind(Number(url.searchParams.get("c")) || 0).first();
  if (!c) return json({ error: "gone" }, 404);
  const n = await env.DB.prepare("SELECT COUNT(*) n FROM requests WHERE contact_id=?").bind(c.id).first("n");
  const last = await env.DB.prepare("SELECT vwa,rpref FROM requests WHERE contact_id=? ORDER BY id DESC LIMIT 1").bind(c.id).first();
  return json({ ok: true, link: await linkFor(env, c.id), first: first(c.name), name: c.name, business: c.business || "", filled: n, videoOnWhatsApp: !!(last && last.vwa), replyBy: BY[last && last.rpref] || "" });
}
