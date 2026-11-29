// Dialogs, printable brief, command palette and exports.
import { analyze, scenario, project, brrrr, flip, wholesale, withDefaults, compValue, LOAN_TYPES, INCOME_TYPES } from './finance.mjs';
import { state, ui, STAGES, findProperty, findContact, CONTACT_TYPES, CLIENT_STAGES } from './store.mjs';
import { competitors } from './data.mjs';
import { E, ico, money, pct, count, modal, download, fmtDate, today, EMBEDDED } from './ui.mjs';
import { photoSrc, strategyName, FIELDS } from './lab.mjs';
import { headline } from './views.mjs';
import { buyerMatches } from './agent.mjs';
import { brandHeader } from './prefs.mjs';

const actions = (submit, extra = '') => `<div class="dialog-actions">${extra}<span style="flex:1"></span><button type="button" class="button" data-action="close">Cancel</button><button type="submit" class="button primary">${submit}</button></div>`;
const opt = (v, cur, label = v) => `<option value="${E(v)}" ${v === cur ? 'selected' : ''}>${E(label)}</option>`;

export function propertyForm(pid) {
  const p = findProperty(pid);
  const v = p || { address: '', city: '', type: 'Single family', beds: 3, baths: 2, sqft: 1500, year: '', strategy: 'Rental', contact: '', source: '', assumptions: { price: '', rent: '', rehab: 0, arv: '' } };
  modal(p ? 'Edit property' : 'Add a property', `<form id="property-form" data-id="${p ? p.id : ''}"><div class="dialog-form">
  <label class="full">Property address<input class="field" name="address" required maxlength="160" value="${E(v.address)}" placeholder="e.g. 248 Maple Grove"></label>
  <label>City, state<input class="field" name="city" required maxlength="100" value="${E(v.city)}" placeholder="e.g. Indianapolis, IN"></label>
  <label>ZIP code<input class="field" name="zip" maxlength="10" inputmode="numeric" value="${E(v.zip || '')}" placeholder="e.g. 46220"></label>
  ${p ? '' : `<div class="full lookup-row"><button type="button" class="button" data-action="lookup-address">${ico('search')}Look up this address</button><small class="muted">Fills in building facts plus value and rent estimates${state.settings.dataServer ? ' (uses up to 3 property-data lookups)' : ' (demo data until your data server is connected)'}.</small></div>`}
  <label>Property type<select name="type" class="select">${['Single family', 'Duplex', 'Triplex', 'Fourplex', 'Multifamily (5+)', 'Condo', 'Townhouse', 'Land', 'Commercial'].map(t => opt(t, v.type)).join('')}</select></label>
  ${p ? '' : `<label>Purchase price ($)<input class="field" type="number" min="1" max="1000000000" step="any" name="price" required></label><label>Monthly rent estimate ($)<input class="field" type="number" min="0" max="10000000" step="any" name="rent" required></label><label>Renovation budget ($)<input class="field" type="number" min="0" step="any" name="rehab" value="0" required></label><label>After-repair value ($, optional)<input class="field" type="number" min="0" step="any" name="arv" placeholder="Defaults to price + renovation"></label>`}
  <label>Strategy<select class="select" name="strategy">${['Rental', 'BRRRR', 'Flip', 'Wholesale'].map(s => opt(s, v.strategy, strategyName(s))).join('')}</select></label>
  <label>Linked person<select class="select" name="contact"><option value="">No person linked</option>${state.contacts.map(c => opt(c.id, v.contact, c.name)).join('')}</select></label>
  <label>Bedrooms<input class="field" type="number" min="0" max="500" name="beds" value="${v.beds}" required></label>
  <label>Bathrooms<input class="field" type="number" min="0" max="500" step=".5" name="baths" value="${v.baths}" required></label>
  <label>Area (sqft)<input class="field" type="number" min="1" max="10000000" name="sqft" value="${v.sqft}" required></label>
  <label>Year built<input class="field" type="number" min="1600" max="2100" name="year" value="${E(v.year)}"></label>
  <label class="full">Source / listing link<input class="field" name="source" maxlength="200" value="${E(v.source)}" placeholder="e.g. Agent referral, listing URL"></label>
  </div><p class="modal-note">${p ? 'Financial assumptions are edited in the deal lab.' : 'We’ll open the deal lab with editable starter assumptions for financing and expenses (3% closing, 1.2% taxes). Replace them with real quotes before relying on the analysis.'}</p>${actions(p ? 'Save changes' : 'Create property')}</form>`);
}

export function contactForm(cid) {
  const c = findContact(cid) || { name: '', type: 'Buyer', stage: 'New lead', source: '', email: '', phone: '', market: '', budget: 0, preapproved: 0, timeline: '', minBeds: 0, strategy: 'Rental', minCoc: 6, lastContact: '', note: '', tags: [], birthday: '', buyMax: 0, buyAreas: '', buyStrategies: [] };
  const linked = cid ? state.deals.filter(d => d.client === cid) : [];
  modal(cid ? c.name : 'Add a client or contact', `<form id="contact-form" data-id="${cid || ''}"><div class="dialog-form">
  <label>Full name<input class="field" name="name" value="${E(c.name)}" maxlength="100" required></label>
  <label>Type<select class="select" name="type" id="contact-type">${CONTACT_TYPES.map(v => opt(v, c.type)).join('')}</select></label>
  <label>Stage<select class="select" name="stage">${CLIENT_STAGES.map(v => opt(v, c.stage)).join('')}</select></label>
  <label>Lead source<input class="field" name="source" value="${E(c.source)}" maxlength="60" placeholder="Referral, website, open house…"></label>
  <label>Email<input class="field" name="email" type="email" value="${E(c.email)}" maxlength="200"></label>
  <label>Phone<input class="field" name="phone" type="tel" value="${E(c.phone)}" maxlength="40"></label>
  <label>Market / area<input class="field" name="market" value="${E(c.market)}" maxlength="80" placeholder="City or neighborhood"></label>
  <label>Last contacted<input class="field" type="date" name="lastContact" value="${E(c.lastContact)}" max="${today()}"></label>
  <fieldset class="full sub-fields" data-for="buyer"><legend>Buyer details</legend><div class="dialog-form">
  <label>Budget ($)<input class="field" name="budget" type="number" value="${c.budget || ''}" min="0" step="any"></label>
  <label>Pre-approved amount ($)<input class="field" name="preapproved" type="number" value="${c.preapproved || ''}" min="0" step="any"></label>
  <label>Timeline<select class="select" name="timeline">${['', '0–3 months', '3–6 months', '6–12 months', '12+ months'].map(v => opt(v, c.timeline, v || 'Not set')).join('')}</select></label>
  <label>Minimum bedrooms<input class="field" name="minBeds" type="number" value="${c.minBeds || ''}" min="0" max="20"></label></div></fieldset>
  <fieldset class="full sub-fields" data-for="cash"><legend>Cash buyer criteria</legend><div class="dialog-form">
  <label>Buys up to ($)<input class="field" name="buyMax" type="number" value="${c.buyMax || ''}" min="0" step="any"></label>
  <label>Areas they buy in<input class="field" name="buyAreas" value="${E(c.buyAreas || '')}" maxlength="200" placeholder="e.g. Indianapolis, Lawrence, 46218"></label>
  <div class="full check-group"><span>Strategies</span>${['Rental', 'BRRRR', 'Flip', 'Wholesale'].map(s => `<label class="check-label"><input type="checkbox" name="buyStrategies" value="${s}" ${(c.buyStrategies || []).includes(s) ? 'checked' : ''}> ${strategyName(s)}</label>`).join('')}</div></div></fieldset>
  <label>Tags<input class="field" name="tags" value="${E((c.tags || []).join(', '))}" maxlength="200" placeholder="e.g. first-time buyer, VA loan"></label>
  <label>Birthday<input class="field" type="date" name="birthday" value="${E(c.birthday || '')}"></label>
  <fieldset class="full sub-fields" data-for="investor"><legend>Investment criteria</legend><div class="dialog-form">
  <label>Strategy<select class="select" name="strategy">${['Rental', 'BRRRR', 'Flip', 'Wholesale'].map(s => opt(s, c.strategy, strategyName(s))).join('')}</select></label>
  <label>Target cash-on-cash (%)<input class="field" name="minCoc" type="number" min="0" max="1000" value="${c.minCoc}" step="any"></label></div></fieldset>
  <label class="full">Notes<textarea class="field" name="note" rows="3" maxlength="3000">${E(c.note)}</textarea></label>
  ${cid ? '' : `<label class="full">Follow-up plan<select class="select" name="plan"><option value="">Don't start a plan</option>${state.templates.plans.map(p => `<option value="${E(p.id)}">${E(p.name)} · ${p.steps.length} steps</option>`).join('')}</select></label>`}</div>
  ${linked.length ? `<div class="linked-deals"><h3>Transactions</h3>${linked.map(d => `<button type="button" class="client-chip" data-action="open-deal" data-id="${d.id}"><span><b>${E(d.name)}</b><small>${E(d.stage)} · ${money(d.price || d.listPrice)}</small></span></button>`).join('')}</div>` : ''}
  <div class="dialog-actions">${cid ? `<button type="button" class="button danger-text" data-action="delete-contact" data-id="${cid}">${ico('trash')}Delete</button>` : ''}<span style="flex:1"></span><button type="button" class="button" data-action="close">Cancel</button><button type="submit" class="button primary">Save</button></div></form>`, true);
  syncContactFields();
}
export function syncContactFields() {
  const t = document.getElementById('contact-type')?.value || '';
  document.querySelectorAll('.sub-fields').forEach(f => { f.hidden = f.dataset.for === 'buyer' ? !/Buyer/.test(t) : f.dataset.for === 'cash' ? !/Cash buyer|Investor/.test(t) : !/Investor/.test(t); });
}

export function taskForm(tid, preset = {}) {
  const t = state.tasks.find(x => x.id === tid) || { title: '', property: preset.deal || preset.contact ? (preset.property || '') : ui.selected, detail: '', due: '', deal: preset.deal || '', contact: preset.contact || '' };
  modal(tid ? 'Edit action' : 'Create a next action', `<form id="task-form" data-id="${tid || ''}"><input type="hidden" name="deal" value="${E(t.deal || '')}"><input type="hidden" name="contact" value="${E(t.contact || '')}"><div class="dialog-form">${t.deal ? `<p class="full small muted">For transaction: <b>${E(state.deals.find(x => x.id === t.deal)?.name || '')}</b></p>` : ''}${t.contact && !t.deal ? `<p class="full small muted">For client: <b>${E(findContact(t.contact)?.name || '')}</b></p>` : ''}
  <label class="full">Action<input class="field" name="title" required maxlength="150" value="${E(t.title)}" placeholder="e.g. Request current insurance quote"></label>
  <label>Property<select class="select" name="property"><option value="">No property</option>${state.properties.map(p => opt(p.id, t.property, p.address)).join('')}</select></label>
  <label>Due date<input class="field" type="date" name="due" value="${E(t.due)}"></label>
  <label>Repeat<select class="select" name="repeat">${[['', 'Does not repeat'], ['weekly', 'Every week'], ['monthly', 'Every month'], ['yearly', 'Every year']].map(([v, l]) => opt(v, t.repeat || '', l)).join('')}</select></label>
  <div class="full quick-dates">${[['Today', 0], ['Tomorrow', 1], ['In 3 days', 3], ['Next week', 7]].map(([l, n]) => `<button type="button" class="filter" data-action="quick-due" data-value="${n}">${l}</button>`).join('')}</div>
  <label class="full">Details<textarea class="field" name="detail" maxlength="1000" rows="3" placeholder="What needs to be checked?">${E(t.detail)}</textarea></label></div>
  ${actions(tid ? 'Save action' : 'Create action', tid ? `<button type="button" class="button danger-text" data-action="delete-task" data-id="${tid}">${ico('trash')}Delete</button>` : '')}</form>`);
}

export function actualsForm(pid) {
  const p = findProperty(pid), a = p.actuals || {};
  modal(`Actuals · ${p.address}`, `<form id="actuals-form" data-id="${pid}"><div class="dialog-form">
  <label>Acquired on<input class="field" type="date" name="acquired" value="${E(a.acquired || '')}" max="${today()}"></label>
  <label>Current value estimate ($)<input class="field" type="number" min="0" step="any" name="value" value="${a.value || ''}"></label>
  <label>Actual monthly rent collected ($)<input class="field" type="number" min="0" step="any" name="rent" value="${a.rent || ''}"></label>
  <label>Actual monthly operating expenses ($)<input class="field" type="number" min="0" step="any" name="expenses" value="${a.expenses || ''}"></label></div>
  <p class="modal-note">Enter averages from your records (exclude the mortgage payment from expenses; Keyline subtracts it). Forecast: ${money(analyze(withDefaults(p.assumptions)).monthly)}/mo.</p>${actions('Save actuals')}</form>`);
}

export function contactMatches(cid) {
  const c = findContact(cid);
  if (/Buyer/.test(c.type) && !/Investor/.test(c.type)) {
    const list = buyerMatches(c);
    return modal(`Matching properties · ${c.name}`, `<p class="small muted">Criteria: ${E(c.market || 'any market')}, up to ${money(c.preapproved || c.budget)}${c.minBeds ? `, ${c.minBeds}+ bedrooms` : ''}.</p>${list.map(({ p, checks, score }) => `<div class="match match-row"><img src="${photoSrc(p)}" alt=""><div><strong>${E(p.address)} · ${money(p.assumptions.price)}</strong><div class="pill-row">${checks.map(([label, ok]) => `<span class="tag ${ok ? '' : 'amber'}">${ok ? '✓' : '✗'} ${label}</span>`).join('')}</div><button class="text-button" data-action="modal-deal" data-id="${p.id}">Open property</button></div><b class="score">${Math.round(score * 100)}%</b></div>`).join('') || '<p class="muted">No active properties.</p>'}`);
  }
  const list = state.properties.filter(p => p.stage !== 'Closed').map(p => {
    const a = analyze(withDefaults(p.assumptions));
    const checks = [['Market', !!c.market && p.city.toLowerCase().includes(c.market.toLowerCase())], ['Price', p.assumptions.price <= c.budget], ['Strategy', p.strategy === c.strategy], ...(!['Flip', 'Wholesale'].includes(c.strategy) ? [['Return', a.coc != null && a.coc >= c.minCoc]] : [])];
    return { p, checks, score: checks.filter(x => x[1]).length / checks.length };
  }).sort((x, y) => y.score - x.score);
  modal(`Matching deals · ${c.name}`, `<p class="small muted">Criteria: ${E(c.market || 'any market')}, up to ${money(c.budget)}, ${E(strategyName(c.strategy))}${!['Flip', 'Wholesale'].includes(c.strategy) ? `, cash-on-cash ≥ ${c.minCoc}%` : ''}.</p>${list.map(({ p, checks, score }) => `<div class="match match-row"><img src="${photoSrc(p)}" alt=""><div><strong>${E(p.address)} · ${money(p.assumptions.price)}</strong><div class="pill-row">${checks.map(([label, ok]) => `<span class="tag ${ok ? '' : 'amber'}">${ok ? '✓' : '✗'} ${label}</span>`).join('')}</div><button class="text-button" data-action="modal-deal" data-id="${p.id}">Review this property</button></div><b class="score">${Math.round(score * 100)}%</b></div>`).join('') || '<p class="muted">No active properties.</p>'}`);
}

export function photoDialog(pid) {
  const p = findProperty(pid);
  modal('Property photo', `<div class="photo-choices">${[1, 2, 3].map(n => `<button class="photo-choice ${!p.photoData && p.photo === n ? 'on' : ''}" data-action="pick-photo" data-id="${pid}" data-value="${n}"><img src="assets/house-${n}.jpg" alt="Stock photo ${n}"></button>`).join('')}${p.photoData ? `<button class="photo-choice on"><img src="${p.photoData}" alt="Uploaded photo"></button>` : ''}</div>
  <label class="button upload-btn">${ico('upload')}Upload your own photo<input type="file" accept="image/*" id="photo-upload" data-id="${pid}" hidden></label><p class="modal-note">Uploaded photos are resized and stored in this browser with the property.</p>`);
}

export function settingsDialog() {
  modal('Workspace & data', `<form id="settings-form"><div class="dialog-form"><label>Workspace name<input class="field" name="workspace" maxlength="60" value="${E(state.settings.workspace)}"></label><label>Your name<input class="field" name="owner" maxlength="60" value="${E(state.settings.owner)}"></label>
  <label>I use Keyline as<select class="select" name="mode">${[['agent', 'A real estate agent'], ['investor', 'An investor'], ['both', 'Both']].map(([v, l]) => opt(v, state.settings.mode, l)).join('')}</select></label>
  <label>Annual GCI goal ($)<input class="field" type="number" min="0" step="any" name="gciGoal" value="${state.settings.gciGoal}"></label>
  <label>Appearance<select class="select" name="theme">${[['system', 'Match system'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => opt(v, state.settings.theme, l)).join('')}</select></label></div>
  <div class="data-actions"><button type="button" class="button" data-action="backup">${ico('download')}Export backup (.json)</button><label class="button">${ico('upload')}Restore from backup<input type="file" accept="application/json,.json" id="import-file" hidden></label><button type="button" class="button" data-action="export-csv">${ico('download')}Properties (.csv)</button></div>
  <div class="danger-zone"><h3>Start over</h3><p class="micro muted">Both options replace everything in this browser. Export a backup first. You can undo right after.</p><div class="button-row" style="margin-top:10px"><button type="button" class="button" data-action="reset-sample">Load sample workspace</button><button type="button" class="button danger-text" data-action="reset-empty">${ico('trash')}Start empty</button></div></div>
  ${actions('Save')}</form>`);
}

// ---------- Command palette ----------
export function palette() {
  modal('Quick find', `<input class="field palette-input" id="palette-input" placeholder="Search properties, people, actions or pages…" autocomplete="off"><div id="palette-results" class="palette-results" role="listbox"></div><p class="micro muted" style="margin-top:10px">↑ ↓ to move · Enter to open · Esc to close</p>`);
  paletteResults('');
  document.getElementById('palette-input')?.focus(); // opened to type, so bring up the keyboard
}
const PAGES = [['overview', 'Overview'], ['contacts', 'Clients'], ['transactions', 'Transactions'], ['opportunities', 'Properties'], ['market', 'Market'], ['map', 'Map'], ['lab', 'Deal analysis'], ['pipeline', 'Acquisitions'], ['tasks', 'Next actions'], ['compare', 'Compare'], ['portfolio', 'Portfolio'], ['calculators', 'Calculators']];
export function paletteItems(q) {
  q = q.toLowerCase().trim();
  const items = [
    ...state.properties.map(p => ({ label: p.address, sub: `${p.city} · ${strategyName(p.strategy)} · ${p.stage}`, icon: 'building', action: 'deal', id: p.id, hay: `${p.address} ${p.city} ${p.type} ${p.stage}` })),
    ...state.deals.map(d => ({ label: d.name, sub: `Transaction · ${d.stage} · ${d.address}`, icon: 'doc', action: 'open-deal', id: d.id, hay: `${d.name} ${d.address} ${d.stage}` })),
    ...state.contacts.map(c => ({ label: c.name, sub: `${c.type} · ${c.stage}`, icon: 'people', action: 'edit-contact', id: c.id, hay: `${c.name} ${c.role} ${c.market} ${c.email}` })),
    ...PAGES.map(([v, l]) => ({ label: `Go to ${l}`, sub: 'Page', icon: 'arrow', action: 'nav', view: v, hay: l })),
    { label: 'Add property', sub: 'Action · N', icon: 'plus', action: 'new-property', hay: 'new add property create' },
    { label: 'Add next action', sub: 'Action · T', icon: 'plus', action: 'new-task', hay: 'new add task action todo' },
    { label: 'Add client', sub: 'Action', icon: 'plus', action: 'new-contact', hay: 'new add person client contact buyer seller investor agent lead' },
    { label: 'New transaction', sub: 'Action', icon: 'plus', action: 'new-deal', hay: 'new transaction deal listing buyer seller contract' },
    { label: 'Export backup', sub: 'Data', icon: 'download', action: 'backup', hay: 'export backup download json' },
    { label: 'Restore backup / settings', sub: 'Data', icon: 'gear', action: 'settings', hay: 'import restore settings workspace reset' },
    { label: 'Take the tour', sub: 'Help', icon: 'spark', action: 'tour', hay: 'tour help guide intro welcome slides how' },
  ];
  return (q ? items.filter(i => i.hay.toLowerCase().includes(q) || i.label.toLowerCase().includes(q)) : items.filter(i => i.sub.startsWith('Action') || i.icon === 'arrow').slice(0, 9)).slice(0, 9);
}
export function paletteResults(q) {
  const box = document.getElementById('palette-results');
  if (!box) return;
  const items = paletteItems(q);
  box.innerHTML = items.map((i, n) => `<button class="palette-item ${n === 0 ? 'active' : ''}" role="option" data-action="${i.action}" ${i.id ? `data-id="${i.id}"` : ''} ${i.view ? `data-view="${i.view}"` : ''} data-palette>${ico(i.icon)}<span><b>${E(i.label)}</b><small>${E(i.sub)}</small></span></button>`).join('') || '<p class="muted small" style="padding:12px">No matches.</p>';
}

// ---------- Printable brief ----------
export function brief(pid) {
  const p = findProperty(pid), h = headline(p);
  modal('Property decision brief', `<div class="brief-header"><img src="${photoSrc(p)}" alt=""><div><span class="tag">${E(p.stage)}</span><h2>${E(p.address)}</h2><p class="small muted">${E(p.city)} · ${E(strategyName(p.strategy))}</p></div></div>
  <div class="brief-grid"><div><small>Purchase price</small><b>${money(p.assumptions.price)}</b></div><div><small>${h.primaryLabel}</small><b>${money(h.primary)}</b></div><div><small>${h.secondaryLabel}</small><b>${h.secondary === Infinity ? '∞' : pct(h.secondary)}</b></div></div>
  <div class="evidence"><h3>A one-page brief for your investor, lender or partner</h3><p>Includes photo, key metrics, every assumption, scenarios, the 10-year projection, comps, notes and open actions. Use your browser’s print dialog to save it as a PDF.</p></div>
  <div class="dialog-actions"><button class="button" data-action="download-brief-txt" data-id="${pid}">${ico('download')}Plain text</button><span style="flex:1"></span><button class="button primary" data-action="print-brief" data-id="${pid}">${ico('print')}${EMBEDDED ? 'View brief' : 'Print / save PDF'}</button></div>`);
}

export function briefHtml(pid) {
  const p = findProperty(pid), a = withDefaults(p.assumptions), r = analyze(a), c = findContact(p.contact);
  const t = p.strategy, b = brrrr(a), f = flip(a), ws = wholesale(a), pr = ['Rental', 'BRRRR'].includes(t) ? project(a) : null, cv = compValue(p.comps || [], p.sqft);
  const kpis = t === 'Wholesale' ? [['Max allowable offer', money(ws.mao)], ['Your net fee', money(ws.profit)], ['Spread', money(ws.spread)], ['Cash at risk', money(ws.atRisk)]]
    : t === 'Flip' ? [['Project profit', money(f.profit)], ['Return on cash', pct(f.roi)], ['Annualized', pct(f.annualized)], ['Cash needed', money(f.cashNeeded)]]
    : t === 'BRRRR' ? [['Cash left in deal', money(Math.max(0, b.cashLeft))], ['Cash flow after refi', money(b.monthly) + '/mo'], ['Cash-on-cash', b.infinite ? '∞' : pct(b.coc)], ['Capital recovered', pct(b.recovered, 0)]]
      : [['Monthly cash flow', money(r.monthly)], ['Cash-on-cash', pct(r.coc)], ['Cap rate', pct(r.capRate)], [`${a.holdYears}-yr IRR`, pct(pr.irr)]];
  const sc = ['downside', 'base', 'upside'].map(k => { const s = scenario(a, k); return [k, t === 'Wholesale' ? money(wholesale(s).profit) : t === 'Flip' ? money(flip(s).profit) : t === 'BRRRR' ? money(brrrr(s).monthly) : money(analyze(s).monthly)]; });
  const used = Object.entries(FIELDS).filter(([k]) => t === 'Wholesale' ? ['price', 'arv', 'rehab', 'assignFee', 'wsRule', 'emd', 'wsCosts'].includes(k) : t === 'Flip' ? ['price', 'closing', 'rehab', 'arv', 'flipLoanPct', 'flipRate', 'flipPoints', 'selling', 'holding', 'holdMonths'].includes(k) : !['flipLoanPct', 'flipRate', 'flipPoints', 'holding', 'holdMonths', 'assignFee', 'wsRule', 'emd', 'wsCosts', ...(t === 'Rental' ? ['refiLtv', 'refiRate', 'refiYears', 'refiClosing', 'refiMonths'] : [])].includes(k));
  const tasks = state.tasks.filter(x => x.property === p.id && !x.done);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${E(p.address)} · Keyline brief</title><style>
  @page{size:letter;margin:14mm}*{box-sizing:border-box}body{font:12px/1.5 'DM Sans',system-ui,sans-serif;color:#1c2e2b;margin:0;padding:24px;max-width:820px;margin:auto}
  h1{font:800 24px Manrope,system-ui,sans-serif;margin:0;letter-spacing:-.5px}h2{font:750 14px Manrope,system-ui,sans-serif;margin:18px 0 8px;border-bottom:1px solid #dfe6dc;padding-bottom:5px}
  .head{display:flex;gap:16px;align-items:center}.head img{width:150px;height:105px;object-fit:cover;border-radius:8px}.muted{color:#66736f}.brand{font-weight:800;color:#28654e;letter-spacing:-.3px}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:14px}.kpis div{background:#f0f5e9;border-radius:6px;padding:9px}.kpis small{display:block;color:#66736f}.kpis b{font-size:16px}
  table{width:100%;border-collapse:collapse}td,th{padding:4px 6px;border-bottom:1px solid #eef1ec;text-align:left}td:last-child,th:last-child{text-align:right}
  .cols{display:grid;grid-template-columns:1fr 1fr;gap:20px}.note{font-size:10px;color:#7a877d;margin-top:18px;line-height:1.6}@media print{body{padding:0}.noprint{display:none}}
  .brief-brand{display:flex;justify-content:space-between;align-items:center;gap:12px;padding-bottom:10px;border-bottom:2px solid #0b6e69}.brief-brand>span{font:700 11px system-ui;letter-spacing:.08em;text-transform:uppercase;color:#0b6e69}.brand-head{display:flex;align-items:center;gap:10px}.brand-head img{width:44px;height:44px;object-fit:contain}.brand-mono{display:grid;place-items:center;width:40px;height:40px;border-radius:8px;background:#0b6e69;color:#fff;font:700 18px system-ui}.brand-head b{display:block;font-size:14px}.brand-head small{display:block;color:#66736f;font-size:11px}
  .noprint{position:fixed;top:12px;right:12px;background:#28654e;color:#fff;border:0;border-radius:6px;padding:9px 14px;font:600 13px system-ui;cursor:pointer}</style></head><body>
  <button class="noprint" onclick="print()">Print / Save PDF</button>
  ${brandBlock()}<div class="head" style="margin-top:10px"><img src="${photoSrc(p)}" alt=""><div><h1>${E(p.address)}</h1><div class="muted">${E(p.city)} · ${E(p.type)} · ${p.beds} bd · ${p.baths} ba · ${count(p.sqft)} sqft${p.year ? ' · built ' + p.year : ''}</div><div style="margin-top:6px"><b>${E(strategyName(t))}</b> · Stage: ${E(p.stage)} · Prepared ${new Date().toLocaleDateString()}${c ? ` · Contact: ${E(c.name)}` : ''}</div></div></div>
  <div class="kpis">${kpis.map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`).join('')}</div>
  <div class="cols"><div><h2>Assumptions</h2><table>${used.filter(([k]) => (!['ioYears', 'balloonYears'].includes(k) || (k === 'ioYears' ? a.loanType === 1 : a.loanType === 2)) && (!['adr', 'occupancy', 'cleaningFee', 'avgStay', 'platformFee', 'strMgmt', 'strSupplies', 'furnishing'].includes(k) || a.incomeType === 1)).map(([k, [label, unit]]) => `<tr><td>${label.replace(/[¹²³]/g, '')}</td><td>${unit === 'type' ? (k === 'incomeType' ? INCOME_TYPES[a.incomeType] || INCOME_TYPES[0] : LOAN_TYPES[a.loanType] || LOAN_TYPES[0]) : unit === '$' ? money(a[k]) : `${a[k]} ${unit}`}</td></tr>`).join('')}${t === 'Flip' ? `<tr><td>Lender funds renovation</td><td>${a.flipRehabFinanced ? 'Yes' : 'No'}</td></tr>` : ''}</table></div>
  <div><h2>${t === 'Wholesale' ? 'Assignment' : t === 'Flip' ? 'Profit' : 'Operating'} summary</h2><table>${t === 'Wholesale' ? `<tr><td>After-repair value</td><td>${money(a.arv)}</td></tr><tr><td>Buyer ceiling (${a.wsRule}%) − repairs</td><td>${money(ws.buyerMax)}</td></tr><tr><td>Contract price</td><td>${money(-a.price)}</td></tr><tr><td>Spread</td><td>${money(ws.spread)}</td></tr><tr><td>Assignment fee</td><td>${money(ws.fee)}</td></tr><tr><td>Your costs</td><td>${money(-a.wsCosts)}</td></tr><tr><td><b>Net to you</b></td><td><b>${money(ws.profit)}</b></td></tr>` : t === 'Flip' ? `<tr><td>Sale value</td><td>${money(a.arv)}</td></tr><tr><td>Purchase + closing</td><td>${money(-(a.price + a.closing))}</td></tr><tr><td>Renovation</td><td>${money(-a.rehab)}</td></tr><tr><td>Carry</td><td>${money(-f.holding)}</td></tr><tr><td>Loan points + interest</td><td>${money(-(f.points + f.interest))}</td></tr><tr><td>Selling costs</td><td>${money(-f.saleCosts)}</td></tr><tr><td><b>Profit</b></td><td><b>${money(f.profit)}</b></td></tr>`
    : `<tr><td>Gross rent / yr</td><td>${money(r.gross)}</td></tr><tr><td>Vacancy</td><td>${money(-r.vacancyLoss)}</td></tr><tr><td>Operating expenses</td><td>${money(-r.operating)}</td></tr><tr><td><b>NOI</b></td><td><b>${money(r.noi)}</b></td></tr><tr><td>Debt service${t === 'BRRRR' ? ' (after refi)' : ''}</td><td>${money(-(t === 'BRRRR' ? b.newDebtMonthly * 12 : r.debt))}</td></tr><tr><td>CapEx reserve</td><td>${money(-r.capex)}</td></tr><tr><td><b>Annual cash flow</b></td><td><b>${money(t === 'BRRRR' ? b.cashflow : r.cashflow)}</b></td></tr><tr><td>DSCR</td><td>${r.dscr == null ? '—' : r.dscr.toFixed(2) + '×'}</td></tr><tr><td>1% rule</td><td>${pct(r.onePercent, 2)}</td></tr>`}</table>
  <h2>Scenarios</h2><table>${sc.map(([k, v]) => `<tr><td>${k[0].toUpperCase() + k.slice(1)}</td><td>${v}${['Rental', 'BRRRR'].includes(t) ? '/mo' : ''}</td></tr>`).join('')}</table></div></div>
  ${pr ? `<h2>${a.holdYears}-year projection</h2><table><tr><th>Year</th><th>Cash flow</th><th>Loan balance</th><th>Value</th><th>Equity</th></tr>${pr.rows.filter(x => x.year === 1 || x.year % 2 === 0 || x.year === pr.rows.length).map(x => `<tr><td>${x.year}</td><td>${money(x.cashflow)}</td><td>${money(x.balance)}</td><td>${money(x.value)}</td><td>${money(x.equity)}</td></tr>`).join('')}</table><p class="muted">IRR ${pct(pr.irr)} · equity multiple ${pr.equityMultiple == null ? '—' : pr.equityMultiple.toFixed(2) + '×'} · total profit ${money(pr.totalProfit)}. Appreciation ${a.appreciation}%/yr, rent growth ${a.rentGrowth}%/yr, expense growth ${a.expenseGrowth}%/yr.</p>` : ''}
  ${cv ? `<h2>Comparable sales</h2><table><tr><th>Address</th><th>Sold</th><th>Price</th><th>$ / sqft</th></tr>${p.comps.map(x => `<tr><td>${E(x.address)}</td><td>${fmtDate(x.date)}</td><td>${money(x.price)}</td><td>${money(x.price / x.sqft)}</td></tr>`).join('')}</table><p class="muted">Median ${money(cv.median)}/sqft → ${money(cv.value)} for ${count(p.sqft)} sqft.</p>` : ''}
  <h2>Notes & next actions</h2><p>${E(p.note || '—')}</p>${tasks.length ? `<ul>${tasks.map(x => `<li>${E(x.title)}${x.due ? ` (due ${fmtDate(x.due)})` : ''}${x.detail ? ` — ${E(x.detail)}` : ''}</li>`).join('')}</ul>` : ''}
  <p class="note">Figures are user-entered assumptions, not verified market data, an appraisal or investment advice. Results are before income tax and depreciation. ${p.custom ? 'User-entered property.' : 'Fictional sample property; photo is illustrative.'} Source: ${E(p.source || '—')}.</p></body></html>`;
}

function brandBlock() {
  const b = state.settings.branding;
  const has = b.name || b.brokerage || b.logoData || b.phone || b.email;
  if (!has) return '<div class="brand">keyline · property decision brief</div>';
  return `<div class="brief-brand">${brandHeader()}<span>Property decision brief</span></div>`;
}

export function briefText(pid) {
  const p = findProperty(pid), a = withDefaults(p.assumptions), r = analyze(a);
  return ['KEYLINE · PROPERTY DECISION BRIEF', p.address, p.city, `Prepared: ${new Date().toISOString()}`, '', `Strategy: ${strategyName(p.strategy)} · Stage: ${p.stage}`, '',
    `Purchase price: ${money(a.price)}`, `Monthly cash flow: ${money(r.monthly)}`, `Cash-on-cash: ${pct(r.coc)}`, `Cap rate: ${pct(r.capRate)}`, `Cash invested: ${money(r.cash)}`, `Flip profit: ${money(flip(a).profit)}`, `BRRRR cash left in deal: ${money(Math.max(0, brrrr(a).cashLeft))}`, '',
    'ASSUMPTIONS', ...Object.entries(FIELDS).map(([k, [label, unit]]) => `${label.replace(/[¹²³]/g, '')}: ${unit === 'type' ? (k === 'incomeType' ? INCOME_TYPES[a.incomeType] || INCOME_TYPES[0] : LOAN_TYPES[a.loanType] || LOAN_TYPES[0]) : `${a[k]} ${unit}`}`), '', `NOTES: ${p.note}`, '',
    'Figures are assumptions, not verified data or advice.'].join('\n');
}

// ---------- Exports ----------
export function exportCSV() {
  const cols = ['Address', 'City', 'Type', 'Beds', 'Baths', 'Sqft', 'Strategy', 'Stage', 'Price', 'Monthly rent', 'ARV', 'Renovation', 'Monthly cash flow', 'Cash-on-cash %', 'Cap rate %', 'Flip profit', 'BRRRR cash left', 'Wholesale net fee', 'Linked person', 'Source'];
  const rows = state.properties.map(p => { const a = withDefaults(p.assumptions), r = analyze(a); return [p.address, p.city, p.type, p.beds, p.baths, p.sqft, p.strategy, p.stage, a.price, a.rent, a.arv, a.rehab, r.monthly.toFixed(2), r.coc?.toFixed(2) ?? '', r.capRate.toFixed(2), flip(a).profit.toFixed(2), Math.max(0, brrrr(a).cashLeft).toFixed(2), wholesale(a).profit.toFixed(2), findContact(p.contact)?.name || '', p.source]; });
  const safe = v => { let s = String(v ?? ''); if (/^[=+@\t\r]/.test(s) || (/^-\D/.test(s))) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  download([cols, ...rows].map(row => row.map(safe).join(',')).join('\r\n'), `keyline-properties-${today()}.csv`, 'text/csv');
}

export function researchText() {
  return ['KEYLINE · RESEARCH & PRODUCT DIRECTION', 'Official sources reviewed: November 28, 2026. Vendor-described features; not hands-on testing.', '',
    'COMPETITOR BENCHMARKS', ...competitors.map(c => `${c[0]} (${c[1]})\nStrength: ${c[2]}\nLesson: ${c[3]}\nSource: ${c[4]}\n`),
    'WORKING NOW: rental/BRRRR/flip underwriting, projections with IRR, sensitivity, max offer, comps, pipeline, dated actions, compare, portfolio actuals, printable briefs, backup/restore, offline install.',
    'NEXT: accounts, shared database, roles, licensed property data, source timestamps, documents, CRM import.', 'LATER: forecast-vs-actual learning, field capture, shared deal rooms, grounded assistant.'].join('\n');
}
