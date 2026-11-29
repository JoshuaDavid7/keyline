// Keyline property data server (Cloudflare Worker).
// Holds your RentCast API key so it never appears in the public app, only answers requests from your own
// Keyline sites, caches answers for 24 hours, and stops at a monthly request cap so you can't be overcharged.
//
// Settings (wrangler.toml, or Cloudflare dashboard → Worker → Settings → Variables):
//   RENTCAST_API_KEY  (secret)  your RentCast key
//   ALLOWED_ORIGINS   (text)    comma list, e.g. https://joshuadavid7.github.io,http://localhost:4317
//   MONTHLY_LIMIT     (text)    max RentCast requests per month, e.g. 45 on the free plan (50 included)
//   COUNTER           (Durable Object binding to UsageCounter) exact monthly request counter. Required:
//                     without it the server refuses paid requests rather than risk overage charges.

const UPSTREAM = 'https://api.rentcast.io/v1/';
const ALLOWED_PATHS = ['properties', 'avm/value', 'avm/rent/long-term', 'listings/sale', 'markets'];
const CACHE_SECONDS = 24 * 60 * 60;

function cors(origin, env) {
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const ok = allowed.includes(origin);
  return {
    ok,
    headers: {
      'Access-Control-Allow-Origin': ok ? origin : 'null',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Accept, Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    },
  };
}

const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
const month = () => new Date().toISOString().slice(0, 7);

/**
 * Exact monthly request counter. A Durable Object handles one request at a time, so "check the count, then add one"
 * can't be interleaved by simultaneous lookups (a property lookup sends three requests at once).
 */
export class UsageCounter {
  constructor(state) { this.storage = state.storage; }
  async fetch(request) {
    const u = new URL(request.url);
    const key = `usage:${u.searchParams.get('month') || month()}`;
    const used = (await this.storage.get(key)) || 0;
    if (u.pathname === '/reserve') {
      const limit = Number(u.searchParams.get('limit')) || 0;
      if (used >= limit) return Response.json({ ok: false, used });
      await this.storage.put(key, used + 1);
      return Response.json({ ok: true, used: used + 1 });
    }
    return Response.json({ ok: true, used });
  }
}

function counter(env) {
  if (!env.COUNTER) return null;
  const stub = env.COUNTER.get(env.COUNTER.idFromName('rentcast'));
  return {
    used: async () => (await (await stub.fetch(`https://counter/used?month=${month()}`)).json()).used,
    reserve: async limit => (await stub.fetch(`https://counter/reserve?month=${month()}&limit=${limit}`)).json(),
  };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const c = cors(origin, env);

    if (request.method === 'OPTIONS') return new Response(null, { status: c.ok ? 204 : 403, headers: c.headers });
    if (request.method !== 'GET') return json({ message: 'Only GET is supported.' }, 405, c.headers);
    if (!c.ok) return json({ message: 'This site is not allowed to use this server. Add it to ALLOWED_ORIGINS.' }, 403, c.headers);

    const limit = Number(env.MONTHLY_LIMIT || 45);
    const usage = counter(env);

    if (url.pathname === '/health') {
      const used = usage ? await usage.used() : null;
      return json({ ok: !!env.RENTCAST_API_KEY, message: env.RENTCAST_API_KEY ? 'Connected' : 'RENTCAST_API_KEY is not set.', monthlyLimit: limit, usedThisMonth: used, capEnforced: !!usage }, 200, c.headers);
    }

    const path = url.pathname.replace(/^\/v1\//, '');
    if (!ALLOWED_PATHS.includes(path)) return json({ message: 'Unknown endpoint.' }, 404, c.headers);
    if (!env.RENTCAST_API_KEY) return json({ message: 'RENTCAST_API_KEY is not set on the server.' }, 500, c.headers);

    // Serve from cache first: cached answers cost nothing.
    const cacheKey = new Request(`https://keyline-cache${url.pathname}${url.search}`, { method: 'GET' });
    const cache = caches.default;
    const hit = await cache.match(cacheKey);
    if (hit) { const h = new Headers(hit.headers); Object.entries(c.headers).forEach(([k, v]) => h.set(k, v)); h.set('X-Keyline-Cache', 'HIT'); return new Response(hit.body, { status: hit.status, headers: h }); }

    // Count the request before sending it, so the cap holds even when several arrive at once.
    if (!usage) return json({ message: 'The monthly request counter is not set up on the server, so paid lookups are switched off.' }, 503, c.headers);
    const slot = await usage.reserve(limit);
    if (!slot.ok) return json({ message: `Monthly limit of ${limit} property-data requests reached. Raise MONTHLY_LIMIT or wait until next month.` }, 429, c.headers);

    const upstream = await fetch(`${UPSTREAM}${path}${url.search}`, { headers: { 'X-Api-Key': env.RENTCAST_API_KEY, Accept: 'application/json' } });
    const body = await upstream.text();
    const headers = { 'Content-Type': 'application/json', ...c.headers, 'X-Keyline-Cache': 'MISS' };
    const response = new Response(body, { status: upstream.status, headers });
    if (upstream.ok) {
      const toCache = new Response(body, { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${CACHE_SECONDS}` } });
      ctx.waitUntil(cache.put(cacheKey, toCache));
    }
    return response;
  },
};
