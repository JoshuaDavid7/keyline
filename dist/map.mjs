// Property map and research links.
// Map: Leaflet (loaded on demand from cdnjs) with OpenStreetMap tiles.
// Geocoding: OpenStreetMap Nominatim, only when the person taps "Locate on map" (sends that address to OSM).
import { state, ui, persist, findProperty } from './store.mjs';
import { E, ico, money, compact, toast, EMBEDDED } from './ui.mjs';
import { photoSrc, strategyName } from './lab.mjs';
import { dataPanel, neighborhoodPanel } from './propdata.mjs';

const LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/';
const STRAT_CLASS = { Rental: 's1', BRRRR: 's2', Flip: 's3', Wholesale: 's4' };
let leafletPromise = null;
let bigMap = null, miniMap = null;

/** Load Leaflet's script and stylesheet once. Resolves to window.L. */
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;
  leafletPromise = new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = `${LEAFLET}leaflet.min.css`;
    document.head.append(css);
    const js = document.createElement('script');
    js.src = `${LEAFLET}leaflet.min.js`;
    js.onload = () => resolve(window.L);
    js.onerror = () => { leafletPromise = null; reject(new Error('The map could not load. Check your connection.')); };
    document.head.append(js);
  });
  return leafletPromise;
}

const isDark = () => document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
function tiles(L) {
  // OpenStreetMap's standard tiles: free with attribution, no key. Dark mode darkens them with a CSS filter.
  return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, className: isDark() ? 'osm-dark' : '',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
  });
}
const pin = (L, p, active = false) => L.divIcon({ className: `kl-pin ${STRAT_CLASS[p.strategy] || 's1'} ${active ? 'active' : ''}`, html: '<span></span>', iconSize: [28, 36], iconAnchor: [14, 34], popupAnchor: [0, -30] });
const located = () => state.properties.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng));

function popupHtml(p, headline) {
  const h = headline(p);
  return `<div class="kl-pop"><img src="${photoSrc(p)}" alt=""><div class="kl-pop-body"><span class="kl-pop-tag">${E(strategyName(p.strategy))} · ${E(p.stage)}</span><b>${E(p.address)}</b><small>${E(p.city)}</small>
  <div class="kl-pop-nums"><span><small>Price</small><b>${money(p.assumptions.price)}</b></span><span><small>${E(h.primaryLabel.replace('Est. ', ''))}</small><b>${money(h.primary)}</b></span></div>
  <button class="button primary small" data-action="deal" data-id="${p.id}">Open analysis</button></div></div>`;
}

// ---------------------------------------------------------------- Map screen
export function mapView(headline) {
  if (EMBEDDED) return `<div class="page-heading"><div><h1>Map</h1><p class="keep">The map needs map tiles from OpenStreetMap, which this shared view blocks. Open Keyline at its public link to use the map.</p></div></div>`;
  const f = ui.mapFilter || 'All';
  const list = state.properties.filter(p => f === 'All' || p.strategy === f);
  const missing = list.filter(p => !Number.isFinite(p.lat));
  return `<div class="page-heading"><div><h1>Map</h1><p class="keep">${located().length} of ${state.properties.length} properties on the map. Tap a pin for the numbers.</p></div></div>
  <div class="toolbar"><div class="filters">${['All', 'Rental', 'BRRRR', 'Flip', 'Wholesale'].map(s => `<button class="filter ${f === s ? 'active' : ''}" data-action="map-filter" data-value="${s}">${s === 'All' ? 'All' : `<i class="key rect ${STRAT_CLASS[s]}"></i>${strategyName(s)}`}</button>`).join('')}</div></div>
  <div class="map-layout"><div class="map-canvas card" id="map-canvas" role="region" aria-label="Property map"><div class="map-loading">Loading map…</div></div>
  <div class="map-list">${list.map(p => { const h = headline(p); const has = Number.isFinite(p.lat);
    return `<div class="map-item" data-map-focus="${has ? p.id : ''}" tabindex="${has ? 0 : -1}"><img src="${photoSrc(p)}" alt=""><div class="map-item-main"><b>${E(p.address)}</b><small><i class="key rect ${STRAT_CLASS[p.strategy]}"></i>${E(strategyName(p.strategy))} · ${compact(p.assumptions.price)} · ${money(h.primary)}${['Rental', 'BRRRR'].includes(p.strategy) ? '/mo' : ''}</small></div>${has ? `<button class="icon-button" data-action="deal" data-id="${p.id}" aria-label="Open ${E(p.address)}">${ico('arrow')}</button>` : `<button class="button small" data-action="locate" data-id="${p.id}">${ico('target')}Locate</button>`}</div>`; }).join('') || '<p class="empty-cell">No properties for this filter.</p>'}</div></div>
  ${missing.length ? `<p class="footnote">"Locate" looks up the address with OpenStreetMap's free search (only that address is sent). You can also drag a pin to fine-tune its position.</p>` : '<p class="footnote">Map data © OpenStreetMap contributors. Drag a pin to fine-tune a location.</p>'}`;
}

export async function showMap(headline) {
  const el = document.getElementById('map-canvas');
  if (!el) return;
  try {
    const L = await loadLeaflet();
    if (!document.body.contains(el)) return;
    bigMap?.remove();
    el.querySelector('.map-loading')?.remove();
    bigMap = L.map(el, { zoomControl: true, scrollWheelZoom: true, tap: true });
    tiles(L).addTo(bigMap);
    const f = ui.mapFilter || 'All';
    const pts = located().filter(p => f === 'All' || p.strategy === f);
    const markers = new Map();
    for (const p of pts) {
      const m = L.marker([p.lat, p.lng], { icon: pin(L, p), draggable: true, keyboard: true, title: p.address }).addTo(bigMap).bindPopup(popupHtml(p, headline), { maxWidth: 280, minWidth: 240 });
      m.on('dragend', () => { const ll = m.getLatLng(); p.lat = +ll.lat.toFixed(6); p.lng = +ll.lng.toFixed(6); persist(); toast(`Moved ${p.address}.`); });
      markers.set(p.id, m);
    }
    if (pts.length) bigMap.fitBounds(L.latLngBounds(pts.map(p => [p.lat, p.lng])).pad(0.25), { maxZoom: 13 });
    else bigMap.setView([39.8, -86.1], 6);
    document.querySelectorAll('[data-map-focus]').forEach(item => {
      const go = () => { const m = markers.get(item.dataset.mapFocus); if (!m) return; bigMap.flyTo(m.getLatLng(), 15, { duration: 0.6 }); m.openPopup(); document.getElementById('map-canvas').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
      item.addEventListener('click', e => { if (!e.target.closest('[data-action]')) go(); });
      item.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    });
    setTimeout(() => bigMap?.invalidateSize(), 50);
  } catch (err) {
    el.innerHTML = `<div class="map-loading">${E(err.message)}</div>`;
  }
}

// ---------------------------------------------------------------- Geocoding
export async function locate(pid) {
  const p = findProperty(pid);
  if (!p) return false;
  const q = `${p.address}, ${p.city}`;
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=us&q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Address search failed (${res.status}).`);
    const [hit] = await res.json();
    if (!hit) { toast(`Couldn't find "${p.address}". Check the address and city.`); return false; }
    p.lat = +(+hit.lat).toFixed(6); p.lng = +(+hit.lon).toFixed(6);
    persist();
    toast(`Located ${p.address}.`);
    return true;
  } catch (err) {
    toast(err.message || 'Address search is unavailable right now.');
    return false;
  }
}

// ---------------------------------------------------------------- Research tab (deal analysis)
export function researchTab(p) {
  const full = `${p.address}, ${p.city}`;
  const q = encodeURIComponent(full);
  const slug = full.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const county = encodeURIComponent(`${p.city} county assessor property search ${p.address}`);
  const links = [
    ['Google Maps', 'Location, street view, nearby businesses', `https://www.google.com/maps/search/?api=1&query=${q}`, 'target'],
    ['Zillow', 'Listing history, Zestimate, nearby sales', `https://www.zillow.com/homes/${encodeURIComponent(full)}_rb/`, 'building'],
    ['Sold-price history', 'Search past sales and listings', `https://www.google.com/search?q=${encodeURIComponent(full + ' sold price history')}`, 'chart'],
    ['County records', 'Owner, assessed value, taxes, deed', `https://www.google.com/search?q=${county}`, 'book'],
    ['Flood zone (FEMA)', 'Official flood map for this address', `https://msc.fema.gov/portal/search?AddressQuery=${q}`, 'shield'],
    ['Schools', 'Nearby school ratings (GreatSchools)', `https://www.greatschools.org/search/search.page?q=${q}`, 'people'],
    ['Walk Score', 'Walkability, transit, bike scores', `https://www.walkscore.com/score/${slug}`, 'pipeline'],
    ['Neighborhood data', 'Income, home values, rents (Census Reporter)', `https://censusreporter.org/search/?q=${encodeURIComponent(p.city)}`, 'grid'],
  ];
  const has = Number.isFinite(p.lat);
  return `${dataPanel(p)}<div class="card" style="margin-top:14px"><div class="section-heading"><div><h2>Location</h2><p class="micro muted">${has ? `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)} · drag the pin to adjust` : 'Not on the map yet'}</p></div>${has ? '<button class="text-button" data-action="nav" data-view="map">Open full map</button>' : ''}</div>
  ${EMBEDDED ? '<p class="small muted">The map is available at Keyline’s public link.</p>' : has ? '<div class="mini-map" id="mini-map" aria-label="Property location"></div>' : `<div class="map-empty">${ico('target')}<div><b>Put this property on the map</b><small>Looks up “${E(full)}” with OpenStreetMap’s free address search. Only this address is sent.</small></div><button class="button primary" data-action="locate" data-id="${p.id}">Locate on map</button></div>`}</div>
  ${neighborhoodPanel(p)}
  <div class="card" style="margin-top:14px"><div class="section-heading"><div><h2>Research this property</h2><p class="micro muted">Opens trusted public sources in a new tab, searched for this address.</p></div></div>
  <div class="research-links">${links.map(([t, d, href, i]) => `<a class="research-link" href="${E(href)}" target="_blank" rel="noopener noreferrer"><span class="chip-icon t${(links.findIndex(l => l[0] === t) % 4) + 1}">${ico(i)}</span><span><b>${t}</b><small>${d}</small></span>${ico('arrow')}</a>`).join('')}</div>
  <p class="micro muted" style="margin-top:12px;line-height:1.7">These links open the sources directly; Keyline doesn't copy data from them.</p></div>`;
}

export async function showMiniMap(pid) {
  const el = document.getElementById('mini-map');
  const p = findProperty(pid);
  if (!el || !p || !Number.isFinite(p.lat)) return;
  try {
    const L = await loadLeaflet();
    if (!document.body.contains(el)) return;
    miniMap?.remove();
    miniMap = L.map(el, { zoomControl: true, scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: true }).setView([p.lat, p.lng], 15);
    tiles(L).addTo(miniMap);
    const m = L.marker([p.lat, p.lng], { icon: pin(L, p, true), draggable: true, title: p.address }).addTo(miniMap);
    m.on('dragend', () => { const ll = m.getLatLng(); p.lat = +ll.lat.toFixed(6); p.lng = +ll.lng.toFixed(6); persist(); toast('Location updated.'); });
    setTimeout(() => miniMap?.invalidateSize(), 50);
  } catch (err) {
    el.innerHTML = `<div class="map-loading">${E(err.message)}</div>`;
  }
}

// ---------------------------------------------------------------- Market search map
let marketMap = null;
export async function showMarketMap(items) {
  const el = document.getElementById('market-map');
  if (!el) return;
  const pts = (items || []).filter(l => Number.isFinite(l.lat) && Number.isFinite(l.lng));
  if (!pts.length) { el.remove(); return; }
  try {
    const L = await loadLeaflet();
    if (!document.body.contains(el)) return;
    marketMap?.remove();
    el.querySelector('.map-loading')?.remove();
    marketMap = L.map(el, { scrollWheelZoom: false });
    tiles(L).addTo(marketMap);
    for (const l of pts) {
      L.marker([l.lat, l.lng], { icon: L.divIcon({ className: 'kl-pin s2', html: '<span></span>', iconSize: [28, 36], iconAnchor: [14, 34], popupAnchor: [0, -30] }), title: l.address }).addTo(marketMap)
        .bindPopup(`<div class="kl-pop-body"><b>${E(money(l.price))}</b><small>${E(l.address)}</small><small>${l.beds ?? '—'} bd · ${l.baths ?? '—'} ba · ${l.sqft ? l.sqft.toLocaleString() : '—'} sqft</small><button class="button primary small" data-action="add-listing" data-id="${E(l.id)}">Add to Properties</button></div>`, { maxWidth: 240 });
    }
    marketMap.fitBounds(L.latLngBounds(pts.map(l => [l.lat, l.lng])).pad(0.15), { maxZoom: 14 });
    setTimeout(() => marketMap?.invalidateSize(), 50);
  } catch (err) { el.innerHTML = `<div class="map-loading">${E(err.message)}</div>`; }
}
