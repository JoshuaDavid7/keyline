// Page renderers for everything except the deal lab.
import { analyze, brrrr, flip, wholesale, balanceAfter, withDefaults } from './finance.mjs';
import { state, ui, STAGES, findContact } from './store.mjs';
import { competitors } from './data.mjs';
import { E, ico, money, pct, compact, count, initials, ago, tone, today } from './ui.mjs';
import { columns, hbars, statTile } from './charts.mjs';
import { photoSrc, strategyName, stageTag, taskRow, dueInfo } from './lab.mjs';
import { agentOverview, agentTotals, upcomingDates, staleClients } from './agent.mjs';
import { actualMonthly, plSection } from './ledger.mjs';
import { loanTerms } from './finance.mjs';

/** Headline numbers for a property under its saved strategy. */
export function headline(p) {
  const a = withDefaults(p.assumptions);
  if (p.strategy === 'Wholesale') { const w = wholesale(a); return { primary: w.profit, primaryLabel: 'Est. net assignment fee', secondary: w.priceToArv, secondaryLabel: 'Price / ARV', ranking: w.profit }; }
  if (p.strategy === 'Flip') { const f = flip(a); return { primary: f.profit, primaryLabel: 'Est. project profit', secondary: f.roi, secondaryLabel: 'Return on cash', ranking: f.profit }; }
  if (p.strategy === 'BRRRR') { const b = brrrr(a); return { primary: b.monthly, primaryLabel: 'Cash flow after refi', secondary: b.infinite ? Infinity : b.coc, secondaryLabel: 'Cash-on-cash', ranking: b.monthly * 12 }; }
  const r = analyze(a);
  return { primary: r.monthly, primaryLabel: 'Est. monthly cash flow', secondary: r.coc, secondaryLabel: 'Cash-on-cash', ranking: r.cashflow };
}
const fmtSecondary = v => (v === Infinity ? '∞' : pct(v));

export function disclaimer() {
  return `<p class="footnote">${ui.storageUnavailable ? '<b>Browser storage is unavailable. Export a backup to keep changes.</b> ' : ''}Figures are calculated from entered assumptions and are not appraisals or investment advice.</p>`;
}

export function card(p) {
  const h = headline(p);
  return `<article class="property-card ${ui.compare.includes(p.id) ? 'comparing' : ''}"><div class="property-image"><img src="${photoSrc(p)}" alt="Photo of ${E(p.address)}" loading="lazy"><span class="tag">${E(strategyName(p.strategy))}</span><button data-action="save" data-id="${p.id}" class="save ${p.saved ? 'saved' : ''}" aria-label="${p.saved ? 'Unsave' : 'Save'} ${E(p.address)}" aria-pressed="${p.saved}">${ico('bookmark')}</button></div>
  <div class="property-body"><div class="property-price">${money(p.assumptions.price)}<span>${p.sqft ? money(p.assumptions.price / p.sqft) + '/sqft' : ''}</span></div><button class="property-address" data-action="deal" data-id="${p.id}">${E(p.address)}</button><p class="property-location">${E(p.city)} · ${E(p.type)}</p>
  <div class="property-specs"><span>${ico('bed')}${p.beds} beds</span><span>${ico('bath')}${p.baths} baths</span><span>${ico('size')}${count(p.sqft)} sqft</span></div>
  <div class="property-metrics"><div><small>${h.primaryLabel}</small><b class="${tone(h.primary)}">${money(h.primary)}</b></div><div><small>${h.secondaryLabel}</small><b>${fmtSecondary(h.secondary)}</b></div></div></div>
  <div class="property-footer">${stageTag(p.stage)}<label class="compare-toggle"><input type="checkbox" data-compare="${p.id}" ${ui.compare.includes(p.id) ? 'checked' : ''}> Compare</label><button class="text-button" data-action="deal" data-id="${p.id}">Analyze</button></div></article>`;
}

let tileTint = 0;
function stat(label, value, detail, icon, count = null, fmt = 'money') {
  tileTint = (tileTint % 4) + 1;
  return statTile({ label, value, sub: detail, icon, tint: tileTint, count, fmt });
}

export function overview() {
  const active = state.properties.filter(p => p.stage !== 'Closed');
  const pipelineValue = active.reduce((n, p) => n + p.assumptions.price, 0);
  const open = state.tasks.filter(t => !t.done);
  const overdue = open.filter(t => dueInfo(t)?.cls === 'overdue').length;
  const port = portfolioTotals();
  const shortlist = state.properties.filter(p => p.saved).slice(0, 2);
  const byStage = STAGES.map(s => ({ label: s, value: state.properties.filter(p => p.stage === s).reduce((n, p) => n + p.assumptions.price, 0) }));
  const ranked = [...active].map(p => ({ p, h: headline(p) })).filter(x => x.p.strategy !== 'Flip').sort((a, b) => b.h.primary - a.h.primary).slice(0, 6);
  const upcoming = open.filter(t => t.due).sort((a, b) => a.due.localeCompare(b.due)).concat(open.filter(t => !t.due)).slice(0, 5);
  const hello = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening';
  if (!state.properties.length && !state.contacts.length && !state.deals.length) return welcome();
  const mode = state.settings.mode;
  const at = agentTotals();
  const summary = mode === 'investor'
    ? `${active.length} active ${active.length === 1 ? 'deal' : 'deals'} · ${open.length} open ${open.length === 1 ? 'action' : 'actions'}`
    : `${at.pending.length} under contract · ${at.active.length} active · ${open.length} open ${open.length === 1 ? 'action' : 'actions'}`;
  tileTint = 0;
  const investing = `<div class="kpis">${stat('Active opportunities', String(active.length), `${compact(pipelineValue)} in purchase prices`, 'building', active.length, 'int')}${stat('Portfolio equity', compact(port.equity), `${port.count} owned · ${compact(port.value)} value`, 'wallet')}${stat('Portfolio cash flow', money(port.monthly) + '<small>/mo</small>', `Forecast ${money(port.forecast)}/mo`, 'chart', Math.round(port.monthly))}${stat('Saved properties', String(state.properties.filter(p => p.saved).length), 'On your shortlist', 'bookmark')}</div>
    <div class="split"><div class="card chart-card"><div class="section-heading"><div><h2>Acquisitions by stage</h2><p class="micro muted">Purchase prices · tap a column</p></div><button class="text-button" data-action="nav" data-view="pipeline">Open</button></div>${columns(byStage.map(x => ({ ...x, label: x.label.replace('Due diligence', 'Diligence'), note: `${state.properties.filter(p => p.stage === x.label).length} properties`, action: 'nav', view: 'pipeline' })), { format: compact, title: 'Purchase price by acquisition stage' })}</div>
    <div class="card chart-card"><div class="section-heading"><div><h2>Cash flow leaders</h2><p class="micro muted">Monthly, after debt and reserves · tap to open</p></div></div>${hbars(ranked.map(x => ({ label: x.p.address, value: x.h.primary, img: photoSrc(x.p), note: `${x.p.city} · ${strategyName(x.p.strategy)}`, action: 'deal', id: x.p.id })), { format: money, title: 'Monthly cash flow by property' })}</div></div>`;
  const deadlines = upcomingDates(3).filter(r => r.n >= 0 && r.n <= 7);
  const followUps = mode === 'investor' ? 0 : staleClients().length;
  const dayLine = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const chips = [
    overdue ? `<button class="today-chip bad" data-action="nav" data-view="tasks">${ico('clock')}<b>${overdue}</b> overdue ${overdue === 1 ? 'action' : 'actions'}</button>` : `<span class="today-chip good">${ico('check')}Nothing overdue</span>`,
    ...deadlines.slice(0, 2).map(r => `<button class="today-chip" data-action="open-deal" data-id="${r.d.id}">${ico('calendar')}<b>${E(r.label.replace(' deadline', ''))}</b> ${r.n === 0 ? 'today' : r.n === 1 ? 'tomorrow' : 'in ' + r.n + 'd'} · ${E(r.d.name)}</button>`),
    followUps ? `<button class="today-chip" data-action="nav" data-view="contacts">${ico('people')}<b>${followUps}</b> ${followUps === 1 ? 'client' : 'clients'} to follow up</button>` : '',
  ].join('');
  return `<div class="page-heading greeting"><div><p class="eyebrow keep">${dayLine}</p><h1>${hello}${state.settings.owner && state.settings.owner !== 'You' ? ', ' + E(state.settings.owner.split(' ')[0]) : ''}.</h1><p class="keep">${summary}</p><div class="today-chips">${chips}</div></div><div class="button-row"><button class="button" data-action="palette">${ico('search')}<span class="hide-sm">Search</span><kbd>⌘K</kbd></button></div></div>
  ${gettingStarted()}
  <div class="overview-grid"><section class="overview-main">
    ${mode !== 'investor' ? `${mode === 'both' ? '<h2 class="band-title">Clients & deals</h2>' : ''}${agentOverview()}` : ''}
    ${mode !== 'agent' ? `${mode === 'both' ? '<h2 class="band-title">Investing</h2>' : ''}${investing}` : ''}
  </section>
  <aside class="overview-aside"><div class="card"><div class="section-heading"><h2>Next actions</h2><button class="icon-button" data-action="new-task" aria-label="Add next action">${ico('plus')}</button></div><div class="tasks">${upcoming.length ? upcoming.map(taskRow).join('') : '<p class="empty-cell">No open actions.</p>'}</div><button class="text-button" data-action="nav" data-view="tasks">All actions</button></div>
  <div class="card"><div class="section-heading"><h2>Activity</h2></div><div class="activity">${state.activity.slice(0, 8).map(a => `<div class="activity-row"><span class="dot"></span><div>${E(a.message)}<small>${ago(a.at)}</small></div></div>`).join('') || '<p class="micro muted">Nothing yet.</p>'}</div></div></aside></div>`;
}

/** Getting-started checklist: each step checks itself off from the workspace. */
export function gettingStarted() {
  const s = state.settings, agent = s.mode !== 'investor', investor = s.mode !== 'agent';
  if (s.onboardingHidden || ui.isSample) return '';
  const steps = [
    ['Add your name and branding', 'Shown on presentations, reports and open-house sign-in', !!(s.branding.name || s.branding.brokerage), 'pref-open', 'profile'],
    agent ? ['Add or import your clients', 'One at a time, or a CSV from your old CRM', state.contacts.length > 0, 'new-contact', ''] : ['Add your contacts', 'Lenders, agents, partners and buyers', state.contacts.length > 0, 'new-contact', ''],
    agent ? ['Create a transaction', 'Deadlines fill in from the contract date', state.deals.length > 0, 'new-deal', ''] : null,
    agent ? ['Set your commission plan', 'Split, cap and team split for accurate net income', s.commission.cap > 0 || s.commission.splitPct !== 70 || s.commission.teamPct > 0, 'pref-open', 'commission'] : null,
    investor ? ['Analyze a property', 'Rental, BRRRR, flip or wholesale in under a minute', state.properties.length > 0, 'new-property', ''] : null,
    ['Put Keyline on your phone', 'Works offline from your home screen', matchMedia('(display-mode: standalone)').matches, 'install-help', ''],
  ].filter(Boolean);
  const done = steps.filter(x => x[2]).length;
  if (done === steps.length) return '';
  return `<section class="card onboarding"><div class="section-heading"><div><h2>Get set up</h2><p class="micro muted">${done} of ${steps.length} done</p></div><button class="text-button" data-action="hide-onboarding">Hide</button></div>
  <div class="progress"><span style="width:${done / steps.length * 100}%"></span></div>
  <div class="onb-steps">${steps.map(([t, d, ok, action, value]) => `<button class="onb-step ${ok ? 'done' : ''}" data-action="${action}" ${value ? `data-value="${value}"` : ''} ${ok ? 'tabindex="-1"' : ''}><span class="onb-check">${ok ? ico('check') : ''}</span><span><b>${t}</b><small>${d}</small></span>${ok ? '' : ico('arrow')}</button>`).join('')}</div></section>`;
}

function welcome() {
  const mode = state.settings.mode;
  const copy = mode === 'agent' ? ['Your clients, deals and closings in one place.', 'Add a client or import your list, open a transaction and let Keyline track deadlines, showings and commission.', [['new-contact', 'people', 'Add your first client'], ['new-deal', 'doc', 'Create a transaction']]]
    : mode === 'investor' ? ['Every great portfolio<br>starts with one deal.', 'Add a property to underwrite it as a rental, BRRRR, flip or wholesale deal, then track it from first look to closing.', [['new-property', 'building', 'Add your first property']]]
    : ['Clients, deals and investments.<br>One workspace.', 'Track clients and transactions, and underwrite rentals, BRRRRs, flips and wholesale deals with the math shown.', [['new-contact', 'people', 'Add a client'], ['new-property', 'building', 'Analyze a property']]];
  return `<section class="hero"><div class="hero-copy"><div class="eyebrow">Welcome to Keyline</div><h2>${copy[0]}</h2><p>${copy[1]}</p><div class="button-row">${copy[2].map(([a, i, l], n) => `<button class="button ${n ? '' : 'primary'}" data-action="${a}">${ico(i)}${l}</button>`).join('')}<button class="button" data-action="reset-sample">Explore sample data</button></div></div><div class="hero-visual"><img src="assets/house-1.jpg" alt="Illustrative modern home"><span class="hero-caption">Illustrative property</span></div></section>
  ${gettingStarted()}${disclaimer()}`;
}

export function opportunities() {
  const f = ui.filters;
  let list = state.properties.filter(p => (f.strategy === 'All' || p.strategy === f.strategy) && (!f.saved || p.saved) && (f.city === 'All markets' || p.city === f.city) && (f.stage === 'All stages' || p.stage === f.stage)
    && `${p.address} ${p.city} ${p.type} ${p.neighborhood} ${p.note}`.toLowerCase().includes(f.query.toLowerCase()));
  const sorters = { price: (a, b) => a.assumptions.price - b.assumptions.price, return: (a, b) => headline(b).ranking - headline(a).ranking, newest: (a, b) => (b.created || '').localeCompare(a.created || '') };
  if (sorters[f.sort]) list = [...list].sort(sorters[f.sort]);
  return `<div class="page-heading"><div><h1>Properties</h1><p>Every property you are evaluating, listing or own, with its numbers one click away.</p></div><div class="button-row">${ui.compare.length ? `<button class="button lime" data-action="nav" data-view="compare">${ico('compare')}Compare ${ui.compare.length}</button>` : ''}<button class="button" data-action="export-csv">${ico('download')}CSV</button><button class="button primary" data-action="new-property">${ico('plus')}Add</button></div></div>
  <div class="toolbar"><div class="filters">${['All', 'Rental', 'BRRRR', 'Flip', 'Wholesale'].map(s => `<button class="filter ${f.strategy === s ? 'active' : ''}" data-action="filter" data-value="${s}" aria-pressed="${f.strategy === s}">${s === 'All' ? 'All' : strategyName(s)}</button>`).join('')}</div>
  <select class="select" id="market-filter" aria-label="Filter market">${['All markets', ...new Set(state.properties.map(p => p.city))].map(c => `<option ${f.city === c ? 'selected' : ''}>${E(c)}</option>`).join('')}</select>
  <select class="select" id="stage-filter" aria-label="Filter stage">${['All stages', ...STAGES].map(s => `<option ${f.stage === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
  <button class="button ${f.saved ? 'lime' : ''}" data-action="saved-filter" aria-pressed="${f.saved}">${ico('bookmark')}Saved</button>
  <select class="select" id="sort-filter" aria-label="Sort properties"><option value="recent" ${f.sort === 'recent' ? 'selected' : ''}>Workspace order</option><option value="return" ${f.sort === 'return' ? 'selected' : ''}>Best return</option><option value="price" ${f.sort === 'price' ? 'selected' : ''}>Lowest price</option></select>
  <label class="inline-search">${ico('search')}<input id="property-search" placeholder="Address, city, notes…" value="${E(f.query)}" aria-label="Search properties"></label>
  <span class="result-count">${list.length} ${list.length === 1 ? 'property' : 'properties'}</span></div>
  ${ui.compare.length ? `<button class="m-only compare-bar" data-action="nav" data-view="compare">${ico('compare')}<span><b>Compare ${ui.compare.length} selected</b><small>${ui.compare.length < 2 ? 'Select one more property' : 'Open side-by-side view'}</small></span>${ico('arrow')}</button>` : ''}
  <div class="property-grid">${list.length ? list.map(card).join('') : `<div class="empty"><h3>No properties match.</h3><p>Try another market or clear your filters.</p><button class="button" style="margin-top:15px" data-action="clear-filters">Clear filters</button></div>`}</div>${disclaimer()}`;
}

export function pipeline() {
  return `<div class="page-heading"><div><h1>Acquisitions</h1><p>Investment properties from first look to closing. Drag a card to change its stage.</p></div><button class="button" data-action="export-csv">${ico('download')}Export</button></div>
  ${(() => { if (!STAGES.includes(ui.acqStage)) ui.acqStage = STAGES.find(s => state.properties.some(p => p.stage === s)) || STAGES[0];
    const ps = state.properties.filter(p => p.stage === ui.acqStage);
    return `<div class="m-only"><div class="chips" role="tablist">${STAGES.map(s => `<button role="tab" class="chip ${ui.acqStage === s ? 'on' : ''}" data-action="acq-stage-tab" data-value="${s}">${s}<span>${state.properties.filter(p => p.stage === s).length}</span></button>`).join('')}</div>
    <div class="m-stage-total"><span>${ps.length} ${ps.length === 1 ? 'property' : 'properties'}</span><b class="mono">${compact(ps.reduce((n, p) => n + p.assumptions.price, 0))}</b></div>
    <div class="m-list">${ps.map(p => { const h = headline(p); return `<button class="m-row" data-action="deal" data-id="${p.id}"><img class="m-thumb" src="${photoSrc(p)}" alt=""><span class="m-row-main"><b>${E(p.address)}</b><small>${E(p.city)} · ${E(strategyName(p.strategy))}</small></span><span class="m-row-side"><b class="mono">${compact(p.assumptions.price)}</b><small class="${tone(h.primary)}">${money(h.primary)}${['Rental', 'BRRRR'].includes(p.strategy) ? '/mo' : ''}</small></span></button>`; }).join('') || '<p class="empty-cell">No properties in this stage.</p>'}</div></div>`; })()}
  <div class="pipeline d-only">${STAGES.map(s => {
    const ps = state.properties.filter(p => p.stage === s);
    return `<section class="column" data-stage="${s}"><div class="column-head">${s}<span>${ps.length}</span></div><div class="column-total">${compact(ps.reduce((n, p) => n + p.assumptions.price, 0))}</div>${ps.map(p => {
      const c = findContact(p.contact), h = headline(p), tasks = state.tasks.filter(t => t.property === p.id && !t.done);
      return `<article class="pipeline-card" draggable="true" data-drag="${p.id}"><div class="pipeline-top"><span class="tag">${E(strategyName(p.strategy))}</span>${tasks.length ? `<span class="micro muted">${ico('tasks')}${tasks.length}</span>` : ''}</div><h3><button class="property-address" style="font-size:14px" data-action="deal" data-id="${p.id}">${E(p.address)}</button></h3><p>${E(p.city)}</p><div class="pipeline-value">${money(p.assumptions.price)}</div><p class="${tone(h.primary)}" style="font-weight:600">${money(h.primary)} <span class="muted" style="font-weight:400">${h.primaryLabel.toLowerCase()}</span></p><div class="pipeline-contact"><span class="avatar">${c ? E(initials(c.name)) : '–'}</span>${c ? E(c.name) : 'No person linked'}</div><select class="select stage-select" data-id="${p.id}" aria-label="Stage for ${E(p.address)}">${STAGES.map(st => `<option ${st === s ? 'selected' : ''}>${st}</option>`).join('')}</select></article>`;
    }).join('') || '<p class="micro muted column-empty">Drop a property here</p>'}</section>`;
  }).join('')}</div>${disclaimer()}`;
}

export function tasks() {
  const f = ui.taskFilter;
  const list = state.tasks.filter(t => (f === 'open' ? !t.done : f === 'done' ? t.done : true));
  const groups = [['Overdue', t => dueInfo(t)?.cls === 'overdue'], ['Today', t => dueInfo(t)?.cls === 'today'], ['Upcoming', t => t.due && !['overdue', 'today'].includes(dueInfo(t)?.cls)], ['No due date', t => !t.due]];
  const sorted = [...list].sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  return `<div class="page-heading"><div><h1>Next actions</h1><p>Everything that needs doing across clients, transactions and properties.</p></div><button class="button primary" data-action="new-task">${ico('plus')}New action</button></div>
  <div class="toolbar"><div class="filters">${[['open', 'Open'], ['done', 'Completed'], ['all', 'All']].map(([k, l]) => `<button class="filter ${f === k ? 'active' : ''}" data-action="task-filter" data-value="${k}">${l}</button>`).join('')}</div><span class="result-count">${list.length} ${list.length === 1 ? 'action' : 'actions'}</span></div>
  ${f === 'done' ? `<div class="card tasks">${sorted.map(taskRow).join('') || '<div class="empty" style="border:0">Nothing completed yet.</div>'}</div>` : [...groups.map(([name, test]) => [name, sorted.filter(t => !t.done && test(t))]), ['Completed', sorted.filter(t => t.done)]].map(([name, g]) => g.length ? `<h3 class="group-title">${name} <span class="muted small">${g.length}</span></h3><div class="card tasks">${g.map(taskRow).join('')}</div>` : '').join('') || '<div class="empty">No actions. Add one to keep a deal moving.</div>'}${disclaimer()}`;
}

export function contacts() {
  return `<div class="page-heading"><div><h1>Real estate is a people business.</h1><p>Keep relationships and investment criteria connected to the deal.</p></div><button class="button primary" data-action="new-contact">${ico('plus')}Add person</button></div>
  <div class="people-grid">${state.contacts.map(c => `<article class="card"><div class="person-head"><div class="avatar">${E(initials(c.name))}</div><div><h3>${E(c.name)}</h3><small>${E(c.role)} · ${E(c.market || 'Any market')}</small></div></div>
  <div class="person-details"><div><span>Budget</span><b>${money(c.budget)}</b></div><div><span>Strategy</span><b>${E(strategyName(c.strategy))}</b></div><div><span>Target cash-on-cash</span><b>${c.minCoc}%</b></div><div><span>Linked properties</span><b>${state.properties.filter(p => p.contact === c.id).length}</b></div></div>
  <p class="person-note">${E(c.note || 'Add a note about this relationship.')}</p><p class="micro muted contact-line">${c.email ? `<a href="mailto:${E(c.email)}">${E(c.email)}</a>` : 'No email'}${c.phone ? ` · <a href="tel:${E(c.phone)}">${E(c.phone)}</a>` : ''}</p>
  <div class="person-actions"><button class="text-button" data-action="edit-contact" data-id="${c.id}">Edit</button><button class="button small" data-action="contact-matches" data-id="${c.id}">Find matching deals</button></div></article>`).join('') || '<div class="empty">No people yet. Add the investors and agents you work with.</div>'}</div>${disclaimer()}`;
}

export function compare() {
  const ps = ui.compare.map(id => state.properties.find(p => p.id === id)).filter(Boolean);
  if (ps.length < 2) {
    return `<div class="page-heading"><div><h1>Compare</h1><p class="keep">Select two to four properties to compare.</p></div></div><div class="compare-pick">${state.properties.map(p => `<label class="pick ${ui.compare.includes(p.id) ? 'on' : ''}"><input type="checkbox" data-compare="${p.id}" ${ui.compare.includes(p.id) ? 'checked' : ''}><img src="${photoSrc(p)}" alt=""><span><b>${E(p.address)}</b><small>${E(p.city)} · ${money(p.assumptions.price)}</small></span></label>`).join('')}</div>${disclaimer()}`;
  }
  const rows = ps.map(p => { const a = withDefaults(p.assumptions); return { p, a, r: analyze(a), b: brrrr(a), f: flip(a) }; });
  const metrics = [
    ['Strategy', x => strategyName(x.p.strategy)], ['Stage', x => x.p.stage], ['Purchase price', x => x.a.price, money, 'low'], ['Price / sqft', x => x.a.price / Math.max(1, x.p.sqft), money, 'low'],
    ['Monthly rent', x => x.a.rent, money, 'high'], ['Cash invested', x => x.r.cash, money, 'low'], ['Monthly cash flow', x => x.r.monthly, money, 'high'], ['Cash-on-cash', x => x.r.coc, v => pct(v), 'high'],
    ['Cap rate', x => x.r.capRate, v => pct(v), 'high'], ['DSCR', x => x.r.dscr, v => (v == null ? '—' : v.toFixed(2) + '×'), 'high'], ['1% rule', x => x.r.onePercent, v => pct(v, 2), 'high'],
    ['BRRRR cash left', x => Math.max(0, x.b.cashLeft), money, 'low'], ['Flip profit', x => x.f.profit, money, 'high'], ['Flip return on cash', x => x.f.roi, v => pct(v), 'high'],
    ['Wholesale net fee', x => wholesale(x.a).profit, money, 'high'],
  ];
  const bestOf = (vals, better) => { const nums = vals.filter(x => typeof x === 'number' && Number.isFinite(x)); return better && nums.length > 1 ? (better === 'high' ? Math.max(...nums) : Math.min(...nums)) : null; };
  const phone = `<div class="m-only m-compare"><div class="cmp-heads" style="--n:${rows.length}">${rows.map((x, i) => `<button class="cmp-head" data-action="deal" data-id="${x.p.id}"><img src="${photoSrc(x.p)}" alt=""><span class="cmp-n">${i + 1}</span><b>${E(x.p.address)}</b><small>${E(x.p.city)}</small></button>`).join('')}</div>
  ${metrics.map(([label, get, fmt = val => E(val), better]) => { const vals = rows.map(get), best = bestOf(vals, better);
    return `<div class="cmp-row"><div class="cmp-label">${label}</div><div class="cmp-vals" style="--n:${Math.min(rows.length, 2)}">${vals.map((val, i) => `<div class="cmp-val ${best != null && val === best ? 'best' : ''}"><span class="cmp-n">${i + 1}</span><b class="${typeof val === 'number' && /flow|profit/i.test(label) ? tone(val) : ''}">${fmt(val)}</b>${best != null && val === best ? '<em>Best</em>' : ''}</div>`).join('')}</div></div>`; }).join('')}
  <button class="button cmp-clear" data-action="clear-compare">Clear selection</button></div>`;
  return `<div class="page-heading"><div><h1>Compare</h1><p class="keep">The best value in each row is marked. All figures use saved assumptions.</p></div><button class="button" data-action="clear-compare">Clear selection</button></div>
  ${phone}<div class="table-wrap d-only"><table class="data-table compare-table"><thead><tr><th></th>${rows.map(x => `<th><img src="${photoSrc(x.p)}" alt=""><button class="property-address" data-action="deal" data-id="${x.p.id}">${E(x.p.address)}</button><small>${E(x.p.city)}</small></th>`).join('')}</tr></thead>
  <tbody>${metrics.map(([label, get, fmt = v => E(v), better]) => {
    const vals = rows.map(get);
    const nums = vals.filter(v => typeof v === 'number' && Number.isFinite(v));
    const best = better && nums.length > 1 ? (better === 'high' ? Math.max(...nums) : Math.min(...nums)) : null;
    return `<tr><th>${label}</th>${vals.map(v => `<td class="${best != null && v === best ? 'best' : ''} ${typeof v === 'number' && /flow|profit/i.test(label) ? tone(v) : ''}">${fmt(v)}</td>`).join('')}</tr>`;
  }).join('')}</tbody></table></div>${disclaimer()}`;
}

export function portfolioTotals() {
  const owned = state.properties.filter(p => p.stage === 'Closed');
  let value = 0, debt = 0, monthly = 0, forecast = 0;
  for (const p of owned) {
    const a = withDefaults(p.assumptions), r = analyze(a), act = p.actuals || {};
    const months = act.acquired ? Math.max(0, Math.floor((Date.now() - new Date(act.acquired)) / (30.44 * 864e5))) : 0;
    const bal = loanTerms(a).balanceAt(months);
    value += act.value || a.arv || a.price;
    debt += bal;
    monthly += actualMonthly(p) ?? r.monthly;
    forecast += r.monthly;
  }
  return { count: owned.length, value, debt, equity: value - debt, monthly, forecast };
}

export function portfolio() {
  const owned = state.properties.filter(p => p.stage === 'Closed');
  const t = portfolioTotals();
  return `<div class="page-heading"><div><h1>Portfolio</h1><p>Owned properties: forecast versus recorded actuals.</p></div><button class="button" data-action="nav" data-view="pipeline">${ico('pipeline')}Pipeline</button></div>
  <div class="kpis">${stat('Estimated value', compact(t.value), `${t.count} ${t.count === 1 ? 'property' : 'properties'}`, 'building')}${stat('Loan balances', compact(t.debt), 'Amortized from acquisition date', 'key')}${stat('Equity', compact(t.equity), t.value ? `${pct(t.equity / t.value * 100, 0)} of property value` : '—', 'wallet')}${stat('Actual cash flow', money(t.monthly) + '<small>/mo</small>', `Forecast ${money(t.forecast)}/mo · ${t.monthly >= t.forecast ? 'ahead' : 'behind'} by ${money(Math.abs(t.monthly - t.forecast))}`, 'chart')}</div>
  ${owned.length ? `<div class="m-only m-cards">${owned.map(p => {
    const a = withDefaults(p.assumptions), r = analyze(a), act = p.actuals || {};
    const months = act.acquired ? Math.max(0, Math.floor((Date.now() - new Date(act.acquired)) / (30.44 * 864e5))) : 0;
    const val = act.value || a.arv || a.price, bal = loanTerms(a).balanceAt(months);
    const actual = actualMonthly(p), diff = actual == null ? null : actual - r.monthly;
    return `<div class="card port-card"><button class="port-head" data-action="deal" data-id="${p.id}"><img src="${photoSrc(p)}" alt=""><span><b>${E(p.address)}</b><small>${E(p.city)}${act.acquired ? ' · acquired ' + E(act.acquired) : ''}</small></span>${ico('arrow')}</button>
    <div class="port-grid"><div><small>Value</small><b>${money(val)}</b></div><div><small>Equity</small><b>${money(val - bal)}</b></div><div><small>Forecast</small><b>${money(r.monthly)}<span>/mo</span></b></div><div><small>Actual</small><b class="${tone(actual)}">${actual == null ? '—' : money(actual) + '<span>/mo</span>'}</b></div></div>
    <div class="port-foot">${diff == null ? '<span class="muted small">No actuals recorded yet</span>' : `<span class="delta ${diff >= 0 ? 'good' : 'bad'}">${diff >= 0 ? '▲' : '▼'} ${money(Math.abs(diff))}/mo ${diff >= 0 ? 'ahead of' : 'behind'} forecast</span>`}<button class="button small" data-action="edit-actuals" data-id="${p.id}">Record actuals</button></div></div>`; }).join('')}</div>
  <div class="table-wrap d-only"><table class="data-table"><thead><tr><th>Property</th><th>Acquired</th><th>Value</th><th>Equity</th><th>Forecast cash flow</th><th>Actual cash flow</th><th>Variance</th><th></th></tr></thead><tbody>${owned.map(p => {
    const a = withDefaults(p.assumptions), r = analyze(a), act = p.actuals || {};
    const months = act.acquired ? Math.max(0, Math.floor((Date.now() - new Date(act.acquired)) / (30.44 * 864e5))) : 0;
    const bal = loanTerms(a).balanceAt(months);
    const val = act.value || a.arv || a.price;
    const actual = actualMonthly(p);
    return `<tr><td><button class="property-address" data-action="deal" data-id="${p.id}">${E(p.address)}</button><small class="muted" style="display:block">${E(p.city)}</small></td><td>${act.acquired ? E(act.acquired) : '—'}</td><td>${money(val)}</td><td>${money(val - bal)}</td><td>${money(r.monthly)}</td><td class="${tone(actual)}">${actual == null ? '—' : money(actual)}</td><td class="${tone(actual == null ? null : actual - r.monthly)}">${actual == null ? '—' : money(actual - r.monthly)}</td><td><button class="button small" data-action="edit-actuals" data-id="${p.id}">Record actuals</button></td></tr>`;
  }).join('')}</tbody></table></div><p class="micro muted" style="margin-top:12px;line-height:1.8">Actual cash flow = average of the last three months in the P&L (rent − expenses − mortgage), or your averages under Record actuals. Value is your latest recorded estimate. No bank or accounting feed is connected.</p>${plSection()}`
    : '<div class="empty"><h3>No owned properties yet.</h3><p>Move a deal to <b>Closed</b> in the pipeline and it appears here.</p></div>'}${disclaimer()}`;
}

export function research() {
  const rf = ui.researchFilter;
  return `<div class="page-heading"><div><h1>Built with a point of view.</h1><p>12 established products. One focused opportunity to earn a place.</p></div><button class="button" data-action="research-download">${ico('download')}Save research</button></div>
  <section class="research-lead"><div><div class="eyebrow" style="color:#cce997">Our product hypothesis</div><h2>The property is the thread.<br>The decision is the product.</h2><p>Agents who serve investors, and investors who work with agents, juggle a CRM, a spreadsheet and a calculator. Keyline keeps the relationship, a transparent investment case and the next action on one property record.</p></div><div><h3 style="margin:4px 0 13px">What we want to prove</h3><ul><li>Less duplicate entry between CRM and analysis.</li><li>Faster, better-supported deal decisions.</li><li>Clearer handoffs between agent and investor.</li><li>Forecasts that are checked against actuals.</li></ul></div></section>
  <div class="research-meta"><div class="filters">${['All', 'Agents', 'Investors'].map(f => `<button class="filter ${rf === f ? 'active' : ''}" data-action="research-filter" data-value="${f}">${f}</button>`).join('')}</div><span class="small muted">Official product pages reviewed · November 28, 2026</span></div>
  <div class="table-wrap"><table class="research-table"><thead><tr><th>Product</th><th>Established strength</th><th>What we learn</th></tr></thead><tbody>${competitors.filter(c => rf === 'All' || c[1] === rf).map(c => `<tr><td><a href="${c[4]}" target="_blank" rel="noopener noreferrer"><b>${c[0]}</b></a><small>${c[1]}</small></td><td>${c[2]}</td><td>${c[3]}</td></tr>`).join('')}</tbody></table></div>
  <p class="micro muted" style="margin-top:13px;line-height:1.8">A comparison of vendor-described capabilities, not hands-on testing or a ranking. Pricing and packages change.</p>
  <div class="roadmap"><article class="card"><span class="tag">Working now</span><h3>The complete solo workflow</h3><ul><li>Rental, BRRRR and flip underwriting</li><li>10-year projection, IRR and equity multiple</li><li>Sensitivity grid, scenarios and max-offer solver</li><li>Comparable sales and ARV support</li><li>Drag-and-drop pipeline, dated next actions</li><li>Side-by-side compare and portfolio actuals</li><li>Printable briefs, CSV, backup and restore</li><li>Installable, works offline</li></ul></article>
  <article class="card"><span class="tag amber">Next · Requires services</span><h3>Make it a team product</h3><ul><li>Accounts, shared database and access roles</li><li>Licensed property / rent data integration</li><li>Data sources, freshness and change history</li><li>CRM import and duplicate reconciliation</li><li>Documents and e-signature</li></ul></article>
  <article class="card"><span class="tag blue">Later · Validate demand</span><h3>Build a durable advantage</h3><ul><li>Forecast-vs-actual learning across deals</li><li>Field capture with photos and GPS</li><li>Agent–investor shared deal rooms</li><li>Approval-based communications</li><li>Assistant grounded in your own records</li></ul></article></div>${disclaimer()}`;
}
