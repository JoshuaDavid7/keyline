# Keyline property data server

A tiny Cloudflare Worker that lets Keyline use real property data from RentCast without putting your RentCast key in the public app.

What it does:
- Adds your RentCast key on the server, so the key is never visible in the browser.
- Only answers requests from your own Keyline sites (`ALLOWED_ORIGINS`).
- Caches every answer for 24 hours, so repeat lookups are free.
- Stops at a monthly request cap (`MONTHLY_LIMIT`), so you can't run up overage charges.

## Set up (about 10 minutes, free)

1. **RentCast:** create an account at https://www.rentcast.io/api, choose the free Developer plan (50 requests a month), and copy your API key from the dashboard.
2. **Cloudflare:** create a free account at https://dash.cloudflare.com.
3. **Create the Worker:** Workers & Pages → Create → Worker → name it `keyline-data` → Deploy. Then **Edit code**, replace everything with the contents of `worker.js`, and **Deploy**.
4. **Usage counter (for the monthly cap):** Workers & Pages → KV → Create namespace `keyline-usage`. Then in your Worker → Settings → Bindings → Add → KV namespace, variable name `USAGE`, namespace `keyline-usage`.
5. **Settings:** Worker → Settings → Variables and secrets:
   - `RENTCAST_API_KEY` (type **Secret**): your RentCast key
   - `ALLOWED_ORIGINS` (type Text): `https://joshuadavid7.github.io,http://localhost:4317`
   - `MONTHLY_LIMIT` (type Text): `45` on the free plan
6. **Connect Keyline:** copy the Worker address (like `https://keyline-data.yourname.workers.dev`), open Keyline → Settings & data → Property data server, paste it, and press **Test connection**.

Each property lookup uses up to 3 requests (facts, value estimate, rent estimate). A market search uses 1–2. Cached answers use none.

## Limits until accounts exist

Until Keyline has sign-in, anyone who opens your public Keyline site could use your monthly allowance. The monthly cap protects your bill. Raise `MONTHLY_LIMIT` (and your RentCast plan) once accounts are added in phase 2.
