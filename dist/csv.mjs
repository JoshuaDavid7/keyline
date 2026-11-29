// CSV import and export for clients, properties and transactions. Imports are previewed first and check for duplicates.
import { state, uid, CONTACT_TYPES, CLIENT_STAGES, STRATEGIES, STAGES } from './store.mjs';
import { E, ico, money, today, modal, download } from './ui.mjs';
import { DEFAULTS } from './finance.mjs';
import { findDuplicate } from './deals.mjs';
import { dealPrice, dealMoney } from './agent.mjs';

/** RFC 4180 parser: quoted fields, escaped quotes, commas and newlines inside quotes, CRLF or LF. */
export function parseCSV(text) {
  const rows = [];
  let row = [], field = '', q = false;
  const s = String(text).replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"') { if (s[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s[i + 1] === '\n') i++; row.push(field); rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}

/** Spreadsheet-safe CSV: quotes everything and neutralises formula-looking cells. */
export function toCSV(rows) {
  const safe = v => { let s = String(v ?? ''); if (/^[=+@\t\r]/.test(s) || /^-\D/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  return rows.map(r => r.map(safe).join(',')).join('\r\n');
}

const key = h => h.toLowerCase().replace(/[^a-z0-9]/g, '');
/** Map each of our fields to the first header that matches one of its aliases. */
function mapHeaders(headers, aliases) {
  const keys = headers.map(key), out = {};
  for (const [field, names] of Object.entries(aliases)) { const i = keys.findIndex(k => names.includes(k)); if (i >= 0) out[field] = i; }
  return out;
}
const num = v => { const n = Number(String(v ?? '').replace(/[$,%\s]/g, '')); return Number.isFinite(n) ? n : 0; };
const isoDate = v => { const s = String(v || '').trim(); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/); if (!m) return ''; const y = m[3].length === 2 ? `19${m[3]}` : m[3]; return `${y}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`; };
const pick = (list, v, fallback) => list.find(x => x.toLowerCase() === String(v || '').trim().toLowerCase()) || fallback;

const CONTACT_ALIASES = {
  name: ['name', 'fullname', 'contactname', 'clientname'], first: ['firstname', 'first', 'givenname'], last: ['lastname', 'last', 'surname', 'familyname'],
  email: ['email', 'emailaddress', 'email1', 'primaryemail'], phone: ['phone', 'phonenumber', 'mobile', 'mobilephone', 'cell', 'cellphone', 'phone1', 'primaryphone'],
  type: ['type', 'contacttype', 'clienttype', 'role', 'category'], stage: ['stage', 'status', 'leadstatus'], source: ['source', 'leadsource', 'howtheyfoundyou'],
  market: ['market', 'city', 'area', 'location'], budget: ['budget', 'pricerange', 'maxprice', 'pricemax'], tags: ['tags', 'labels', 'groups'],
  note: ['note', 'notes', 'comments', 'description'], birthday: ['birthday', 'birthdate', 'dateofbirth', 'dob'], timeline: ['timeline', 'timeframe'],
};
const PROPERTY_ALIASES = {
  address: ['address', 'streetaddress', 'street', 'propertyaddress'], city: ['city', 'cityst', 'citystate'], zip: ['zip', 'zipcode', 'postalcode'],
  type: ['type', 'propertytype'], beds: ['beds', 'bedrooms', 'br'], baths: ['baths', 'bathrooms', 'ba'], sqft: ['sqft', 'squarefeet', 'squarefootage', 'livingarea', 'size'],
  year: ['year', 'yearbuilt', 'built'], price: ['price', 'purchaseprice', 'listprice', 'askingprice'], rent: ['rent', 'monthlyrent', 'marketrent'],
  arv: ['arv', 'afterrepairvalue'], rehab: ['rehab', 'renovation', 'repairs', 'rehabcost'], strategy: ['strategy'], stage: ['stage', 'status'], note: ['note', 'notes'],
};

// ---------- Export ----------
export function exportContacts() {
  const rows = state.contacts.map(c => [c.name, c.type, c.stage, c.email, c.phone, c.source, c.market, c.budget || '', c.preapproved || '', c.timeline, c.tags.join('; '), c.birthday, c.lastContact, c.note]);
  download(toCSV([['Name', 'Type', 'Stage', 'Email', 'Phone', 'Source', 'Market', 'Budget', 'Pre-approved', 'Timeline', 'Tags', 'Birthday', 'Last contact', 'Notes'], ...rows]), `keyline-clients-${today()}.csv`, 'text/csv');
}
export function exportDeals() {
  const rows = state.deals.map(d => { const m = dealMoney(d); return [d.name, d.side, d.stage, d.address, state.contacts.find(c => c.id === d.client)?.name || '', d.source, d.listPrice || '', d.price || '', d.ratePct, (m.gross - m.referral).toFixed(2), m.net.toFixed(2), d.dates.listed, d.dates.contract, d.dates.closing, d.listing.mls]; });
  download(toCSV([['Name', 'Side', 'Stage', 'Address', 'Client', 'Source', 'List price', 'Contract price', 'Commission %', 'GCI', 'Net to you', 'Listed', 'Contract', 'Closing', 'MLS #'], ...rows]), `keyline-transactions-${today()}.csv`, 'text/csv');
}

// ---------- Import (preview, then commit) ----------
let pending = null;

export function previewContacts(text) {
  const rows = parseCSV(text);
  if (rows.length < 2) throw new Error('That file has no rows to import.');
  const m = mapHeaders(rows[0], CONTACT_ALIASES);
  if (m.name == null && m.first == null && m.email == null) throw new Error('Could not find a Name, First name or Email column.');
  const seen = new Set();
  const items = rows.slice(1).map(r => {
    const g = f => (m[f] != null ? String(r[m[f]] ?? '').trim() : '');
    const name = g('name') || [g('first'), g('last')].filter(Boolean).join(' ') || g('email');
    const c = { name, email: g('email'), phone: g('phone'), type: pick(CONTACT_TYPES, g('type'), 'Buyer'), stage: pick(CLIENT_STAGES, g('stage'), 'New lead'), source: g('source') || 'Import', market: g('market'), budget: num(g('budget')), tags: g('tags').split(/[;,|]/).map(t => t.trim()).filter(Boolean).slice(0, 12), note: g('note'), birthday: isoDate(g('birthday')), timeline: g('timeline') };
    const fp = (c.email || c.phone.replace(/\D/g, '') || c.name).toLowerCase();
    const dupInFile = seen.has(fp); seen.add(fp);
    return { c, dup: dupInFile ? 'file' : findDuplicate(c) };
  }).filter(x => x.c.name);
  pending = { kind: 'contacts', items };
  const fresh = items.filter(x => !x.dup).length, dups = items.filter(x => x.dup && x.dup !== 'file').length, fileDups = items.filter(x => x.dup === 'file').length;
  modal('Import clients', `<div class="import-sum"><div><b>${fresh}</b><span>new</span></div><div><b>${dups}</b><span>already in Keyline</span></div>${fileDups ? `<div><b>${fileDups}</b><span>repeated in file</span></div>` : ''}</div>
  <div class="table-wrap import-table"><table class="data-table"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Type</th><th>Result</th></tr></thead><tbody>${items.slice(0, 50).map(x => `<tr><td>${E(x.c.name)}</td><td>${E(x.c.email)}</td><td>${E(x.c.phone)}</td><td>${E(x.c.type)}</td><td>${x.dup === 'file' ? '<span class="pill">Skipped</span>' : x.dup ? `<span class="pill stage-nurturing">Matches ${E(x.dup.name)}</span>` : '<span class="pill stage-active-client">New</span>'}</td></tr>`).join('')}</tbody></table></div>
  ${items.length > 50 ? `<p class="micro muted">Showing the first 50 of ${items.length} rows.</p>` : ''}
  <form id="import-form"><fieldset class="import-opts"><legend>Matches</legend><label class="check-label"><input type="radio" name="dups" value="merge" checked> Fill in missing details on the existing client</label><label class="check-label"><input type="radio" name="dups" value="skip"> Skip them</label></fieldset>
  <div class="dialog-actions"><span style="flex:1"></span><button type="button" class="button" data-action="close">Cancel</button><button class="button primary" type="submit">Import ${fresh} ${fresh === 1 ? 'client' : 'clients'}</button></div></form>`, true);
}

export function previewProperties(text) {
  const rows = parseCSV(text);
  if (rows.length < 2) throw new Error('That file has no rows to import.');
  const m = mapHeaders(rows[0], PROPERTY_ALIASES);
  if (m.address == null) throw new Error('Could not find an Address column.');
  const existing = new Set(state.properties.map(p => p.address.toLowerCase().replace(/[^a-z0-9]/g, '')));
  const items = rows.slice(1).map(r => {
    const g = f => (m[f] != null ? String(r[m[f]] ?? '').trim() : '');
    const p = { address: g('address'), city: g('city'), zip: g('zip').slice(0, 10), type: g('type') || 'Single family', beds: num(g('beds')), baths: num(g('baths')), sqft: num(g('sqft')), year: num(g('year')), strategy: pick(STRATEGIES, g('strategy'), 'Rental'), stage: pick(STAGES, g('stage'), 'New lead'), note: g('note'), price: num(g('price')), rent: num(g('rent')), arv: num(g('arv')), rehab: num(g('rehab')) };
    const k = p.address.toLowerCase().replace(/[^a-z0-9]/g, '');
    const dup = existing.has(k); existing.add(k);
    return { p, dup };
  }).filter(x => x.p.address);
  pending = { kind: 'properties', items };
  const fresh = items.filter(x => !x.dup).length;
  modal('Import properties', `<div class="import-sum"><div><b>${fresh}</b><span>new</span></div><div><b>${items.length - fresh}</b><span>already in Keyline (skipped)</span></div></div>
  <div class="table-wrap import-table"><table class="data-table"><thead><tr><th>Address</th><th>City</th><th>Beds/baths</th><th>Price</th><th>Rent</th><th>Result</th></tr></thead><tbody>${items.slice(0, 50).map(x => `<tr><td>${E(x.p.address)}</td><td>${E(x.p.city)}</td><td>${x.p.beds || '—'}/${x.p.baths || '—'}</td><td>${x.p.price ? money(x.p.price) : '—'}</td><td>${x.p.rent ? money(x.p.rent) : '—'}</td><td>${x.dup ? '<span class="pill">Skipped</span>' : '<span class="pill stage-active-client">New</span>'}</td></tr>`).join('')}</tbody></table></div>
  <p class="micro muted">Missing numbers use your default assumptions. Review each property before relying on its analysis.</p>
  <form id="import-form"><div class="dialog-actions"><span style="flex:1"></span><button type="button" class="button" data-action="close">Cancel</button><button class="button primary" type="submit" ${fresh ? '' : 'disabled'}>Import ${fresh} ${fresh === 1 ? 'property' : 'properties'}</button></div></form>`, true);
}

/** Commit the previewed import. Returns a message for the toast. */
export function commitImport(form) {
  if (!pending) return 'Nothing to import.';
  const now = new Date().toISOString(), meta = { created: now, updated: now, owner: '', team: '' };
  let added = 0, merged = 0;
  if (pending.kind === 'contacts') {
    const mode = new FormData(form).get('dups');
    for (const { c, dup } of pending.items) {
      if (dup === 'file') continue;
      if (dup) {
        if (mode !== 'merge') continue;
        for (const k of ['email', 'phone', 'source', 'market', 'birthday', 'timeline', 'note']) if (!dup[k] && c[k]) dup[k] = c[k];
        if (!dup.budget && c.budget) dup.budget = c.budget;
        dup.tags = [...new Set([...dup.tags, ...c.tags])].slice(0, 12);
        dup.updated = now; merged++;
        continue;
      }
      state.contacts.push({ id: uid('c'), role: c.type, preapproved: 0, minBeds: 0, strategy: 'Rental', minCoc: 0, lastContact: '', buyMax: 0, buyAreas: '', buyStrategies: [], ...c, ...meta });
      added++;
    }
    pending = null;
    return `${added} ${added === 1 ? 'client' : 'clients'} imported${merged ? `, ${merged} existing ${merged === 1 ? 'client' : 'clients'} updated` : ''}.`;
  }
  const defaults = { ...DEFAULTS, ...state.settings.defaults };
  for (const { p, dup } of pending.items) {
    if (dup) continue;
    state.properties.push({ id: uid('p'), address: p.address, city: p.city, zip: p.zip, type: p.type, beds: p.beds, baths: p.baths, sqft: p.sqft, year: p.year || '', lot: 0, neighborhood: '', strategy: p.strategy, stage: p.stage, note: p.note, contact: '', saved: false, source: 'CSV import', custom: true, photo: (added % 3) + 1, photoData: '', comps: [], units: [], rehabItems: [], ledger: [], data: null, actuals: null, lat: null, lng: null,
      assumptions: { ...defaults, ...(p.price ? { price: p.price } : {}), ...(p.rent ? { rent: p.rent } : {}), ...(p.arv ? { arv: p.arv } : {}), ...(p.rehab ? { rehab: p.rehab } : {}) }, ...meta });
    added++;
  }
  pending = null;
  return `${added} ${added === 1 ? 'property' : 'properties'} imported.`;
}

/** A blank template so people know which columns work. */
export function contactTemplate() {
  download(toCSV([['First name', 'Last name', 'Email', 'Phone', 'Type', 'Stage', 'Source', 'Market', 'Budget', 'Tags', 'Birthday', 'Notes'], ['Taylor', 'Brooks', 'taylor@example.com', '(555) 010-1234', 'Buyer', 'New lead', 'Website', 'Columbus', '425000', 'First-time buyer; FHA', '1990-05-14', 'Wants 3 bed near downtown']]), 'keyline-clients-template.csv', 'text/csv');
}
export { dealPrice };
