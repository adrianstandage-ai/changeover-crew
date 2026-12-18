# Changeover Crew

Static site (public/) + Cloudflare Worker (src/worker.js) with:
- POST /api/enquiry: host / cleaning-team enquiries saved to D1 and emailed to the owner
- /admin: phone-friendly list of every host and cleaner (status, follow-up date, notes, CSV). Passwordless: emailed login link.
- Daily 08:00 UTC cron email: follow-ups due + new leads.

Bindings (wrangler.jsonc): DB (D1, auto-created on first deploy), MAIL (send_email, destination = owner, must be verified in Email Routing), ASSETS.
No secrets needed: the session secret is generated and kept in D1.
Draft: pages say "DRAFT preview" banner and noindex. Remove both (public/*.html demo div + robots meta, x-robots) at launch.
