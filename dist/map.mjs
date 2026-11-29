// Property map and research links.
// Map: MapLibre GL (loaded on demand from cdnjs) with OpenFreeMap vector tiles (free, no key; OpenStreetMap data).
// Properties show as price tags colored by strategy. Light and dark map styles follow the app theme.
// Homes for sale: "Show homes for sale here" searches the circle around the map view (one property-data request).
// Geocoding: OpenStreetMap Nominatim, only when the person taps "Locate on map" or uses "Go to" (sends that text to OSM).
import { state, ui, persist, findProperty } from './store.mjs';
import { E, ico, money, compact, toast, EMBEDDED, isMobile } from './ui.mjs';
import { photoSrc, strategyName } from './lab.mjs';
import { dataPanel, neighborhoodPanel } from './propdata.mjs';
import { searchListings, isLive } from './realdata.mjs';

const LIB = 'https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/5.6.0/';
const STRAT_CLASS = { Rental: 's1', BRRRR: 's2', Flip: 's3', Wholesale: 's4' };
let libPromise = null;
let bigMap = null, miniMap = null, marketMap = null;

/** Load MapLibre's script and stylesheet once. Resolves to window.maplibregl. */
function loadLib() {
  if (window.maplibregl) return Promise.resolve(window.maplibregl);
  if (libPromise) return libPromise;
  libPromise = new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = `${LIB}maplibre-gl.min.css`;
    document.head.append(css);
    const js = document.createElement('script');
    js.src = `${LIB}maplibre-gl.min.js`;
    js.onload = () => resolve(window.maplibregl);
    js.onerror = () => { libPromise = null; reject(new Error('The map could not load. Check your connection.')); };
    document.head.append(js);
  });
  return libPromise;
}

const isDark = () => document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
const styleUrl = () => `https://tiles.openfreemap.org/styles/${isDark() ? 'dark' : 'positron'}`;
const located = () => state.properties.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng));
const short = n => (n >= 1e6 ? `$${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : `$${Math.round(n / 1e3)}K`);
const AREA_MAX_MILES = 15, AREA_LIMIT = 150;
/** Great-circle distance in miles. */
export function milesBetween(a, b) {
  const R = 3958.8, rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** Center of the map and the distance (miles) from it to the view's corner. */
function viewArea(map) {
  const c = map.getCenter(), b = map.getBounds();
  return { lat: c.lat, lng: c.lng, radius: milesBetween({ lat: c.lat, lng: c.lng }, { lat: b.getNorth(), lng: b.getEast() }) };
}
/** Zoom in around the center until the view is small enough for a homes-for-sale search. */
function zoomToSearchable(map) {
  const r = viewArea(map).radius, target = AREA_MAX_MILES * 0.8;
  if (r > target) map.easeTo({ zoom: Math.min(map.getMaxZoom(), map.getZoom() + Math.log2(r / target)), duration: 600 });
}
/** Popup for a home for sale (market search and map). */
function listingPopup(l) {
  const dom = Number.isFinite(l.dom) ? ` · ${l.dom} day${l.dom === 1 ? '' : 's'} on market` : '';
  const by = [l.agent, l.office].filter(Boolean).join(', ');
  return `<div class="kl-pop"><div class="kl-pop-body"><span class="kl-pop-tag">For sale${dom}</span><b>${E(money(l.price))}</b><small>${E(l.address)}${l.city ? `, ${E(l.city)}` : ''}</small><small>${l.beds ?? '—'} bd · ${l.baths ?? '—'} ba · ${l.sqft ? l.sqft.toLocaleString() : '—'} sqft${l.type ? ` · ${E(l.type)}` : ''}</small>${by ? `<small>Listed by ${E(by)}</small>` : ''}
  <button class="button primary small" style="margin-top:8px" data-action="add-listing" data-id="${E(l.id)}">Add to Properties</button></div></div>`;
}

/** A new map in `el`, with zoom buttons and compact attribution. */
function makeMap(gl, el, opts = {}) {
  el.querySelector('.map-loading')?.remove();
  const map = new gl.Map({ container: el, style: styleUrl(), center: [-86.1, 39.8], zoom: 6, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, ...opts });
  map.touchZoomRotate.disableRotation();
  map.addControl(new gl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new gl.AttributionControl({ compact: true }), 'bottom-right');
  collapseAttribution(map);
  map.on('error', e => { if (/style|Failed to fetch/i.test(e?.error?.message || '')) el.insertAdjacentHTML('beforeend', '<div class="map-loading">Map tiles are unavailable right now.</div>'); });
  return map;
}

/** Price tag marker element. */
function tag(text, cls, label) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `kl-tag ${cls}`;
  b.setAttribute('aria-label', label);
  b.innerHTML = `<b>${E(text)}</b>`;
  return b;
}

function popupHtml(p, headline) {
  const h = headline(p);
  return `<div class="kl-pop"><img src="${photoSrc(p)}" alt=""><div class="kl-pop-body"><span class="kl-pop-tag"><i class="key rect ${STRAT_CLASS[p.strategy] || 's1'}"></i>${E(strategyName(p.strategy))} · ${E(p.stage)}</span><b>${E(p.address)}</b><small>${E(p.city)}</small>
  <div class="kl-pop-nums"><span><small>Price</small><b>${money(p.assumptions.price)}</b></span><span><small>${E(h.primaryLabel.replace('Est. ', ''))}</small><b>${money(h.primary)}</b></span></div>
  <button class="button primary small" data-action="deal" data-id="${p.id}">Open analysis</button></div></div>`;
}

/**
 * Group markers whose tags would overlap on screen into a count bubble (tap to zoom in); show single price tags otherwise.
 * items: [{ marker, lngLat }]. Re-runs after every zoom or pan.
 */
function clusterize(gl, map, items, radius = 46, cls = '') {
  let bubbles = [];
  const run = () => {
    bubbles.forEach(m => m.remove()); bubbles = [];
    const pts = items.map(it => ({ it, px: map.project(it.lngLat) }));
    const used = new Set();
    for (let i = 0; i < pts.length; i++) {
      if (used.has(i)) continue;
      const group = [pts[i]]; used.add(i);
      for (let j = i + 1; j < pts.length; j++) if (!used.has(j) && Math.hypot(pts[j].px.x - pts[i].px.x, pts[j].px.y - pts[i].px.y) < radius) { group.push(pts[j]); used.add(j); }
      const single = group.length === 1 || map.getZoom() >= map.getMaxZoom() - 0.5;
      group.forEach(g => { g.it.marker.getElement().style.display = single ? '' : 'none'; });
      if (single) continue;
      const lng = group.reduce((n, g) => n + g.it.lngLat[0], 0) / group.length, lat = group.reduce((n, g) => n + g.it.lngLat[1], 0) / group.length;
      const el = document.createElement('button');
      el.type = 'button'; el.className = `kl-cluster ${cls}`; el.textContent = group.length;
      el.setAttribute('aria-label', `${group.length} ${cls === 'listing' ? 'homes for sale' : 'properties'} here. Zoom in.`);
      el.addEventListener('click', e => { e.stopPropagation(); const bb = new gl.LngLatBounds(); group.forEach(g => bb.extend(g.it.lngLat)); map.fitBounds(bb, { padding: 90, maxZoom: Math.min(map.getMaxZoom(), map.getZoom() + 4), duration: 600 }); });
      bubbles.push(new gl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map));
    }
  };
  map.on('moveend', run);
  map.on('zoomend', run);
  run();
  return run;
}

/** Keep the credits collapsed behind the (i) button: MapLibre opens them by itself when their text first loads. */
function collapseAttribution(map) {
  const box = map.getContainer().querySelector('.maplibregl-ctrl-attrib');
  if (!box) return;
  let userOpened = false;
  box.querySelector('.maplibregl-ctrl-attrib-button')?.addEventListener('click', () => { userOpened = true; });
  // Only touch the class when it's set: any class write triggers the observer again.
  const close = () => { if (!userOpened && box.classList.contains('maplibregl-compact-show')) box.classList.remove('maplibregl-compact-show'); };
  new MutationObserver(close).observe(box, { attributes: true, attributeFilter: ['class'] });
  close();
}

function fit(gl, map, pts, maxZoom = 13, padding = 60) {
  if (!pts.length) return;
  if (pts.length === 1) { map.jumpTo({ center: [pts[0].lng, pts[0].lat], zoom: Math.min(maxZoom, 14) }); return; }
  const b = new gl.LngLatBounds();
  for (const p of pts) b.extend([p.lng, p.lat]);
  map.fitBounds(b, { padding: isMobile() ? 40 : padding, maxZoom, duration: 0 });
}

// ---------------------------------------------------------------- Map screen
export function mapView(headline) {
  if (EMBEDDED) return `<div class="page-heading"><div><h1>Map</h1><p class="keep">The map needs map tiles from OpenFreeMap, which this shared view blocks. Open Keyline at its public link to use the map.</p></div></div>`;
  const f = ui.mapFilter || 'All';
  const list = state.properties.filter(p => f === 'All' || p.strategy === f);
  const missing = list.filter(p => !Number.isFinite(p.lat));
  return `<div class="page-heading"><div><h1>Map</h1><p class="keep">${state.properties.length ? `${located().length} of ${state.properties.length} saved properties on the map. ` : ''}Zoom in anywhere and tap <b>Show homes for sale here</b> to see live listings${isLive() ? '' : ' (demo data until your property data server is connected)'}.</p></div></div>
  <div class="toolbar map-toolbar"><form class="map-goto" id="map-goto" role="search"><label class="inline-search">${ico('search')}<input name="place" placeholder="Go to a city, address or ZIP" aria-label="Go to a city, address or ZIP" maxlength="100" autocomplete="off" required></label></form><div class="filters">${['All', 'Rental', 'BRRRR', 'Flip', 'Wholesale'].map(s => `<button class="filter ${f === s ? 'active' : ''}" data-action="map-filter" data-value="${s}">${s === 'All' ? 'All' : `<i class="key rect ${STRAT_CLASS[s]}"></i>${strategyName(s)}`}</button>`).join('')}</div></div>
  <div class="map-layout"><div class="map-canvas card" id="map-canvas" role="region" aria-label="Property map"><div class="map-loading">Loading map…</div><button class="map-fit" type="button" id="map-fit" hidden>${ico('target')}Show all</button>
  <div class="map-area" id="map-area" hidden><button type="button" class="map-area-btn" id="map-area-btn">${ico('search')}<span>Show homes for sale here</span></button><button type="button" class="map-area-clear" id="map-area-clear" aria-label="Hide homes for sale" title="Hide homes for sale" hidden>${ico('close')}</button></div></div>
  <div class="map-list">${list.map(p => { const h = headline(p); const has = Number.isFinite(p.lat);
    return `<div class="map-item" data-map-focus="${has ? p.id : ''}" tabindex="${has ? 0 : -1}"><img src="${photoSrc(p)}" alt=""><div class="map-item-main"><b>${E(p.address)}</b><small><i class="key rect ${STRAT_CLASS[p.strategy]}"></i>${E(strategyName(p.strategy))} · ${compact(p.assumptions.price)} · ${money(h.primary)}${['Rental', 'BRRRR'].includes(p.strategy) ? '/mo' : ''}</small></div>${has ? `<button class="icon-button" data-action="deal" data-id="${p.id}" aria-label="Open ${E(p.address)}">${ico('arrow')}</button>` : `<button class="button small" data-action="locate" data-id="${p.id}">${ico('target')}Locate</button>`}</div>`; }).join('') || `<p class="empty-cell">${state.properties.length ? 'No properties for this filter.' : 'No saved properties yet. Homes you add from the map or Market show up here.'}</p>`}</div></div>
  <p class="footnote">${missing.length ? '"Locate" looks up the address with OpenStreetMap\'s free search (only that address is sent). ' : ''}Map data © OpenStreetMap contributors, tiles by OpenFreeMap. To fine-tune a location, drag the pin under Deal analysis → Map & research.</p>`;
}

export async function showMap(headline) {
  const el = document.getElementById('map-canvas');
  if (!el) return;
  try {
    const gl = await loadLib();
    if (!document.body.contains(el)) return;
    bigMap?.remove();
    const map = bigMap = makeMap(gl, el, { cooperativeGestures: false });
    const f = ui.mapFilter || 'All';
    const pts = located().filter(p => f === 'All' || p.strategy === f);
    const markers = new Map(), items = [];
    let active = null;
    const select = id => { if (active) active.getElement().classList.remove('on'); active = markers.get(id) || null; if (active) active.getElement().classList.add('on'); };
    for (const p of pts) {
      const h = headline(p);
      const node = tag(short(p.assumptions.price), STRAT_CLASS[p.strategy] || 's1', `${p.address}, ${money(p.assumptions.price)}`);
      const popup = new gl.Popup({ offset: 18, maxWidth: '280px', closeButton: true, focusAfterOpen: false, className: 'kl-popup' }).setHTML(popupHtml(p, headline));
      popup.on('open', () => select(p.id));
      popup.on('close', () => { if (active === markers.get(p.id)) select(null); });
      const m = new gl.Marker({ element: node, anchor: 'bottom' }).setLngLat([p.lng, p.lat]).setPopup(popup).addTo(map);
      node.title = `${p.address} · ${money(h.primary)}`;
      markers.set(p.id, m);
      items.push({ marker: m, lngLat: [p.lng, p.lat] });
    }
    const cam = ui.mapCamera || ui.mapArea?.camera;
    if (cam) map.jumpTo(cam); else fit(gl, map, pts);
    map.on('moveend', () => { if (bigMap === map) ui.mapCamera = { center: map.getCenter().toArray(), zoom: map.getZoom() }; });
    clusterize(gl, map, items);
    areaLayer(gl, map, el, headline);
    const fitBtn = el.querySelector('#map-fit');
    if (pts.length > 1) { fitBtn.hidden = false; fitBtn.onclick = () => { markers.forEach(m => m.getPopup().isOpen() && m.togglePopup()); const b = new gl.LngLatBounds(); pts.forEach(p => b.extend([p.lng, p.lat])); map.fitBounds(b, { padding: isMobile() ? 40 : 60, maxZoom: 13 }); }; }
    document.querySelectorAll('[data-map-focus]').forEach(item => {
      const go = () => { const m = markers.get(item.dataset.mapFocus); if (!m) return; markers.forEach(x => x !== m && x.getPopup().isOpen() && x.togglePopup()); map.flyTo({ center: m.getLngLat(), zoom: 15, duration: 700, offset: [0, 80] }); if (!m.getPopup().isOpen()) m.togglePopup(); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
      item.addEventListener('click', e => { if (!e.target.closest('[data-action]')) go(); });
      item.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    });
  } catch (err) {
    el.innerHTML = `<div class="map-loading">${E(err.message)}</div>`;
  }
}

/** Homes for sale around the map view: the pill button, the listing tags and their count bubbles. */
function areaLayer(gl, map, el, headline) {
  const box = el.querySelector('#map-area'), pill = el.querySelector('#map-area-btn'), clear = el.querySelector('#map-area-clear');
  if (!box) return;
  box.hidden = false;
  const listingItems = [];
  const runClusters = clusterize(gl, map, listingItems, 40, 'listing');
  let searching = false;
  const view = () => viewArea(map);
  const moved = () => { const a = ui.mapArea, v = view(); return !a || milesBetween(a, v) > a.radius * 0.3 || Math.abs(v.radius - a.radius) > a.radius * 0.4; };
  const update = () => {
    const v = view(), shown = ui.mapArea && !moved(), n = listingItems.length;
    let text;
    if (searching) text = 'Searching…';
    else if (shown) text = `${ui.mapArea.capped ? `Newest ${n}` : n} home${n === 1 ? '' : 's'} for sale${ui.mapArea.source === 'demo' ? ' (demo)' : ''}`;
    else if (v.radius > AREA_MAX_MILES) text = 'Zoom in to see homes for sale';
    else text = ui.mapArea ? 'Search this area' : 'Show homes for sale here';
    pill.querySelector('span').textContent = text;
    pill.disabled = searching || !!shown;
    pill.classList.toggle('done', !!shown && !searching);
    pill.classList.toggle('far', !searching && !shown && v.radius > AREA_MAX_MILES);
    clear.hidden = !ui.mapArea || searching;
  };
  const draw = () => {
    listingItems.splice(0).forEach(it => it.marker.remove());
    const saved = new Set(state.properties.map(p => (p.address || '').toLowerCase()));
    for (const l of ui.mapArea?.results || []) {
      if (!Number.isFinite(l.lat) || !Number.isFinite(l.lng) || saved.has((l.address || '').toLowerCase())) continue;
      const popup = new gl.Popup({ offset: 18, maxWidth: '260px', focusAfterOpen: false, className: 'kl-popup' }).setHTML(listingPopup(l));
      const marker = new gl.Marker({ element: tag(short(l.price), 'listing', `For sale: ${l.address}, ${money(l.price)}`), anchor: 'bottom' }).setLngLat([l.lng, l.lat]).setPopup(popup).addTo(map);
      listingItems.push({ marker, lngLat: [l.lng, l.lat] });
    }
    runClusters();
    update();
  };
  pill.onclick = async () => {
    const v = view();
    if (searching) return;
    if (v.radius > AREA_MAX_MILES) { zoomToSearchable(map); return; }
    searching = true; update();
    try {
      const results = await searchListings({ lat: v.lat, lng: v.lng, radius: Math.max(0.5, v.radius), limit: AREA_LIMIT });
      const source = results[0]?.source || (isLive() ? 'rentcast' : 'demo');
      ui.mapArea = { results, source, lat: v.lat, lng: v.lng, radius: v.radius, capped: results.length >= AREA_LIMIT, camera: { center: map.getCenter().toArray(), zoom: map.getZoom() } };
      if (!results.length) toast('No homes for sale found in this area.');
      else if (source === 'demo') toast('Demo listings. Connect your property data server in Settings for live homes for sale.');
    } catch (err) { toast(err.message); }
    searching = false;
    if (bigMap === map) draw(); else showMap(headline);
  };
  clear.onclick = () => { ui.mapArea = null; draw(); };
  map.on('moveend', update);
  draw();
}

/** Fly the big map to a place typed by the person (OpenStreetMap search). */
export async function gotoPlace(q) {
  const map = bigMap;
  if (!map || !q.trim()) return;
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=us&q=${encodeURIComponent(q.trim())}`, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Place search failed (${res.status}).`);
    const [hit] = await res.json();
    if (!hit) { toast(`Couldn't find "${q.trim()}".`); return; }
    const [s, n, w, e] = (hit.boundingbox || []).map(Number);
    if ([s, n, w, e].every(Number.isFinite) && (n - s > 0.004 || e - w > 0.004)) map.fitBounds([[w, s], [e, n]], { padding: 30, maxZoom: 14, duration: 0 });
    else map.jumpTo({ center: [+hit.lon, +hit.lat], zoom: 15 });
    zoomToSearchable(map); // ready for "Show homes for sale here"
  } catch (err) { toast(err.message || 'Place search is unavailable right now.'); }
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
    const gl = await loadLib();
    if (!document.body.contains(el)) return;
    miniMap?.remove();
    const map = miniMap = makeMap(gl, el, { center: [p.lng, p.lat], zoom: 15, cooperativeGestures: true });
    const node = tag(short(p.assumptions.price), `${STRAT_CLASS[p.strategy] || 's1'} on drag`, `${p.address}. Drag to adjust the location.`);
    const m = new gl.Marker({ element: node, anchor: 'bottom', draggable: true }).setLngLat([p.lng, p.lat]).addTo(map);
    m.on('dragend', () => { const ll = m.getLngLat(); p.lat = +ll.lat.toFixed(6); p.lng = +ll.lng.toFixed(6); persist(); toast('Location updated.'); });
  } catch (err) {
    el.innerHTML = `<div class="map-loading">${E(err.message)}</div>`;
  }
}

// ---------------------------------------------------------------- Market search map
export async function showMarketMap(items) {
  const el = document.getElementById('market-map');
  if (!el) return;
  const pts = (items || []).filter(l => Number.isFinite(l.lat) && Number.isFinite(l.lng));
  if (!pts.length) { el.remove(); return; }
  try {
    const gl = await loadLib();
    if (!document.body.contains(el)) return;
    marketMap?.remove();
    const map = marketMap = makeMap(gl, el, { cooperativeGestures: true });
    const items = [];
    for (const l of pts) {
      const node = tag(short(l.price), 'listing', `${l.address}, ${money(l.price)}`);
      const popup = new gl.Popup({ offset: 18, maxWidth: '260px', focusAfterOpen: false, className: 'kl-popup' }).setHTML(listingPopup(l));
      items.push({ marker: new gl.Marker({ element: node, anchor: 'bottom' }).setLngLat([l.lng, l.lat]).setPopup(popup).addTo(map), lngLat: [l.lng, l.lat] });
    }
    fit(gl, map, pts, 14, 40);
    clusterize(gl, map, items, 40, 'listing');
  } catch (err) { el.innerHTML = `<div class="map-loading">${E(err.message)}</div>`; }
}
