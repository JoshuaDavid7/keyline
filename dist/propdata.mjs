// Property data panel (Deal analysis → Data & research) and the Market search screen.
import { state, ui, persist, findProperty, touch, uid, log } from './store.mjs';
import { E, ico, money, compact, pct, count, fmtDate, toast } from './ui.mjs';
import { areaChart } from './charts.mjs';
import { fetchPropertyData, searchListings, marketStats, neighborhood, floodZone, isLive, sourceLabel } from './realdata.mjs';
import { withDefaults, DEFAULTS } from './finance.mjs';

const badge = src => `<span class="data-badge ${src === 'rentcast' ? 'live' : 'demo'}">${src === 'rentcast' ? ico('check') + 'Live · RentCast' : ico('info') + 'Demo data'}</span>`;
const row = (k, v) => `<div class="ledger-row"><span>${k}</span><b>${v}</b></div>`;
const yesNo = v => (v == null ? '—' : v ? 'Yes' : 'No');

// ---------------------------------------------------------------- Deal analysis panel
export function dataPanel(p) {
  const d = p.data || {};
  const facts = d.record, val = d.value, rent = d.rent;
  const head = `<div class="card data-card"><div class="section-heading"><div><h2>Property data</h2><p class="micro muted">${d.fetchedAt ? `Updated ${new Date(d.fetchedAt).toLocaleDateString()} · ${sourceLabel(d.source)}` : isLive() ? 'Owner, taxes, sale history, value and rent estimates from RentCast (up to 3 lookups).' : 'Showing demo data until you connect your property data server in Settings.'}</p></div>
  <div class="button-row">${d.fetchedAt ? badge(d.source) : ''}<button class="button ${d.fetchedAt ? '' : 'primary'}" data-action="fetch-data" data-id="${p.id}">${ico(d.fetchedAt ? 'refresh' : 'download')}${d.fetchedAt ? 'Refresh' : 'Get property data'}</button></div></div>`;
  if (!d.fetchedAt) return `${head}<div class="data-empty">${ico('building')}<div><b>Look up this property</b><small>Building facts, owner and mailing address, taxes, last sale, a value estimate and a rent estimate with comparable sales.</small></div></div></div>`;
  return `${head}
  ${d.source === 'demo' ? `<div class="demo-note">${ico('info')}<span>These numbers are <b>generated examples</b>, not real records. Connect RentCast in <button class="link-quiet" data-action="settings">Settings & data</button> for live data.</span></div>` : ''}
  <div class="data-grid">
    <section><h3 class="viz-title">Value estimate</h3>${val ? `<div class="est"><b>${money(val.price)}</b><small>Range ${compact(val.low)} – ${compact(val.high)}</small>${rangeBar(val.low, val.price, val.high)}</div><button class="button small" data-action="use-value" data-value="${Math.round(val.price / 1000) * 1000}">Use as after-repair value</button>` : '<p class="muted small">Not available.</p>'}</section>
    <section><h3 class="viz-title">Rent estimate</h3>${rent ? `<div class="est"><b>${money(rent.rent)}<span>/mo</span></b><small>Range ${money(rent.low)} – ${money(rent.high)}</small>${rangeBar(rent.low, rent.rent, rent.high)}</div><button class="button small" data-action="use-rent" data-value="${Math.round(rent.rent / 5) * 5}">Use as monthly rent</button>` : '<p class="muted small">Not available.</p>'}</section>
  </div>
  ${facts ? `<div class="data-grid">
    <section><h3 class="viz-title">Owner & taxes</h3><div class="ledger">${row('Owner', E(facts.owners?.join(', ') || '—'))}${row('Owner type', E(facts.ownerType || '—'))}${row('Owner-occupied', yesNo(facts.ownerOccupied))}${row('Mailing address', E(facts.mailing || '—'))}${row(`Annual taxes${facts.taxYear ? ' (' + facts.taxYear + ')' : ''}`, facts.taxes != null ? money(facts.taxes) : '—')}${row('Assessed value', facts.assessed != null ? money(facts.assessed) : '—')}</div></section>
    <section><h3 class="viz-title">Building & sales</h3><div class="ledger">${row('Beds / baths', `${facts.beds ?? '—'} / ${facts.baths ?? '—'}`)}${row('Square feet', facts.sqft ? count(facts.sqft) : '—')}${row('Lot size', facts.lot ? count(facts.lot) + ' sqft' : '—')}${row('Year built', facts.year ?? '—')}${row('Last sale', facts.lastSalePrice ? `${money(facts.lastSalePrice)} · ${fmtDate(facts.lastSaleDate)}` : '—')}${(facts.history || []).slice(1, 3).map(h => row(E(h.event || 'Event'), `${h.price ? money(h.price) : '—'} · ${fmtDate(h.date)}`)).join('')}</div>
    <button class="text-button" data-action="apply-facts" data-id="${p.id}">Apply facts and taxes to this property</button></section></div>` : ''}
  ${val?.comps?.length ? `<h3 class="viz-title" style="margin-top:16px">Comparable sales used for the value</h3><div class="m-list comp-list">${val.comps.slice(0, 6).map(c => `<div class="m-row comp-row"><span class="m-row-main"><b>${E(c.address)}</b><small>${[c.beds && c.beds + ' bd', c.baths && c.baths + ' ba', c.sqft && count(c.sqft) + ' sqft', c.distance != null && c.distance + ' mi', c.date && fmtDate(c.date)].filter(Boolean).join(' · ')}</small></span><span class="m-row-side"><b>${money(c.price)}</b><small>${c.sqft ? money(c.price / c.sqft) + '/sqft' : ''}</small></span></div>`).join('')}</div>
  <button class="button small" style="margin-top:10px" data-action="add-data-comps" data-id="${p.id}">${ico('plus')}Add these to Comps</button>` : ''}
  </div>`;
}
function rangeBar(lo, mid, hi) {
  if (!lo || !hi || hi <= lo) return '';
  const pos = Math.max(0, Math.min(100, (mid - lo) / (hi - lo) * 100));
  return `<div class="range-bar" aria-hidden="true"><span style="left:${pos}%"></span></div>`;
}

export function neighborhoodPanel(p) {
  const n = p.data?.nbhd, f = p.data?.flood;
  if (!Number.isFinite(p.lat)) return '';
  if (!n && !f) return `<div class="card" style="margin-top:14px"><div class="section-heading"><div><h2>Neighborhood & flood risk</h2><p class="micro muted">Free public data from the U.S. Census and FEMA.</p></div><button class="button" data-action="load-area" data-id="${p.id}">${ico('download')}Load</button></div></div>`;
  const t = n?.tract, c = n?.county;
  const cmp = (label, key, fmt) => `<div class="nb-stat"><small>${label}</small><b>${t?.[key] != null ? fmt(t[key]) : '—'}</b><span>County ${c?.[key] != null ? fmt(c[key]) : '—'}</span></div>`;
  return `<div class="card" style="margin-top:14px"><div class="section-heading"><div><h2>Neighborhood & flood risk</h2><p class="micro muted">${E(t?.name || 'Census tract')} · ${E(n?.release || 'American Community Survey')} · free public data</p></div></div>
  ${f ? `<div class="flood ${f.highRisk ? 'bad' : 'good'}">${ico(f.highRisk ? 'warn' : 'shield')}<div><b>${f.zone ? `FEMA flood zone ${E(f.zone)}` : 'No mapped flood zone'}${f.highRisk ? ' · high risk' : ''}</b><span>${E(f.meaning)}</span></div></div>` : ''}
  ${n ? `<div class="nb-grid">${cmp('Median household income', 'income', money)}${cmp('Median home value', 'homeValue', money)}${cmp('Median rent', 'rent', v => money(v) + '/mo')}${cmp('Owner-occupied', 'ownerPct', v => pct(v, 0))}${cmp('Vacancy rate', 'vacancyPct', v => pct(v, 1))}${cmp('Population', 'population', v => count(Math.round(v)))}</div>` : ''}
  <p class="micro muted" style="margin-top:10px">Census figures are 5-year survey estimates for the census tract (a neighborhood of roughly 4,000 people). Flood zone from FEMA's National Flood Hazard Layer.</p></div>`;
}

export async function loadArea(p) {
  if (!Number.isFinite(p.lat)) return;
  p.data = p.data || {};
  const [n, f] = await Promise.allSettled([neighborhood(p.lat, p.lng), floodZone(p.lat, p.lng)]);
  if (n.status === 'fulfilled') p.data.nbhd = n.value;
  if (f.status === 'fulfilled') p.data.flood = f.value;
  if (n.status === 'rejected' && f.status === 'rejected') throw new Error('Public data services did not respond. Try again later.');
  touch(p); persist();
}

export async function loadPropertyData(p) {
  const data = await fetchPropertyData(p);
  p.data = { ...(p.data || {}), ...data };
  const r = data.record;
  if (r) {
    if (!p.zip && r.zip) p.zip = r.zip;
    if (!Number.isFinite(p.lat) && Number.isFinite(r.lat)) { p.lat = r.lat; p.lng = r.lng; }
  }
  touch(p); log(`Fetched property data for ${p.address}`); persist();
  return data;
}

export function applyFacts(p) {
  const r = p.data?.record;
  if (!r) return false;
  if (r.beds) p.beds = r.beds; if (r.baths) p.baths = r.baths; if (r.sqft) p.sqft = r.sqft; if (r.year) p.year = r.year; if (r.lot) p.lot = r.lot;
  if (r.type) p.type = r.type;
  if (r.taxes) p.assumptions.taxes = Math.round(r.taxes);
  touch(p); persist();
  return true;
}

export function addDataComps(p) {
  const comps = p.data?.value?.comps || [];
  const have = new Set((p.comps || []).map(c => c.address.toLowerCase()));
  let n = 0;
  for (const c of comps) {
    if (!c.address || !c.price || !c.sqft || have.has(c.address.toLowerCase())) continue;
    p.comps.push({ id: uid('k'), address: c.address, price: c.price, sqft: c.sqft, date: c.date, beds: c.beds, baths: c.baths, distance: c.distance, source: p.data.source });
    n++;
  }
  touch(p); persist();
  return n;
}

// ---------------------------------------------------------------- Market screen
export function marketView() {
  const m = ui.market || {};
  const q = m.query || { where: '', minPrice: '', maxPrice: '', beds: '', type: '' };
  const s = m.stats;
  return `<div class="page-heading"><div><h1>Market</h1><p class="keep">Search homes for sale and market trends by ZIP code or city.${isLive() ? '' : ' <b>Demo data</b> until your property data server is connected.'}</p></div></div>
  <form id="market-form" class="card market-search"><label class="inline-search wide">${ico('search')}<input name="where" value="${E(q.where)}" placeholder="ZIP code or City, ST (e.g. 46220 or Indianapolis, IN)" aria-label="ZIP or city" required></label>
  <input class="field" name="minPrice" type="number" min="0" step="1000" placeholder="Min price" value="${E(q.minPrice)}"><input class="field" name="maxPrice" type="number" min="0" step="1000" placeholder="Max price" value="${E(q.maxPrice)}">
  <select class="select" name="beds"><option value="">Any beds</option>${[1, 2, 3, 4, 5].map(b => `<option value="${b}" ${String(q.beds) === String(b) ? 'selected' : ''}>${b}+ beds</option>`).join('')}</select>
  <select class="select" name="type"><option value="">Any type</option>${['Single family', 'Duplex', 'Multifamily (5+)', 'Condo', 'Townhouse', 'Land'].map(t => `<option ${q.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
  <button class="button primary" type="submit">${m.loading ? 'Searching…' : 'Search'}</button></form>
  ${m.error ? `<div class="demo-note bad">${ico('warn')}<span>${E(m.error)}</span></div>` : ''}
  ${s ? marketStatsBlock(s) : ''}
  ${m.results ? `<div class="section-heading" style="margin-top:18px"><h2>${m.results.length >= 48 ? `Newest ${m.results.length}` : m.results.length} homes for sale</h2>${badge(m.results[0]?.source || (isLive() ? 'rentcast' : 'demo'))}</div>
  <div class="map-canvas card market-map" id="market-map"><div class="map-loading">Loading map…</div></div>
  <div class="listing-grid">${m.results.map(listingCard).join('')}</div>` : !m.loading ? `<div class="empty">${ico('search')}<h3>Find your next deal</h3><p>Enter a ZIP code to see homes for sale, median prices, rents and days on market.</p></div>` : ''}`;
}

function marketStatsBlock(s) {
  const sale = s.sale, rent = s.rental;
  return `<div class="kpis" style="margin-top:14px">
  <div class="kpi tint-1"><div class="kpi-head"><span class="chip-icon t1">${ico('building')}</span><span class="kpi-label">Median sale price</span></div><div class="kpi-value">${sale?.median ? compact(sale.median) : '—'}</div><div class="kpi-sub">${sale?.ppsf ? money(sale.ppsf) + '/sqft' : ''} · ZIP ${E(s.zip)}</div></div>
  <div class="kpi tint-2"><div class="kpi-head"><span class="chip-icon t2">${ico('key')}</span><span class="kpi-label">Median rent</span></div><div class="kpi-value">${rent?.median ? money(rent.median) : '—'}</div><div class="kpi-sub">${rent?.listings ? count(rent.listings) + ' rentals listed' : ''}</div></div>
  <div class="kpi tint-3"><div class="kpi-head"><span class="chip-icon t3">${ico('clock')}</span><span class="kpi-label">Days on market</span></div><div class="kpi-value">${sale?.dom != null ? Math.round(sale.dom) : '—'}</div><div class="kpi-sub">Median for homes for sale</div></div>
  <div class="kpi tint-4"><div class="kpi-head"><span class="chip-icon t4">${ico('grid')}</span><span class="kpi-label">Homes for sale</span></div><div class="kpi-value">${sale?.listings != null ? count(sale.listings) : '—'}</div><div class="kpi-sub">${sale?.newListings ? count(sale.newListings) + ' new this month' : ''}</div></div></div>
  ${sale?.history?.length > 2 ? `<div class="split"><div class="card chart-card"><div class="section-heading"><div><h2>Median sale price</h2><p class="micro muted">Last ${sale.history.length} months · ZIP ${E(s.zip)}</p></div></div>${areaChart(sale.history.map(h => monthLabel(h.month)), [{ name: 'Median sale price', values: sale.history.map(h => h.median), area: true }], { height: 180, format: money, legend: false, zero: false, title: 'Median sale price by month' })}</div>
  ${rent?.history?.length > 2 ? `<div class="card chart-card"><div class="section-heading"><div><h2>Median rent</h2><p class="micro muted">Last ${rent.history.length} months</p></div></div>${areaChart(rent.history.map(h => monthLabel(h.month)), [{ name: 'Median rent', values: rent.history.map(h => h.median), area: true }], { height: 180, format: v => money(v), legend: false, zero: false, title: 'Median rent by month' })}</div>` : ''}</div>` : ''}`;
}
const monthLabel = m => new Date(`${m}-15T12:00:00`).toLocaleDateString('en-US', { month: 'short' });

function listingCard(l) {
  const have = state.properties.some(p => p.address.toLowerCase() === String(l.address).toLowerCase());
  return `<article class="listing-card"><div class="listing-top"><b>${money(l.price)}</b><span class="pill">${l.dom != null ? l.dom + ' days' : 'New'}</span></div>
  <div class="listing-addr">${E(l.address)}</div><small>${E(l.city)}, ${E(l.st)} ${E(l.zip || '')}</small>
  <div class="property-specs"><span>${ico('bed')}${l.beds ?? '—'} bd</span><span>${ico('bath')}${l.baths ?? '—'} ba</span><span>${ico('size')}${l.sqft ? count(l.sqft) : '—'} sqft</span></div>
  <small class="muted">${[l.type, l.year && 'Built ' + l.year, l.mls && 'MLS ' + l.mls, l.sqft && l.price && money(l.price / l.sqft) + '/sqft'].filter(Boolean).map(E).join(' · ')}</small>
  ${l.agent || l.office ? `<small class="muted">Listed by ${E([l.agent, l.office].filter(Boolean).join(', '))}</small>` : ''}
  <div class="listing-actions">${have ? '<span class="pill stage-closed">In Properties</span>' : `<button class="button small primary" data-action="add-listing" data-id="${E(l.id)}">${ico('plus')}Add to Properties</button>`}<a class="button small" href="https://www.zillow.com/homes/${encodeURIComponent(`${l.address}, ${l.city}, ${l.st} ${l.zip || ''}`)}_rb/" target="_blank" rel="noopener noreferrer">Zillow</a></div></article>`;
}

export async function runMarketSearch(form) {
  const d = Object.fromEntries(new FormData(form));
  const where = d.where.trim();
  const zip = (where.match(/\b\d{5}\b/) || [''])[0];
  const [city, st] = zip ? ['', ''] : where.split(',').map(s => s.trim());
  ui.market = { ...(ui.market || {}), query: d, loading: true, error: '' };
  try {
    const [results, stats] = await Promise.all([searchListings({ zip, city, st: (st || '').slice(0, 2).toUpperCase(), minPrice: d.minPrice, maxPrice: d.maxPrice, beds: d.beds, type: d.type }), zip ? marketStats(zip).catch(() => null) : null]);
    ui.market = { query: d, results, stats, loading: false, error: '' };
  } catch (err) {
    ui.market = { query: d, results: null, stats: null, loading: false, error: err.message };
  }
}

export function addListing(id) {
  const l = [...(ui.mapArea?.results || []), ...(ui.market?.results || [])].find(x => String(x.id) === String(id));
  if (!l) return null;
  const defaults = { ...DEFAULTS, ...state.settings.defaults };
  const price = l.price || 0;
  const p = { id: uid('p'), address: l.address, city: `${l.city}, ${l.st}`, zip: l.zip || '', neighborhood: '', type: l.type || 'Single family', beds: l.beds || 0, baths: l.baths || 0, sqft: l.sqft || 0, year: l.year || '', lot: 0,
    strategy: 'Rental', stage: 'New lead', saved: true, contact: '', photo: 1 + (state.properties.length % 3), photoData: '', source: `${l.source === 'rentcast' ? 'RentCast listing' : 'Demo listing'}${l.mls ? ' · MLS ' + l.mls : ''}`, note: l.agent ? `Listed by ${l.agent}${l.office ? ', ' + l.office : ''}.` : '', custom: true,
    created: new Date().toISOString(), updated: new Date().toISOString(), owner: '', team: '', comps: [], actuals: null, units: [], rehabItems: [], ledger: [], data: null,
    lat: Number.isFinite(l.lat) ? l.lat : null, lng: Number.isFinite(l.lng) ? l.lng : null,
    assumptions: withDefaults({ ...defaults, price, arv: price, rent: Math.round(price * 0.008 / 25) * 25, rehab: 0, closing: Math.round(price * 0.03), taxes: Math.round(price * 0.012), insurance: Math.max(900, Math.round(price * 0.005)) }) };
  state.properties.unshift(p);
  log(`Added ${p.address} from market search`); persist();
  toast(`${p.address} added to Properties.`);
  return p;
}
