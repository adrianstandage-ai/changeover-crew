/* Nightly copy of the database into the private R2 bucket (binding BACKUPS), kept for 30 days.
   Left out on purpose: settings (it holds the key that signs logins), login tokens and phone-alert addresses.
   To put one back, see "Backups" in README.md. */
export const KEEP_DAYS = 30;
export const SAVED = ["contacts", "users", "profiles", "properties", "jobs", "team_off", "notices", "notice_rsp", "crew_msgs", "ledger", "money", "invoices", "quotes", "areas", "news", "ticks", "outbox", "todos", "weeks", "docs", "requests"];

export async function backup(env) {
  if (!env.BACKUPS) throw new Error("no backup bucket");
  const at = new Date().toISOString(), rows = await env.DB.batch(SAVED.map(t => env.DB.prepare("SELECT * FROM " + t))), tables = {};
  SAVED.forEach((t, i) => { tables[t] = rows[i].results; });
  const zipped = await new Response(new Blob([JSON.stringify({ at, tables })]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
  await env.BACKUPS.put(`daily/${at.slice(0, 10)}.json.gz`, zipped);
  const old = `daily/${new Date(Date.now() - KEEP_DAYS * 864e5).toISOString().slice(0, 10)}`, l = await env.BACKUPS.list({ prefix: "daily/" });
  const gone = l.objects.map(o => o.key).filter(k => k < old); if (gone.length) await env.BACKUPS.delete(gone);
}
