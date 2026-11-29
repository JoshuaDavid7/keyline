// Tests for the property-data proxy (server/worker.js) with an in-memory Cloudflare environment.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { UsageCounter } from '../server/worker.js';

const ORIGIN = 'https://joshuadavid7.github.io';
function setup({ limit = '3', key = 'secret-key', counter = true } = {}) {
  const store = new Map();
  // One counter object; like a real Durable Object it handles one request at a time.
  const obj = new UsageCounter({ storage: { get: async k => store.get(k), put: async (k, v) => { store.set(k, v); } } });
  let queue = Promise.resolve();
  const COUNTER = { idFromName: n => n, get: () => ({ fetch: url => (queue = queue.then(() => obj.fetch(new Request(url)))) }) };
  const cacheStore = new Map();
  globalThis.caches = { default: { match: async req => cacheStore.get(req.url)?.clone() ?? undefined, put: async (req, res) => { cacheStore.set(req.url, res); } } };
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), headers: init?.headers }); return new Response(JSON.stringify({ price: 300000 }), { status: 200, headers: { 'Content-Type': 'application/json' } }); };
  const env = { RENTCAST_API_KEY: key, ALLOWED_ORIGINS: `${ORIGIN},http://localhost:4317`, MONTHLY_LIMIT: limit, COUNTER: counter ? COUNTER : undefined };
  const pending = [];
  const ctx = { waitUntil: p => pending.push(p) };
  const call = async (path, origin = ORIGIN, method = 'GET') => { const res = await worker.fetch(new Request(`https://keyline-data.example.workers.dev${path}`, { method, headers: origin ? { Origin: origin } : {} }), env, ctx); await Promise.all(pending.splice(0)); return res; };
  return { call, calls, store };
}

test('rejects sites that are not on the allow list', async () => {
  const { call, calls } = setup();
  const res = await call('/v1/avm/value?address=1', 'https://evil.example');
  assert.equal(res.status, 403);
  assert.equal(calls.length, 0);
});

test('adds the RentCast key server-side and never exposes it', async () => {
  const { call, calls } = setup();
  const res = await call('/v1/avm/value?address=1%20Main%20St');
  assert.equal(res.status, 200);
  assert.equal(calls[0].url, 'https://api.rentcast.io/v1/avm/value?address=1%20Main%20St');
  assert.equal(calls[0].headers['X-Api-Key'], 'secret-key');
  const body = await res.text();
  assert.ok(!body.includes('secret-key'));
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
});

test('only forwards the five supported endpoints', async () => {
  const { call, calls } = setup();
  assert.equal((await call('/v1/properties/random')).status, 404);
  assert.equal((await call('/v1/../admin')).status, 404);
  assert.equal(calls.length, 0);
});

test('serves repeat requests from cache without spending quota', async () => {
  const { call, calls, store } = setup();
  await call('/v1/markets?zipCode=46220');
  const second = await call('/v1/markets?zipCode=46220');
  assert.equal(second.headers.get('X-Keyline-Cache'), 'HIT');
  assert.equal(calls.length, 1);
  assert.equal([...store.values()][0], 1);
});

test('stops at the monthly limit', async () => {
  const { call, calls } = setup({ limit: '2' });
  assert.equal((await call('/v1/avm/value?address=a')).status, 200);
  assert.equal((await call('/v1/avm/value?address=b')).status, 200);
  const third = await call('/v1/avm/value?address=c');
  assert.equal(third.status, 429);
  assert.equal(calls.length, 2);
});

test('the cap holds when many requests arrive at once', async () => {
  const { call, calls } = setup({ limit: '3' });
  const res = await Promise.all(['a', 'b', 'c', 'd', 'e', 'f'].map(x => call(`/v1/avm/value?address=${x}`)));
  assert.equal(res.filter(r => r.status === 200).length, 3);
  assert.equal(res.filter(r => r.status === 429).length, 3);
  assert.equal(calls.length, 3);
});

test('refuses paid requests when the counter is missing', async () => {
  const { call, calls } = setup({ counter: false });
  assert.equal((await call('/v1/avm/value?address=a')).status, 503);
  assert.equal(calls.length, 0);
  assert.equal((await (await call('/health')).json()).capEnforced, false);
});

test('health check reports setup without using a request', async () => {
  const { call, calls } = setup();
  const body = await (await call('/health')).json();
  assert.equal(body.ok, true);
  assert.equal(body.capEnforced, true);
  assert.equal(calls.length, 0);
  const missing = setup({ key: '' });
  assert.equal((await (await missing.call('/health')).json()).ok, false);
});

test('answers CORS preflight only for allowed sites', async () => {
  const { call } = setup();
  assert.equal((await call('/v1/markets', ORIGIN, 'OPTIONS')).status, 204);
  assert.equal((await call('/v1/markets', 'https://evil.example', 'OPTIONS')).status, 403);
});
