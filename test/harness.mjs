/* Runs the real Worker code in Node against an in-memory SQLite database standing in for D1.
   Made-up people only. Nothing here can reach the live site: fetch is replaced and emails are captured. */
import { DatabaseSync } from "node:sqlite";
import { registerHooks } from "node:module";

registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "cloudflare:email") return { url: "data:text/javascript,export class EmailMessage{constructor(f,t,r){this.from=f;this.to=t;this.raw=r}}", shortCircuit: true };
    if (spec === "cloudflare:workers") return { url: "data:text/javascript,export class WorkerEntrypoint{constructor(c,e){this.ctx=c;this.env=e}}", shortCircuit: true };
    const r = next(spec, ctx), v = /\?v=\d+$/.exec(ctx.parentURL || ""); // a fresh copy of every module per app, like a fresh Worker
    return v && r.url.startsWith("file:") && !r.url.includes("?") ? { ...r, url: r.url + v[0] } : r;
  }
});

const pause = () => new Promise(r => setImmediate(r)); // lets requests interleave, as they do on the real thing
function d1(db, meter) {
  const bad = v => { if (v === undefined || (v !== null && typeof v === "object")) throw new Error("D1_TYPE_ERROR: unsupported value"); return typeof v === "boolean" ? Number(v) : v; };
  const exec = (sql, args) => {
    const st = db.prepare(sql);
    if (/^\s*(select|pragma|with)/i.test(sql) || /\breturning\b/i.test(sql)) { const results = st.all(...args).map(r => ({ ...r })); return { results, meta: { changes: results.length } }; }
    const r = st.run(...args); return { results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  };
  const use = async () => { if (++meter.queries > meter.max) throw new Error("Too many API requests by single Worker invocation"); await pause(); };
  const stmt = (sql, args = []) => ({
    sql, args, bind: (...a) => stmt(sql, a.map(bad)),
    async all() { await use(); return exec(sql, args); }, async run() { await use(); return exec(sql, args); },
    async first(c) { await use(); const r = exec(sql, args).results[0] ?? null; return r && c ? r[c] : r; }
  });
  return { prepare: s => stmt(s), async batch(l) { await use(); db.exec("BEGIN"); try { const o = l.map(s => exec(s.sql, s.args)); db.exec("COMMIT"); return o; } catch (e) { db.exec("ROLLBACK"); throw e; } } };
}

let copies = 0;
export async function app({ db = new DatabaseSync(":memory:"), max = 50, vars = {} } = {}) {
  const v = ++copies, all = await import(new URL("../src/worker.js?v=" + v, import.meta.url)), mod = all.default;
  const S = { db, mails: [], pushes: [], cals: {}, files: new Map(), last: null, fetched: 0 };
  globalThis.fetch = async (u, o = {}) => {
    u = String(u); S.fetched++; await pause();
    if (u.startsWith("https://fcm.googleapis.com/")) { S.pushes.push(u); return new Response(null, { status: 201 }); }
    if (S.cals[u] !== undefined) return typeof S.cals[u] === "number" ? new Response("", { status: S.cals[u] }) : new Response(S.cals[u]);
    throw new Error("no network in tests: " + u);
  };
  const bucket = { async put(k, b) { S.files.set(k, new Uint8Array(await new Response(b).arrayBuffer())); }, async list() { return { objects: [...S.files.keys()].map(key => ({ key })), truncated: false }; }, async get(k) { const b = S.files.get(k); return b ? { body: b } : null; }, async delete(k) { for (const x of [].concat(k)) S.files.delete(x); } };
  S.mpu = new Map();
  const part = id => ({
    async uploadPart(n, b) { if (S.badPart) { S.badPart--; throw new Error("dropped"); } const u = S.mpu.get(id); u.parts[n - 1] = new Uint8Array(await new Response(b).arrayBuffer()); return { partNumber: n, etag: "e" + n }; },
    async complete() { const u = S.mpu.get(id); S.files.set(u.key, new Uint8Array(await new Blob(u.parts).arrayBuffer())); S.mpu.delete(id); return { size: S.files.get(u.key).length }; },
    async abort() { S.mpu.delete(id); }
  });
  Object.assign(bucket, { async createMultipartUpload(key) { const uploadId = "u" + Math.random(); S.mpu.set(uploadId, { key, parts: [] }); return { uploadId }; }, resumeMultipartUpload: (key, id) => part(id) });
  const env = () => { const m = { queries: 0, max }; S.last = m; return { ...(S.websites && { WEBSITES: { todo: S.websites } }), DB: d1(db, m), MAIL: { async send(x) { if (S.nomail === x.to) throw new Error("not verified"); const body = Buffer.from(x.raw.split("\r\n\r\n")[/multipart/.test(x.raw) ? 2 : 1].split("\r\n--")[0], "base64").toString(), sub = /Subject: =\?UTF-8\?B\?(.*?)\?=/.exec(x.raw)[1]; S.mails.push({ to: x.to, subject: Buffer.from(sub, "base64").toString(), body, raw: x.raw }); } }, BACKUPS: bucket, ASSETS: { fetch: () => new Response("asset") }, FEE_PCT: "10", SITE_NAME: "Changeover Crew", FROM_EMAIL: "hello@example.test", ADMIN_EMAIL: "boss@example.test", SITE_URL: "https://crew.test", ...vars }; };
  S.req = async (path, { body, cookie, method, headers = {}, ip = "1.1.1.1" } = {}) => {
    const r = await mod.fetch(new Request("https://crew.test" + path, { method: method || (body !== undefined ? "POST" : "GET"), headers: { "cf-connecting-ip": ip, ...(cookie ? { cookie } : {}), ...headers }, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body), redirect: "manual" }), env(), { waitUntil() {} });
    const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch { /* html */ }
    return { status: r.status, j, text, headers: r.headers, cookie: (r.headers.get("set-cookie") || "").split(";")[0] };
  };
  S.raw = async (path, body, cookie, ip) => { const r = await mod.fetch(new Request("https://crew.test" + path, { method: "POST", headers: { "cf-connecting-ip": ip, ...(cookie ? { cookie } : {}) }, body }), env(), { waitUntil() {} }), text = await r.text(); let j = null; try { j = JSON.parse(text); } catch { /* not ours */ } return { status: r.status, j }; }; // for sending a file
  // Midday unless a test says otherwise: one evening slot sends the day's messages instead of reading calendars, so the real time would fail tests at 6pm.
  S.cron = (c = "*/30 * * * *", at = new Date().setHours(12, 0, 0, 0)) => mod.scheduled({ cron: c, scheduledTime: at }, env(), { waitUntil() {} });
  /* Eight in the morning in London, when Adrian's email goes. */
  S.eight = (n = 0) => { let t = Date.parse(new Date(Date.now() + n * 864e5).toISOString().slice(0, 10) + "T08:00:00Z"); return S.cron(undefined, t - (Number(new Date(t).toLocaleString("en-GB", { timeZone: "Europe/London", hour: "2-digit", hour12: false })) - 8) * 36e5); };
  S.morning = () => new all.Plan({}, env()).morning(); // what the back office calls
  S.one = (q, ...a) => { const r = db.prepare(q).get(...a); return r && { ...r }; };
  S.all = (q, ...a) => db.prepare(q).all(...a).map(r => ({ ...r }));
  const follow = async (path) => { const t = path.split("t=")[1]; let r = await S.req(path); if (r.status === 200) r = await S.req(path.split("?")[0], { body: "t=" + t, headers: { "content-type": "application/x-www-form-urlencoded" } }); return r; };
  S.follow = follow;
  let ips = 0;
  S.admin = async () => { await S.req("/api/admin/login", { body: { email: "boss@example.test" }, ip: "9.9.9." + ++ips }); return (await follow(/crew\.test(\/admin\/verify\?t=\w+)/.exec(S.mails.at(-1).body)[1])).cookie; };
  S.signin = async (email) => { await S.req("/api/app/login", { body: { email }, ip: "8.8.8." + ++ips }); return (await follow(/crew\.test(\/app\/verify\?t=\w+)/.exec(S.mails.filter(m => m.to === email).at(-1).body)[1])).cookie; };
  return S;
}
export const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const c8 = s => s.replace(/-/g, "");
export const ics = ev => "BEGIN:VCALENDAR\r\n" + ev.map(e => `BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:${c8(e[1])}\r\nDTEND;VALUE=DATE:${c8(e[2])}\r\n${e[0] ? "UID:" + e[0] + "\r\n" : ""}SUMMARY:${e[3] || "Reserved"}\r\nEND:VEVENT\r\n`).join("") + "END:VCALENDAR\r\n";
export const PROFILE = { name: "Test Cleaner", phone: "07000000000", area: "RG21", avail: { mon: ["morning"] }, extra: "5-10", load: "some", rate1: "£40", ins: "yes", drives: "yes" };
/* A host with one property and a cleaner who can accept work. */
export async function pair(S) {
  const admin = await S.admin(), host = await S.signin("host@example.test");
  await S.req("/api/admin/app/user", { cookie: admin, body: { email: "clean@example.test", role: "team", name: "Test Cleaner" } });
  const team = await S.signin("clean@example.test");
  await S.req("/api/app/team/profile", { cookie: team, body: PROFILE });
  const cid = (await S.req("/api/admin/save", { cookie: admin, body: { kind: "cleaner", status: "won", name: "Test Cleaner", email: "Clean@example.test" } })).j.row.id;
  await S.req("/api/admin/rtw", { cookie: admin, body: { id: cid, how: "passport", date: day(0), by: "Tester", seen: true } });
  await S.req("/api/admin/adult", { cookie: admin, body: { id: cid } });
  const prop = (await S.req("/api/app/property", { cookie: host, body: { name: "Seaview", address: "1 Secret Street", city: "Hook", notes: "Door code 4321" } })).j.id;
  return { admin, host, team, prop, cid, tid: S.one("SELECT id FROM users WHERE email='clean@example.test'").id };
}
