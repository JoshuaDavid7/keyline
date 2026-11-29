# Keyline property data server

A tiny Cloudflare Worker that lets Keyline use real property data from RentCast without putting your RentCast key in the public app.

What it does:
- Adds your RentCast key on the server, so the key is never visible in the browser.
- Only answers requests from your own Keyline sites (`ALLOWED_ORIGINS`).
- Caches every answer for 24 hours, so repeat lookups are free.
- Counts every RentCast request exactly (a Durable Object, which handles one request at a time) and stops at `MONTHLY_LIMIT`, so you can't run up overage charges. Without the counter it refuses paid lookups.

## Set up (about 10 minutes, free)

1. **RentCast:** create an account at https://www.rentcast.io/api, activate the free Developer plan (50 requests a month), and create an API key. Keep it private.
2. **Cloudflare:** create a free account at https://dash.cloudflare.com/sign-up.
3. **Log in from this folder:** `cd server && npx wrangler login`, then click **Allow** in the browser.
4. **Deploy:** `npx wrangler deploy`. The first time, it asks you to pick a workers.dev name; the server address becomes `https://keyline-data.<name>.workers.dev`. The usage counter is created automatically.
5. **Add the key:** `npx wrangler secret put RENTCAST_API_KEY` and paste the key at the hidden prompt. It is stored only in Cloudflare.
6. **Check it:** open `https://keyline-data.<name>.workers.dev/health` with an allowed site, or use Keyline → Settings → Property data → **Test connection**. It shows the monthly limit and how many requests are used.

`ALLOWED_ORIGINS` and `MONTHLY_LIMIT` live in `wrangler.toml`; change them there and run `npx wrangler deploy` again.

Each property lookup uses up to 3 requests (facts, value estimate, rent estimate). A market search uses 1–2 (up to 250 listings in one request, newest shown first). Cached answers use none.

## Limits until accounts exist

Until Keyline has sign-in, anyone who opens your public Keyline site could use your monthly allowance. The monthly cap protects your bill. Raise `MONTHLY_LIMIT` (and your RentCast plan) once accounts are added in phase 2.
