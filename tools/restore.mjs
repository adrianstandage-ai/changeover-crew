/* Turns a backup file into SQL that puts the data back.  node tools/restore.mjs 2026-12-24.json.gz > restore.sql
   It replaces everything in the saved tables, so take a fresh copy first. Steps are in README.md. */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";

const val = v => v === null || v === undefined ? "NULL" : typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
export function toSql(buf) {
  const { tables } = JSON.parse(gunzipSync(buf)), out = [];
  for (const [t, rows] of Object.entries(tables)) {
    if (!/^[a-z_]+$/.test(t)) throw new Error("Unexpected table name");
    out.push(`DELETE FROM ${t};`);
    for (const r of rows) { const k = Object.keys(r); if (!k.every(c => /^[a-z_0-9]+$/.test(c))) throw new Error("Unexpected column name"); out.push(`INSERT INTO ${t}(${k.join(",")}) VALUES(${k.map(c => val(r[c])).join(",")});`); }
  }
  return out.join("\n") + "\n";
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.stdout.write(toSql(readFileSync(process.argv[2])));
