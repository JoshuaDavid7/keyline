// Keyline app shell: routing, rendering and event handling.
import { withDefaults, DEFAULTS } from './finance.mjs';
import { state, ui, persist, log, migrate, replaceState, resetToSample, startEmpty, snapshot, undo, uid, findProperty, findDeal, findContact, STAGES, DEAL_STAGES, KEY_DATES, CHECKLISTS } from './store.mjs';
import { $, $$, E, ico, toast, modal, closeModal, download, imageToDataUrl, today, ask, EMBEDDED, isMobile } from './ui.mjs';
import { tour, maybeShowTour } from './tour.mjs';
import { initCharts, enter } from './charts.mjs';
import { lab, labResults, matchSummary, currentProperty, liveMetric, sectionSummary, sliderFmt, sliderPct } from './lab.mjs';
import { overview, opportunities, pipeline, tasks, compare, portfolio, research, headline } from './views.mjs';
import { mapView, showMap, showMiniMap, locate } from './map.mjs';
import { clients, transactions, calculators, calcResults, dealDetail, dealForm, CALC_DEFAULTS } from './agent.mjs';
import * as D from './dialogs.mjs';

const VIEWS = {
  overview: ['Overview', 'home', overview], tasks: ['Next actions', 'tasks', tasks],
  contacts: ['Clients', 'people', clients], transactions: ['Transactions', 'doc', transactions],
  opportunities: ['Properties', 'building', opportunities], map: ['Map', 'target', () => mapView(headline)], lab: ['Deal analysis', 'flask', lab],
  pipeline: ['Acquisitions', 'pipeline', pipeline], compare: ['Compare', 'compare', compare], portfolio: ['Portfolio', 'wallet', portfolio],
  calculators: ['Calculators', 'chart', calculators], research: ['Product research', 'book', research],
};
/** Navigation groups per workspace mode. */
const NAV = {
  agent: [['', ['overview', 'tasks']], ['Clients & deals', ['contacts', 'transactions']], ['Properties', ['opportunities', 'map', 'lab']], ['Tools', ['calculators']]],
  investor: [['', ['overview', 'tasks']], ['Investing', ['opportunities', 'map', 'lab', 'pipeline', 'compare', 'portfolio']], ['Relationships', ['contacts']], ['Tools', ['calculators']]],
  both: [['', ['overview', 'tasks']], ['Clients & deals', ['contacts', 'transactions']], ['Investing', ['opportunities', 'map', 'lab', 'pipeline', 'compare', 'portfolio']], ['Tools', ['calculators']]],
};
const label = v => (v === 'contacts' && state.settings.mode === 'investor' ? 'Contacts' : VIEWS[v][0]);
/** Phone bottom tab bar: four primary destinations per mode, everything else under More. */
const TABS = { agent: ['overview', 'contacts', 'transactions', 'tasks'], investor: ['overview', 'opportunities', 'lab', 'tasks'], both: ['overview', 'contacts', 'transactions', 'opportunities'] };
const SHORT = { overview: 'Home', contacts: 'Clients', transactions: 'Deals', tasks: 'Tasks', opportunities: 'Properties', lab: 'Analyze' };
const BRAND = '<svg class="brandmark" viewBox="0 0 32 32" aria-hidden="true"><path d="M5 26V12L16 5l11 7v14M12 26V15l8-5M20 26v-9"/></svg>';

function tabbar(counts) {
  const tabs = TABS[state.settings.mode];
  const inMore = !tabs.includes(ui.view);
  return `<nav class="tabbar" aria-label="Primary">${tabs.map(v => `<button data-action="nav" data-view="${v}" class="${ui.view === v ? 'active' : ''}" ${ui.view === v ? 'aria-current="page"' : ''}>${ico(VIEWS[v][1])}<span>${v === 'contacts' && state.settings.mode === 'investor' ? 'Contacts' : SHORT[v]}</span>${v === 'tasks' && counts.overdue ? `<i class="badge">${counts.overdue}</i>` : ''}</button>`).join('')}
  <button data-action="more" class="${inMore ? 'active' : ''}">${ico('dots')}<span>More</span></button></nav>`;
}

function moreSheet() {
  const tabs = TABS[state.settings.mode];
  const rest = NAV[state.settings.mode].map(([title, items]) => [title || 'Shortcuts', items.filter(v => !tabs.includes(v))]).filter(([, items]) => items.length);
  modal('More', `<div class="sheet-list">${rest.map(([title, items]) => `<div class="sheet-group"><div class="sheet-label">${title}</div>${items.map(v => `<button class="sheet-row ${ui.view === v ? 'on' : ''}" data-action="nav" data-view="${v}">${ico(VIEWS[v][1])}<span>${label(v)}</span>${ico('arrow')}</button>`).join('')}</div>`).join('')}
  <div class="sheet-group"><div class="sheet-label">App & data</div><button class="sheet-row" data-action="settings">${ico('gear')}<span>Settings & data</span>${ico('arrow')}</button><button class="sheet-row" data-action="tour">${ico('spark')}<span>Product tour</span>${ico('arrow')}</button><button class="sheet-row" data-action="backup">${ico('download')}<span>Export backup</span>${ico('arrow')}</button></div></div>`);
}

function createSheet() {
  const agent = state.settings.mode !== 'investor';
  const items = [...(agent ? [['new-contact', 'people', 'Client', 'Buyer, seller, investor or partner'], ['new-deal', 'doc', 'Transaction', 'Listing or buyer deal with key dates']] : [['new-contact', 'people', 'Contact', 'Investor, agent, lender or partner']]),
    ['new-property', 'building', 'Property', 'Analyze as a rental, BRRRR or flip'], ['new-task', 'tasks', 'Next action', 'A to-do with a due date']];
  modal('Create', `<div class="sheet-list"><div class="sheet-group">${items.map(([a, i, t, d]) => `<button class="sheet-row tall" data-action="${a}">${ico(i)}<span><b>${t}</b><small>${d}</small></span>${ico('arrow')}</button>`).join('')}</div></div>`);
}

Object.assign(ui, {
  view: 'overview', selected: state.properties[0]?.id, draft: null, labType: 'Rental', labTab: 'summary', dirty: false,
  filters: { strategy: 'All', city: 'All markets', stage: 'All stages', sort: 'recent', query: '', saved: false },
  taskFilter: 'open', researchFilter: 'All', compare: [],
  clientFilter: { group: 'All', stage: 'All stages', query: '' }, mapFilter: 'All', openSections: new Set(), dealStage: '', acqStage: '', calcTab: 'payment', calc: structuredClone(CALC_DEFAULTS), newMenu: false,
  offerTargets: { coc: 8, cashflow: 200, cap: 7, flipProfit: 30000, flipRoi: 20, brrrrCashflow: 150, wsProfit: 8000 },
});

function parseHash() {
  const [v, id] = location.hash.slice(1).split('/');
  if (VIEWS[v]) { ui.view = v; if (id && findProperty(id)) ui.selected = id; }
}

function loadDraft() {
  const p = currentProperty();
  if (!p) { ui.draft = null; return; }
  ui.draft = withDefaults(p.assumptions);
  ui.labType = p.strategy;
  ui.dirty = false;
  if (['Flip', 'Wholesale'].includes(ui.labType) && ui.labTab === 'projection') ui.labTab = 'summary';
}

function save(message) {
  const ok = persist();
  if (!ok) toast('Browser storage is full or unavailable. Export a backup to keep your work.');
  else if (message) toast(message);
  return ok;
}

function nav(to, id) {
  if (!VIEWS[to]) return;
  if (ui.view === 'lab' && ui.dirty && !(to === 'lab' && !id)) {
    ask('Your changes to this analysis have not been saved.', { title: 'Leave the deal lab?', confirm: 'Leave without saving', danger: true }).then(ok => {
      if (ok) { ui.dirty = false; nav(to, id); } else { history.replaceState(null, '', `#lab/${ui.selected}`); render(); }
    });
    return;
  }
  if (id && id !== ui.selected) { ui.selected = id; ui.labTab = 'summary'; }
  ui.view = to;
  history.replaceState(null, '', `#${to}${to === 'lab' && ui.selected ? '/' + ui.selected : ''}`);
  if (to === 'lab') loadDraft();
  $('.sidebar')?.classList.remove('open');
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function shell() {
  const open = state.tasks.filter(t => !t.done).length;
  const overdue = state.tasks.filter(t => !t.done && t.due && t.due < today()).length;
  const counts = { overdue, tasks: open, contacts: state.contacts.length, transactions: state.deals.filter(d => !['Closed', 'Lost'].includes(d.stage)).length, opportunities: state.properties.length, compare: ui.compare.length };
  const navItem = v => `<button data-action="nav" data-view="${v}" class="${ui.view === v ? 'active' : ''}" ${ui.view === v ? 'aria-current="page"' : ''}>${ico(VIEWS[v][1])}<span>${label(v)}</span>${counts[v] ? `<span class="nav-count">${counts[v]}</span>` : ''}</button>`;
  return `<aside class="sidebar" aria-label="Main navigation"><div class="brand"><svg class="brandmark" viewBox="0 0 32 32" aria-hidden="true"><path d="M5 26V12L16 5l11 7v14M12 26V15l8-5M20 26v-9"/></svg><span>keyline</span></div>
  <button class="workspace" data-action="settings" title="Workspace settings"><span class="workspace-avatar">${E((state.settings.workspace[0] || 'K').toUpperCase())}</span><span class="workspace-text"><strong>${E(state.settings.workspace)}</strong><small>${{ agent: 'Agent workspace', investor: 'Investor workspace', both: 'Agent + investor' }[state.settings.mode]}</small></span>${ico('gear')}</button>
  <nav class="nav">${NAV[state.settings.mode].map(([title, items]) => `${title ? `<div class="nav-label">${title}</div>` : ''}${items.map(navItem).join('')}`).join('')}</nav>
  <div class="sidebar-bottom"><button class="sidebar-link" data-action="tour">${ico('spark')}Product tour</button><button class="sidebar-link" data-action="settings">${ico('gear')}Settings & data</button><div class="profile"><span class="avatar">${E((state.settings.owner || 'Y')[0].toUpperCase())}</span><div><strong>${E(state.settings.owner)}</strong><small>${ui.storageUnavailable ? 'Storage unavailable' : 'Saved on this device'}</small></div></div></div></aside>
  <main class="main"><header class="topbar"><button class="m-brand" data-action="nav" data-view="overview" aria-label="Keyline home">${BRAND}<span>keyline</span></button><div class="breadcrumb"><span>${E(state.settings.workspace)}</span><span class="sep">/</span><b>${label(ui.view)}</b></div>
  <button class="search-box" data-action="palette" aria-label="Search everything">${ico('search')}<span>Search clients, deals, properties…</span><kbd>⌘K</kbd></button>
  <div class="top-actions"><button class="icon-button m-only round" data-action="palette" aria-label="Search">${ico('search')}</button><button class="icon-button d-only" data-action="backup" aria-label="Export workspace backup" title="Export backup">${ico('download')}</button><div class="new-menu"><button class="button primary" data-action="toggle-new" aria-haspopup="menu" aria-expanded="${ui.newMenu}">${ico('plus')}<span>New</span></button>${ui.newMenu ? `<div class="menu" role="menu">${state.settings.mode !== 'investor' ? `<button role="menuitem" data-action="new-contact">${ico('people')}Client<kbd>C</kbd></button><button role="menuitem" data-action="new-deal">${ico('doc')}Transaction<kbd>D</kbd></button>` : `<button role="menuitem" data-action="new-contact">${ico('people')}Contact<kbd>C</kbd></button>`}<button role="menuitem" data-action="new-property">${ico('building')}Property<kbd>N</kbd></button><button role="menuitem" data-action="new-task">${ico('tasks')}Next action<kbd>T</kbd></button></div>` : ''}</div></div></header>
  ${ui.isSample ? `<div class="sample-banner"><span class="dot-live"></span><span>Sample data<span class="d-inline"> · fictional clients and properties</span></span><button class="link-quiet" data-action="reset-empty">Start fresh</button><button class="link-quiet d-inline" data-action="dismiss-sample">Keep examples</button><button class="icon-button m-only sm" data-action="dismiss-sample" aria-label="Hide sample notice">${ico('close')}</button></div>` : ''}
  <div class="content" id="content"></div></main>${tabbar(counts)}`;
}

function applyTheme() {
  const t = state.settings.theme;
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}

function render() {
  applyTheme();
  if (!NAV[state.settings.mode].some(([, v]) => v.includes(ui.view)) && !['research'].includes(ui.view)) ui.view = 'overview';
  if (ui.view === 'lab' && !ui.draft) loadDraft();
  $('#app').innerHTML = shell();
  $('#content').innerHTML = VIEWS[ui.view][2]();
  if (ui.view === 'lab' && ui.draft) $('#lab-results').innerHTML = labResults();
  document.title = `${label(ui.view)} · Keyline`;
  if (ui.view === 'map') showMap(headline);
  if (ui.view === 'lab' && ui.labTab === 'research') showMiniMap(ui.selected);
  const pageKey = ui.view === 'lab' ? `lab/${ui.selected}` : ui.view;
  if (pageKey !== render.lastPage) { render.lastPage = pageKey; enter($('#content')); }
}

function refreshLab() {
  $('#lab-results').innerHTML = labResults();
  if (ui.labTab === 'research') showMiniMap(ui.selected);
  $('#match-summary').innerHTML = matchSummary(currentProperty());
  const bar = $('#savebar');
  if (bar) { bar.classList.toggle('show', ui.dirty); $('#savebar-metric').textContent = liveMetric(); }
  $$('[data-slider]').forEach(r => {
    if (r === document.activeElement) return;
    const k = r.dataset.slider, v = ui.draft[k];
    if (v < +r.min) r.min = v; if (v > +r.max) r.max = v;
    r.value = v; r.style.setProperty('--p', `${sliderPct(v, +r.min, +r.max)}%`); $(`#sv-${k}`).textContent = sliderFmt(k, v);
  });
  $$('[data-summary]').forEach(el => { const keys = [...el.closest('details').querySelectorAll('[data-assumption]')].map(i => i.dataset.assumption); el.textContent = sectionSummary(keys); });
}

function saveAnalysis() {
  const p = currentProperty();
  if (!p || !$('#assumption-form').reportValidity()) return;
  p.assumptions = { ...withDefaults(ui.draft) };
  p.strategy = ui.labType;
  p.updated = new Date().toISOString();
  ui.dirty = false;
  log(`Updated analysis for ${p.address}`);
  save('Assumptions saved.');
  render();
}

function removeProperty(pid) {
  const p = findProperty(pid);
  if (!p) return;
  snapshot(`Deleted ${p.address}`);
  state.properties = state.properties.filter(x => x.id !== pid);
  state.tasks = state.tasks.filter(t => t.property !== pid);
  ui.compare = ui.compare.filter(x => x !== pid);
  log(`Deleted ${p.address}`);
  save();
  ui.selected = state.properties[0]?.id;
  ui.dirty = false;
  ui.draft = null;
  nav(ui.view === 'lab' ? 'opportunities' : ui.view);
  toast(`${p.address} deleted.`, { label: 'Undo', action: 'undo' });
}

/** Shared view: printing is blocked, so show the brief full-screen inside the app. */
function showBrief(pid) {
  closeModal();
  document.getElementById('brief-view')?.remove();
  const wrap = document.createElement('div');
  wrap.id = 'brief-view';
  wrap.innerHTML = `<div class="brief-bar"><span>Deal brief preview · to print or save as PDF, open Keyline in your own browser</span><button class="button" data-action="close-brief">${ico('close')}Close</button></div>`;
  const frame = document.createElement('iframe');
  frame.title = 'Deal brief';
  frame.srcdoc = D.briefHtml(pid).replace('<head>', `<head><base href="${new URL('.', location.href).href}">`).replace(/<button class="noprint"[^>]*>.*?<\/button>/, '');
  wrap.append(frame);
  document.body.append(wrap);
}

/** Print the brief from a hidden frame so pop-up blockers never get in the way. */
function printBrief(pid) {
  if (EMBEDDED) return showBrief(pid);
  document.getElementById('print-frame')?.remove();
  const frame = document.createElement('iframe');
  frame.id = 'print-frame';
  frame.title = 'Printable brief';
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  frame.srcdoc = D.briefHtml(pid).replace('<head>', `<head><base href="${new URL('.', location.href).href}">`);
  frame.onload = () => {
    const imgs = [...frame.contentDocument.images];
    Promise.all(imgs.map(i => (i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })))).then(() => {
      frame.contentWindow.focus();
      frame.contentWindow.print();
    });
  };
  document.body.append(frame);
  closeModal();
}

function setStage(p, stage) {
  if (!STAGES.includes(stage) || p.stage === stage) return;
  p.stage = stage;
  if (stage === 'Closed' && !p.actuals) p.actuals = { acquired: today(), rent: 0, expenses: 0, value: 0 };
  log(`${p.address} moved to ${stage}`);
  save(stage === 'Closed' ? `${p.address} closed — added to your portfolio.` : `Moved to ${stage}.`);
}

// ---------- Click actions ----------
const ACTIONS = {
  nav: el => { closeModal(); nav(el.dataset.view); },
  menu: () => $('.sidebar').classList.toggle('open'),
  deal: el => { closeModal(); nav('lab', el.dataset.id); },
  'modal-deal': el => { closeModal(); nav('lab', el.dataset.id); },
  save: el => { const p = findProperty(el.dataset.id); p.saved = !p.saved; save(); render(); },
  shortlist: () => { ui.filters.saved = true; nav('opportunities'); },
  filter: el => { ui.filters.strategy = el.dataset.value; render(); },
  'saved-filter': () => { ui.filters.saved = !ui.filters.saved; render(); },
  'clear-query': () => { ui.filters.query = ''; render(); },
  'clear-filters': () => { Object.assign(ui.filters, { strategy: 'All', city: 'All markets', stage: 'All stages', saved: false, query: '' }); render(); },
  task: el => { const t = state.tasks.find(x => x.id === el.dataset.id); t.done = !t.done; if (t.done) log(`Completed: ${t.title}`); save(t.done ? 'Nice — action completed.' : 'Action reopened.'); render(); },
  'task-filter': el => { ui.taskFilter = el.dataset.value; render(); },
  'lab-type': el => { ui.labType = el.dataset.value; if (['Flip', 'Wholesale'].includes(ui.labType) && ui.labTab === 'projection') ui.labTab = 'summary'; ui.dirty = true; render(); },
  'lab-tab': el => { ui.labTab = el.dataset.value; $$('.tab').forEach(t => { t.classList.toggle('active', t === el); t.setAttribute('aria-selected', t === el); }); refreshLab(); },
  'save-analysis': saveAnalysis,
  'revert-analysis': () => { loadDraft(); render(); toast('Reverted to saved assumptions.'); },
  'save-note': () => { const p = currentProperty(); p.note = $('#deal-note').value; save('Note saved.'); },
  'apply-offer': el => { if (!el.dataset.value) return; ui.draft.price = Number(el.dataset.value); ui.dirty = true; ui.labTab = 'summary'; render(); toast('Purchase price updated. Save to keep it.'); },
  'use-comp-value': el => { ui.draft.arv = Number(el.dataset.value); ui.dirty = true; render(); toast('After-repair value updated. Save to keep it.'); },
  'delete-comp': el => { const p = currentProperty(); p.comps = p.comps.filter(c => c.id !== el.dataset.id); save(); refreshLab(); },
  brief: el => D.brief(el.dataset.id),
  'print-brief': el => printBrief(el.dataset.id),
  'download-brief-txt': el => download(D.briefText(el.dataset.id), 'keyline-deal-brief.txt'),
  'new-property': () => D.propertyForm(),
  'edit-property': el => D.propertyForm(el.dataset.id),
  'delete-property': async el => { const p = findProperty(el.dataset.id); if (await ask(`${p.address} and its next actions will be removed. You can undo right after.`, { title: 'Delete this property?', confirm: 'Delete', danger: true })) removeProperty(p.id); },
  duplicate: el => { const p = findProperty(el.dataset.id); const copy = { ...structuredClone(p), id: uid('p'), address: `${p.address} (copy)`, stage: 'New lead', created: new Date().toISOString(), actuals: null, custom: true }; state.properties.unshift(copy); log(`Duplicated ${p.address}`); save('Property duplicated.'); nav('lab', copy.id); },
  photo: el => D.photoDialog(el.dataset.id),
  'pick-photo': el => { const p = findProperty(el.dataset.id); p.photo = Number(el.dataset.value); p.photoData = ''; save('Photo updated.'); closeModal(); render(); },
  'new-contact': () => D.contactForm(),
  'edit-contact': el => D.contactForm(el.dataset.id),
  'delete-contact': async el => { const c = state.contacts.find(x => x.id === el.dataset.id); if (!(await ask(`Properties linked to ${c.name} will be unlinked. You can undo right after.`, { title: `Delete ${c.name}?`, confirm: 'Delete', danger: true }))) return; snapshot(`Deleted ${c.name}`); state.contacts = state.contacts.filter(x => x.id !== c.id); state.properties.forEach(p => { if (p.contact === c.id) p.contact = ''; }); log(`Deleted ${c.name}`); save(); closeModal(); render(); toast(`${c.name} deleted.`, { label: 'Undo', action: 'undo' }); },
  'contact-matches': el => D.contactMatches(el.dataset.id),
  'new-task': () => D.taskForm(),
  'edit-task': el => D.taskForm(el.dataset.id),
  'delete-task': el => { snapshot('Deleted action'); state.tasks = state.tasks.filter(t => t.id !== el.dataset.id); save(); closeModal(); render(); toast('Action deleted.', { label: 'Undo', action: 'undo' }); },
  'quick-due': el => { const f = $('#task-form'); f.due.value = new Date(Date.now() + Number(el.dataset.value) * 864e5).toISOString().slice(0, 10); },
  'edit-actuals': el => D.actualsForm(el.dataset.id),
  'clear-compare': () => { ui.compare = []; render(); },
  settings: () => D.settingsDialog(),
  'toggle-new': () => { if (isMobile()) return createSheet(); ui.newMenu = !ui.newMenu; render(); },
  more: () => moreSheet(),
  'client-group': el => { ui.clientFilter.group = el.dataset.value; render(); },
  'client-stage': el => { ui.clientFilter.stage = ui.clientFilter.stage === el.dataset.value ? 'All stages' : el.dataset.value; render(); },
  'log-contact': el => { const c = findContact(el.dataset.id); c.lastContact = today(); log(`Contacted ${c.name}`); save(`Logged contact with ${c.name}.`); render(); },
  'new-deal': () => dealForm(),
  'edit-deal': el => dealForm(el.dataset.id),
  'open-deal': el => dealDetail(el.dataset.id),
  'delete-deal': async el => { const d = findDeal(el.dataset.id); if (!(await ask(`${d.name} and its checklist will be removed. You can undo right after.`, { title: 'Delete this transaction?', confirm: 'Delete', danger: true }))) return; snapshot('Deleted transaction'); state.deals = state.deals.filter(x => x.id !== d.id); state.tasks = state.tasks.filter(t => t.deal !== d.id); log(`Deleted ${d.name}`); save(); closeModal(); render(); toast(`${d.name} deleted.`, { label: 'Undo', action: 'undo' }); },
  'new-task-deal': el => { const d = findDeal(el.dataset.id); D.taskForm(undefined, { deal: d.id, contact: d.client, property: d.property }); },
  'deal-stage-tab': el => { ui.dealStage = el.dataset.value; render(); },
  'acq-stage-tab': el => { ui.acqStage = el.dataset.value; render(); },
  'map-filter': el => { ui.mapFilter = el.dataset.value; render(); },
  locate: async el => { el.disabled = true; el.textContent = 'Locating…'; const ok = await locate(el.dataset.id); if (ok) log(`Located ${findProperty(el.dataset.id)?.address}`); render(); if (ok && ui.view === 'lab') refreshLab(); },
  'show-closed': () => { ui.showAllClosed = !ui.showAllClosed; render(); },
  'calc-tab': el => { ui.calcTab = el.dataset.value; render(); },
  'calc-reset': () => { ui.calc[ui.calcTab] = structuredClone(CALC_DEFAULTS[ui.calcTab]); render(); },
  palette: () => D.palette(),
  tour: () => tour(),
  close: closeModal,
  'close-brief': () => document.getElementById('brief-view')?.remove(),
  undo: () => { if (undo()) { ui.draft = null; if (!findProperty(ui.selected)) ui.selected = state.properties[0]?.id; render(); toast('Restored.'); } },
  backup: () => { download(JSON.stringify({ app: 'keyline', exportedAt: new Date().toISOString(), ...state }, null, 2), `keyline-backup-${today()}.json`, 'application/json'); toast('Workspace backup downloaded.'); },
  'export-csv': () => { D.exportCSV(); toast('CSV downloaded.'); },
  'reset-sample': async () => { if (state.properties.length && !(await ask('Everything in this browser is replaced with the fictional sample workspace. You can undo right after.', { title: 'Load the sample workspace?', confirm: 'Load sample' }))) return; snapshot('Reset'); resetToSample(); ui.isSample = true; afterReplace('Sample workspace loaded.'); },
  'reset-empty': async () => { if (state.properties.length && !(await ask('All properties, people and actions in this browser are cleared. You can undo right after.', { title: 'Start with an empty workspace?', confirm: 'Clear and start fresh', danger: true }))) return; snapshot('Reset'); startEmpty(); ui.isSample = false; afterReplace('Empty workspace ready. Add your first property.'); },
  'dismiss-sample': () => { ui.isSample = false; save(); render(); },
  'research-filter': el => { ui.researchFilter = el.dataset.value; render(); },
  'research-download': () => download(D.researchText(), 'keyline-research-and-roadmap.txt'),
};

function afterReplace(message) {
  closeModal();
  ui.selected = state.properties[0]?.id; ui.draft = null; ui.compare = []; ui.dirty = false;
  nav('overview');
  toast(message, ui.undo ? { label: 'Undo', action: 'undo' } : null);
}

document.addEventListener('click', e => {
  if (ui.newMenu && !e.target.closest('.new-menu')) { ui.newMenu = false; $('.new-menu .menu')?.remove(); $('[data-action="toggle-new"]')?.setAttribute('aria-expanded', 'false'); }
  if (ui.newMenu && e.target.closest('.menu [data-action]')) { ui.newMenu = false; $('.new-menu .menu')?.remove(); }
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.action];
  if (fn) { e.preventDefault(); fn(el); }
});

document.addEventListener('change', async e => {
  const el = e.target;
  if (el.id === 'market-filter') { ui.filters.city = el.value; render(); }
  else if (el.id === 'stage-filter') { ui.filters.stage = el.value; render(); }
  else if (el.id === 'sort-filter') { ui.filters.sort = el.value; render(); }
  else if (el.id === 'property-select') nav('lab', el.value);
  else if (el.id === 'linked-contact') { currentProperty().contact = el.value; save('Person linked.'); $('#match-summary').innerHTML = matchSummary(currentProperty()); }
  else if (el.id === 'deal-stage') { setStage(currentProperty(), el.value); render(); }
  else if (el.classList.contains('stage-select')) { setStage(findProperty(el.dataset.id), el.value); render(); }
  else if (el.id === 'deal-stage-select') { const d = findDeal(el.dataset.id); d.stage = el.value; if (el.value === 'Closed' && !d.dates.closing) d.dates.closing = today(); log(`${d.name} moved to ${d.stage}`); save(`Moved to ${d.stage}.`); render(); dealDetail(d.id); }
  else if (el.dataset.dealCheck) { const d = findDeal(el.dataset.dealCheck); const item = d.checklist.find(x => x.id === el.dataset.item); item.done = el.checked; if (el.checked) log(`${d.name}: ${item.label}`); save(); render(); dealDetail(d.id); }
  else if (el.id === 'contact-type') D.syncContactFields();
  else if (el.id === 'rehab-financed') { ui.draft.flipRehabFinanced = el.checked ? 1 : 0; ui.dirty = true; refreshLab(); }
  else if (el.dataset.compare) {
    const id = el.dataset.compare;
    if (el.checked) { if (ui.compare.length >= 4) { el.checked = false; toast('Compare up to four properties.'); return; } ui.compare.push(id); }
    else ui.compare = ui.compare.filter(x => x !== id);
    render();
  } else if (el.id === 'photo-upload' && el.files[0]) {
    try { const p = findProperty(el.dataset.id); p.photoData = await imageToDataUrl(el.files[0]); if (save('Photo uploaded.')) { closeModal(); render(); } else p.photoData = ''; }
    catch (err) { toast(err.message); }
  } else if (el.id === 'import-file' && el.files[0]) {
    try {
      const data = migrate(JSON.parse(await el.files[0].text()));
      if (!(await ask(`${data.properties.length} properties, ${data.contacts.length} people and ${data.tasks.length} actions will replace the current workspace. You can undo right after.`, { title: 'Restore this backup?', confirm: 'Restore' }))) return;
      snapshot('Restore'); replaceState(data); ui.isSample = false; afterReplace('Backup restored.');
    } catch (err) { toast(err.message || 'That file could not be read.'); }
  }
});

document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'palette-input') return D.paletteResults(el.value);
  if (el.dataset.slider) {
    const k = el.dataset.slider, v = +el.value;
    ui.draft[k] = v; ui.dirty = true;
    el.style.setProperty('--p', `${sliderPct(v, +el.min, +el.max)}%`);
    $(`#sv-${k}`).textContent = sliderFmt(k, v);
    const field = $(`#a-${k}`); if (field) field.value = v;
    refreshLab();
    return;
  }
  if (el.id === 'property-search') { ui.filters.query = el.value; const pos = el.selectionStart; render(); const again = $('#property-search'); again.focus(); again.setSelectionRange(pos, pos); return; }
  if (el.id === 'client-search') { ui.clientFilter.query = el.value; const pos = el.selectionStart; render(); const again = $('#client-search'); again.focus(); again.setSelectionRange(pos, pos); return; }
  if (el.dataset.calc) { if (el.value === '' || !Number.isFinite(+el.value)) return; ui.calc[ui.calcTab][el.dataset.calc] = +el.value; $('#calc-results').innerHTML = calcResults(); return; }
  if (el.dataset.offerTarget) { if (el.value !== '' && Number.isFinite(+el.value)) { ui.offerTargets[el.dataset.offerTarget] = +el.value; const pos = el.selectionStart; const key = el.dataset.offerTarget; refreshLab(); const again = document.querySelector(`[data-offer-target="${key}"]`); again?.focus(); try { again?.setSelectionRange(pos, pos); } catch { /* number inputs */ } } return; }
  if (!el.dataset.assumption) return;
  if (!$('#assumption-form').checkValidity()) { $('#lab-results').innerHTML = '<div class="card validation">Enter a valid value in each highlighted field to calculate results.</div>'; return; }
  for (const input of $$('[data-assumption]')) ui.draft[input.dataset.assumption] = Number(input.value);
  ui.dirty = true;
  refreshLab();
});

document.addEventListener('submit', e => {
  e.preventDefault();
  const form = e.target;
  if (!form.reportValidity()) return;
  const d = Object.fromEntries(new FormData(form));
  switch (form.id) {
    case 'global-search': Object.assign(ui.filters, { query: d.query.trim(), strategy: 'All', saved: false, city: 'All markets', stage: 'All stages' }); nav('opportunities'); break;
    case 'assumption-form': saveAnalysis(); break;
    case 'property-form': {
      const details = { address: d.address.trim(), city: d.city.trim(), type: d.type, beds: +d.beds, baths: +d.baths, sqft: +d.sqft, year: d.year ? +d.year : '', strategy: d.strategy, contact: d.contact, source: d.source.trim() };
      if (form.dataset.id) { Object.assign(findProperty(form.dataset.id), details); log(`Edited ${details.address}`); save('Property updated.'); closeModal(); ui.labType = details.strategy; render(); break; }
      const price = +d.price, rehab = +d.rehab;
      const p = { id: uid('p'), ...details, neighborhood: '', stage: 'New lead', saved: true, photo: 1 + (state.properties.length % 3), photoData: '', custom: true, created: new Date().toISOString(), source: details.source || 'User-entered · estimates unverified', note: 'Replace the starter expense and financing assumptions with quotes.', comps: [], actuals: null,
        assumptions: { ...DEFAULTS, price, rent: +d.rent, rehab, arv: d.arv ? +d.arv : price + rehab, closing: Math.round(price * 0.03), taxes: Math.round(price * 0.012), insurance: Math.max(900, Math.round(price * 0.005)) } };
      state.properties.unshift(p);
      log(`Added ${p.address}`);
      save();
      closeModal();
      ui.isSample = false;
      ui.labTab = 'summary';
      nav('lab', p.id);
      toast('Property added. Review the starter assumptions.');
      break;
    }
    case 'contact-form': {
      const cid = form.dataset.id || uid('c');
      const prev = findContact(cid) || {};
      const c = { ...prev, id: cid, name: d.name.trim(), type: d.type, role: d.type, stage: d.stage, source: d.source.trim(), email: d.email.trim(), phone: d.phone.trim(), market: d.market.trim(), lastContact: d.lastContact,
        budget: +d.budget || 0, preapproved: +d.preapproved || 0, timeline: d.timeline, minBeds: +d.minBeds || 0, strategy: d.strategy, minCoc: +d.minCoc || 0, note: d.note };
      const i = state.contacts.findIndex(x => x.id === cid);
      if (i < 0) { state.contacts.push(c); log(`Added ${c.name}`); } else state.contacts[i] = c;
      save(i < 0 ? `${c.name} added.` : 'Saved.'); closeModal(); render();
      break;
    }
    case 'deal-form': {
      const id = form.dataset.id;
      const prev = id ? findDeal(id) : null;
      const deal = { ...(prev || { id: uid('d'), created: new Date().toISOString(), property: '' }), name: d.name.trim(), side: d.side, stage: d.stage, client: d.client, source: d.source.trim(), address: d.address.trim(),
        listPrice: +d.listPrice || 0, price: +d.price || 0, ratePct: +d.ratePct, referralPct: +d.referralPct || 0, splitPct: +d.splitPct, fee: +d.fee || 0, note: d.note,
        dates: Object.fromEntries(KEY_DATES.map(([k]) => [k, d[`date-${k}`] || ''])) };
      if (!prev || prev.side !== deal.side) { const done = new Set((prev?.checklist || []).filter(x => x.done).map(x => x.label)); deal.checklist = CHECKLISTS[deal.side].map((label, n) => ({ id: `${deal.id}-${n}-${Date.now()}`, label, done: done.has(label) })); }
      if (prev) Object.assign(prev, deal); else { state.deals.unshift(deal); log(`New transaction: ${deal.name}`); }
      save(prev ? 'Transaction saved.' : 'Transaction created.'); closeModal(); if (ui.view !== 'transactions' && !prev) nav('transactions'); else render(); dealDetail(deal.id);
      break;
    }
    case 'task-form': {
      const t = { title: d.title.trim(), property: d.property, detail: d.detail, due: d.due, deal: d.deal || '', contact: d.contact || '' };
      if (form.dataset.id) Object.assign(state.tasks.find(x => x.id === form.dataset.id), t);
      else { state.tasks.unshift({ id: uid('t'), done: false, ...t }); log(`New action: ${t.title}`); }
      save(form.dataset.id ? 'Action updated.' : 'Next action added.'); closeModal(); render();
      break;
    }
    case 'actuals-form': {
      const p = findProperty(form.dataset.id);
      p.actuals = { acquired: d.acquired, rent: +d.rent || 0, expenses: +d.expenses || 0, value: +d.value || 0 };
      log(`Recorded actuals for ${p.address}`); save('Actuals saved.'); closeModal(); render();
      break;
    }
    case 'comp-form': {
      const p = currentProperty();
      p.comps = [...(p.comps || []), { id: uid('k'), address: d.address.trim(), price: +d.price, sqft: +d.sqft, date: d.date }];
      save('Comparable sale added.'); refreshLab();
      break;
    }
    case 'settings-form': {
      state.settings.workspace = d.workspace.trim() || 'My workspace';
      state.settings.owner = d.owner.trim() || 'You';
      state.settings.mode = d.mode; state.settings.gciGoal = +d.gciGoal || 0; state.settings.theme = d.theme;
      save('Settings saved.'); closeModal(); render();
      break;
    }
  }
});

// ---------- Keyboard ----------
document.addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); D.palette(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's' && ui.view === 'lab') { e.preventDefault(); saveAnalysis(); return; }
  if (e.target.id === 'palette-input') {
    const items = $$('[data-palette]'), i = items.findIndex(x => x.classList.contains('active'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((x, k) => x.classList.toggle('active', k === n));
      items[n]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && items[i]) { e.preventDefault(); const el = items[i]; closeModal(); ACTIONS[el.dataset.action]?.(el); }
    return;
  }
  if (e.key === 'Escape') { $('.sidebar')?.classList.remove('open'); if (ui.newMenu) { ui.newMenu = false; render(); } }
  if (e.key === 'Enter' && e.target.matches?.('.deal-card')) { dealDetail(e.target.dataset.id); return; }
  if (typing || $('#dialog').open || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '/') { e.preventDefault(); $('#global-search input')?.focus(); }
  else if (e.key === 'n') D.propertyForm();
  else if (e.key === 't') D.taskForm();
  else if (e.key === 'c') D.contactForm();
  else if (e.key === 'd' && state.settings.mode !== 'investor') dealForm();
});

// ---------- Drag and drop on the pipeline ----------
document.addEventListener('dragstart', e => {
  const card = e.target.closest?.('[data-drag], [data-drag-deal]');
  if (!card) return;
  e.dataTransfer.setData('text/plain', card.dataset.drag || card.dataset.dragDeal);
  e.dataTransfer.effectAllowed = 'move';
  card.classList.add('dragging');
});
document.addEventListener('dragend', e => e.target.closest?.('[data-drag], [data-drag-deal]')?.classList.remove('dragging'));
document.addEventListener('dragover', e => {
  const col = e.target.closest?.('.column[data-stage], .column[data-deal-stage]');
  if (!col) return;
  e.preventDefault();
  $$('.column.drop').forEach(c => c !== col && c.classList.remove('drop'));
  col.classList.add('drop');
});
document.addEventListener('dragleave', e => { const col = e.target.closest?.('.column[data-stage], .column[data-deal-stage]'); if (col && !col.contains(e.relatedTarget)) col.classList.remove('drop'); });
document.addEventListener('drop', e => {
  const dcol = e.target.closest?.('.column[data-deal-stage]');
  if (dcol) {
    e.preventDefault();
    const d = findDeal(e.dataTransfer.getData('text/plain'));
    if (d && d.stage !== dcol.dataset.dealStage) { d.stage = dcol.dataset.dealStage; if (d.stage === 'Closed' && !d.dates.closing) d.dates.closing = today(); log(`${d.name} moved to ${d.stage}`); save(`Moved to ${d.stage}.`); render(); }
    return;
  }
  const col = e.target.closest?.('.column[data-stage]');
  if (!col) return;
  e.preventDefault();
  const p = findProperty(e.dataTransfer.getData('text/plain'));
  if (p) { setStage(p, col.dataset.stage); render(); }
});

document.addEventListener('toggle', e => {
  const sec = e.target.dataset?.section;
  if (sec && isMobile()) { if (e.target.open) ui.openSections.add(sec); else ui.openSections.delete(sec); }
}, true);

window.addEventListener('hashchange', () => { const [v, id] = location.hash.slice(1).split('/'); if (VIEWS[v] && (v !== ui.view || (id && id !== ui.selected))) nav(v, id); });
window.addEventListener('beforeunload', e => { if (ui.view === 'lab' && ui.dirty) e.preventDefault(); });

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});

initCharts();
window.addEventListener('keyline:mode', () => render());
window.addEventListener('keyline:create', e => (e.detail === 'property' ? D.propertyForm() : D.contactForm()));
parseHash();
render();
maybeShowTour();
