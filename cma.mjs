// Comparative market analysis for a listing, and a branded listing presentation built from it (print or save as PDF).
import { state, findDeal, findContact, findProperty, touch, log } from './store.mjs';
import { E, ico, money, count, fmtDate, today, modal } from './ui.mjs';
import { sellerNet } from './finance.mjs';
import { fetchPropertyData, sourceLabel, isLive } from './realdata.mjs';
import { listingStats } from './deals.mjs';
import { brandHeader } from './prefs.mjs';

const median = xs => { const s = [...xs].sort((a, b) => a - b); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
const round = (n, to = 1000) => Math.round(n / to) * to;
let draft = null; // comps loaded in the open form, before saving

/** Address pieces for the data lookup from a free-text deal address. */
function subjectOf(d, f = {}) {
  const parts = d.address.split(',').map(x => x.trim());
  const p = findProperty(d.property);
  return { address: parts[0], city: parts.slice(1).join(', ').replace(/\s*\d{5}$/, ''), zip: f.zip ?? d.cma?.subject.zip ?? p?.zip ?? '', beds: +(f.beds ?? d.cma?.subject.beds ?? p?.beds ?? 0) || 0, baths: +(f.baths ?? d.cma?.subject.baths ?? p?.baths ?? 0) || 0, sqft: +(f.sqft ?? d.cma?.subject.sqft ?? p?.sqft ?? 0) || 0, year: +(f.year ?? d.cma?.subject.year ?? p?.year ?? 0) || 0, type: p?.type || 'Single family' };
}

/** Price per square foot method: median $/sqft of the chosen comps × subject size. */
export function cmaMath(comps, sqft) {
  const use = comps.filter(c => c.use && c.price && c.sqft);
  if (!use.length || !sqft) return null;
  const ppsf = median(use.map(c => c.price / c.sqft));
  const lo = Math.min(...use.map(c => c.price / c.sqft)), hi = Math.max(...use.map(c => c.price / c.sqft));
  const value = round(ppsf * sqft);
  return { n: use.length, ppsf, value, low: round(value * 0.97), high: round(value * 1.03), loPpsf: lo, hiPpsf: hi };
}

export function cmaForm(id) {
  const d = findDeal(id), s = subjectOf(d), c = d.cma;
  draft = c ? { comps: c.comps.map(x => ({ ...x })), source: c.source } : null;
  const totalPct = c?.totalCommissionPct ?? d.ratePct * 2;
  modal(`Market analysis · ${d.address.split(',')[0]}`, `<form id="cma-form" data-id="${id}"><div class="dialog-form">
  <p class="full small muted">Pick comparable sales, then set your recommended list price. ${isLive() ? 'Comps come from RentCast through your data server.' : 'No data server is connected, so comps are <b>demo data</b> for practice. Connect RentCast in Settings → Property data for real sales.'}</p>
  <label>ZIP code<input class="field" name="zip" inputmode="numeric" maxlength="10" value="${E(s.zip)}"></label>
  <label>Square feet<input class="field" type="number" name="sqft" min="0" step="1" value="${s.sqft || ''}" required></label>
  <label>Bedrooms<input class="field" type="number" name="beds" min="0" step="1" value="${s.beds || ''}"></label>
  <label>Bathrooms<input class="field" type="number" name="baths" min="0" step=".5" value="${s.baths || ''}"></label>
  <label>Year built<input class="field" type="number" name="year" min="1700" max="2100" step="1" value="${s.year || ''}"></label>
  <div class="full"><button type="button" class="button" data-action="cma-load" data-id="${id}">${ico('search')}${draft ? 'Refresh comparable sales' : 'Find comparable sales'}</button></div>
  <div class="full" id="cma-comps">${draft ? compsTable(draft.comps, s.sqft) : '<p class="empty-cell">No comparable sales loaded yet.</p>'}</div>
  <fieldset class="full date-grid"><legend>Pricing & seller net</legend>
  <label>Recommended list price ($)<input class="field" type="number" name="price" min="0" step="any" value="${c?.price || ''}" id="cma-price"></label>
  <label>Total commission (%)<input class="field" type="number" name="totalCommissionPct" min="0" max="20" step="any" value="${totalPct}"></label>
  <label>Seller closing costs (%)<input class="field" type="number" name="closingPct" min="0" max="20" step="any" value="${c?.closingPct ?? 1.25}"></label>
  <label>Mortgage payoff ($)<input class="field" type="number" name="payoff" min="0" step="any" value="${c?.payoff || ''}"></label></fieldset></div>
  <div class="dialog-actions"><span style="flex:1"></span><button type="button" class="button" data-action="close">Cancel</button><button type="submit" class="button" name="then" value="save">Save analysis</button><button type="submit" class="button primary" name="then" value="present">${ico('print')}Save & create presentation</button></div></form>`, true);
}

function compsTable(comps, sqft) {
  const m = cmaMath(comps, sqft);
  return `<div class="table-wrap"><table class="data-table cma-table"><thead><tr><th></th><th>Address</th><th>Sold</th><th>Price</th><th>Sqft</th><th>$/sqft</th><th>Bd/Ba</th><th>Miles</th></tr></thead><tbody>
  ${comps.map((c, i) => `<tr class="${c.use ? '' : 'off'}"><td><input type="checkbox" data-cma-comp="${i}" ${c.use ? 'checked' : ''} aria-label="Use ${E(c.address)}"></td><td>${E(c.address)}</td><td>${c.date ? fmtDate(c.date) : '—'}</td><td>${money(c.price)}</td><td>${c.sqft ? count(c.sqft) : '—'}</td><td>${c.sqft ? money(c.price / c.sqft) : '—'}</td><td>${c.beds ?? '—'}/${c.baths ?? '—'}</td><td>${c.distance ?? '—'}</td></tr>`).join('')}</tbody></table></div>
  <div class="cma-result">${m ? `<div><span>Median $/sqft (${m.n} comps)</span><b>${money(m.ppsf)}</b></div><div><span>Indicated value</span><b>${money(m.value)}</b></div><div><span>Suggested range</span><b>${money(m.low)} – ${money(m.high)}</b></div><button type="button" class="button small" data-action="cma-use" data-value="${m.value}">Use ${money(m.value)}</button>` : '<span class="micro muted">Select comps and enter square feet to see the indicated value.</span>'}</div>
  <p class="micro muted">${sourceLabel(draft?.source)} · adjust for condition, updates and location before presenting.</p>`;
}

export async function loadComps(id) {
  const d = findDeal(id), form = document.getElementById('cma-form');
  const f = Object.fromEntries(new FormData(form));
  const s = subjectOf(d, f);
  const box = document.getElementById('cma-comps');
  box.innerHTML = '<p class="empty-cell">Finding comparable sales…</p>';
  try {
    const data = await fetchPropertyData(s);
    const comps = (data.value?.comps || []).map((c, i) => ({ ...c, use: i < 5 }));
    draft = { comps, source: data.source };
    if (!f.sqft && data.record?.sqft) form.sqft.value = data.record.sqft;
    for (const k of ['beds', 'baths', 'year']) if (!f[k] && data.record?.[k]) form[k].value = data.record[k];
    box.innerHTML = comps.length ? compsTable(comps, +form.sqft.value) : '<p class="empty-cell">No comparable sales found for this address.</p>';
  } catch (err) { box.innerHTML = `<p class="empty-cell">${E(err.message)}</p>`; }
}

export function toggleComp(i, on) {
  if (!draft) return;
  draft.comps[i].use = on;
  const form = document.getElementById('cma-form');
  document.getElementById('cma-comps').innerHTML = compsTable(draft.comps, +form.sqft.value);
}
export function refreshComps() { const form = document.getElementById('cma-form'); if (draft && form) document.getElementById('cma-comps').innerHTML = compsTable(draft.comps, +form.sqft.value); }

export function saveCma(form) {
  const d = findDeal(form.dataset.id), f = Object.fromEntries(new FormData(form));
  const comps = draft?.comps || d.cma?.comps || [];
  const m = cmaMath(comps, +f.sqft);
  d.cma = { subject: { zip: f.zip.trim(), beds: +f.beds || 0, baths: +f.baths || 0, sqft: +f.sqft || 0, year: +f.year || 0 }, comps: comps.slice(0, 12), price: +f.price || m?.value || 0, low: m?.low || 0, high: m?.high || 0, ppsf: m?.ppsf || 0,
    totalCommissionPct: +f.totalCommissionPct || 0, closingPct: +f.closingPct || 0, payoff: +f.payoff || 0, source: draft?.source || d.cma?.source || 'demo', at: new Date().toISOString() };
  touch(d); log(`Market analysis saved for ${d.name}`);
  draft = null;
  return d;
}

/** Track record from closed listings: count, average days to contract, sale-to-list ratio. */
function trackRecord() {
  const year = today().slice(0, 4);
  const closed = state.deals.filter(d => d.stage === 'Closed');
  const listings = closed.filter(d => d.side !== 'Buyer' && d.listPrice && d.price);
  const dom = closed.filter(d => d.dates.listed && d.dates.contract).map(d => (new Date(d.dates.contract) - new Date(d.dates.listed)) / 864e5);
  return { ytd: closed.filter(d => (d.dates.closing || '').startsWith(year)).length, total: closed.length, volume: closed.reduce((n, d) => n + (d.price || d.listPrice || 0), 0), ratio: listings.length ? listings.reduce((n, d) => n + d.price / d.listPrice, 0) / listings.length * 100 : null, dom: dom.length ? Math.round(dom.reduce((a, b) => a + b, 0) / dom.length) : null };
}

export function presentationHtml(id) {
  const d = findDeal(id), c = d.cma, client = findContact(d.client), b = state.settings.branding, L = listingStats(d), tr = trackRecord();
  const use = c.comps.filter(x => x.use && x.price && x.sqft);
  const price = c.price || c.low;
  const net = sellerNet({ price, commissionPct: c.totalCommissionPct, closingPct: c.closingPct, payoff: c.payoff, concessions: 0, repairs: 0, other: 0 });
  const steps = d.listing.marketing.map(m => m.label);
  const brandTop = b.name || b.brokerage || b.logoData ? brandHeader() : '<span></span>';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${E(d.address)} · Listing presentation</title><style>
  @page{size:letter;margin:14mm}*{box-sizing:border-box}body{font:12.5px/1.55 system-ui,-apple-system,'Segoe UI',sans-serif;color:#18242a;margin:0 auto;padding:28px;max-width:820px}
  h1{font-size:30px;letter-spacing:-.6px;margin:0;line-height:1.15}h2{font-size:15px;margin:0 0 10px;color:#0b6e69;text-transform:uppercase;letter-spacing:.08em;font-weight:700}
  section{padding:22px 0;border-top:1px solid #e3e8e8}section:first-of-type{border-top:0}.page{break-before:page}
  .top{display:flex;justify-content:space-between;align-items:center;padding-bottom:14px;border-bottom:3px solid #0b6e69}.top>span{font:700 11px system-ui;letter-spacing:.1em;text-transform:uppercase;color:#0b6e69}
  .brand-head{display:flex;align-items:center;gap:10px}.brand-head img{width:46px;height:46px;object-fit:contain}.brand-mono{display:grid;place-items:center;width:42px;height:42px;border-radius:9px;background:#0b6e69;color:#fff;font:700 18px system-ui}.brand-head b{display:block;font-size:14px}.brand-head small{display:block;color:#5c6b70;font-size:11px}
  .cover{padding:46px 0 30px}.cover p{color:#5c6b70;font-size:14px;margin:8px 0 0}.big{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:22px}.big div{border:1px solid #dfe6e6;border-radius:10px;padding:14px}.big small{display:block;color:#5c6b70;font-size:11px;text-transform:uppercase;letter-spacing:.06em}.big b{font-size:20px;letter-spacing:-.4px}.big .hero{background:#0b6e69;color:#fff;border-color:#0b6e69}.big .hero small{color:#cfe8e5}
  table{width:100%;border-collapse:collapse}td,th{padding:6px 8px;border-bottom:1px solid #edf1f1;text-align:left;font-variant-numeric:tabular-nums}th{font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:#5c6b70;font-weight:600}td.r,th.r{text-align:right}tr.tot td{font-weight:700;border-top:2px solid #18242a;border-bottom:0}
  .two{display:grid;grid-template-columns:1fr 1fr;gap:24px}.facts{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.facts div{background:#f2f6f6;border-radius:8px;padding:10px}.facts small{display:block;color:#5c6b70;font-size:10.5px}.facts b{font-size:17px}
  .range{position:relative;height:10px;border-radius:5px;background:linear-gradient(90deg,#d6ecea,#0b6e69);margin:26px 0 8px}.range i{position:absolute;top:-7px;width:3px;height:24px;background:#18242a;border-radius:2px}.range-l{display:flex;justify-content:space-between;font-size:11px;color:#5c6b70}
  ol.plan{columns:2;padding-left:18px;margin:0}ol.plan li{margin:0 0 6px}.math{font:11.5px ui-monospace,Menlo,monospace;background:#f2f6f6;border-radius:6px;padding:8px 10px;margin-top:8px}
  .note{font-size:10px;color:#738287;margin-top:22px;line-height:1.6}.plain-brand{font-size:14px}
  .noprint{position:fixed;top:12px;right:12px;background:#0b6e69;color:#fff;border:0;border-radius:6px;padding:9px 14px;font:600 13px system-ui;cursor:pointer}@media print{body{padding:0}.noprint{display:none}}
  </style></head><body><button class="noprint" onclick="print()">Print / Save PDF</button>
  <div class="top">${brandTop}<span>Listing presentation</span></div>
  <section class="cover"><h1>${E(d.address)}</h1><p>Prepared for ${E(client?.name || 'the homeowner')} · ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
  <div class="big"><div class="hero"><small>Recommended list price</small><b>${money(price)}</b></div><div><small>Market value range</small><b>${c.low ? `${money(c.low)} – ${money(c.high)}` : '—'}</b></div><div><small>Estimated net to you</small><b>${money(net.net)}</b></div></div></section>
  <section><h2>Your home</h2><div class="facts"><div><small>Square feet</small><b>${c.subject.sqft ? count(c.subject.sqft) : '—'}</b></div><div><small>Bedrooms</small><b>${c.subject.beds || '—'}</b></div><div><small>Bathrooms</small><b>${c.subject.baths || '—'}</b></div><div><small>Year built</small><b>${c.subject.year || '—'}</b></div></div></section>
  <section><h2>Comparable sales</h2><table><thead><tr><th>Address</th><th>Sold</th><th class="r">Price</th><th class="r">Sqft</th><th class="r">$/sqft</th><th class="r">Bd/Ba</th><th class="r">Miles</th></tr></thead><tbody>
  ${use.map(x => `<tr><td>${E(x.address)}</td><td>${x.date ? fmtDate(x.date) : '—'}</td><td class="r">${money(x.price)}</td><td class="r">${count(x.sqft)}</td><td class="r">${money(x.price / x.sqft)}</td><td class="r">${x.beds ?? '—'}/${x.baths ?? '—'}</td><td class="r">${x.distance ?? '—'}</td></tr>`).join('')}</tbody></table>
  ${c.ppsf ? `<div class="math">Median ${money(c.ppsf)}/sqft × ${count(c.subject.sqft)} sqft = ${money(round(c.ppsf * c.subject.sqft))} · range ±3%</div>` : ''}</section>
  <section><h2>Pricing strategy</h2>${c.low ? `<div class="range"><i style="left:${Math.max(0, Math.min(100, (price - c.low) / ((c.high - c.low) || 1) * 100))}%"></i></div><div class="range-l"><span>${money(c.low)}</span><span>Recommended ${money(price)}</span><span>${money(c.high)}</span></div>` : ''}
  <p>Homes priced in line with recent sales draw the most showings in the first two weeks, when buyer attention is highest. The recommendation reflects the comparable sales above; we will review it with you after the first ${L.dom != null && L.dom > 14 ? 'weeks of feedback' : 'two weekends of showings'}.</p></section>
  <section class="two"><div><h2>Estimated net proceeds</h2><table><tr><td>Sale price</td><td class="r">${money(price)}</td></tr><tr><td>Commission (${c.totalCommissionPct}%)</td><td class="r">${money(-net.commission)}</td></tr><tr><td>Closing costs (${c.closingPct}%)</td><td class="r">${money(-net.closing)}</td></tr>${c.payoff ? `<tr><td>Mortgage payoff</td><td class="r">${money(-c.payoff)}</td></tr>` : ''}<tr class="tot"><td>Estimated net</td><td class="r">${money(net.net)}</td></tr></table><p class="note" style="margin-top:8px">Estimate only. Taxes, prorations, HOA and title fees vary. Commission is negotiable and not set by law.</p></div>
  <div><h2>${E(b.name || 'Your agent')}</h2>${tr.total ? `<table><tr><td>Homes sold this year</td><td class="r">${tr.ytd}</td></tr><tr><td>Total sales volume</td><td class="r">${money(tr.volume)}</td></tr>${tr.ratio ? `<tr><td>Sale-to-list price</td><td class="r">${tr.ratio.toFixed(1)}%</td></tr>` : ''}${tr.dom != null ? `<tr><td>Average days to contract</td><td class="r">${tr.dom}</td></tr>` : ''}</table>` : ''}
  ${[b.brokerage, b.phone, b.email, b.website, b.license ? `License ${b.license}` : ''].some(Boolean) ? `<p>${[b.brokerage, b.phone, b.email, b.website, b.license ? `License ${b.license}` : ''].filter(Boolean).map(E).join(' · ')}</p>` : ''}</div></section>
  ${steps.length ? `<section><h2>Marketing plan</h2><ol class="plan">${steps.map(x => `<li>${E(x)}</li>`).join('')}</ol></section>` : ''}
  <p class="note">This comparative market analysis is an opinion of price based on ${use.length} comparable ${use.length === 1 ? 'sale' : 'sales'} (${E(sourceLabel(c.source))}${c.source === 'demo' ? ': illustrative figures, not real sales' : ''}). It is not an appraisal and should not be relied on as one. Prepared ${fmtDate(c.at.slice(0, 10))}.</p></body></html>`;
}
