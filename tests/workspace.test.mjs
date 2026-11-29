// Workspace logic tests: data model migration, CSV, transactions, listings, leads, CMA, alerts, books, buyers and reports.
// Run with: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { migrate, replaceState, state, MARKETING_ITEMS } from '../dist/store.mjs';
import { makeSeed } from '../dist/seed.mjs';
import { parseCSV, toCSV } from '../dist/csv.mjs';
import { deadlinesFrom, checklistFor, listingStats, visitorToLead, findDuplicate } from '../dist/deals.mjs';
import { cmaMath } from '../dist/cma.mjs';
import { computeAlerts } from '../dist/alerts.mjs';
import { pnl, actualMonthly, expensesOf } from '../dist/ledger.mjs';
import { cashBuyerMatches } from '../dist/buyers.mjs';
import { rentRoll, applyTemplate, rehabTotals } from '../dist/units.mjs';
import { reportData } from '../dist/reports.mjs';
import { dealMoney, planLedger } from '../dist/agent.mjs';
import { milesBetween } from '../dist/map.mjs';
import { searchListings } from '../dist/realdata.mjs';

const fresh = () => replaceState(migrate(makeSeed()));
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`);

// ---------- data model ----------
test('migrate turns an empty object into a valid v4 workspace', () => {
  const s = migrate({ properties: [], contacts: [] });
  assert.equal(s.version, 4);
  for (const k of ['settings', 'templates', 'properties', 'contacts', 'tasks', 'deals', 'comms', 'showings', 'dismissed', 'activity']) assert.ok(k in s, k);
  assert.ok(s.templates.plans.length > 0);
  assert.equal(s.settings.commission.splitPct, 70);
});

test('migrate sanitises bad values and keeps new fields', () => {
  const raw = makeSeed();
  raw.deals[0].dates.inspection = 'not a date';
  raw.showings[0].interest = 99;
  raw.contacts[0].buyStrategies = ['Flip', 'Nonsense'];
  raw.properties[0].units[0].status = 'Haunted';
  raw.dismissed = ['a', 5, 'b'];
  const s = migrate(raw);
  assert.equal(s.deals[0].dates.inspection, '');
  assert.equal(s.showings[0].interest, 5);
  assert.deepEqual(s.contacts[0].buyStrategies, ['Flip']);
  assert.equal(s.properties[0].units[0].status, 'Occupied');
  assert.deepEqual(s.dismissed, ['a', 'b']);
  const shah = s.deals.find(d => d.id === 'd2');
  assert.equal(shah.cma.comps.length, 6);
  assert.equal(shah.listing.priceHistory.length, 2);
});

test('a deal without listing data gets the default marketing checklist', () => {
  const raw = makeSeed();
  delete raw.deals[0].listing;
  const s = migrate(raw);
  assert.equal(s.deals[0].listing.marketing.length, MARKETING_ITEMS.length);
});

test('migrate is idempotent', () => {
  const once = migrate(makeSeed());
  const twice = migrate(JSON.parse(JSON.stringify(once)));
  assert.deepEqual(twice.deals, once.deals);
  assert.deepEqual(twice.contacts, once.contacts);
  assert.deepEqual(twice.properties, once.properties);
});

test('sample workspace references only records that exist', () => {
  fresh();
  const ids = k => new Set(state[k].map(x => x.id));
  const contacts = ids('contacts'), deals = ids('deals'), props = ids('properties');
  for (const d of state.deals) if (d.client) assert.ok(contacts.has(d.client), `deal ${d.id} client`);
  for (const t of state.tasks) { if (t.contact) assert.ok(contacts.has(t.contact)); if (t.deal) assert.ok(deals.has(t.deal)); if (t.property) assert.ok(props.has(t.property)); }
  for (const s of state.showings) { if (s.deal) assert.ok(deals.has(s.deal)); if (s.contact) assert.ok(contacts.has(s.contact)); }
  for (const m of state.comms) assert.ok(contacts.has(m.contact));
});

// ---------- CSV ----------
test('CSV parser handles quotes, commas, newlines and BOM', () => {
  assert.deepEqual(parseCSV('﻿a,b\r\n"x, y","say ""hi"""\n"two\nlines",3\n\n'), [['a', 'b'], ['x, y', 'say "hi"'], ['two\nlines', '3']]);
});
test('CSV writer quotes everything and neutralises formulas', () => {
  assert.equal(toCSV([['=SUM(A1)', 'plain', '-5', '-x']]), `"'=SUM(A1)","plain","-5","'-x"`);
});

// ---------- transactions ----------
test('deadlines fill from the contract date using the templates, without overwriting', () => {
  fresh();
  const d = deadlinesFrom('2026-03-01', { inspection: '2026-03-05' });
  assert.equal(d.inspection, '2026-03-05');
  assert.equal(d.appraisal, '2026-03-22');
  assert.equal(d.financing, '2026-03-31');
  assert.equal(d.closing, '2026-04-05');
  assert.equal(deadlinesFrom('2026-03-01', { inspection: '2026-03-05' }, true).inspection, '2026-03-11');
});
test('dual-agency checklist merges both sides without duplicates', () => {
  fresh();
  const dual = checklistFor('Dual');
  assert.equal(new Set(dual).size, dual.length);
  assert.ok(dual.length > checklistFor('Seller').length);
});
test('listing stats: days on market, price cuts, showings and opinions', () => {
  fresh();
  const L = listingStats(state.deals.find(d => d.id === 'd2'));
  assert.equal(L.dom, 12);
  assert.equal(L.cuts, 1);
  assert.equal(L.original, 629000);
  assert.equal(L.showings, 1);
  assert.equal(L.openHouses, 1);
  assert.equal(L.visitors, 3);
  assert.equal(L.opinions['Too high'], 1);
});

// ---------- leads ----------
test('open-house visitor becomes a lead with a follow-up call; a repeat visitor links to the same client', () => {
  fresh();
  const before = state.contacts.length;
  const r = visitorToLead('s1', 'v1');
  assert.ok(r.created);
  assert.equal(state.contacts.length, before + 1);
  assert.equal(r.contact.source, 'Open house');
  assert.ok(state.tasks.some(t => t.contact === r.contact.id && t.kind === 'Call'));
  const s1 = state.showings.find(s => s.id === 's1');
  s1.visitors.push({ id: 'v9', name: 'H. Cole', email: 'HANNAH@example.com', phone: '', hasAgent: false, buying: '', contact: '', at: '' });
  const again = visitorToLead('s1', 'v9');
  assert.equal(again.created, false);
  assert.equal(again.contact.id, r.contact.id);
});
test('duplicate detection matches email case-insensitively and phone by digits', () => {
  fresh();
  assert.equal(findDuplicate({ email: 'MAYA@EXAMPLE.COM' })?.id, 'c4');
  assert.equal(findDuplicate({ phone: '555.014.2231' })?.id, 'c4');
  assert.equal(findDuplicate({ name: 'Maya' }), null); // single names are too ambiguous
});

// ---------- CMA ----------
test('CMA uses the median price per square foot of the selected comps', () => {
  const comps = [{ price: 300000, sqft: 1500, use: true }, { price: 330000, sqft: 1500, use: true }, { price: 900000, sqft: 1500, use: false }, { price: 360000, sqft: 1500, use: true }];
  const m = cmaMath(comps, 2000);
  near(m.ppsf, 220);
  assert.equal(m.value, 440000);
  assert.equal(m.n, 3);
  assert.equal(cmaMath(comps, 0), null);
});

// ---------- alerts ----------
test('alerts flag overdue actions and near deadlines, and respect dismissals', () => {
  fresh();
  const list = computeAlerts();
  const overdue = list.find(a => a.key.startsWith('overdue:'));
  assert.ok(overdue && overdue.level === 'urgent');
  assert.ok(list.some(a => a.key.startsWith('deadline:d1:inspection')));
  state.dismissed = [overdue.key];
  assert.ok(!computeAlerts().some(a => a.key === overdue.key));
});
test('a checked-off inspection silences its deadline alert', () => {
  fresh();
  const d1 = state.deals.find(d => d.id === 'd1');
  d1.checklist.find(c => /Inspection/.test(c.label)).done = true;
  assert.ok(!computeAlerts().some(a => a.key.startsWith('deadline:d1:inspection')));
});

// ---------- books ----------
test('P&L totals add up and actual cash flow averages the last three months', () => {
  fresh();
  const p6 = state.properties.find(p => p.id === 'p6');
  const year = p6.ledger.at(-1).month.slice(0, 4);
  const r = pnl('p6', year);
  const entries = p6.ledger.filter(l => l.month.startsWith(year));
  near(r.income, entries.reduce((n, l) => n + l.rent, 0));
  near(r.expenses, entries.reduce((n, l) => n + expensesOf(l), 0));
  near(r.noi, r.income - r.expenses);
  near(r.cashflow, r.noi - r.debt);
  const last3 = [...p6.ledger].sort((a, b) => b.month.localeCompare(a.month)).slice(0, 3);
  const debt = r.debt / r.rec.length;
  near(actualMonthly(p6), last3.reduce((n, l) => n + l.rent - expensesOf(l), 0) / 3 - debt, 0.01);
});

// ---------- investors ----------
test('cash buyers are matched on price, area and returns', () => {
  fresh();
  const p7 = state.properties.find(p => p.id === 'p7');
  const m = cashBuyerMatches(p7);
  const tasha = m.find(x => x.c.id === 'c9'), north = m.find(x => x.c.id === 'c10');
  assert.ok(tasha.fits);
  assert.equal(north.fits, false); // Columbus buyer, Indianapolis deal
  assert.ok(m.indexOf(tasha) < m.indexOf(north));
});
test('rent roll: in-place uses market rent for vacant units', () => {
  fresh();
  const p1 = state.properties.find(p => p.id === 'p1');
  p1.units[1].status = 'Vacant';
  const r = rentRoll(p1);
  assert.equal(r.inPlace, 1395 + 1450);
  assert.equal(r.market, 2900);
  assert.equal(r.occupied, 1);
});
test('rehab template adds a contingency sized to the other lines', () => {
  fresh();
  const p = state.properties.find(x => x.id === 'p3');
  p.rehabItems = [];
  applyTemplate(p, 'Cosmetic refresh');
  const t = rehabTotals(p);
  const cont = p.rehabItems.find(r => r.category === 'Contingency').cost;
  const rest = t.total - cont;
  assert.ok(Math.abs(cont - rest * 0.1) <= 100);
});

// ---------- agent money ----------
test('report totals equal the sum of the months', () => {
  fresh();
  const r = reportData(new Date().toISOString().slice(0, 4));
  near(r.byMonth.reduce((n, m) => n + m.gci, 0), r.totals.gci, 0.01);
  assert.equal(r.byMonth.reduce((n, m) => n + m.count, 0), r.totals.count);
});
test('a brokerage cap lowers the brokerage share on later closings', () => {
  fresh();
  const before = state.deals.filter(d => d.stage === 'Closed').reduce((n, d) => n + dealMoney(d).net, 0);
  state.settings.commission.cap = 15000;
  state.settings.commission.capSplitPct = 100;
  planLedger();
  const after = state.deals.filter(d => d.stage === 'Closed').reduce((n, d) => n + dealMoney(d).net, 0);
  assert.ok(after > before);
  state.settings.commission.cap = 0;
});
// ---------- map ----------
test('distance between two points in miles', () => {
  near(milesBetween({ lat: 39.7684, lng: -86.1581 }, { lat: 39.9612, lng: -82.9988 }), 168, 2); // Indianapolis to Columbus
  assert.equal(milesBetween({ lat: 30, lng: -97 }, { lat: 30, lng: -97 }), 0);
});
test('demo area search places homes around the map center', async () => {
  fresh();
  state.settings.dataServer = '';
  const center = { lat: 30.2672, lng: -97.7431 };
  const homes = await searchListings({ ...center, radius: 5 });
  assert.equal(homes.length, 24);
  for (const h of homes) { assert.ok(h.id.startsWith('area-demo-')); assert.ok(milesBetween(center, h) < 7, `${milesBetween(center, h)} miles`); }
});
test('date helper sanity', () => { assert.equal(day(0).length, 10); });
