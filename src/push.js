/* Phone alerts (web push, no payload), ported from the Adalina owner app and moved from KV to D1.
   A push arrives empty; the service worker asks /api/app/alert what happened and shows it. */
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64uStr = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
let ready = false;
async function ensure(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS push_subs(user_id INTEGER, endpoint TEXT PRIMARY KEY, at TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS alerts(user_id INTEGER PRIMARY KEY, title TEXT, body TEXT, tab TEXT, at TEXT)")
  ]);
  ready = true;
}
export async function vapid(env) {
  await ensure(env);
  const r = await env.DB.prepare("SELECT v FROM settings WHERE k='vapid'").first();
  if (r) return JSON.parse(r.v);
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const k = { priv: await crypto.subtle.exportKey("jwk", kp.privateKey), pub: b64u(await crypto.subtle.exportKey("raw", kp.publicKey)) };
  await env.DB.prepare("INSERT OR IGNORE INTO settings(k,v) VALUES('vapid',?)").bind(JSON.stringify(k)).run();
  const again = await env.DB.prepare("SELECT v FROM settings WHERE k='vapid'").first();
  return JSON.parse(again.v);
}
async function pushOne(env, k, endpoint) {
  const key = await crypto.subtle.importKey("jwk", k.priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const unsigned = b64uStr(JSON.stringify({ typ: "JWT", alg: "ES256" })) + "." + b64uStr(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.SITE_URL || "https://changeovercrew.co.uk" }));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(unsigned));
  const r = await fetch(endpoint, { method: "POST", headers: { TTL: "86400", Urgency: "high", Authorization: `vapid t=${unsigned}.${b64u(sig)}, k=${k.pub}`, "content-length": "0" } });
  return r.status;
}
/* Save the alert text for this person, then wake their phones. Never throws. */
export async function notifyUser(env, userId, title, body, tab = "jobs") {
  try {
    if (!userId) return;
    await ensure(env);
    await env.DB.prepare("INSERT INTO alerts(user_id,title,body,tab,at) VALUES(?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET title=excluded.title,body=excluded.body,tab=excluded.tab,at=excluded.at").bind(userId, title, body, tab, new Date().toISOString()).run();
    const subs = await env.DB.prepare("SELECT endpoint FROM push_subs WHERE user_id=?").bind(userId).all();
    if (!subs.results.length) return;
    const k = await vapid(env);
    for (const s of subs.results) {
      let st = 0; try { st = await pushOne(env, k, s.endpoint); } catch { /* ignore */ }
      if (st === 404 || st === 410) await env.DB.prepare("DELETE FROM push_subs WHERE endpoint=?").bind(s.endpoint).run();
    }
  } catch (e) { /* alerts are a bonus, never break the job flow */ }
}
/* Routes for a logged-in app user. Returns a Response or null. */
export async function pushRoutes(env, p, req, u, body, json) {
  if (p === "/api/app/push/key" && req.method === "GET") return json({ ok: true, key: (await vapid(env)).pub });
  if (p === "/api/app/push/sub" && req.method === "POST") {
    await ensure(env);
    const d = await body(), ep = String(d.endpoint || "").slice(0, 1000);
    if (!/^https:\/\//.test(ep)) return json({ error: "bad" }, 400);
    if (d.op === "off") await env.DB.prepare("DELETE FROM push_subs WHERE endpoint=?").bind(ep).run();
    else await env.DB.prepare("INSERT INTO push_subs(user_id,endpoint,at) VALUES(?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id").bind(u.id, ep, new Date().toISOString()).run();
    return json({ ok: true });
  }
  if (p === "/api/app/alert" && req.method === "GET") {
    await ensure(env);
    const a = await env.DB.prepare("SELECT title,body,tab FROM alerts WHERE user_id=?").bind(u.id).first();
    return json(a || { title: "Changeover Crew", body: "Open the app", tab: "cal" });
  }
  return null;
}
