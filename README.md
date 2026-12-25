# Changeover Crew

Static site (public/) + Cloudflare Worker (src/worker.js) with:
- POST /api/enquiry: host / cleaning-team enquiries saved to D1 and emailed to the owner
- /admin: phone-friendly list of every host and cleaner (status, follow-up date, notes, CSV). Passwordless: emailed login link.
- Daily 08:00 UTC cron: a backup to R2, then an email to Ade. With `MORNING_EMAIL` = `extras` it only goes for a failed backup, right to work checks and unfinished profiles, because the back office email (07:45) has follow-ups and new people. `all` puts them back.

## Tests
`npm test` runs the real Worker code against an in-memory database with made-up people. It needs no network and cannot reach the live site.
It also fails any request that uses more than 50 database calls, which is the limit on Cloudflare's free plan (a batch counts as one).

## Database
Tables, columns and indexes live in src/schema.js. Raise `SCHEMA` by one after changing them.

## Backups
Two layers:
1. **Cloudflare Time Travel** (always on): any minute in the last 7 days on the free plan. Best for "undo what happened this morning".
   `npx wrangler d1 list` for the database name, then `npx wrangler d1 time-travel restore <name> --timestamp=<time>`.
2. **Nightly file** in the BACKUPS bucket, `daily/YYYY-MM-DD.json.gz`, kept 30 days. If one fails, the 8am email says so.
   Left out: the login key, login tokens and phone-alert addresses. After a restore, people tap "Turn on" again for alerts.

To put a nightly file back:
1. `npx wrangler r2 bucket list` for the bucket name, then download it: `npx wrangler r2 object get <bucket>/daily/<date>.json.gz --file b.json.gz --remote`
2. `node tools/restore.mjs b.json.gz > restore.sql`
3. `npx wrangler d1 execute <name> --remote --file restore.sql`. This replaces everything in the saved tables, so use Time Travel first if it can do the job.
4. Anyone deleted since that date comes back. Delete them again.

## Set-up
Bindings (wrangler.jsonc): DB (D1, auto-created on first deploy), BACKUPS (private R2 bucket, auto-created the same way), MAIL (send_email, destination = owner, must be verified in Email Routing), ASSETS.
No secrets needed: the session secret is generated and kept in D1.
Draft: pages say "DRAFT preview" banner and noindex. Remove both (public/*.html demo div + robots meta, x-robots) at launch.

## Emails to cleaners and hosts
Cloudflare's free plan only delivers to Ade's verified address. Login links for anyone else need the Worker secret `RESEND_API_KEY`
(Resend free plan, key with sending access for changeovercrew.co.uk). Never put the key in this repo. Failed sends show in the Worker logs as "Email not sent".
- Finding things: the search button in the admin looks through people, places and every clean (`src/find.js`). `public/find.js` holds the word matching, shared with the host and cleaner app. The two must read a search the same way; `test/find.test.mjs` checks it.
- Money history: the `money` table fills itself through database triggers whenever `contacts.fee_due` or `fee_paid` changes, from here or the back office. Never write to it by hand. Opening totals were added once, dated when the person was last saved.
- The story of a clean: `news` fills itself by database triggers when a job changes (src/news.js), plus a line each time somebody is told something. Never write a job step to it by hand.
- Automatic messages: `MSGS` in src/news.js. Every one is off until it's switched on in the admin (Messages), and `test: true` only ever emails ADMIN_EMAIL. The evening round runs in London time, a few people at a time to stay inside the free plan.
- Messages between Adrian and each person: `crew_msgs` (`us` = from us, `seen` = read by the other side).
- Areas: rows in the `areas` table (postcode districts, towns, stage, how many cleaners and hosts it needs to open). Opening one is a form in the admin, not code. Who is where is worked out in `public/areas.js`, shared by the admin and the public site; `contacts.area` is only for setting someone by hand. `GET /api/areas` gives the public site the ones that are open or being built up.

## Planning ahead
`src/plan.js` holds what every clean needs and by when. The admin's "Needs you", the reminder emails and the back office's morning email all read it. Steps clear by themselves where the app can see they're done; the rest are ticks in the `ticks` table, which also remembers which reminders have gone. Reminders only go to Adrian: overdue with three days or less to go, the day before, and on the day, each once. The rest goes in the morning email, through the `Plan` entrypoint (`PLAN_EMAIL: "office"` once the back office sends it).
