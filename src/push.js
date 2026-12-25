/* Phone alerts (web push, no payload), ported from the Adalina owner app and moved from KV to D1.
   A push arrives empty; the service worker asks /api/app/alert what happened and shows it. */
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64uStr = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export async function vapid(env) {
  const r = await env.DB.prepare("SELECT v FROM settings WHERE k='vapid'").first();
  if (r) return JSON.parse(r.v);
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const k = { priv: await crypto.subtle.exportKey("jwk", kp.privateKey), pub: b64u(await crypto.subtle.exportKey("raw", kp.publicKey)) };
  await env.DB.prepare("INSERT OR IGNORE INTO settings(k,v) VALUES('vapid',?)").bind(JSON.stringify(k)).run();
  const again = await env.DB.prepare("SELECT v FROM settings WHERE k='vapid'").first();
  return JSON.parse(again.v);
}
/* One signed pass per phone maker's push service, shared by every phone on it. */
async function passes(env, endpoints) {
  const k = await vapid(env), key = await crypto.subtle.importKey("jwk", k.priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]), out = {};
  for (const aud of new Set(endpoints.map(e => new URL(e).origin))) {
    const unsigned = b64uStr(JSON.stringify({ typ: "JWT", alg: "ES256" })) + "." + b64uStr(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.SITE_URL || "https://changeovercrew.co.uk" }));
    out[aud] = `vapid t=${unsigned}.${b64u(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(unsigned)))}, k=${k.pub}`;
  }
  return out;
}
const MAX_PUSH = 40; // the free plan allows 50 outside calls per visit; anyone past this still sees the alert in the app
/* Save the alert text for these people, then wake their phones. Never throws. List of {id, title, body, tab}. */
export async function notifyUsers(env, list, max = MAX_PUSH) {
  try {
    list = list.filter(x => x.id); if (!list.length) return;
    const at = new Date().toISOString();
    await env.DB.batch(list.map(x => env.DB.prepare("INSERT INTO alerts(user_id,title,body,tab,at) VALUES(?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET title=excluded.title,body=excluded.body,tab=excluded.tab,at=excluded.at").bind(x.id, x.title, x.body || "", x.tab || "cal", at)));
    const subs = (await env.DB.prepare("SELECT endpoint FROM push_subs WHERE user_id IN (SELECT value FROM json_each(?)) ORDER BY at DESC LIMIT ?").bind(JSON.stringify(list.map(x => x.id)), max).all()).results.map(s => s.endpoint);
    if (!subs.length) return;
    const pass = await passes(env, subs), dead = [];
    await Promise.all(subs.map(async e => {
      try { const r = await fetch(e, { method: "POST", headers: { TTL: "86400", Urgency: "high", Authorization: pass[new URL(e).origin], "content-length": "0" }, signal: AbortSignal.timeout(8000) }); if (r.status === 404 || r.status === 410) dead.push(e); } catch { /* that phone misses the buzz */ }
    }));
    if (dead.length) await env.DB.batch(dead.map(e => env.DB.prepare("DELETE FROM push_subs WHERE endpoint=?").bind(e)));
  } catch (e) { console.error("Alert not sent:", e && e.name); /* alerts are a bonus, never break the job flow */ }
}
export const notifyUser = (env, id, title, body, tab = "jobs") => notifyUsers(env, [{ id, title, body, tab }]);
/* Only the real push services, so nobody can make us call another address. */
const PUSH_HOSTS = /^https:\/\/([a-z0-9.-]+\.)?(googleapis\.com|google\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)\//;
/* Routes for a logged-in app user. Returns a Response or null. */
export async function pushRoutes(env, p, req, u, body, json) {
  if (p === "/api/app/push/key" && req.method === "GET") return json({ ok: true, key: (await vapid(env)).pub });
  if (p === "/api/app/push/sub" && req.method === "POST") {
      const d = await body(), ep = String(d.endpoint || "").slice(0, 1000);
    if (!PUSH_HOSTS.test(ep)) return json({ error: "bad" }, 400);
    if (d.op === "off") await env.DB.prepare("DELETE FROM push_subs WHERE endpoint=? AND user_id=?").bind(ep, u.id).run();
    else await env.DB.prepare("INSERT INTO push_subs(user_id,endpoint,at) VALUES(?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id").bind(u.id, ep, new Date().toISOString()).run();
    return json({ ok: true });
  }
  if (p === "/api/app/alert" && req.method === "GET") {
      const a = await env.DB.prepare("SELECT title,body,tab FROM alerts WHERE user_id=?").bind(u.id).first();
    return json(a || { title: "Changeover Crew", body: "Open the app", tab: "cal" });
  }
  return null;
}
