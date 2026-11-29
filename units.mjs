// Multifamily rent roll and itemized renovation budget for a property (deal analysis tabs).
import { state, ui, uid, touch, persist, UNIT_STATUSES, REHAB_CATEGORIES, findProperty } from './store.mjs';
import { E, ico, money, compact, count, pct, fmtDate, today } from './ui.mjs';
import { hbars } from './charts.mjs';

const daysTo = iso => (iso ? Math.round((new Date(`${iso}T12:00:00`) - new Date(`${today()}T12:00:00`)) / 864e5) : null);
const paying = u => u.status === 'Occupied' || u.status === 'Notice given';

// ---------- Rent roll ----------
export function rentRoll(p) {
  const units = p.units || [];
  const inPlace = units.reduce((n, u) => n + (paying(u) ? u.rent : u.marketRent || u.rent), 0);
  const market = units.reduce((n, u) => n + (u.marketRent || u.rent), 0);
  const occupied = units.filter(paying).length;
  const expiring = units.filter(u => u.leaseEnd && daysTo(u.leaseEnd) <= 90 && paying(u));
  const lossToLease = units.filter(paying).reduce((n, u) => n + Math.max(0, (u.marketRent || u.rent) - u.rent), 0);
  return { units, inPlace, market, occupied, occupancy: units.length ? occupied / units.length * 100 : null, expiring, lossToLease, sqft: units.reduce((n, u) => n + u.sqft, 0) };
}

export function rentRollTab(p) {
  const r = rentRoll(p);
  if (!r.units.length) return `<div class="card empty-card"><span class="empty-icon">${ico('building')}</span><h2>Rent roll</h2><p class="small muted">Track each unit of a duplex, triplex or small apartment building: current rent, market rent, status and lease end. Then use the totals in this analysis.</p>
  <div class="button-row" style="justify-content:center;margin-top:14px">${[2, 3, 4].map(n => `<button class="button" data-action="units-add" data-value="${n}">${n} units</button>`).join('')}<button class="button primary" data-action="units-add" data-value="1">${ico('plus')}Add a unit</button></div></div>`;
  const draftRent = ui.draft?.rent || 0;
  return `<div class="rr-stats">
    <div><span>Units</span><b>${r.units.length}</b><small>${r.sqft ? count(r.sqft) + ' sqft' : ''}</small></div>
    <div><span>Occupancy</span><b>${pct(r.occupancy, 0)}</b><small>${r.occupied} of ${r.units.length} paying</small></div>
    <div><span>In-place rent</span><b>${money(r.inPlace)}</b><small>per month · vacant at market</small></div>
    <div><span>Market rent</span><b>${money(r.market)}</b><small>${r.lossToLease ? `${money(r.lossToLease)} loss to lease` : 'per month'}</small></div></div>
  <div class="card"><div class="section-heading"><h2>Units</h2><button class="button small" data-action="units-add" data-value="1">${ico('plus')}Add unit</button></div>
  <div class="unit-list">${r.units.map((u, i) => unitCard(u, i)).join('')}</div>
  <div class="rr-use"><p class="micro muted">This analysis uses <b>${money(draftRent)}</b>/mo. Vacancy is applied separately (${ui.draft?.vacancy ?? 0}%).</p><div class="button-row"><button class="button" data-action="units-use" data-value="inplace" ${Math.round(r.inPlace) === Math.round(draftRent) ? 'disabled' : ''}>Use in-place ${money(r.inPlace)}</button><button class="button" data-action="units-use" data-value="market" ${Math.round(r.market) === Math.round(draftRent) ? 'disabled' : ''}>Use market ${money(r.market)}</button></div></div></div>
  ${r.expiring.length ? `<div class="card"><div class="section-heading"><h2>Leases ending in 90 days</h2></div>${r.expiring.map(u => `<div class="cd-row"><span>${E(u.label)}${u.tenant ? ' · ' + E(u.tenant) : ''}</span><b class="${daysTo(u.leaseEnd) < 30 ? 'warn-text' : ''}">${fmtDate(u.leaseEnd)} · ${daysTo(u.leaseEnd) < 0 ? 'ended' : 'in ' + daysTo(u.leaseEnd) + 'd'}</b></div>`).join('')}</div>` : ''}`;
}

function unitCard(u, i) {
  const f = (k, label, type = 'number', extra = '') => `<label class="field-label">${label}<input class="field" type="${type}" data-unit="${u.id}" data-field="${k}" value="${E(u[k] ?? '')}" ${extra}></label>`;
  return `<div class="unit-card"><div class="unit-top"><input class="unit-name" data-unit="${u.id}" data-field="label" value="${E(u.label)}" maxlength="40" aria-label="Unit name"><select class="select small-select status-${u.status.toLowerCase().replace(/\s+/g, '-')}" data-unit="${u.id}" data-field="status" aria-label="Status">${UNIT_STATUSES.map(s => `<option ${s === u.status ? 'selected' : ''}>${s}</option>`).join('')}</select><button class="icon-button" data-action="unit-delete" data-id="${u.id}" aria-label="Remove ${E(u.label)}">${ico('trash')}</button></div>
  <div class="unit-grid">${f('rent', 'Rent ($/mo)', 'number', 'min="0" step="any" inputmode="decimal"')}${f('marketRent', 'Market ($/mo)', 'number', 'min="0" step="any" inputmode="decimal"')}${f('beds', 'Beds', 'number', 'min="0" step="1"')}${f('baths', 'Baths', 'number', 'min="0" step=".5"')}${f('sqft', 'Sqft', 'number', 'min="0" step="1"')}${f('leaseEnd', 'Lease ends', 'date')}<label class="field-label wide">Tenant<input class="field" data-unit="${u.id}" data-field="tenant" value="${E(u.tenant)}" maxlength="80" placeholder="Optional"></label></div></div>`;
}

export function addUnits(p, n) {
  const start = p.units.length;
  const rent = p.units.at(-1)?.rent || (n > 1 ? Math.round((ui.draft?.rent || 0) / n / 5) * 5 : 0);
  for (let i = 0; i < n; i++) p.units.push({ id: uid('u'), label: `Unit ${start + i + 1}`, beds: p.units.at(-1)?.beds || 2, baths: p.units.at(-1)?.baths || 1, sqft: p.units.at(-1)?.sqft || 0, rent, marketRent: rent, status: 'Occupied', leaseEnd: '', tenant: '' });
  touch(p); persist();
}
export function updateUnit(p, el) {
  const u = p.units.find(x => x.id === el.dataset.unit);
  if (!u) return;
  const k = el.dataset.field;
  if (k === 'label' || k === 'tenant') u[k] = el.value.trim().slice(0, k === 'label' ? 40 : 80) || (k === 'label' ? 'Unit' : '');
  else if (k === 'status') u.status = UNIT_STATUSES.includes(el.value) ? el.value : 'Occupied';
  else if (k === 'leaseEnd') u.leaseEnd = /^\d{4}-\d{2}-\d{2}$/.test(el.value) ? el.value : '';
  else u[k] = Math.max(0, Number(el.value) || 0);
  touch(p); persist();
}

// ---------- Rehab budget ----------
const R = n => Math.round(n / 100) * 100;
export const REHAB_TEMPLATES = {
  'Rental turn': p => [['Paint', 'Interior paint', 1.6 * p.sqft], ['Flooring', 'LVP in main areas', 3.2 * p.sqft * 0.6], ['Electrical', 'Fixtures, outlets, smoke detectors', 600], ['Other', 'Deep clean, rekey, haul-off', 650], ['Exterior & landscaping', 'Yard clean-up', 400]],
  'Cosmetic refresh': p => [['Paint', 'Interior paint', 1.8 * p.sqft], ['Flooring', 'LVP throughout', 4 * p.sqft * 0.8], ['Kitchen', 'Counters, hardware, faucet, appliances', 7500], ['Bathrooms', `Vanity, toilet, fixtures × ${p.baths || 1}`, 2800 * (p.baths || 1)], ['Electrical', 'Light fixtures', 900], ['Exterior & landscaping', 'Curb appeal', 1800], ['Contingency', '10% contingency', 0.1]],
  'Kitchen & bath remodel': p => [['Kitchen', 'Cabinets, counters, appliances, backsplash', 26000], ['Bathrooms', `Full remodel × ${p.baths || 1}`, 12500 * (p.baths || 1)], ['Plumbing', 'Supply and drain updates', 3000], ['Electrical', 'Kitchen circuits', 2200], ['Permits & fees', 'Permits', 1500], ['Contingency', '10% contingency', 0.1]],
  'Full renovation': p => [['Kitchen', 'New kitchen', 28000], ['Bathrooms', `Full remodel × ${p.baths || 1}`, 13000 * (p.baths || 1)], ['Roof', 'Tear-off and replace', 11000], ['HVAC', 'Furnace and A/C', 9500], ['Plumbing', 'Repipe', 7000], ['Electrical', 'Panel and rewire', 9000], ['Flooring', 'Throughout', 4.5 * p.sqft], ['Paint', 'Interior and exterior', 3.2 * p.sqft], ['Windows & doors', 'Windows and entry doors', 8500], ['Exterior & landscaping', 'Siding repair, landscaping', 5000], ['Permits & fees', 'Permits and inspections', 2500], ['Contingency', '12% contingency', 0.12]],
};

export function rehabTotals(p) {
  const items = p.rehabItems || [];
  const total = items.reduce((n, r) => n + r.cost, 0);
  const done = items.filter(r => r.done).reduce((n, r) => n + r.cost, 0);
  const byCat = REHAB_CATEGORIES.map(c => [c, items.filter(r => r.category === c).reduce((n, r) => n + r.cost, 0)]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  return { items, total, done, byCat };
}

export function rehabTab(p) {
  const t = rehabTotals(p), draft = ui.draft?.rehab || 0;
  const templates = `<div class="tpl-row">${Object.keys(REHAB_TEMPLATES).map(n => `<button class="chip" data-action="rehab-template" data-value="${E(n)}">${E(n)}</button>`).join('')}</div>`;
  const addForm = `<form id="rehab-form" class="rehab-add"><select class="select" name="category" aria-label="Category">${REHAB_CATEGORIES.map(c => `<option>${c}</option>`).join('')}</select><input class="field" name="item" maxlength="120" placeholder="Item, e.g. Replace water heater" required><input class="field" type="number" name="cost" min="0" step="any" placeholder="Cost ($)" required inputmode="decimal"><button class="button" type="submit">${ico('plus')}Add</button></form>`;
  if (!t.items.length) return `<div class="card"><div class="section-heading"><h2>Renovation budget</h2></div><p class="small muted">Build the budget line by line, or start from a template sized to this property (${count(p.sqft)} sqft, ${p.baths} baths). Template costs are rough planning figures: replace them with contractor bids.</p>${templates}${addForm}</div>`;
  const groups = REHAB_CATEGORIES.filter(c => t.items.some(r => r.category === c));
  return `<div class="rr-stats three"><div><span>Budget</span><b>${money(t.total)}</b><small>${t.items.length} line items</small></div><div><span>Completed</span><b>${money(t.done)}</b><small>${pct(t.total ? t.done / t.total * 100 : 0, 0)} of budget</small></div><div><span>In this analysis</span><b>${money(draft)}</b><small>${Math.round(draft) === Math.round(t.total) ? 'Matches the budget' : `${draft > t.total ? 'Over' : 'Under'} by ${money(Math.abs(draft - t.total))}`}</small></div></div>
  <div class="card"><div class="section-heading"><h2>Renovation budget</h2>${Math.round(draft) !== Math.round(t.total) ? `<button class="button small primary" data-action="rehab-use">Use ${money(t.total)} in analysis</button>` : ''}</div>
  ${t.byCat.length > 1 ? hbars(t.byCat.slice(0, 8).map(([label, value]) => ({ label, value })), { format: money, share: true, title: 'Renovation budget by category' }) : ''}
  <div class="rehab-list">${groups.map(c => { const rows = t.items.filter(r => r.category === c); return `<div class="rehab-group"><div class="rehab-cat"><b>${E(c)}</b><span>${money(rows.reduce((n, r) => n + r.cost, 0))}</span></div>${rows.map(r => `<div class="rehab-item ${r.done ? 'done' : ''}"><label><input type="checkbox" data-rehab-done="${r.id}" ${r.done ? 'checked' : ''} aria-label="Mark done"><span>${E(r.item)}</span></label><input class="field rehab-cost" type="number" min="0" step="any" data-rehab-cost="${r.id}" value="${r.cost}" aria-label="Cost of ${E(r.item)}"><button class="icon-button" data-action="rehab-delete" data-id="${r.id}" aria-label="Remove ${E(r.item)}">${ico('trash')}</button></div>`).join('')}</div>`; }).join('')}</div>
  ${addForm}<details class="tpl-more"><summary>Add from a template</summary>${templates}</details></div>`;
}

export function applyTemplate(p, name) {
  const rows = REHAB_TEMPLATES[name]?.({ sqft: p.sqft || 1400, baths: Math.max(1, Math.round(p.baths || 1)) });
  if (!rows) return 0;
  const fixed = rows.filter(([c]) => c !== 'Contingency');
  const base = fixed.reduce((n, [, , cost]) => n + cost, 0);
  for (const [category, item, cost] of rows) p.rehabItems.push({ id: uid('r'), category, item, cost: R(category === 'Contingency' ? base * cost : cost), done: false });
  touch(p); persist();
  return rows.length;
}
export function addRehabItem(p, form) {
  const d = Object.fromEntries(new FormData(form));
  p.rehabItems.push({ id: uid('r'), category: REHAB_CATEGORIES.includes(d.category) ? d.category : 'Other', item: d.item.trim().slice(0, 120), cost: Math.max(0, +d.cost || 0), done: false });
  touch(p); persist();
}
export { findProperty };
