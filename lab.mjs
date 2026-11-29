// Deal lab: editable assumptions on the left, live analysis on the right.
import { analyze, scenario, project, brrrr, flip, wholesale, maxOffer, sensitivity, compValue, withDefaults, LOAN_TYPES, INCOME_TYPES } from './finance.mjs';
import { rentRollTab, rehabTab } from './units.mjs';
import { buyersCard } from './buyers.mjs';
import { state, ui, STAGES, findContact } from './store.mjs';
import { E, ico, money, pct, compact, count, tone, fmtDate, ring, isMobile } from './ui.mjs';
import { areaChart, hbars, segBar } from './charts.mjs';
import { researchTab } from './map.mjs';

export const photoSrc = p => p.photoData || `assets/house-${p.photo || 1}.jpg`;
export const strategyName = s => ({ Rental: 'Buy & hold', BRRRR: 'BRRRR', Flip: 'Fix & flip', Wholesale: 'Wholesale' }[s] || s);
const noHold = t => t === 'Flip' || t === 'Wholesale';
export const currentProperty = () => state.properties.find(p => p.id === ui.selected) || state.properties[0];

export const FIELDS = {
  price: ['Purchase price', '$', 1, 1e9], rent: ['Monthly rent', '$', 0, 1e7], arv: ['After-repair value', '$', 0, 1e9],
  closing: ['Closing costs', '$', 0, 1e8], rehab: ['Renovation budget', '$', 0, 1e8],
  down: ['Down payment', '%', 0, 100], rate: ['Interest rate', '%', 0, 40], years: ['Loan term', 'yr', 1, 50], vacancy: ['Vacancy', '%', 0, 100],
  taxes: ['Annual taxes', '$', 0, 1e8], insurance: ['Annual insurance', '$', 0, 1e8], management: ['Management¹', '%', 0, 100],
  maintenance: ['Maintenance²', '%', 0, 100], capex: ['CapEx reserve²', '%', 0, 100], hoa: ['Monthly HOA', '$', 0, 1e7], utilities: ['Monthly utilities', '$', 0, 1e7],
  appreciation: ['Appreciation / yr', '%', -50, 50], rentGrowth: ['Rent growth / yr', '%', -50, 50], expenseGrowth: ['Expense growth / yr', '%', -50, 50],
  holdYears: ['Hold period', 'yr', 1, 40], selling: ['Selling costs', '%', 0, 100],
  refiLtv: ['Refinance LTV', '%', 0, 100], refiRate: ['Refi interest rate', '%', 0, 40], refiYears: ['Refi term', 'yr', 1, 50],
  refiClosing: ['Refi closing costs', '$', 0, 1e7], refiMonths: ['Months to refinance', 'mo', 0, 60],
  flipLoanPct: ['Loan (% of price)', '%', 0, 100], flipRate: ['Loan rate (interest-only)', '%', 0, 40], flipPoints: ['Lender points', '%', 0, 20],
  holding: ['Monthly carry costs³', '$', 0, 1e7], holdMonths: ['Holding period', 'mo', 0, 120],
  incomeType: ['Rental income', 'type', 0, 1], adr: ['Average nightly rate', '$', 0, 1e5], occupancy: ['Occupancy', '%', 0, 100], cleaningFee: ['Cleaning fee per stay', '$', 0, 1e5], avgStay: ['Average stay', 'nights', 1, 365],
  platformFee: ['Platform fee', '%', 0, 50], strMgmt: ['STR management', '%', 0, 100], strSupplies: ['Supplies & extra utilities / mo', '$', 0, 1e6], furnishing: ['Furnishing & setup', '$', 0, 1e8],
  loanType: ['Loan type', 'type', 0, 4], ioYears: ['Interest-only period', 'yr', 0, 50], balloonYears: ['Balloon due after', 'yr', 0, 50], loanPoints: ['Loan points', '%', 0, 20],
  assignFee: ['Your assignment fee', '$', 0, 1e7], wsRule: ['Buyer rule (% of ARV)', '%', 0, 100], emd: ['Earnest money deposit', '$', 0, 1e7], wsCosts: ['Your costs (marketing, title)', '$', 0, 1e7],
};

const SECTIONS = {
  Rental: [['Acquisition', ['price', 'closing', 'rehab', 'incomeType', 'rent', 'arv']], ['Short-term rental', ['adr', 'occupancy', 'cleaningFee', 'avgStay', 'platformFee', 'strMgmt', 'strSupplies', 'furnishing']], ['Financing', ['loanType', 'down', 'rate', 'years', 'ioYears', 'balloonYears', 'loanPoints', 'vacancy']], ['Operating', ['taxes', 'insurance', 'management', 'maintenance', 'capex', 'hoa', 'utilities']], ['Long-term hold', ['appreciation', 'rentGrowth', 'expenseGrowth', 'holdYears', 'selling']]],
  BRRRR: [['Buy & rehab', ['price', 'closing', 'rehab', 'arv', 'rent']], ['Purchase financing', ['loanType', 'down', 'rate', 'years', 'ioYears', 'balloonYears', 'loanPoints', 'vacancy']], ['Refinance', ['refiLtv', 'refiRate', 'refiYears', 'refiClosing', 'refiMonths']], ['Operating', ['taxes', 'insurance', 'management', 'maintenance', 'capex', 'hoa', 'utilities']]],
  Flip: [['Acquisition', ['price', 'closing', 'rehab', 'arv']], ['Financing', ['flipLoanPct', 'flipRate', 'flipPoints']], ['Exit & carry', ['selling', 'holding', 'holdMonths']]],
  Wholesale: [['The deal', ['price', 'arv', 'rehab']], ['Your terms', ['assignFee', 'wsRule', 'emd', 'wsCosts']]],
};
const FOOTNOTES = {
  Rental: '¹ Share of rent after vacancy. ² Share of gross scheduled rent. Property value in the projection starts at the after-repair value.',
  BRRRR: '¹ Share of rent after vacancy. ² Share of gross scheduled rent. Original loan payments before the refinance are counted as cash in.',
  Flip: '³ Taxes, insurance, utilities and other carry. Loan interest and points are modeled separately when a loan is entered.',
  Wholesale: 'Purchase price is your contract price with the seller. Your buyer\'s ceiling is ARV × their rule − repairs; your fee comes out of the spread between that ceiling and your contract price.',
};

/** Loan fields that apply to the chosen loan type. */
const isStr = () => Math.round(ui.draft?.incomeType || 0) === 1 && ui.labType === 'Rental';
const loanFieldShown = key => {
  if ((key === 'rent' || key === 'vacancy' || key === 'management') && isStr()) return false;
  const t = Math.round(ui.draft.loanType || 0);
  if (key === 'ioYears') return t === 1;
  if (key === 'balloonYears') return t === 2;
  if (key === 'loanPoints') return t !== 4;
  if (key === 'down' || key === 'rate') return t !== 4;
  if (key === 'years') return t !== 4 && t !== 3;
  return true;
};
function field(key) {
  if (!loanFieldShown(key)) return '';
  const [label, suffix, min, max] = FIELDS[key];
  if (key === 'loanType' || key === 'incomeType') { const opts = key === 'loanType' ? LOAN_TYPES : INCOME_TYPES; return `<label class="field-label full-span">${label}<select class="select" id="a-${key}" data-assumption="${key}" aria-label="${label}">${opts.map((n, i) => `<option value="${i}" ${Math.round(ui.draft[key] || 0) === i ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`; }
  return `<label class="field-label">${label}<span class="input-wrap"><input type="number" id="a-${key}" data-assumption="${key}" value="${+ui.draft[key].toFixed(4)}" min="${min}" max="${max}" step="any" required inputmode="decimal" aria-label="${label.replace(/[¹²³]/g, '')}"><span>${suffix}</span></span></label>`;
}

export function lab() {
  const p = currentProperty();
  if (!p) return `<div class="empty"><h3>No properties yet.</h3><p>Add a property to start an analysis.</p><button class="button primary" style="margin-top:15px" data-action="new-property">${ico('plus')}Add property</button></div>`;
  const c = findContact(p.contact);
  const t = ui.labType;
  return `<div class="m-hero m-only"><button class="m-hero-img" data-action="photo" data-id="${p.id}" aria-label="Change photo"><img src="${photoSrc(p)}" alt=""></button><div class="m-hero-text"><span class="pill">${E(p.stage)}</span><h1>${E(p.address)}</h1><p>${E(p.city)} · ${p.beds} bd · ${p.baths} ba · ${count(p.sqft)} sqft</p></div></div>
  <div class="m-toolbar m-only"><button data-action="edit-property" data-id="${p.id}">${ico('edit')}<span>Edit</span></button><button data-action="brief" data-id="${p.id}">${ico('print')}<span>Brief</span></button><button data-action="photo" data-id="${p.id}">${ico('photo')}<span>Photo</span></button><button data-action="duplicate" data-id="${p.id}">${ico('copy')}<span>Duplicate</span></button><button data-action="delete-property" data-id="${p.id}" class="danger">${ico('trash')}<span>Delete</span></button></div>
  <div class="savebar m-only ${ui.dirty ? 'show' : ''}" id="savebar"><div><small>Unsaved changes</small><b id="savebar-metric">${E(liveMetric())}</b></div><button class="button" data-action="revert-analysis">Revert</button><button class="button primary" data-action="save-analysis">Save</button></div>
  <div class="page-heading d-flex"><div class="deal-head"><button class="deal-thumb-btn" data-action="photo" data-id="${p.id}" title="Change photo"><img class="deal-thumb" src="${photoSrc(p)}" alt="Photo of ${E(p.address)}"><span>${ico('photo')}</span></button><div><h1>${E(p.address)}</h1><p>${E(p.city)} · ${E(p.type)} · ${p.beds} bd · ${p.baths} ba · ${count(p.sqft)} sqft${p.year ? ' · built ' + p.year : ''}</p></div></div>
  <div class="button-row"><button class="button" data-action="edit-property" data-id="${p.id}">${ico('edit')}Edit</button><button class="button" data-action="brief" data-id="${p.id}">${ico('print')}Deal brief</button><button class="icon-button bordered" data-action="duplicate" data-id="${p.id}" title="Duplicate property" aria-label="Duplicate property">${ico('copy')}</button><button class="icon-button bordered danger" data-action="delete-property" data-id="${p.id}" title="Delete property" aria-label="Delete property">${ico('trash')}</button></div></div>
  <div class="deal-top"><div class="filters" role="group" aria-label="Strategy">${['Rental', 'BRRRR', 'Flip', 'Wholesale'].map(s => `<button class="filter ${t === s ? 'active' : ''}" data-action="lab-type" data-value="${s}" aria-pressed="${t === s}">${strategyName(s)}</button>`).join('')}</div>
  <div class="button-row"><select class="select d-only" id="property-select" aria-label="Select property to analyze">${state.properties.map(x => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${E(x.address)}</option>`).join('')}</select><button class="button d-only" data-action="revert-analysis" title="Discard unsaved changes">${ico('refresh')}<span class="hide-sm">Revert</span></button><button class="button primary d-only" data-action="save-analysis">${ico('check')}Save</button></div></div>
  <div class="deal-layout"><form class="card deal-inputs" id="assumption-form" novalidate><div class="inputs-title m-only">Assumptions<small>Tap a group to edit</small></div>${SECTIONS[t].filter(([title]) => title !== 'Short-term rental' || isStr()).map(([title, keys]) => `<details class="form-section" data-section="${title}" ${!isMobile() || ui.openSections.has(title) ? 'open' : ''}><summary><h3>${title}</h3><span class="sum-meta" data-summary="${title}">${sectionSummary(keys)}</span>${ico('arrow')}</summary><div class="inputs">${keys.map(field).join('')}${t === 'Flip' && title === 'Financing' ? `<label class="check-label"><input type="checkbox" id="rehab-financed" ${ui.draft.flipRehabFinanced ? 'checked' : ''}> Lender also funds renovation</label>` : ''}</div></details>`).join('')}<p class="micro muted form-foot">${FOOTNOTES[t]}</p></form>
  <div>${whatIf(p, t)}<div class="tabs" role="tablist">${tabs(t).map(([k, label]) => `<button role="tab" class="tab ${ui.labTab === k ? 'active' : ''}" aria-selected="${ui.labTab === k}" data-action="lab-tab" data-value="${k}">${label}</button>`).join('')}</div><div id="lab-results"></div></div></div>
  <div class="card lab-people" style="margin-top:22px"><div class="section-heading"><h2>Contacts & next actions</h2>${stageTag(p.stage)}</div><div class="button-row"><select class="select" id="linked-contact" aria-label="Linked person"><option value="">No person linked</option>${state.contacts.map(x => `<option value="${x.id}" ${x.id === p.contact ? 'selected' : ''}>${E(x.name)} · ${E(x.role)}</option>`).join('')}</select><select class="select" id="deal-stage" aria-label="Deal stage">${STAGES.map(s => `<option ${s === p.stage ? 'selected' : ''}>${s}</option>`).join('')}</select><button class="button" data-action="new-task">${ico('plus')}Add next action</button>${c?.email ? `<a class="button" href="${E(mailto(p, c))}">${ico('mail')}Email ${E(c.name.split(' ')[0])}</a>` : ''}</div>
  <div class="lab-tasks">${state.tasks.filter(x => x.property === p.id).map(taskRow).join('') || '<p class="micro muted">No next actions for this property yet.</p>'}</div>
  <label class="field-label" style="margin-top:18px">Deal notes<textarea id="deal-note" class="field note-editor" maxlength="3000">${E(p.note)}</textarea></label><button class="text-button" style="margin-top:9px" data-action="save-note">Save note</button><div id="match-summary">${matchSummary(p)}</div></div>`;
}

// ---------- What-if sliders ----------
const SLIDERS = { Rental: ['price', 'rent', 'rate', 'down'], BRRRR: ['price', 'rehab', 'arv', 'refiLtv'], Flip: ['price', 'rehab', 'arv', 'holdMonths'], Wholesale: ['price', 'arv', 'rehab', 'assignFee'] };
const SLIDER_LABEL = { adr: 'Nightly rate', occupancy: 'Occupancy', price: 'Purchase price', rent: 'Monthly rent', rate: 'Interest rate', down: 'Down payment', rehab: 'Renovation', arv: 'After-repair value', refiLtv: 'Refinance LTV', holdMonths: 'Months to sell', assignFee: 'Assignment fee' };
export function sliderFmt(key, v) {
  if (key === 'rate') return `${(+v).toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}%`;
  if (key === 'down' || key === 'refiLtv' || key === 'occupancy') return `${Math.round(v)}%`;
  if (key === 'holdMonths') return `${Math.round(v)} mo`;
  return money(+v);
}
/** Slider range anchored to the saved value, so the scale stays put while dragging. */
export function sliderRange(key, saved, current) {
  const r = (lo, hi, step) => [Math.min(lo, current), Math.max(hi, current), step];
  switch (key) {
    case 'price': return r(Math.round(saved * 0.7 / 1000) * 1000, Math.round(saved * 1.3 / 1000) * 1000, 1000);
    case 'arv': return r(Math.round(saved * 0.7 / 1000) * 1000, Math.round(saved * 1.3 / 1000) * 1000, 1000);
    case 'rent': return r(Math.round(saved * 0.6 / 25) * 25, Math.round(saved * 1.4 / 25) * 25, 25);
    case 'rehab': return r(0, Math.max(50000, Math.round(saved * 2 / 500) * 500), 500);
    case 'rate': return r(2, 12, 0.125);
    case 'down': return r(0, 100, 5);
    case 'refiLtv': return r(50, 85, 1);
    case 'holdMonths': return r(1, 24, 1);
    case 'adr': return r(Math.round(saved * 0.5 / 5) * 5, Math.round(saved * 1.6 / 5) * 5, 5);
    case 'occupancy': return r(20, 95, 1);
    case 'assignFee': return r(0, Math.max(30000, Math.round(saved * 2 / 500) * 500), 500);
    default: return r(0, saved * 2 || 100, 1);
  }
}
export const sliderPct = (v, min, max) => (max > min ? ((v - min) / (max - min)) * 100 : 0);
function whatIf(p, t) {
  const saved = withDefaults(p.assumptions);
  return `<section class="card whatif" aria-label="What-if sliders"><div class="section-heading"><div><h2>What if?</h2><p class="micro muted">Drag to explore. The tick marks your saved value; results update live.</p></div><button class="text-button" data-action="revert-analysis">Reset</button></div>
  <div class="sliders">${(t === 'Rental' && isStr() ? ['price', 'adr', 'occupancy', 'rate'] : SLIDERS[t]).map(k => { const [min, max, step] = sliderRange(k, saved[k], ui.draft[k]); const v = ui.draft[k];
    return `<label class="slider"><span class="slider-top"><span>${SLIDER_LABEL[k]}</span><b id="sv-${k}">${sliderFmt(k, v)}</b></span>
    <span class="slider-track"><input type="range" min="${min}" max="${max}" step="${step}" value="${v}" data-slider="${k}" aria-label="${SLIDER_LABEL[k]}" style="--p:${sliderPct(v, min, max)}%"><i class="saved-tick" style="left:${sliderPct(saved[k], min, max)}%" aria-hidden="true"></i></span>
    <span class="slider-scale"><span>${sliderFmt(k, min)}</span><span>${sliderFmt(k, max)}</span></span></label>`; }).join('')}</div></section>`;
}

/** One-line summary shown on a collapsed input group, e.g. "$265K · $7.9K · $12K". */
export function sectionSummary(keys) {
  return keys.filter(loanFieldShown).slice(0, 3).map(k => { const [, u] = FIELDS[k]; const v = ui.draft[k]; return u === 'type' ? (k === 'incomeType' ? ['Long-term', 'Short-term'] : LOAN_TYPES)[Math.round(v || 0)].split(' ')[0] : u === '$' ? compact(v) : `${+(+v).toFixed(2)}${u === '%' ? '%' : ' ' + u}`; }).join(' · ');
}

/** Headline result for the sticky save bar. */
export function liveMetric() {
  if (!ui.draft) return '';
  const d = withDefaults(ui.draft);
  if (ui.labType === 'Flip') { const f = flip(d); return `Profit ${money(f.profit)} · ${pct(f.roi)} on cash`; }
  if (ui.labType === 'Wholesale') { const w = wholesale(d); return `Net fee ${money(w.profit)} · max offer ${money(w.mao)}`; }
  if (ui.labType === 'BRRRR') { const b = brrrr(d); return `${money(b.monthly)}/mo after refi · ${money(Math.max(0, b.cashLeft))} left in`; }
  const a = analyze(d); return `${money(a.monthly)}/mo · ${pct(a.coc)} cash-on-cash`;
}

const tabs = t => [['summary', 'Summary'], ...(!noHold(t) ? [['projection', 'Projection'], ['units', `Rent roll${currentProperty()?.units?.length ? ' · ' + currentProperty().units.length : ''}`]] : []), ['rehab', 'Rehab budget'], ['sensitivity', 'Sensitivity'], ['offer', 'Offer calculator'], ['comps', 'Comps'], ['research', 'Map & research']];

export function stageTag(stage) {
  return `<span class="tag ${stage === 'Offer' ? 'amber' : stage === 'Due diligence' ? 'blue' : stage === 'Closed' ? 'gray' : ''}">${E(stage)}</span>`;
}

export function taskRow(t) {
  const p = state.properties.find(x => x.id === t.property);
  const dl = t.deal ? state.deals.find(x => x.id === t.deal) : null;
  const due = dueInfo(t);
  return `<div class="task ${t.done ? 'done' : ''}"><button class="check ${t.done ? 'done' : ''}" data-action="task" data-id="${t.id}" aria-label="${t.done ? 'Reopen' : 'Complete'} ${E(t.title)}" aria-pressed="${t.done}">${t.done ? ico('check') : ''}</button><div class="task-body"><div class="task-line"><button class="task-title" data-action="edit-task" data-id="${t.id}">${E(t.title)}</button>${due ? `<span class="due ${due.cls}">${ico('calendar')}${due.text}</span>` : ''}</div><small>${dl ? `<button class="link-quiet" data-action="open-deal" data-id="${dl.id}">${E(dl.name)}</button>` : p ? `<button class="link-quiet" data-action="deal" data-id="${p.id}">${E(p.address)}</button>` : ''}${t.detail ? `<br>${E(t.detail)}` : ''}</small></div></div>`;
}

export function dueInfo(t) {
  if (!t.due) return null;
  const diff = Math.round((new Date(`${t.due}T12:00:00`) - new Date(new Date().toISOString().slice(0, 10) + 'T12:00:00')) / 864e5);
  if (t.done) return { cls: 'muted', text: fmtDate(t.due) };
  if (diff < 0) return { cls: 'overdue', text: `${-diff}d overdue` };
  if (diff === 0) return { cls: 'today', text: 'Today' };
  if (diff === 1) return { cls: 'soon', text: 'Tomorrow' };
  return { cls: diff <= 7 ? 'soon' : '', text: fmtDate(t.due) };
}

function mailto(p, c) {
  const a = analyze(p.assumptions);
  const body = `Hi ${c.name.split(' ')[0]},\n\nHere is a quick summary of ${p.address}, ${p.city}:\n\n- Purchase price: ${money(p.assumptions.price)}\n- Strategy: ${strategyName(p.strategy)}\n- Est. monthly cash flow: ${money(a.monthly)}\n- Cash-on-cash: ${pct(a.coc)}\n- Cap rate: ${pct(a.capRate)}\n\nThese are working assumptions, not verified figures. Let me know if you'd like the full brief.\n`;
  return `mailto:${c.email}?subject=${encodeURIComponent(`Property: ${p.address}`)}&body=${encodeURIComponent(body)}`;
}

export function matchSummary(p) {
  const c = findContact(p.contact);
  if (!c || c.role === 'Agent') return '';
  const a = analyze(ui.view === 'lab' && ui.draft ? ui.draft : p.assumptions);
  const checks = [['Budget', p.assumptions.price <= c.budget, `${money(c.budget)} max`], ['Market', !!c.market && p.city.toLowerCase().includes(c.market.toLowerCase()), c.market || '—'], ['Strategy', p.strategy === c.strategy, strategyName(c.strategy)]];
  if (!['Flip', 'Wholesale'].includes(c.strategy)) checks.push(['Cash-on-cash', a.coc != null && a.coc >= c.minCoc, `${a.coc == null ? 'undefined' : a.coc.toFixed(2) + '%'} vs ${c.minCoc}% target`]);
  return `<div class="match"><strong>${E(c.name)} · Criteria check</strong>${checks.map(([label, ok, text]) => `<span class="tag ${ok ? '' : 'amber'}" style="margin:5px 5px 0 0">${ok ? 'Meets' : 'Review'} ${label.toLowerCase()}: ${E(text)}</span>`).join('')}<p class="micro muted" style="margin-top:8px">Entered preferences compared with the current analysis. Not an investment recommendation.</p></div>`;
}

const math = s => `<div class="math">${s}</div>`;
const ledgerRow = (name, value, total = false) => `<div class="ledger-row ${total ? 'total' : ''}"><span>${name}</span><b class="${total ? tone(value) : ''}">${money(value)}</b></div>`;
const tile = (label, value, sub, featured = false, cls = '') => `<div class="deal-stat ${featured ? 'featured' : ''}"><small>${label}</small><div class="metric-value ${cls}">${value}</div><small>${sub}</small></div>`;
const chip = (label, value, ok, hint) => `<div class="screen-chip ${ok == null ? '' : ok ? 'ok' : 'warn'}" title="${E(hint)}"><small>${label}</small><b>${value}</b></div>`;

export function labResults() {
  const d = withDefaults(ui.draft), t = ui.labType;
  switch (ui.labTab) {
    case 'projection': return noHold(t) ? summary(d, t) : projectionTab(d, t);
    case 'sensitivity': return sensitivityTab(d, t);
    case 'offer': return offerTab(d, t);
    case 'comps': return compsTab(d);
    case 'research': return researchTab(currentProperty());
    case 'units': return noHold(t) ? summary(d, t) : rentRollTab(currentProperty());
    case 'rehab': return rehabTab(currentProperty());
    default: return summary(d, t);
  }
}

function wholesaleSummary(d, t) {
  const w = wholesale(d);
  const buyerRoom = Math.max(0, d.arv - d.price - w.fee - d.rehab);
  return `<div class="deal-stats">${tile('Max allowable offer', money(w.mao), `ARV × ${d.wsRule}% − repairs − your fee`, true)}${tile('Your net fee', money(w.profit), w.roi == null ? 'After your costs' : `${pct(w.roi, 0)} on ${money(w.atRisk)} at risk`, false, tone(w.profit))}${tile('Spread', money(w.spread), w.works ? 'Covers your full fee' : `Short of your fee by ${money(Math.max(0, d.assignFee - w.spread))}`, false, tone(w.spread))}</div>
  ${math(`MAO = ${money(d.arv)} × ${d.wsRule}% − ${money(d.rehab)} − ${money(d.assignFee)} = ${money(w.mao)} &nbsp;·&nbsp; spread = buyer ceiling ${money(w.buyerMax)} − contract ${money(d.price)} = ${money(w.spread)}`)}
  <div class="ws-verdict ${w.works ? 'good' : 'bad'}">${ico(w.works ? 'check' : 'warn')}<div><b>${w.works ? 'This deal works for a wholesale.' : 'Renegotiate before you assign.'}</b><span>${w.works ? `Your contract is ${money(w.mao - d.price)} under your max offer, so the buyer can pay your full ${money(d.assignFee)} fee and still meet their ${d.wsRule}% rule.` : `Lower the contract price by ${money(w.cut)} (to ${money(w.mao)}) to keep your full ${money(d.assignFee)} fee. At today's price you'd net ${money(w.profit)}.`}</span></div></div>
  <div class="card rent-split"><div class="section-heading"><div><h2>Where the after-repair value goes</h2><p class="micro muted">${money(d.arv)} ARV · hover or tap a segment</p></div></div>${segBar([{ label: 'Your assignment fee', value: w.fee }, { label: 'Contract price to seller', value: d.price }, { label: 'Repairs', value: d.rehab }, { label: "Buyer's costs and profit", value: buyerRoom }], { format: money, title: 'After-repair value' })}</div>
  <div class="card"><div class="section-heading"><h2>Assignment math</h2><span class="tag">Entered assumptions</span></div><div class="breakdown"><div class="ledger">${ledgerRow('After-repair value', d.arv)}${ledgerRow(`Buyer ceiling at ${d.wsRule}%`, d.arv * d.wsRule / 100, true)}${ledgerRow('Repairs', -d.rehab)}${ledgerRow('Most a buyer will pay', w.buyerMax, true)}${ledgerRow('Your contract price', -d.price)}${ledgerRow('Spread', w.spread, true)}${ledgerRow('Assignment fee you collect', w.fee)}${ledgerRow('Your costs', -d.wsCosts)}${ledgerRow('Net to you', w.profit, true)}</div>
  <div><h3 class="viz-title">What your buyer sees</h3><div class="screens">${chip("Buyer's all-in price", money(w.buyerPrice), w.buyerPrice <= w.buyerMax, 'Contract price + your fee')}${chip("Buyer's est. flip profit", money(w.buyerProfit), w.buyerProfit > 0, 'Uses the flip assumptions: closing, carry and selling costs')}${chip('Price / ARV', pct(w.priceToArv, 0), w.priceToArv != null && w.priceToArv <= 60, 'Your contract price as a share of ARV')}${chip('Cash at risk', money(w.atRisk), null, 'Earnest money + your costs')}</div>
  <p class="micro muted" style="margin-top:12px;line-height:1.7">Assignment rules vary by state and contract. Disclose your role, use an assignable contract, and confirm local licensing rules for wholesaling.</p></div></div></div>${buyersCard(currentProperty(), d)}${scenarios(d, t)}${evidence(t)}`;
}

function summary(d, t) {
  if (t === 'Wholesale') return wholesaleSummary(d, t);
  const a = analyze(d);
  if (t === 'Flip') {
    const f = flip(d);
    return `<div class="deal-stats">${tile('Estimated profit', money(f.profit), 'Before income tax', true)}${tile('Return on cash', pct(f.roi), `${money(f.cashNeeded)} cash needed`)}${tile('Annualized return', pct(f.annualized), `${d.holdMonths}-month project`)}</div>
    ${math(`annualized = (1 + ${pct(f.roi, 2)})<sup>12/${d.holdMonths}</sup> − 1 = ${pct(f.annualized, 2)} &nbsp;·&nbsp; ROI = profit ÷ cash = ${money(f.profit)} ÷ ${money(f.cashNeeded)}`)}<div style="height:14px"></div>
    <div class="card"><div class="section-heading"><h2>Profit</h2><span class="tag">Entered assumptions</span></div><div class="breakdown"><div class="ledger">${ledgerRow('After-repair sale value', d.arv)}${ledgerRow('Purchase + closing', -(d.price + d.closing))}${ledgerRow('Renovation', -d.rehab)}${ledgerRow('Carry costs', -f.holding)}${f.loan ? ledgerRow('Loan points', -f.points) + ledgerRow('Loan interest', -f.interest) : ''}${ledgerRow('Selling costs', -f.saleCosts)}${ledgerRow('Project profit', f.profit, true)}</div>
    <div><div class="screens">${chip('70% rule max', money(a.rule70), d.price <= a.rule70, 'ARV x 70% minus renovation')}${chip('Profit / sale price', pct(f.margin), f.margin >= 10, 'Many flippers target 10%+')}${chip('Loan amount', money(f.loan), null, 'Interest-only hard money style loan')}${chip('Price / sqft', money(d.price / Math.max(1, currentProperty().sqft)), null, 'Purchase price per square foot')}</div>
    <div class="insight" style="margin-top:16px"><h3>Pressure-test your exit.</h3><p>The downside case lowers the sale price by 10%, raises renovation by 15% and adds two months of carry.</p></div></div></div></div>${scenarios(d, t)}${evidence(t)}`;
  }
  if (t === 'BRRRR') {
    const b = brrrr(d);
    return `<div class="deal-stats">${tile('Cash left in deal', money(Math.max(0, b.cashLeft)), b.infinite ? `All capital returned + ${money(-b.cashLeft)}` : 'After cash-out refinance', true)}${tile('Cash flow after refi', money(b.monthly), 'Per month, after reserves', false, tone(b.monthly))}${tile('Cash-on-cash', b.infinite ? '∞' : pct(b.coc), b.infinite ? 'No cash left in the deal' : 'On cash left in deal')}</div>
    ${math(`cash left = cash in − (ARV × LTV − payoff − refi costs) = ${money(b.totalIn)} − (${money(d.arv)} × ${d.refiLtv}% − ${money(b.payoff)} − ${money(d.refiClosing)}) = ${money(b.cashLeft)}`)}<div style="height:14px"></div>
    <div class="card"><div class="section-heading"><h2>Capital</h2><span class="tag">Refinance in ${d.refiMonths} months</span></div><div class="breakdown"><div class="ledger">${ledgerRow('Down payment + closing + renovation', a.cash)}${ledgerRow('Loan payments before refinance', b.carry)}${ledgerRow('Total cash in', b.totalIn, true)}${ledgerRow(`New loan (${d.refiLtv}% of ARV)`, b.newLoan)}${ledgerRow('Pay off purchase loan', -b.payoff)}${ledgerRow('Refinance closing costs', -d.refiClosing)}${ledgerRow('Cash out at refinance', b.cashOut, true)}</div>
    <div>${ring(b.recovered, 'of your cash recovered at refinance')}<div class="screens" style="margin-top:16px">${chip('Equity after refi', money(b.equity), b.equity > 0, 'ARV minus new loan')}${chip('DSCR after refi', b.dscr == null ? '—' : b.dscr.toFixed(2) + '×', b.dscr == null ? null : b.dscr >= 1.2, 'Lenders often require 1.2x+')}${chip('New payment', money(b.newDebtMonthly) + '/mo', null, 'Principal and interest')}${chip('1% rule', pct(a.onePercent, 2), a.onePercent >= 1, 'Monthly rent / price')}</div></div></div></div>${scenarios(d, t)}${evidence(t)}`;
  }
  const strNote = a.str ? `<div class="card str-card"><div class="section-heading"><h2>Short-term rental revenue</h2><span class="tag">${d.occupancy}% occupancy</span></div>${math(`${money(d.adr)} × ${a.str.nights.toFixed(1)} nights + ${money(d.cleaningFee)} × ${a.str.stays.toFixed(1)} stays − ${d.platformFee}% platform fee = ${money(a.str.net)}/mo`)}<p class="micro muted" style="margin-top:8px">Used as monthly rent with no extra vacancy (occupancy already covers it). Management uses the STR rate, supplies are added to utilities and ${money(d.furnishing)} of furnishing is added to cash invested. Check local short-term rental rules and permits.</p></div>` : '';
  return `${strNote}<div class="deal-stats">${tile('Monthly cash flow', money(a.monthly), 'After debt & CapEx reserve', true)}${tile('Cash-on-cash return', pct(a.coc), 'Annual / cash invested')}${tile('Cap rate', pct(a.capRate), 'NOI / purchase price')}</div>
  ${math(`CoC = (NOI − debt − reserve) ÷ cash = (${money(a.noi)} − ${money(a.debt)} − ${money(a.capex)}) ÷ ${money(a.cash)} = ${pct(a.coc, 2)} &nbsp;·&nbsp; cap = ${money(a.noi)} ÷ ${money(d.price)} = ${pct(a.capRate, 2)}`)}<div style="height:14px"></div>
  ${a.cashflow >= 0 ? `<div class="card rent-split"><div class="section-heading"><div><h2>Where each rent dollar goes</h2><p class="micro muted">${money(a.gross)} scheduled rent per year · hover or tap a segment</p></div></div>${segBar([{ label: 'Your cash flow', value: a.cashflow }, { label: 'Mortgage payments', value: a.debt }, { label: 'Operating expenses', value: a.operating }, { label: 'CapEx reserve', value: a.capex }, { label: 'Vacancy', value: a.vacancyLoss }], { format: money, title: 'Scheduled rent' })}</div>` : `<div class="card rent-split negative-note"><h2>Rent doesn't cover costs yet</h2><p class="small muted">Expenses, debt and reserves exceed rent by ${money(-a.cashflow)} a year. Try a lower price or more rent with the sliders above.</p></div>`}
  <div class="card"><div class="section-heading"><h2>Cash flow</h2><span class="tag">Entered assumptions</span></div><div class="breakdown"><div class="ledger">${ledgerRow('Scheduled rent / year', a.gross)}${ledgerRow('Vacancy allowance', -a.vacancyLoss)}${ledgerRow('Operating expenses', -a.operating)}${ledgerRow('Net operating income', a.noi, true)}${ledgerRow('Annual debt service', -a.debt)}${ledgerRow('CapEx reserve', -a.capex)}${ledgerRow('Annual cash flow', a.cashflow, true)}</div>
  <div><h3 class="viz-title">Operating expenses · ${money(a.operating)}/yr</h3>${hbars([['Taxes', d.taxes], ['Insurance', d.insurance], ['Management', a.management], ['Maintenance', a.maintenance], ['HOA & utilities', (d.hoa + d.utilities) * 12]].map(([label, value]) => ({ label, value })).sort((x, y) => y.value - x.value), { format: money, share: true, title: 'Operating expenses by category' })}
  <div class="screens">${chip('Cash invested', money(a.cash), null, a.points ? 'Down payment + closing + renovation + points' : 'Down payment + closing + renovation')}${chip('Loan', a.loanType === 4 ? 'All cash' : `${LOAN_TYPES[a.loanType]}`, null, a.loanType === 4 ? 'No mortgage' : `${money(a.principal)} at ${d.rate}%${a.loanType === 1 ? `, interest-only ${d.ioYears} yr` : a.loanType === 3 ? ', interest-only' : ''}`)}${a.balloon ? chip('Balloon payment', money(a.balloon.amount), null, `Due after ${d.balloonYears} years: plan to refinance or sell`) : ''}${chip('DSCR', a.dscr == null ? 'No loan' : a.dscr.toFixed(2) + '×', a.dscr == null ? null : a.dscr >= 1.2, 'NOI / debt service; lenders often require 1.2x+')}${chip('1% rule', pct(a.onePercent, 2), a.onePercent >= 1, 'Monthly rent / price; a quick screen, not a verdict')}${chip('Break-even occupancy', pct(a.breakEven), a.breakEven <= 85, 'Expenses + debt + reserves as a share of gross rent')}${chip('Gross rent multiplier', a.grm == null ? '—' : a.grm.toFixed(1), null, 'Price / annual gross rent')}${chip('Price / sqft', money(d.price / Math.max(1, currentProperty().sqft)), null, 'Purchase price per square foot')}</div></div></div></div>${scenarios(d, t)}${evidence(t)}`;
}

function scenarios(d, t) {
  const rows = ['downside', 'base', 'upside'].map(k => {
    const s = scenario(d, k), a = analyze(s);
    if (t === 'Flip') { const f = flip(s); return [k, money(f.profit), pct(f.roi), `${s.holdMonths} months`, f.profit]; }
    if (t === 'Wholesale') { const w = wholesale(s); return [k, money(w.profit), money(w.spread), money(w.mao), w.profit]; }
    if (t === 'BRRRR') { const b = brrrr(s); return [k, money(b.monthly), b.infinite ? '∞' : pct(b.coc), money(Math.max(0, b.cashLeft)), b.monthly]; }
    return [k, money(a.monthly), pct(a.coc), pct(a.capRate), a.monthly];
  });
  const heads = t === 'Wholesale' ? ['Your net fee', 'Spread', 'Max offer'] : t === 'Flip' ? ['Project profit', 'Return on cash', 'Holding period'] : t === 'BRRRR' ? ['Cash flow after refi', 'Cash-on-cash', 'Cash left in deal'] : ['Monthly cash flow', 'Cash-on-cash', 'Cap rate'];
  return `<div class="card" style="margin-top:20px"><div class="section-heading"><h2>Scenarios</h2><span class="small muted">Scenario analysis</span></div><table class="scenario-table"><thead><tr><th>Scenario</th>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(([k, v1, v2, v3, raw]) => `<tr class="${k === 'base' ? 'base' : ''}"><td>${k[0].toUpperCase() + k.slice(1)}</td><td class="${tone(raw)}">${v1}</td><td>${v2}</td><td>${v3}</td></tr>`).join('')}</tbody></table><p class="micro muted" style="margin-top:13px;line-height:1.8">${t === 'Wholesale' ? 'Downside: ARV −10%, repairs +15%. Upside: ARV +5%.' : t === 'Flip' ? 'Downside: sale price −10%, renovation +15%, holding +2 months. Upside: sale price +5%.' : 'Downside: rent −10%, vacancy +3 pts, insurance +15%, renovation +15%' + (t === 'BRRRR' ? ', ARV −10%' : '') + '. Upside: rent +5%, vacancy −1 pt' + (t === 'BRRRR' ? ', ARV +5%' : '') + '.'} Other assumptions stay fixed.</p></div>`;
}

function evidence(t) {
  const p = currentProperty();
  return `<div class="evidence"><h3>${ico('shield')} Data provenance</h3><p>${p.custom ? 'User-entered property.' : 'Fictional example property.'} All figures are assumptions, not verified estimates or live listing data. ${p.updated ? 'Assumptions last saved ' + E(new Date(p.updated).toLocaleString()) + '.' : 'Starter assumptions have not been verified.'} ${t === 'Flip' ? 'Profit is before income tax.' : 'Results exclude income tax and depreciation.'}</p></div>`;
}

function projectionTab(d, t) {
  const pr = project(t === 'BRRRR' ? brrrrAsRental(d) : d);
  const labels = pr.rows.map(r => `Year ${r.year}`);
  return `<div class="deal-stats">${tile('Internal rate of return', pct(pr.irr), `${d.holdYears}-year hold, sold at end`, true)}${tile('Equity multiple', pr.equityMultiple == null ? '—' : pr.equityMultiple.toFixed(2) + '×', 'Total cash back / cash in')}${tile('Total profit', money(pr.totalProfit), 'Cash flow + sale proceeds − cash in', false, tone(pr.totalProfit))}</div>
  ${math(`IRR solves Σ CF<sub>t</sub> ÷ (1 + r)<sup>t</sup> = 0 for t = 0…${pr.rows.length}, CF<sub>0</sub> = −${money(pr.cash)}, CF<sub>${pr.rows.length}</sub> includes ${money(pr.saleProceeds)} net sale proceeds`)}<div style="height:14px"></div>
  <div class="card"><div class="section-heading"><h2>Value, equity and debt</h2><span class="small muted">Value grows ${d.appreciation}%/yr · rent ${d.rentGrowth}%/yr · expenses ${d.expenseGrowth}%/yr</span></div>
  ${areaChart(['Today', ...labels], [{ name: 'Your equity', values: [pr.rows[0].value / (1 + d.appreciation / 100) - (pr.rows[0].balance + pr.rows[0].principalPaid), ...pr.rows.map(r => r.equity)], area: true }, { name: 'Property value', values: [pr.rows[0].value / (1 + d.appreciation / 100), ...pr.rows.map(r => r.value)] }, { name: 'Loan balance', values: [pr.rows[0].balance + pr.rows[0].principalPaid, ...pr.rows.map(r => r.balance)] }], { height: 260, format: money, title: 'Property value, equity and loan balance by year' })}
  <div class="table-wrap" style="margin-top:18px"><table class="data-table"><thead><tr><th>Year</th><th>Gross rent</th><th>NOI</th><th>Cash flow</th><th>Cumulative</th><th>Loan balance</th><th>Value</th><th>Equity</th></tr></thead><tbody>${pr.rows.map(r => `<tr><td>${r.year}</td><td>${compact(r.gross)}</td><td>${compact(r.noi)}</td><td class="${tone(r.cashflow)}">${compact(r.cashflow)}</td><td class="${tone(r.cumulative)}">${compact(r.cumulative)}</td><td>${compact(r.balance)}</td><td>${compact(r.value)}</td><td>${compact(r.equity)}</td></tr>`).join('')}</tbody></table></div>
  <p class="micro muted" style="margin-top:12px;line-height:1.8">Sale at the end of year ${pr.rows.length} nets ${money(pr.saleProceeds)} after ${d.selling}% selling costs and loan payoff. ${t === 'BRRRR' ? 'BRRRR projection assumes the refinance happens at the start and uses the cash left in the deal as the investment (minimum $1).' : ''} Before income tax and depreciation.</p></div>`;
}

/** For projections, model a BRRRR deal as a rental financed by the refinance loan with the cash left as invested capital. */
function brrrrAsRental(d) {
  const b = brrrr(d);
  return { ...d, loanAmount: b.newLoan, cashIn: Math.max(1, b.cashLeft), rate: d.refiRate, years: d.refiYears };
}

function sensitivityTab(d, t) {
  const kind = t === 'Wholesale' ? 'wsProfit' : t === 'Flip' ? 'flipProfit' : t === 'BRRRR' ? 'brrrrCashflow' : 'cashflow';
  const s = sensitivity(d, kind);
  const flat = s.grid.flat().filter(v => v != null);
  const max = Math.max(...flat.map(Math.abs), 1);
  const fmt = v => money(v);
  return `<div class="card"><div class="section-heading"><h2>Two-way sensitivity</h2><span class="small muted">${t === 'Wholesale' ? 'Your net fee' : t === 'Flip' ? 'Project profit' : 'Monthly cash flow'}</span></div>
  <p class="small muted">Rows change the purchase price; columns change ${s.colKey === 'arv' ? 'the after-repair sale value' : s.colKey === 'adr' ? 'the nightly rate' : 'monthly rent'}. Every other assumption stays fixed. The highlighted cell is your current case.</p>
  <div class="table-wrap" style="margin-top:16px"><table class="heat"><thead><tr><th>Price ↓ · ${s.colKey === 'arv' ? 'ARV' : s.colKey === 'adr' ? 'Nightly rate' : 'Rent'} →</th>${s.steps.map(c => `<th>${c > 0 ? '+' : ''}${c}%<small>${money(d[s.colKey] * (1 + c / 100))}</small></th>`).join('')}</tr></thead><tbody>${s.grid.map((row, i) => `<tr><th>${s.steps[i] > 0 ? '+' : ''}${s.steps[i]}%<small>${money(d.price * (1 + s.steps[i] / 100))}</small></th>${row.map((v, j) => `<td class="${i === 2 && j === 2 ? 'current' : ''}" style="background:${v >= 0 ? `rgba(40,101,78,${0.08 + 0.5 * Math.abs(v) / max})` : `rgba(175,76,60,${0.08 + 0.5 * Math.abs(v) / max})`}">${fmt(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>${scenarios(d, t)}`;
}

function offerTab(d, t) {
  const targets = ui.offerTargets;
  const a = analyze(d);
  const rows = t === 'Wholesale'
    ? [['Minimum net fee', 'wsProfit', targets.wsProfit, '$']]
    : t === 'Flip'
    ? [['Minimum profit', 'flipProfit', targets.flipProfit, '$'], ['Minimum return on cash', 'flipRoi', targets.flipRoi, '%']]
    : t === 'BRRRR'
      ? [['Minimum cash flow after refi', 'brrrrCashflow', targets.brrrrCashflow, '$/mo'], ['Minimum cash-on-cash (before refi)', 'coc', targets.coc, '%']]
      : [['Minimum cash-on-cash', 'coc', targets.coc, '%'], ['Minimum monthly cash flow', 'cashflow', targets.cashflow, '$/mo'], ['Minimum cap rate', 'cap', targets.cap, '%']];
  const results = rows.map(([label, kind, target, unit]) => ({ label, kind, target, unit, offer: maxOffer(d, kind, target) }));
  return `<div class="card"><div class="section-heading"><h2>Maximum offer</h2><span class="small muted">Asking / current price ${money(d.price)}</span></div>
  <p class="small muted">Set your targets. Keyline solves for the highest purchase price that still meets each one, holding every other assumption fixed.</p>
  <div class="offer-grid">${results.map(r => `<div class="offer-card"><label class="field-label">${r.label}<span class="input-wrap"><input type="number" step="any" data-offer-target="${r.kind}" value="${r.target}"><span>${r.unit}</span></span></label><div class="offer-value">${r.offer == null ? '<span class="negative">Not reachable</span>' : money(r.offer)}</div><small class="${r.offer != null && r.offer >= d.price ? 'positive' : 'negative'}">${r.offer == null ? 'Even a very low price misses this target.' : r.offer >= d.price ? `${money(r.offer - d.price)} above the current price` : `${money(d.price - r.offer)} below the current price`}</small><button class="text-button" data-action="apply-offer" data-value="${r.offer ?? ''}" ${r.offer == null ? 'disabled' : ''}>Use as purchase price</button></div>`).join('')}
  ${t !== 'BRRRR' || d.arv ? `<div class="offer-card"><label class="field-label">70% rule (ARV × 70% − renovation)</label><div class="offer-value">${money(a.rule70)}</div><small class="${a.rule70 >= d.price ? 'positive' : 'negative'}">${a.rule70 >= d.price ? 'Current price is within the rule' : `${money(d.price - a.rule70)} above the rule`}</small><button class="text-button" data-action="apply-offer" data-value="${Math.max(0, Math.floor(a.rule70 / 100) * 100)}">Use as purchase price</button></div>` : ''}</div>
  <p class="micro muted" style="margin-top:14px;line-height:1.8">Closing costs, taxes and other dollar inputs are held constant as price changes. Re-check them before submitting an offer.</p></div>`;
}

function compsTab(d) {
  const p = currentProperty();
  const cv = compValue(p.comps || [], p.sqft);
  return `<div class="card"><div class="section-heading"><h2>Comparable sales</h2><span class="small muted">${(p.comps || []).length} sales entered</span></div>
  ${cv ? `<div class="deal-stats">${tile('Median $ / sqft', money(cv.median), `Range ${money(cv.low)} – ${money(cv.high)}`, true)}${tile('Suggested value', money(cv.value), `${count(p.sqft)} sqft × median`)}${tile('Your ARV', money(d.arv), cv.value ? `${pct((d.arv / cv.value - 1) * 100)} vs comps` : '')}</div><button class="button" data-action="use-comp-value" data-value="${Math.round(cv.value / 1000) * 1000}">${ico('check')}Use ${money(Math.round(cv.value / 1000) * 1000)} as after-repair value</button>` : '<p class="small muted">Add recent nearby sales of similar, renovated properties to estimate the after-repair value.</p>'}
  <div class="m-only m-list comp-list">${(p.comps || []).map(c => `<div class="m-row comp-row"><span class="m-row-main"><b>${E(c.address)}</b><small>Sold ${fmtDate(c.date) || '—'} · ${count(c.sqft)} sqft</small></span><span class="m-row-side"><b>${money(c.price)}</b><small>${money(c.price / c.sqft)}/sqft</small></span><button class="icon-button" data-action="delete-comp" data-id="${c.id}" aria-label="Remove ${E(c.address)}">${ico('trash')}</button></div>`).join('') || '<p class="empty-cell">No comparable sales yet.</p>'}</div>
  <div class="table-wrap d-only" style="margin-top:18px"><table class="data-table"><thead><tr><th>Address</th><th>Sold</th><th>Price</th><th>Sqft</th><th>$ / sqft</th><th></th></tr></thead><tbody>${(p.comps || []).map(c => `<tr><td>${E(c.address)}</td><td>${fmtDate(c.date)}</td><td>${money(c.price)}</td><td>${count(c.sqft)}</td><td>${money(c.price / c.sqft)}</td><td><button class="icon-button" data-action="delete-comp" data-id="${c.id}" aria-label="Remove ${E(c.address)}">${ico('trash')}</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted">No comparable sales yet.</td></tr>'}</tbody></table></div>
  <form id="comp-form" class="comp-form"><input class="field" name="address" placeholder="Address" required maxlength="160"><input class="field" name="price" type="number" min="1" step="any" placeholder="Sale price" required><input class="field" name="sqft" type="number" min="1" step="any" placeholder="Sqft" required><input class="field" name="date" type="date" max="${new Date().toISOString().slice(0, 10)}"><button class="button primary" type="submit">${ico('plus')}Add comp</button></form>
  <p class="micro muted" style="margin-top:12px">Comparable sales are entered by you; no MLS or public-records feed is connected.</p></div>`;
}
