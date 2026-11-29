// Real property data.
// Paid layer (RentCast via the person's own private proxy server): property records, owner, taxes, sale history,
//   value and rent estimates with comparables, sale listings and ZIP market statistics.
//   Without a server configured, Keyline shows clearly labeled demo data so every screen still works.
// Free layer (no key): FCC area lookup → Census Reporter (ACS 5-year) neighborhood stats, FEMA flood zone.
import { state } from './store.mjs';

const CACHE_KEY = 'keyline:datacache2';
const DAY = 864e5;
const CACHE_MAX_BYTES = 600000; // the workspace shares browser storage, so keep cached answers small
try { localStorage.removeItem('keyline:datacache'); } catch { /* storage blocked */ }

// ---------------------------------------------------------------- helpers
export const isLive = () => !!state.settings.dataServer;
export const sourceLabel = src => (src === 'rentcast' ? 'RentCast' : 'Demo data');
const TYPE_MAP = { 'Single family': 'Single Family', Duplex: 'Multi-Family', Triplex: 'Multi-Family', Fourplex: 'Multi-Family', 'Multifamily (5+)': 'Apartment', Condo: 'Condo', Townhouse: 'Townhouse', Land: 'Land', Commercial: 'Apartment' };
const TYPE_BACK = { 'Single Family': 'Single family', 'Multi-Family': 'Duplex', Apartment: 'Multifamily (5+)', Condo: 'Condo', Townhouse: 'Townhouse', Manufactured: 'Single family', Land: 'Land' };
export const fullAddress = p => [p.address, p.city, p.zip].filter(Boolean).join(', ').replace(/, (\d{5})$/, ' $1');
const latestByYear = obj => Object.values(obj || {}).sort((a, b) => (b.year || 0) - (a.year || 0))[0] || null;

function cacheGet(key) {
  try { const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); const hit = all[key]; return hit && Date.now() - hit.at < DAY ? hit.data : null; } catch { return null; }
}
function cacheSet(key, data) {
  try {
    const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
    all[key] = { at: Date.now(), data };
    const keys = Object.keys(all).sort((a, b) => all[b].at - all[a].at);
    for (const k of keys.slice(40)) delete all[k];
    let text = JSON.stringify(all);
    for (const k of keys.slice(0, 40).reverse()) { if (text.length <= CACHE_MAX_BYTES || k === key) break; delete all[k]; text = JSON.stringify(all); }
    if (text.length <= CACHE_MAX_BYTES) localStorage.setItem(CACHE_KEY, text);
  } catch { /* storage full or blocked: skip caching */ }
}

/** Call the person's proxy server (which adds the RentCast key server-side). `shape` trims the answer to what Keyline uses before caching it. */
async function rentcast(path, params, shape = x => x) {
  const base = state.settings.dataServer.replace(/\/+$/, '');
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
  const url = `${base}/v1/${path}?${qs}`;
  const cached = cacheGet(url);
  if (cached) return cached;
  let res;
  try { res = await fetch(url, { headers: { Accept: 'application/json' } }); }
  catch { throw new Error('Could not reach your property data server. Check the address in Settings.'); }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 429) throw new Error('Monthly property-data limit reached. Raise it on your server or upgrade your RentCast plan.');
    if (res.status === 401 || res.status === 403) throw new Error('Your property data server rejected the request. Check its RentCast key and allowed sites.');
    if (res.status === 404) throw new Error('No property data found for that address.');
    throw new Error(body?.message || `Property data request failed (${res.status}).`);
  }
  const data = shape(body);
  cacheSet(url, data);
  return data;
}

// ---------------------------------------------------------------- demo generator (deterministic per address)
function seeded(text) {
  let h = 2166136261;
  for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
}
const PPSF = { Indianapolis: 158, Columbus: 182, Cincinnati: 166, Westerville: 205, Carmel: 235, Fishers: 215, Dublin: 240 };
const STREETS = ['Maple', 'Oak', 'Cedar', 'Elm', 'Birch', 'Willow', 'Ash', 'Hickory', 'Linden', 'Walnut', 'Chestnut', 'Spruce', 'Juniper', 'Laurel', 'Sycamore', 'Magnolia'];
const SUFFIX = ['St', 'Ave', 'Dr', 'Ln', 'Ct', 'Rd', 'Way', 'Pl'];
const FIRST = ['James', 'Maria', 'Robert', 'Linda', 'Michael', 'Patricia', 'David', 'Jennifer', 'William', 'Elizabeth'];
const LAST = ['Johnson', 'Williams', 'Brown', 'Garcia', 'Miller', 'Davis', 'Martinez', 'Wilson', 'Anderson', 'Thomas'];
const cityOf = s => (s || '').split(',')[0].trim();
const stateOf = s => ((s || '').split(',')[1] || '').trim().slice(0, 2).toUpperCase();
const daysAgo = n => new Date(Date.now() - n * DAY).toISOString().slice(0, 10);

function demoSubject(p) {
  const r = seeded(fullAddress(p));
  const sqft = p.sqft || Math.round(1100 + r() * 1400);
  const ppsf = (PPSF[cityOf(p.city)] || 190) * (0.88 + r() * 0.24);
  const value = Math.round(sqft * ppsf / 1000) * 1000;
  return { r, sqft, ppsf, value };
}
function demoComps(p, base, kind) {
  const { r, sqft } = demoSubject(p);
  return Array.from({ length: 6 }, (_, i) => {
    const cs = Math.round(sqft * (0.85 + r() * 0.3));
    const price = kind === 'rent' ? Math.round(base * (cs / sqft) * (0.92 + r() * 0.16) / 5) * 5 : Math.round(base * (cs / sqft) * (0.93 + r() * 0.14) / 500) * 500;
    return { address: `${100 + Math.floor(r() * 4800)} ${STREETS[Math.floor(r() * STREETS.length)]} ${SUFFIX[Math.floor(r() * SUFFIX.length)]}`, price, sqft: cs, beds: Math.max(1, (p.beds || 3) + Math.round(r() * 2 - 1)), baths: Math.max(1, (p.baths || 2) + Math.round(r() * 2 - 1) * 0.5), distance: +(0.1 + r() * 1.4).toFixed(2), date: daysAgo(10 + Math.floor(r() * 170)), dom: 5 + Math.floor(r() * 60), correlation: +(0.98 - i * 0.03).toFixed(2), status: kind === 'rent' ? 'Leased' : 'Sold' };
  });
}
function demoRecord(p) {
  const { r, sqft, value } = demoSubject(p);
  const year = p.year || 1940 + Math.floor(r() * 75);
  const saleYears = 3 + Math.floor(r() * 12);
  const lastSalePrice = Math.round(value / Math.pow(1.045, saleYears) / 1000) * 1000;
  const owner = `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`;
  return {
    beds: p.beds || 2 + Math.floor(r() * 3), baths: p.baths || 1 + Math.floor(r() * 3) * 0.5 + 0.5, sqft, year, lot: Math.round(4000 + r() * 8000), type: p.type || 'Single family',
    owners: [owner], ownerType: 'Individual', ownerOccupied: r() > 0.45, mailing: r() > 0.5 ? fullAddress(p) : `${200 + Math.floor(r() * 800)} ${STREETS[Math.floor(r() * STREETS.length)]} Blvd, ${p.city}`,
    assessed: Math.round(value * 0.82 / 100) * 100, taxes: Math.round(value * 0.0115), taxYear: new Date().getFullYear() - 1,
    lastSaleDate: daysAgo(saleYears * 365 + Math.floor(r() * 200)), lastSalePrice, zip: p.zip || '', county: '',
    history: [{ date: daysAgo(saleYears * 365), event: 'Sale', price: lastSalePrice }, { date: daysAgo((saleYears + 6) * 365), event: 'Sale', price: Math.round(lastSalePrice / 1.3 / 1000) * 1000 }],
    features: { garage: r() > 0.4, pool: r() > 0.9, cooling: 'Central', heating: 'Forced air', roofType: 'Asphalt', floorCount: 1 + Math.floor(r() * 2) },
  };
}

// ---------------------------------------------------------------- property-level data (3 requests when live)
const normComps = arr => (arr || []).slice(0, 10).map(c => ({ address: c.formattedAddress || c.addressLine1 || '', price: c.price || 0, sqft: c.squareFootage || 0, beds: c.bedrooms ?? null, baths: c.bathrooms ?? null, distance: c.distance != null ? +(+c.distance).toFixed(2) : null, date: (c.removedDate || c.listedDate || c.lastSeenDate || '').slice(0, 10), dom: c.daysOnMarket ?? null, correlation: c.correlation ?? null, status: c.status || '' }));

/** Property facts + value estimate + rent estimate for one property. */
export async function fetchPropertyData(p) {
  if (!isLive()) {
    const { value } = demoSubject(p);
    const rent = Math.round(value * (0.0078 + seeded(p.address + 'r')() * 0.0015) / 5) * 5;
    return { source: 'demo', fetchedAt: new Date().toISOString(), record: demoRecord(p), value: { price: value, low: Math.round(value * 0.92), high: Math.round(value * 1.08), comps: demoComps(p, value, 'value') }, rent: { rent, low: Math.round(rent * 0.9), high: Math.round(rent * 1.1), comps: demoComps(p, rent, 'rent') } };
  }
  const address = fullAddress(p);
  const params = { address, propertyType: TYPE_MAP[p.type], bedrooms: p.beds || '', bathrooms: p.baths || '', squareFootage: p.sqft || '', compCount: 10 };
  const record = recs => {
    const rec = Array.isArray(recs) ? recs[0] : null;
    if (!rec) return null;
    const tax = latestByYear(rec.propertyTaxes), assess = latestByYear(rec.taxAssessments);
    return {
      beds: rec.bedrooms ?? null, baths: rec.bathrooms ?? null, sqft: rec.squareFootage ?? null, year: rec.yearBuilt ?? null, lot: rec.lotSize ?? null, type: TYPE_BACK[rec.propertyType] || p.type,
      owners: rec.owner?.names || [], ownerType: rec.owner?.type || '', ownerOccupied: rec.ownerOccupied ?? null, mailing: rec.owner?.mailingAddress?.formattedAddress || '',
      assessed: assess?.value ?? null, taxes: tax?.total ?? null, taxYear: tax?.year ?? null, lastSaleDate: (rec.lastSaleDate || '').slice(0, 10), lastSalePrice: rec.lastSalePrice ?? null,
      zip: rec.zipCode || '', county: rec.county || '', lat: rec.latitude ?? null, lng: rec.longitude ?? null,
      history: Object.values(rec.history || {}).map(h => ({ date: (h.date || '').slice(0, 10), event: h.event || '', price: h.price ?? null })).sort((a, b) => b.date.localeCompare(a.date)),
      features: rec.features || {},
    };
  };
  const [rec, value, rent] = await Promise.all([
    rentcast('properties', { address, limit: 1 }, record).catch(() => null),
    rentcast('avm/value', params, v => ({ price: v.price, low: v.priceRangeLow, high: v.priceRangeHigh, comps: normComps(v.comparables) })),
    rentcast('avm/rent/long-term', params, v => ({ rent: v.rent, low: v.rentRangeLow, high: v.rentRangeHigh, comps: normComps(v.comparables) })).catch(() => null),
  ]);
  return { source: 'rentcast', fetchedAt: new Date().toISOString(), record: rec, value, rent };
}

// ---------------------------------------------------------------- market search
/** Active sale listings for a ZIP, "City, ST", or a circle (lat, lng, radius in miles). */
export async function searchListings({ zip = '', city = '', st = '', lat = null, lng = null, radius = 0, minPrice = '', maxPrice = '', beds = '', type = '', limit = 48 }) {
  const area = Number.isFinite(lat) && Number.isFinite(lng) && radius > 0;
  if (!isLive()) {
    const r = seeded(area ? `area${lat.toFixed(3)}${lng.toFixed(3)}` : `${zip}${city}${st}${minPrice}${maxPrice}${beds}${type}`);
    const [cLat, cLng, dLat, dLng] = area ? [lat, lng, radius / 69 * 1.2, radius / (69 * Math.cos(lat * Math.PI / 180)) * 1.2] : [39.77, -86.16, 0.12, 0.15];
    const ppsf = PPSF[city] || 175;
    return Array.from({ length: area ? 24 : 14 }, (_, i) => {
      const sqft = Math.round(1000 + r() * 1800), bd = beds ? +beds + Math.floor(r() * 2) : 2 + Math.floor(r() * 3);
      let price = Math.round(sqft * ppsf * (0.75 + r() * 0.5) / 1000) * 1000;
      if (minPrice) price = Math.max(price, +minPrice); if (maxPrice) price = Math.min(price, +maxPrice);
      return { id: `${area ? 'area-' : ''}demo-${i}`, address: `${100 + Math.floor(r() * 4800)} ${STREETS[Math.floor(r() * STREETS.length)]} ${SUFFIX[Math.floor(r() * SUFFIX.length)]}`, city: city || (area ? 'Demo area' : 'Indianapolis'), st: st || (area ? '' : 'IN'), zip: zip || '', price, beds: bd, baths: Math.max(1, bd - 1 + (r() > 0.5 ? 0.5 : 0)), sqft, year: 1930 + Math.floor(r() * 90), type: type || (r() > 0.8 ? 'Duplex' : 'Single family'), dom: Math.floor(r() * 90), listed: daysAgo(Math.floor(r() * 90)), mls: `D${100000 + Math.floor(r() * 899999)}`, agent: `${FIRST[Math.floor(r() * 10)]} ${LAST[Math.floor(r() * 10)]}`, office: 'Demo Realty', lat: cLat + (r() - 0.5) * dLat, lng: cLng + (r() - 0.5) * dLng, source: 'demo' };
    });
  }
  // RentCast doesn't sort by list date and charges per request, not per result: fetch up to 500 in one request, show the newest.
  const toListing = l => ({ id: l.id, address: l.addressLine1 || l.formattedAddress, city: l.city, st: l.state, zip: l.zipCode, price: l.price, beds: l.bedrooms, baths: l.bathrooms, sqft: l.squareFootage, year: l.yearBuilt, type: TYPE_BACK[l.propertyType] || 'Single family', dom: l.daysOnMarket, listed: (l.listedDate || '').slice(0, 10), mls: l.mlsNumber || '', agent: l.listingAgent?.name || '', office: l.listingOffice?.name || '', lat: l.latitude, lng: l.longitude, source: 'rentcast' });
  // Rounded so nearby searches reuse the server's 24-hour cache.
  const where = area ? { latitude: lat.toFixed(3), longitude: lng.toFixed(3), radius: radius.toFixed(1) } : { zipCode: zip, city: zip ? '' : city, state: zip ? '' : st };
  return rentcast('listings/sale', { ...where, status: 'Active', price: minPrice || maxPrice ? `${minPrice || 0}:${maxPrice || 99999999}` : '', bedrooms: beds ? `${beds}:20` : '', propertyType: TYPE_MAP[type] || '', limit: 500 },
    res => (Array.isArray(res) ? res : []).map(toListing).sort((x, y) => (y.listed || '').localeCompare(x.listed || '') || (x.dom ?? 1e9) - (y.dom ?? 1e9)).slice(0, limit));
}

/** ZIP-level sale and rental statistics with a 12-month history. */
export async function marketStats(zip) {
  if (!/^\d{5}$/.test(zip)) return null;
  if (!isLive()) {
    const r = seeded(`market${zip}`);
    const base = 210000 + r() * 160000, rentBase = base * 0.0074;
    const months = Array.from({ length: 12 }, (_, i) => { const d = new Date(); d.setMonth(d.getMonth() - (11 - i)); return d.toISOString().slice(0, 7); });
    const trend = 1 + (r() * 0.08 - 0.01);
    return { source: 'demo', zip,
      sale: { median: Math.round(base * trend / 1000) * 1000, ppsf: Math.round(base / 1550), dom: Math.round(18 + r() * 40), listings: Math.round(40 + r() * 160), newListings: Math.round(10 + r() * 50), history: months.map((m, i) => ({ month: m, median: Math.round(base * (1 + (trend - 1) * i / 11) * (0.98 + r() * 0.04) / 1000) * 1000 })) },
      rental: { median: Math.round(rentBase / 5) * 5, dom: Math.round(14 + r() * 25), listings: Math.round(30 + r() * 120), history: months.map((m, i) => ({ month: m, median: Math.round(rentBase * (1 + 0.03 * i / 11) * (0.98 + r() * 0.04) / 5) * 5 })) } };
  }
  const hist = (h, key) => Object.entries(h || {}).sort(([a], [b]) => a.localeCompare(b)).map(([month, v]) => ({ month, median: v[key] ?? null })).filter(x => x.median != null);
  return rentcast('markets', { zipCode: zip, dataType: 'All', historyRange: 12 }, res => {
    const s = res?.saleData, rt = res?.rentalData;
    return { source: 'rentcast', zip,
      sale: s ? { median: s.medianPrice, ppsf: s.medianPricePerSquareFoot, dom: s.medianDaysOnMarket ?? s.averageDaysOnMarket, listings: s.totalListings, newListings: s.newListings, history: hist(s.history, 'medianPrice') } : null,
      rental: rt ? { median: rt.medianRent, dom: rt.medianDaysOnMarket ?? rt.averageDaysOnMarket, listings: rt.totalListings, history: hist(rt.history, 'medianRent') } : null };
  });
}

// ---------------------------------------------------------------- free public data (no key)
const ACS = { B19013001: 'income', B25077001: 'homeValue', B25064001: 'rent', B01003001: 'population', B01002001: 'age', B25003001: 'units', B25003002: 'owner', B25003003: 'renter', B25002002: 'occupied', B25002003: 'vacant' };

/** Census tract, county and state statistics for a location (FCC area lookup + Census Reporter ACS). */
export async function neighborhood(lat, lng) {
  const key = `nbhd:${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = cacheGet(key);
  if (cached) return cached;
  const fcc = await fetch(`https://geo.fcc.gov/api/census/block/find?latitude=${lat}&longitude=${lng}&censusYear=2020&format=json`).then(r => r.json());
  const block = fcc?.Block?.FIPS;
  if (!block) throw new Error('No census area found for this location.');
  const tract = `14000US${block.slice(0, 11)}`, county = `05000US${block.slice(0, 5)}`, stateGeo = `04000US${block.slice(0, 2)}`;
  const res = await fetch(`https://api.censusreporter.org/1.0/data/show/latest?table_ids=B19013,B25077,B25064,B01003,B01002,B25003,B25002&geo_ids=${tract},${county},${stateGeo}`).then(r => r.json());
  const pick = geo => {
    const d = res.data?.[geo]; if (!d) return null;
    const out = { name: res.geography?.[geo]?.name || '' };
    for (const tbl of Object.values(d)) for (const [code, v] of Object.entries(tbl.estimate || {})) if (ACS[code]) out[ACS[code]] = v;
    out.ownerPct = out.units ? out.owner / out.units * 100 : null;
    out.vacancyPct = out.occupied != null && out.vacant != null ? out.vacant / (out.occupied + out.vacant) * 100 : null;
    return out;
  };
  const data = { release: res.release?.name || 'ACS 5-year', tract: pick(tract), county: pick(county), state: pick(stateGeo), countyName: fcc.County?.name || '' };
  cacheSet(key, data);
  return data;
}

const ZONES = {
  A: 'High-risk flood area (1% annual chance). Flood insurance is usually required with a federally backed mortgage.',
  AE: 'High-risk flood area with base flood elevations set. Flood insurance is usually required with a federally backed mortgage.',
  AH: 'High-risk shallow flooding (ponding). Flood insurance is usually required.',
  AO: 'High-risk shallow flooding (sheet flow). Flood insurance is usually required.',
  VE: 'High-risk coastal flood area with wave action. Flood insurance is usually required.',
  X: 'Moderate-to-low risk area. Flood insurance is optional but available.',
  D: 'Undetermined risk: no analysis has been done for this area.',
};
/** FEMA National Flood Hazard Layer zone at a point. */
export async function floodZone(lat, lng) {
  const key = `flood:${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = cacheGet(key);
  if (cached) return cached;
  const url = `https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer/28/query?geometry=${lng},${lat}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=FLD_ZONE,ZONE_SUBTY,SFHA_TF&returnGeometry=false&f=json`;
  const res = await fetch(url).then(r => r.json());
  const f = res?.features?.[0]?.attributes;
  const zone = f?.FLD_ZONE || '';
  const data = zone ? { zone, subtype: f.ZONE_SUBTY || '', highRisk: f.SFHA_TF === 'T', meaning: ZONES[zone] || ZONES[zone[0]] || 'See the FEMA map for details.' } : { zone: '', highRisk: false, meaning: 'No mapped flood zone was returned for this point. Check the FEMA map to confirm.' };
  cacheSet(key, data);
  return data;
}

/** Ping the configured server so Settings can confirm it works (uses no RentCast request). */
export async function testServer(url) {
  const base = url.replace(/\/+$/, '');
  const res = await fetch(`${base}/health`).catch(() => null);
  if (!res) throw new Error('No response. Check the address.');
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body.message || `Server answered ${res.status}.`);
  return body;
}
