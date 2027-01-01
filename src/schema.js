/* Every table, in one place. Runs its full check only when SCHEMA goes up, so a normal visit costs one small read.
   To change the database: add to TABLES or COLUMNS, then raise SCHEMA by one. */
import { SEED } from "./areas.js";
import { STORY } from "./news.js";
import { LATE } from "./full.js";
const SCHEMA = "23";
const TABLES = [
  `contacts(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', name TEXT, business TEXT, email TEXT, phone TEXT, place TEXT, country TEXT, details TEXT, source TEXT, matched_with TEXT, notes TEXT, follow_up TEXT, created_at TEXT, updated_at TEXT)`,
  `settings(k TEXT PRIMARY KEY, v TEXT)`,
  `tokens(t TEXT PRIMARY KEY, exp INTEGER)`,
  `users(id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE, role TEXT NOT NULL DEFAULT 'host', name TEXT, lang TEXT DEFAULT 'en', created_at TEXT)`,
  `app_tokens(t TEXT PRIMARY KEY, email TEXT, exp INTEGER)`,
  `properties(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, name TEXT, address TEXT, city TEXT, country TEXT, ical_url TEXT, checkout_time TEXT DEFAULT '11:00', notes TEXT, last_sync TEXT, sync_note TEXT, created_at TEXT)`,
  `jobs(id INTEGER PRIMARY KEY AUTOINCREMENT, property_id INTEGER, host_id INTEGER, team_id INTEGER, date TEXT, checkout_time TEXT, next_checkin TEXT, status TEXT DEFAULT 'requested', source TEXT DEFAULT 'manual', ical_uid TEXT, notes TEXT, created_at TEXT, updated_at TEXT)`,
  `rl(k TEXT, ts INTEGER)`,
  `profiles(id INTEGER PRIMARY KEY AUTOINCREMENT, contact_id INTEGER, data TEXT, created_at TEXT)`,
  `team_off(user_id INTEGER, date TEXT, PRIMARY KEY(user_id,date))`,
  `notices(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, title TEXT, body TEXT, at TEXT)`,
  `notice_rsp(notice_id INTEGER, user_id INTEGER, yes INTEGER, PRIMARY KEY(notice_id,user_id))`,
  `crew_msgs(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, body TEXT, at TEXT)`,
  `push_subs(user_id INTEGER, endpoint TEXT PRIMARY KEY, at TEXT)`,
  `alerts(user_id INTEGER PRIMARY KEY, title TEXT, body TEXT, tab TEXT, at TEXT)`,
  `ledger(id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT, item TEXT, status TEXT, note TEXT, updated_at TEXT)`,
  `money(id INTEGER PRIMARY KEY AUTOINCREMENT, contact_id INTEGER, kind TEXT, amount REAL, at TEXT)`, // kind 'fee' = we asked for it, 'paid' = it came in
  `invoices(id INTEGER PRIMARY KEY AUTOINCREMENT, contact_id INTEGER, host_id INTEGER, bill_to TEXT, status TEXT NOT NULL DEFAULT 'sent', total REAL, lines TEXT, sent_on TEXT, paid_on TEXT, k TEXT, created_at TEXT, updated_at TEXT)`, // see src/invoices.js
  `quotes(id INTEGER PRIMARY KEY AUTOINCREMENT, t TEXT UNIQUE, to_name TEXT, place TEXT, day TEXT, hrs REAL, price REAL, fee REAL, free INTEGER DEFAULT 0, team_id INTEGER, status TEXT NOT NULL DEFAULT 'sent', email TEXT, job_id INTEGER, terms TEXT, why TEXT, seen_at TEXT, answered_at TEXT, created_at TEXT)`, // see src/quotes.js
  `areas(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, codes TEXT, towns TEXT, stage TEXT DEFAULT 'next', want_c INTEGER DEFAULT 5, want_h INTEGER DEFAULT 3, done TEXT DEFAULT '[]', created_at TEXT, opened_at TEXT)`,
  `news(id INTEGER PRIMARY KEY AUTOINCREMENT, job_id INTEGER, at TEXT, kind TEXT, who INTEGER, note TEXT, day TEXT, ok INTEGER)`, // what happened to each clean, see src/news.js
  `ticks(job_id INTEGER, k TEXT, fp TEXT, at TEXT, PRIMARY KEY(job_id,k,fp))`, // steps ticked off by hand, and which reminders have been emailed, see src/plan.js
  `outbox(id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, email TEXT, contact_id INTEGER, kind TEXT, subject TEXT, ok INTEGER)`, // every email to a host or cleaner, see src/outbox.js
  `todos(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, note TEXT, due TEXT, go TEXT, made_at TEXT, done_at TEXT)`, // things Adrian has to do, see src/todo.js
  `weeks(contact_id INTEGER, week TEXT, days TEXT, same INTEGER, by TEXT, at TEXT, PRIMARY KEY(contact_id,week))`, // the days a cleaner says they're free one week (its Monday), see src/week.js
  `requests(id INTEGER PRIMARY KEY AUTOINCREMENT, t TEXT UNIQUE, up TEXT, contact_id INTEGER, kind TEXT, name TEXT, lines TEXT, status TEXT, reply TEXT, by_us INTEGER DEFAULT 0, vkey TEXT DEFAULT '', vsize INTEGER DEFAULT 0, vtype TEXT, vat TEXT, made_at TEXT, answered_at TEXT)`, // filled in from the quote link, see src/request.js
  `docs(id INTEGER PRIMARY KEY AUTOINCREMENT, contact_id INTEGER, key TEXT, type TEXT, size INTEGER, at TEXT, seen TEXT DEFAULT '')` // insurance certificates they've sent, see src/docs.js
  ,`photos(id INTEGER PRIMARY KEY AUTOINCREMENT, job_id INTEGER, user_id INTEGER, room TEXT, stage TEXT, key TEXT, size INTEGER, at TEXT)` // rooms, before and after, see src/photos.js
];
const COLUMNS = {
  todos: ["rank INTEGER"], // 1 = holding up a paying clean, 2 (or empty) = normal, 3 = posts and admin
  contacts: ["currency TEXT", "about TEXT", "job_value REAL", "fee_due REAL", "fee_paid REAL", "pub INTEGER DEFAULT 0", "pub_area TEXT", "pub_exp TEXT", "photo TEXT", "chk_id TEXT", "chk_ins TEXT", "chk_ref TEXT", "kit TEXT", "hourly TEXT", "rtw TEXT", "rtw_date TEXT", "rtw_how TEXT", "rtw_until TEXT", "rtw_by TEXT", "area TEXT", "bill_addr TEXT",
    "route TEXT", "pay_when TEXT", "ins TEXT", "firm TEXT"], // how we charge a host, when they pay, and a cleaner's insurance: see src/full.js
  profiles: ["user_id INTEGER"],
  jobs: ["price REAL", "route TEXT", "crew_paid TEXT", "hold TEXT", "late TEXT"], // route as it was when offered; the day we paid the cleaner; why their money is waiting; cancelled too late, see src/full.js
  invoices: ["mailed_on TEXT", "told_on TEXT", "bill_addr TEXT", "route TEXT", "due TEXT"],
  requests: ["vmpu TEXT DEFAULT ''", "vwa INTEGER DEFAULT 0", "rpref TEXT", "rto TEXT"], // a video half sent; one coming by WhatsApp instead
  quotes: ["route TEXT", "pay TEXT", "often TEXT", "what TEXT", "liked_on TEXT"],
  // invoices: when we emailed it, when the host said they'd paid, and their address as it was on the day
  crew_msgs: ["us INTEGER DEFAULT 0", "seen INTEGER DEFAULT 0"], // us = Adrian wrote it; seen = the other side has read it
  properties: ["gone INTEGER DEFAULT 0"], // 1 = the host deleted it; kept so finished cleans still have a name
  users: ["off INTEGER DEFAULT 0", "sv INTEGER DEFAULT 0", "terms TEXT", "terms_on TEXT", "fterms TEXT", "fterms_on TEXT", "sterms TEXT", "sterms_on TEXT"], // fterms, sterms = the full-price agreements (customer, cleaner). off = access removed; raising sv ends every login they have
  app_tokens: ["code TEXT", "tries INTEGER DEFAULT 0"],
  tokens: ["code TEXT", "tries INTEGER DEFAULT 0", "n TEXT"] // n = the browser that asked: the code only works there
};
/* One clean per booking. If an older sync race made twins, keep the one furthest along and set the other aside. */
const TWINS = `UPDATE jobs SET ical_uid=ical_uid||'#twin'||id, status=CASE WHEN status='requested' THEN 'cancelled' ELSE status END WHERE ical_uid IS NOT NULL AND id NOT IN (
  SELECT id FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY property_id,ical_uid ORDER BY CASE status WHEN 'done' THEN 0 WHEN 'accepted' THEN 1 WHEN 'offered' THEN 2 WHEN 'requested' THEN 3 ELSE 4 END, id) n FROM jobs WHERE ical_uid IS NOT NULL) WHERE n=1)`;
const INDEXES = [
  "CREATE UNIQUE INDEX IF NOT EXISTS jobs_booking ON jobs(property_id,ical_uid)",
  "CREATE INDEX IF NOT EXISTS docs_who ON docs(contact_id)",
  "CREATE INDEX IF NOT EXISTS jobs_host ON jobs(host_id,date)",
  "CREATE INDEX IF NOT EXISTS jobs_team ON jobs(team_id,date)",
  "CREATE INDEX IF NOT EXISTS jobs_date ON jobs(date)",
  "CREATE INDEX IF NOT EXISTS props_user ON properties(user_id)",
  "CREATE INDEX IF NOT EXISTS prof_user ON profiles(user_id)",
  "CREATE INDEX IF NOT EXISTS prof_contact ON profiles(contact_id)",
  "CREATE INDEX IF NOT EXISTS push_user ON push_subs(user_id)",
  "CREATE INDEX IF NOT EXISTS rl_k ON rl(k,ts)",
  "CREATE INDEX IF NOT EXISTS inv_who ON invoices(contact_id)",
  "CREATE INDEX IF NOT EXISTS money_who ON money(contact_id,at)",
  "CREATE INDEX IF NOT EXISTS news_job ON news(job_id,id)",
  "CREATE INDEX IF NOT EXISTS msgs_user ON crew_msgs(user_id,id)",
  "CREATE INDEX IF NOT EXISTS outbox_who ON outbox(contact_id,kind)"
];
/* The money history writes itself: whenever a person's fee or paid total changes, here or in the back office, the difference is kept with its date.
   A correction shows as a minus. Rows stay when a person is erased, as amounts with no name. */
const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const MONEY = [["fee_due", "fee"], ["fee_paid", "paid"]].flatMap(([c, k]) => [
  `CREATE TRIGGER IF NOT EXISTS money_${k} AFTER UPDATE OF ${c} ON contacts WHEN COALESCE(NEW.${c},0)<>COALESCE(OLD.${c},0) BEGIN INSERT INTO money(contact_id,kind,amount,at) VALUES(NEW.id,'${k}',ROUND(COALESCE(NEW.${c},0)-COALESCE(OLD.${c},0),2),${NOW}); END`,
  `CREATE TRIGGER IF NOT EXISTS money_${k}_new AFTER INSERT ON contacts WHEN COALESCE(NEW.${c},0)<>0 BEGIN INSERT INTO money(contact_id,kind,amount,at) VALUES(NEW.id,'${k}',NEW.${c},${NOW}); END`,
  `INSERT INTO money(contact_id,kind,amount,at) SELECT id,'${k}',${c},COALESCE(updated_at,created_at) FROM contacts c WHERE COALESCE(${c},0)<>0 AND NOT EXISTS(SELECT 1 FROM money WHERE contact_id=c.id AND kind='${k}')` // totals from before there was a history
]);

async function setup(env) {
  try { if ((await env.DB.prepare("SELECT v FROM settings WHERE k='schema'").first("v")) === SCHEMA) return; } catch (e) { /* first ever run: no tables yet */ }
  const run = l => env.DB.batch(l.map(s => env.DB.prepare(s)));
  await run(TABLES.map(t => "CREATE TABLE IF NOT EXISTS " + t));
  const names = Object.keys(COLUMNS), have = await run(names.map(t => `PRAGMA table_info(${t})`)), add = [];
  names.forEach((t, i) => { const got = have[i].results.map(c => c.name); COLUMNS[t].forEach(c => { if (!got.includes(c.split(" ")[0])) add.push(`ALTER TABLE ${t} ADD COLUMN ${c}`); }); });
  if (add.length) await run(add);
  await run([TWINS, ...INDEXES, ...MONEY, ...STORY, ...LATE, SEED, `INSERT INTO settings(k,v) VALUES('schema','${SCHEMA}') ON CONFLICT(k) DO UPDATE SET v=excluded.v`]);
}
let ready;
/* If two visitors arrive during an upgrade one of them can lose the race, so try once more. A failure is never remembered. */
export function ensure(env) { return ready || (ready = setup(env).catch(() => setup(env)).catch(e => { ready = null; throw e; })); }
