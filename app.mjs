// Keyline app shell: routing, rendering and event handling.
import { withDefaults, DEFAULTS } from './finance.mjs';
import { state, ui, persist, log, migrate, replaceState, resetToSample, startEmpty, snapshot, undo, uid, findProperty, findDeal, findContact, STAGES, DEAL_STAGES, KEY_DATES, CHECKLISTS, MARKETING_ITEMS } from './store.mjs';
import { $, $$, E, ico, toast, modal, closeModal, download, imageToDataUrl, today, ask, EMBEDDED, isMobile } from './ui.mjs';
import { tour, maybeShowTour } from './tour.mjs';
import { initCharts, enter } from './charts.mjs';
import { lab, labResults, matchSummary, currentProperty, liveMetric, sectionSummary, sliderFmt, sliderPct } from './lab.mjs';
import { overview, opportunities, pipeline, tasks, compare, portfolio, research, headline } from './views.mjs';
import { mapView, showMap, showMiniMap, locate, showMarketMap, gotoPlace } from './map.mjs';
import { marketView, runMarketSearch, addListing, loadPropertyData, loadArea, applyFacts, addDataComps } from './propdata.mjs';
import { fetchPropertyData } from './realdata.mjs';
import { clients, transactions, calculators, calcResults, dealForm, CALC_DEFAULTS } from './agent.mjs';
import * as D from './dialogs.mjs';
import { preferences, savePrefForm, handleLogo, runServerTest, addPlan, resetDefaults } from './prefs.mjs';
import { clientPage, logComm, startPlan, onTaskDone } from './clients.mjs';
import { calendarView } from './calendar.mjs';
import { cmaForm, loadComps, toggleComp, refreshComps, saveCma, presentationHtml } from './cma.mjs';
import { exportContacts, exportDeals, previewContacts, previewProperties, commitImport, contactTemplate } from './csv.mjs';
import { addUnits, updateUnit, applyTemplate, addRehabItem, rentRoll, rehabTotals } from './units.mjs';
import { markSent, cashBuyerMatches } from './buyers.mjs';
import { ledgerForm, saveLedger, exportPnl } from './ledger.mjs';
import { alertsPanel, alertCount, dismissAlert, dismissAll } from './alerts.mjs';
import { reportsView, reportCSV, reportHtml } from './reports.mjs';
import { dealPage, showingForm, saveShowing, startSignin, signinVisitor, exitSignin, visitorToLead, priceChangeForm, savePrice, sellerReport, deadlinesFrom, checklistFor } from './deals.mjs';

const VIEWS = {
  overview: ['Overview', 'home', overview], tasks: ['Next actions', 'tasks', tasks],
  contacts: ['Clients', 'people', clients], transactions: ['Transactions', 'doc', transactions],
  opportunities: ['Properties', 'building', opportunities], map: ['Map', 'target', () => mapView(headline)], market: ['Market', 'chart', marketView], lab: ['Deal analysis', 'flask', lab],
  pipeline: ['Acquisitions', 'pipeline', pipeline], compare: ['Compare', 'compare', compare], portfolio: ['Portfolio', 'wallet', portfolio],
  calculators: ['Calculators', 'chart', calculators],
  calendar: ['Calendar', 'calendar', calendarView], reports: ['Reports', 'chart', reportsView], preferences: ['Settings', 'gear', preferences], client: ['Client', 'people', () => clientPage(ui.client)], transaction: ['Transaction', 'doc', () => dealPage(ui.deal)], research: ['Product research', 'book', research],
};
/** Navigation groups per workspace mode. */
const NAV = {
  agent: [['', ['overview', 'tasks', 'calendar']], ['Clients & deals', ['contacts', 'transactions']], ['Properties', ['opportunities', 'market', 'map', 'lab']], ['Tools', ['reports', 'calculators']]],
  investor: [['', ['overview', 'tasks', 'calendar']], ['Investing', ['opportunities', 'market', 'map', 'lab', 'pipeline', 'compare', 'portfolio']], ['Relationships', ['contacts']], ['Tools', ['reports', 'calculators']]],
  both: [['', ['overview', 'tasks', 'calendar']], ['Clients & deals', ['contacts', 'transactions']], ['Investing', ['opportunities', 'market', 'map', 'lab', 'pipeline', 'compare', 'portfolio']], ['Tools', ['reports', 'calculators']]],
};
const label = v => (v === 'contacts' && state.settings.mode === 'investor' ? 'Contacts' : VIEWS[v][0]);
/** Phone bottom tab bar: four primary destinations per mode, everything else under More. */
const TABS = { agent: ['overview', 'contacts', 'transactions', 'tasks'], investor: ['overview', 'opportunities', 'lab', 'tasks'], both: ['overview', 'contacts', 'transactions', 'opportunities'] };
const SHORT = { overview: 'Home', contacts: 'Clients', transactions: 'Deals', tasks: 'Tasks', opportunities: 'Properties', lab: 'Analyze' };
const BRAND = '<svg class="brandmark" viewBox="0 0 32 32" aria-hidden="true"><path d="M5 26V12L16 5l11 7v14M12 26V15l8-5M20 26v-9"/></svg>';

function tabbar(counts) {
  const tabs = TABS[state.settings.mode];
  const cur = ui.view === 'client' && tabs.includes('contacts') ? 'contacts' : ui.view === 'transaction' && tabs.includes('transactions') ? 'transactions' : ui.view;
  const inMore = !tabs.includes(cur);
  return `<nav class="tabbar" aria-label="Primary">${tabs.map(v => `<button data-action="nav" data-view="${v}" class="${cur === v ? 'active' : ''}" ${cur === v ? 'aria-current="page"' : ''}>${ico(VIEWS[v][1])}<span>${v === 'contacts' && state.settings.mode === 'investor' ? 'Contacts' : SHORT[v]}</span>${v === 'tasks' && counts.overdue ? `<i class="badge">${counts.overdue}</i>` : ''}</button>`).join('')}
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
  if (VIEWS[v]) { ui.view = v; if (v === 'client' && id) ui.client = id; else if (v === 'transaction' && id) ui.deal = id; else if (id && findProperty(id)) ui.selected = id; }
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
  if (to === 'client') ui.client = id || ui.client;
  else if (to === 'transaction') ui.deal = id || ui.deal;
  else if (id && id !== ui.selected) { ui.selected = id; ui.labTab = 'summary'; }
  if (to === 'map' && ui.view !== 'map') ui.mapCamera = null; // a fresh visit fits the saved properties or the last area search
  ui.view = to;
  history.replaceState(null, '', `#${to}${to === 'lab' && ui.selected ? '/' + ui.selected : to === 'client' && ui.client ? '/' + ui.client : to === 'transaction' && ui.deal ? '/' + ui.deal : ''}`);
  if (to === 'lab') loadDraft();
  $('.sidebar')?.classList.remove('open');
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function shell() {
  const open = state.tasks.filter(t => !t.done).length;
  const overdue = state.tasks.filter(t => !t.done && t.due && t.due < today()).length;
  const counts = { overdue, tasks: open, contacts: state.contacts.length, transactions: state.deals.filter(d => !['Closed', 'Lost'].includes(d.stage)).length, opportunities: state.properties.length, compare: ui.compare.length };
  const curView = { client: 'contacts', transaction: 'transactions' }[ui.view] || ui.view;
  const navItem = v => `<button data-action="nav" data-view="${v}" class="${curView === v ? 'active' : ''}" ${curView === v ? 'aria-current="page"' : ''}>${ico(VIEWS[v][1])}<span>${label(v)}</span>${counts[v] ? `<span class="nav-count">${counts[v]}</span>` : ''}</button>`;
  return `<aside class="sidebar" aria-label="Main navigation"><div class="brand"><svg class="brandmark" viewBox="0 0 32 32" aria-hidden="true"><path d="M5 26V12L16 5l11 7v14M12 26V15l8-5M20 26v-9"/></svg><span>keyline</span></div>
  <button class="workspace" data-action="settings" title="Workspace settings"><span class="workspace-avatar">${E((state.settings.workspace[0] || 'K').toUpperCase())}</span><span class="workspace-text"><strong>${E(state.settings.workspace)}</strong><small>${{ agent: 'Agent workspace', investor: 'Investor workspace', both: 'Agent + investor' }[state.settings.mode]}</small></span>${ico('gear')}</button>
  <nav class="nav">${NAV[state.settings.mode].map(([title, items]) => `${title ? `<div class="nav-label">${title}</div>` : ''}${items.map(navItem).join('')}`).join('')}</nav>
  <div class="sidebar-bottom"><button class="sidebar-link" data-action="tour">${ico('spark')}Product tour</button><button class="sidebar-link" data-action="settings">${ico('gear')}Settings & data</button><div class="profile"><span class="avatar">${E((state.settings.owner || 'Y')[0].toUpperCase())}</span><div><strong>${E(state.settings.owner)}</strong><small>${ui.storageUnavailable ? 'Storage unavailable' : 'Saved on this device'}</small></div></div></div></aside>
  <main class="main"><header class="topbar"><button class="m-brand" data-action="nav" data-view="overview" aria-label="Keyline home">${BRAND}<span>keyline</span></button><div class="breadcrumb"><span>${E(state.settings.workspace)}</span><span class="sep">/</span><b>${label(ui.view)}</b></div>
  <button class="search-box" data-action="palette" aria-label="Search everything">${ico('search')}<span>Search clients, deals, properties…</span><kbd>⌘K</kbd></button>
  <div class="top-actions"><button class="icon-button m-only round" data-action="palette" aria-label="Search">${ico('search')}</button>${(d => `<button class="icon-button round" data-action="toggle-theme" aria-label="Switch to ${d ? 'light' : 'dark'} mode" title="Switch to ${d ? 'light' : 'dark'} mode">${ico(d ? 'sun' : 'moon')}</button>`)(isDarkNow())}${(n => `<button class="icon-button round bell" data-action="alerts" aria-label="${n ? `Alerts, ${n} need attention` : 'Alerts'}" title="Alerts">${ico('bell')}${n ? `<i class="badge">${n > 9 ? '9+' : n}</i>` : ''}</button>`)(alertCount())}<button class="icon-button d-only" data-action="backup" aria-label="Export workspace backup" title="Export backup">${ico('download')}</button><div class="new-menu"><button class="button primary" data-action="toggle-new" aria-haspopup="menu" aria-expanded="${ui.newMenu}">${ico('plus')}<span>New</span></button>${ui.newMenu ? `<div class="menu" role="menu">${state.settings.mode !== 'investor' ? `<button role="menuitem" data-action="new-contact">${ico('people')}Client<kbd>C</kbd></button><button role="menuitem" data-action="new-deal">${ico('doc')}Transaction<kbd>D</kbd></button>` : `<button role="menuitem" data-action="new-contact">${ico('people')}Contact<kbd>C</kbd></button>`}<button role="menuitem" data-action="new-property">${ico('building')}Property<kbd>N</kbd></button><button role="menuitem" data-action="new-task">${ico('tasks')}Next action<kbd>T</kbd></button></div>` : ''}</div></div></header>
  ${ui.isSample ? `<div class="sample-banner"><span class="dot-live"></span><span>Sample data<span class="d-inline"> · fictional clients and properties</span></span><button class="link-quiet" data-action="reset-empty">Start fresh</button><button class="link-quiet d-inline" data-action="dismiss-sample">Keep examples</button><button class="icon-button m-only sm" data-action="dismiss-sample" aria-label="Hide sample notice">${ico('close')}</button></div>` : ''}
  <div class="content" id="content"></div></main>${tabbar(counts)}`;
}

function applyTheme() {
  const t = state.settings.theme;
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
const isDarkNow = () => state.settings.theme === 'dark' || (state.settings.theme !== 'light' && darkQuery.matches);
// When following the system setting, redraw (maps pick their style when drawn) as the system switches.
darkQuery.addEventListener?.('change', () => { if (state.settings.theme === 'system') render(); });

function render() {
  applyTheme();
  if (!NAV[state.settings.mode].some(([, v]) => v.includes(ui.view)) && !['research', 'preferences', 'client', 'transaction'].includes(ui.view)) ui.view = 'overview';
  if (ui.view === 'lab' && !ui.draft) loadDraft();
  $('#app').innerHTML = shell();
  $('#content').innerHTML = VIEWS[ui.view][2]();
  if (ui.view === 'lab' && ui.draft) $('#lab-results').innerHTML = labResults();
  document.title = `${label(ui.view)} · Keyline`;
  if (ui.view === 'map') showMap(headline);
  if (ui.view === 'market' && ui.market?.results) showMarketMap(ui.market.results);
  if (ui.view === 'lab' && ui.labTab === 'research') autoArea();
  if (ui.view === 'lab' && ui.labTab === 'research') showMiniMap(ui.selected);
  const pageKey = ui.view === 'lab' ? `lab/${ui.selected}` : ui.view === 'client' ? `client/${ui.client}` : ui.view === 'transaction' ? `transaction/${ui.deal}` : ui.view;
  if (pageKey !== render.lastPage) { render.lastPage = pageKey; enter($('#content')); }
}

/** Load free Census + FEMA data the first time the research tab opens for a located property. */
async function autoArea() {
  const p = currentProperty();
  if (!p || !Number.isFinite(p.lat) || p.data?.nbhd || EMBEDDED) return;
  ui.areaTried = ui.areaTried || new Set();
  if (ui.areaTried.has(p.id)) return;
  ui.areaTried.add(p.id);
  try { await loadArea(p); if (ui.view === 'lab' && ui.labTab === 'research' && currentProperty()?.id === p.id) refreshLab(); } catch { /* the Load button stays available */ }
}

/** Change one assumption from outside the form (rent roll, rehab budget), keeping the input and results in sync. */
function setDraft(key, value) {
  ui.draft[key] = Math.round(value * 100) / 100;
  const input = document.getElementById(`a-${key}`);
  if (input) input.value = ui.draft[key];
  ui.dirty = true;
  $$('[data-summary]').forEach(el => { const keys = [...el.closest('details').querySelectorAll('[data-assumption]')].map(i => i.dataset.assumption); el.textContent = sectionSummary(keys); });
  refreshLab();
}

function refreshLab() {
  $('#lab-results').innerHTML = labResults();
  if (ui.labTab === 'research') { showMiniMap(ui.selected); autoArea(); }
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

/** Shared view (printing blocked): show the document full-screen inside the app. */
function showDoc(html, label) {
  closeModal();
  document.getElementById('brief-view')?.remove();
  const wrap = document.createElement('div');
  wrap.id = 'brief-view';
  wrap.innerHTML = `<div class="brief-bar"><span>${E(label)} preview · to print or save as PDF, open Keyline in your own browser</span><button class="button" data-action="close-brief">${ico('close')}Close</button></div>`;
  const frame = document.createElement('iframe');
  frame.title = label;
  frame.srcdoc = withBase(html).replace(/<button class="noprint"[^>]*>.*?<\/button>/, '');
  wrap.append(frame);
  document.body.append(wrap);
}
const withBase = html => html.replace('<head>', `<head><base href="${new URL('.', location.href).href}">`);

/** Print or save a document as PDF. Desktop: hidden frame (no pop-up blockers). Phones: open it in a new tab to share or print. */
function printDoc(html, label) {
  if (EMBEDDED) return showDoc(html, label);
  if (isMobile()) {
    const url = URL.createObjectURL(new Blob([withBase(html)], { type: 'text/html' }));
    const w = window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 120000);
    if (!w) showDoc(html, label);
    closeModal();
    return;
  }
  document.getElementById('print-frame')?.remove();
  const frame = document.createElement('iframe');
  frame.id = 'print-frame';
  frame.title = `Printable ${label}`;
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  frame.srcdoc = withBase(html);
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
const printBrief = pid => printDoc(D.briefHtml(pid), 'Deal brief');

let installEvent = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; });
function installHelp() {
  if (installEvent) { installEvent.prompt(); installEvent.userChoice.finally(() => { installEvent = null; }); return; }
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  modal('Put Keyline on your phone', `<div class="install-steps">${ios
    ? `<ol><li>Open Keyline in <b>Safari</b>.</li><li>Tap the <b>Share</b> button (the square with an arrow).</li><li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>`
    : `<ol><li>Open Keyline in <b>Chrome</b> on your phone.</li><li>Tap the <b>⋮</b> menu.</li><li>Choose <b>Install app</b> or <b>Add to Home screen</b>.</li></ol>`}
  <p class="small muted">Keyline then opens full-screen like an app and keeps working without a connection. Your data stays on that device until accounts and sync are added.</p></div><div class="dialog-actions"><span style="flex:1"></span><button class="button primary" data-action="close">Got it</button></div>`);
}

/** Completing a repeating action schedules the next one. */
function repeatTask(t) {
  if (!t.repeat || state.tasks.some(x => x.repeatOf === t.id)) return;
  const d = new Date(`${t.due || today()}T12:00:00`);
  if (t.repeat === 'weekly') d.setDate(d.getDate() + 7); else if (t.repeat === 'monthly') d.setMonth(d.getMonth() + 1); else d.setFullYear(d.getFullYear() + 1);
  state.tasks.push({ ...t, id: uid('t'), done: false, due: d.toISOString().slice(0, 10), repeatOf: t.id, created: new Date().toISOString(), updated: new Date().toISOString() });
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
  task: el => { const t = state.tasks.find(x => x.id === el.dataset.id); t.done = !t.done; t.updated = new Date().toISOString(); if (t.done) { log(`Completed: ${t.title}`); onTaskDone(t); repeatTask(t); } save(t.done ? 'Nice — action completed.' : 'Action reopened.'); render(); },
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
  settings: () => { closeModal(); nav('preferences'); },
  'pref-section': el => { ui.prefSection = el.dataset.value; render(); },
  'pref-open': el => { ui.prefSection = el.dataset.value; nav('preferences'); },
  'remove-logo': () => { state.settings.branding.logoData = ''; save('Logo removed.'); render(); },
  'test-server': async el => { el.disabled = true; el.textContent = 'Testing…'; await runServerTest(); render(); },
  'new-plan': () => { addPlan(); save('Plan added. Edit its steps below.'); render(); },
  'delete-plan': async el => { if (state.templates.plans.length <= 1) { toast('Keep at least one plan.'); return; } if (!(await ask('Scheduled tasks from this plan stay on your list.', { title: 'Delete this plan?', confirm: 'Delete', danger: true }))) return; state.templates.plans = state.templates.plans.filter(p => p.id !== el.dataset.id); save('Plan deleted.'); render(); },
  'reset-defaults': () => { resetDefaults(); save('Defaults restored.'); render(); },
  'open-client': el => { closeModal(); nav('client', el.dataset.id); },
  'delete-comm': el => { snapshot('Removed activity'); state.comms = state.comms.filter(c => c.id !== el.dataset.id); save(); render(); toast('Activity removed.', { label: 'Undo', action: 'undo' }); },
  'start-plan': el => { const n = startPlan(el.dataset.id, $('#plan-select').value); toast(`${n} follow-up tasks scheduled.`); render(); },
  'new-task-contact': el => D.taskForm(undefined, { contact: el.dataset.id }),
  'new-deal-contact': el => { dealForm(); const f = $('#deal-form'); if (f) f.client.value = el.dataset.id; },
  'new-task-date': el => { D.taskForm(); const f = $('#task-form'); if (f) f.due.value = el.dataset.value; },
  'cal-move': el => { const [y, m] = (ui.calMonth || today().slice(0, 7)).split('-').map(Number); const d = new Date(y, m - 1 + Number(el.dataset.value), 1); ui.calMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; render(); },
  'cal-today': () => { ui.calMonth = today().slice(0, 7); ui.calDay = today(); render(); },
  'cal-day': el => { ui.calDay = el.dataset.value; render(); },
  'toggle-new': () => { if (isMobile()) return createSheet(); ui.newMenu = !ui.newMenu; render(); },
  more: () => moreSheet(),
  'client-group': el => { ui.clientFilter.group = el.dataset.value; render(); },
  'client-stage': el => { ui.clientFilter.stage = ui.clientFilter.stage === el.dataset.value ? 'All stages' : el.dataset.value; render(); },
  'log-contact': el => { const c = findContact(el.dataset.id); c.lastContact = today(); log(`Contacted ${c.name}`); save(`Logged contact with ${c.name}.`); render(); },
  'new-deal': () => dealForm(),
  'edit-deal': el => dealForm(el.dataset.id),
  'open-deal': el => { closeModal(); nav('transaction', el.dataset.id); },
  'deal-set-stage': el => { const d = findDeal(el.dataset.id); d.stage = el.dataset.value; if (d.stage === 'Closed' && !d.dates.closing) d.dates.closing = today(); if (d.stage === 'Under contract' && !d.dates.contract) { d.dates.contract = today(); d.dates = deadlinesFrom(d.dates.contract, d.dates); } d.updated = new Date().toISOString(); log(`${d.name} moved to ${d.stage}`); save(`Moved to ${d.stage}.`); render(); },
  'fill-deadlines': el => { const d = findDeal(el.dataset.id); d.dates = deadlinesFrom(d.dates.contract, d.dates); d.updated = new Date().toISOString(); save('Deadlines filled from your templates. Check them against the contract.'); render(); },
  'new-showing': el => showingForm(undefined, { deal: el.dataset.id || '', kind: el.dataset.kind, date: el.dataset.date }),
  'open-showing': el => showingForm(el.dataset.id),
  'delete-showing': async el => { if (!(await ask('The showing, its feedback and any open-house sign-ins will be removed. You can undo right after.', { title: 'Delete this showing?', confirm: 'Delete', danger: true }))) return; snapshot('Deleted showing'); state.showings = state.showings.filter(s => s.id !== el.dataset.id); save(); closeModal(); render(); toast('Showing deleted.', { label: 'Undo', action: 'undo' }); },
  'start-signin': el => { closeModal(); startSignin(el.dataset.id); },
  'exit-signin': async () => { if (await ask('Visitors will no longer be able to sign in.', { title: 'Close the sign-in sheet?', confirm: 'Close sign-in' })) { exitSignin(); render(); } },
  'visitor-lead': el => { const r = visitorToLead(el.dataset.id, el.dataset.visitor); save(r.created ? `${r.contact.name} added as a new lead with a follow-up call tomorrow.` : `Linked to existing client ${r.contact?.name}.`); render(); showingForm(el.dataset.id); },
  'visitors-leads': el => { const s = state.showings.find(x => x.id === el.dataset.id); let made = 0, linked = 0; for (const v of s.visitors.filter(x => !x.contact)) { const r = visitorToLead(s.id, v.id); if (r.created) made++; else if (r.contact) linked++; } save(`${made} new ${made === 1 ? 'lead' : 'leads'} added${linked ? `, ${linked} matched to existing clients` : ''}.`); render(); showingForm(s.id); },
  'price-change': el => priceChangeForm(el.dataset.id),
  alerts: () => alertsPanel(),
  'toggle-theme': () => { state.settings.theme = isDarkNow() ? 'light' : 'dark'; persist(); render(); },
  'dismiss-alert': el => { dismissAlert(el.dataset.id); render(); alertsPanel(); },
  'dismiss-all-alerts': () => { dismissAll(); closeModal(); render(); toast('All alerts dismissed.'); },
  'report-csv': () => { reportCSV(); toast('Report CSV downloaded.'); },
  'report-print': () => printDoc(reportHtml(), 'Report'),
  'show-onboarding': () => { state.settings.onboardingHidden = false; save('Checklist is back on your overview.'); render(); },
  'hide-onboarding': () => { state.settings.onboardingHidden = true; save('Hidden. You can find these steps in Settings any time.'); render(); },
  'install-help': () => installHelp(),
  'buyer-sent': el => { const p = currentProperty(), m = cashBuyerMatches(p, ui.draft).find(x => x.c.id === el.dataset.id); markSent(p, el.dataset.id, m?.price || 0); toast(`Logged on ${m?.c.name || 'the buyer'}'s timeline.`); refreshLab(); },
  'ledger-add': el => ledgerForm(el.dataset.id),
  'ledger-edit': el => ledgerForm(el.dataset.id, el.dataset.value),
  'ledger-delete': async el => { if (!(await ask(`The ${el.dataset.value} entry will be removed. You can undo right after.`, { title: 'Delete this month?', confirm: 'Delete', danger: true }))) return; snapshot('Deleted month'); const p = findProperty(el.dataset.id); p.ledger = p.ledger.filter(l => l.month !== el.dataset.value); save(); closeModal(); render(); toast('Month deleted.', { label: 'Undo', action: 'undo' }); },
  'pl-csv': () => { exportPnl(); toast('P&L CSV downloaded.'); },
  'units-add': el => { const n = +el.dataset.value || 1; addUnits(currentProperty(), n); toast(n > 1 ? `${n} units added.` : 'Unit added.'); render(); },
  'unit-delete': el => { const p = currentProperty(); snapshot('Removed unit'); p.units = p.units.filter(u => u.id !== el.dataset.id); p.updated = new Date().toISOString(); save(); render(); toast('Unit removed.', { label: 'Undo', action: 'undo' }); },
  'units-use': el => { const r = rentRoll(currentProperty()); setDraft('rent', el.dataset.value === 'market' ? r.market : r.inPlace); toast('Monthly rent updated. Save to keep it.'); },
  'rehab-template': el => { const n = applyTemplate(currentProperty(), el.dataset.value); toast(`${n} budget lines added. Replace them with real bids.`); refreshLab(); },
  'rehab-delete': el => { const p = currentProperty(); snapshot('Removed line'); p.rehabItems = p.rehabItems.filter(r => r.id !== el.dataset.id); p.updated = new Date().toISOString(); save(); refreshLab(); toast('Line removed.', { label: 'Undo', action: 'undo' }); },
  'rehab-use': () => { setDraft('rehab', rehabTotals(currentProperty()).total); toast('Renovation budget updated. Save to keep it.'); },
  cma: el => cmaForm(el.dataset.id),
  'cma-load': el => { el.disabled = true; loadComps(el.dataset.id).finally(() => { el.disabled = false; }); },
  'cma-use': el => { const f = $('#cma-price'); if (f) { f.value = el.dataset.value; f.focus(); } },
  present: el => { const d = findDeal(el.dataset.id); if (!d?.cma) { cmaForm(el.dataset.id); return; } printDoc(presentationHtml(d.id), 'Listing presentation'); },
  'export-contacts': () => { exportContacts(); toast('Clients CSV downloaded.'); },
  'export-deals': () => { exportDeals(); toast('Transactions CSV downloaded.'); },
  'csv-template': () => contactTemplate(),
  'seller-report': el => sellerReport(el.dataset.id),
  'copy-text': async el => { try { await navigator.clipboard.writeText(el.dataset.text); toast('Copied.'); } catch { const pre = document.querySelector('.report-preview pre'); if (pre) { const r = document.createRange(); r.selectNodeContents(pre); getSelection().removeAllRanges(); getSelection().addRange(r); } toast('Select the text and copy it.'); } },
  'stop-plan': async el => { const [cid, pid] = el.dataset.id.split('|'); if (!(await ask('Open tasks from this plan will be removed. Completed ones stay on the timeline.', { title: 'Stop this follow-up plan?', confirm: 'Stop plan', danger: true }))) return; snapshot('Stopped plan'); state.tasks = state.tasks.filter(t => !(t.contact === cid && t.plan === pid && !t.done)); save('Plan stopped.'); render(); toast('Plan stopped.', { label: 'Undo', action: 'undo' }); },
  'delete-deal': async el => { const d = findDeal(el.dataset.id); if (!(await ask(`${d.name} and its checklist will be removed. You can undo right after.`, { title: 'Delete this transaction?', confirm: 'Delete', danger: true }))) return; snapshot('Deleted transaction'); state.deals = state.deals.filter(x => x.id !== d.id); state.tasks = state.tasks.filter(t => t.deal !== d.id); log(`Deleted ${d.name}`); save(); closeModal(); render(); toast(`${d.name} deleted.`, { label: 'Undo', action: 'undo' }); },
  'new-task-deal': el => { const d = findDeal(el.dataset.id); D.taskForm(undefined, { deal: d.id, contact: d.client, property: d.property }); },
  'deal-stage-tab': el => { ui.dealStage = el.dataset.value; render(); },
  'acq-stage-tab': el => { ui.acqStage = el.dataset.value; render(); },
  'map-filter': el => { ui.mapFilter = el.dataset.value; render(); },
  locate: async el => { el.disabled = true; el.textContent = 'Locating…'; const ok = await locate(el.dataset.id); if (ok) log(`Located ${findProperty(el.dataset.id)?.address}`); render(); if (ok && ui.view === 'lab') refreshLab(); },
  'fetch-data': async el => { const p = findProperty(el.dataset.id); el.disabled = true; el.textContent = 'Loading…'; try { const d = await loadPropertyData(p); toast(d.source === 'demo' ? 'Demo data loaded. Connect RentCast in Settings for live data.' : 'Property data updated.'); } catch (err) { toast(err.message); } refreshLab(); if (Number.isFinite(p.lat)) showMiniMap(p.id); },
  'load-area': async el => { const p = findProperty(el.dataset.id); el.disabled = true; el.textContent = 'Loading…'; try { await loadArea(p); } catch (err) { toast(err.message); } refreshLab(); },
  'use-value': el => { ui.draft.arv = +el.dataset.value; ui.dirty = true; refreshLab(); toast('After-repair value updated. Save to keep it.'); },
  'use-rent': el => { ui.draft.rent = +el.dataset.value; ui.dirty = true; refreshLab(); toast('Monthly rent updated. Save to keep it.'); },
  'apply-facts': el => { const p = findProperty(el.dataset.id); if (applyFacts(p)) { ui.draft.taxes = p.assumptions.taxes; render(); toast('Building facts and taxes applied.'); } },
  'add-data-comps': el => { const n = addDataComps(findProperty(el.dataset.id)); toast(n ? `${n} comparable sales added to Comps.` : 'Those sales are already in Comps.'); refreshLab(); },
  'add-listing': el => { const p = addListing(el.dataset.id); if (p) render(); },
  'lookup-address': async el => {
    const f = $('#property-form'); if (!f.address.value.trim() || !f.city.value.trim()) { toast('Enter the address and city first.'); return; }
    el.disabled = true; el.textContent = 'Looking up…';
    try {
      const probe = { address: f.address.value.trim(), city: f.city.value.trim(), zip: f.zip.value.trim(), type: f.type.value, beds: +f.beds.value || 0, baths: +f.baths.value || 0, sqft: +f.sqft.value || 0 };
      const data = await fetchPropertyData(probe);
      const r = data.record || {};
      if (r.beds) f.beds.value = r.beds; if (r.baths) f.baths.value = r.baths; if (r.sqft) f.sqft.value = r.sqft; if (r.year) f.year.value = r.year; if (r.zip && !f.zip.value) f.zip.value = r.zip;
      if (r.type && [...f.type.options].some(o => o.value === r.type)) f.type.value = r.type;
      if (data.value?.price) { f.price.value = Math.round(data.value.price / 1000) * 1000; f.arv.value = Math.round(data.value.price / 1000) * 1000; }
      if (data.rent?.rent) f.rent.value = Math.round(data.rent.rent / 5) * 5;
      ui.pendingData = { key: probe.address.toLowerCase(), data };
      toast(data.source === 'demo' ? 'Filled with demo data. Connect RentCast in Settings for real records.' : 'Filled from property records.');
    } catch (err) { toast(err.message); }
    el.disabled = false; el.innerHTML = `${ico('search')}Look up again`;
  },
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
  else if (el.id === 'logo-upload' && el.files[0]) { try { await handleLogo(el.files[0]); toast('Logo saved.'); render(); } catch (err) { toast(err.message); } }
  else if (el.id === 'client-stage') { const c = findContact(el.dataset.id); c.stage = el.value; c.updated = new Date().toISOString(); log(`${c.name} moved to ${c.stage}`); save(`Stage set to ${c.stage}.`); render(); }
  else if (el.dataset.dealCheck) { const d = findDeal(el.dataset.dealCheck); const item = d.checklist.find(x => x.id === el.dataset.item); item.done = el.checked; d.updated = new Date().toISOString(); if (el.checked) log(`${d.name}: ${item.label}`); save(); render(); }
  else if (el.dataset.cmaComp != null) toggleComp(+el.dataset.cmaComp, el.checked);
  else if (el.id === 'report-year') { ui.reportYear = el.value; render(); }
  else if (el.id === 'pl-prop') { ui.plProp = el.value; render(); }
  else if (el.id === 'pl-year') { ui.plYear = el.value; render(); }
  else if (el.dataset.assumption === 'loanType' || el.dataset.assumption === 'incomeType') { ui.draft[el.dataset.assumption] = +el.value; ui.dirty = true; render(); }
  else if (el.dataset.unit) { updateUnit(currentProperty(), el); refreshLab(); }
  else if (el.dataset.rehabDone) { const p = currentProperty(), r = p.rehabItems.find(x => x.id === el.dataset.rehabDone); r.done = el.checked; p.updated = new Date().toISOString(); save(); refreshLab(); }
  else if (el.dataset.rehabCost) { const p = currentProperty(), r = p.rehabItems.find(x => x.id === el.dataset.rehabCost); r.cost = Math.max(0, +el.value || 0); p.updated = new Date().toISOString(); save(); refreshLab(); }
  else if (el.name === 'sqft' && el.form?.id === 'cma-form') refreshComps();
  else if ((el.id === 'import-contacts' || el.id === 'import-properties') && el.files[0]) { try { const text = await el.files[0].text(); if (el.id === 'import-contacts') previewContacts(text); else previewProperties(text); } catch (err) { toast(err.message || 'That file could not be read.'); } el.value = ''; }
  else if (el.dataset.marketing) { const d = findDeal(el.dataset.marketing); const item = d.listing.marketing[+el.dataset.index]; item.done = el.checked; d.updated = new Date().toISOString(); save(); render(); }
  else if (el.name === 'date-contract' && el.form?.id === 'deal-form' && el.value) { const f = el.form, filled = []; const dates = deadlinesFrom(el.value, Object.fromEntries(Object.keys(state.templates.deadlines).map(k => [k, f[`date-${k}`].value]))); for (const [k, v] of Object.entries(dates)) if (!f[`date-${k}`].value) { f[`date-${k}`].value = v; filled.push(k); } if (filled.length) toast('Deadlines filled from your templates. Adjust them to match the contract.'); }
  else if (el.name === 'side' && el.form?.id === 'deal-form') { const m = el.form.querySelector('.listing-only'); if (m) m.hidden = el.value === 'Buyer'; }
  else if (el.id === 'showing-deal') { const d = findDeal(el.value), f = el.form; if (d && !f.address.value && !/^Searching/.test(d.address)) f.address.value = d.address; if (d && d.side === 'Buyer' && !f.contact.value) f.contact.value = d.client; }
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
  if (form.classList.contains('plan-form')) { const msg = savePrefForm(form); save(msg); render(); return; }
  switch (form.id) {
    case 'global-search': Object.assign(ui.filters, { query: d.query.trim(), strategy: 'All', saved: false, city: 'All markets', stage: 'All stages' }); nav('opportunities'); break;
    case 'assumption-form': saveAnalysis(); break;
    case 'property-form': {
      const details = { address: d.address.trim(), city: d.city.trim(), zip: (d.zip || '').trim(), type: d.type, beds: +d.beds, baths: +d.baths, sqft: +d.sqft, year: d.year ? +d.year : '', strategy: d.strategy, contact: d.contact, source: d.source.trim() };
      if (form.dataset.id) { Object.assign(findProperty(form.dataset.id), details); log(`Edited ${details.address}`); save('Property updated.'); closeModal(); ui.labType = details.strategy; render(); break; }
      const price = +d.price, rehab = +d.rehab;
      const p = { id: uid('p'), ...details, neighborhood: '', stage: 'New lead', saved: true, photo: 1 + (state.properties.length % 3), photoData: '', custom: true, created: new Date().toISOString(), source: details.source || 'User-entered · estimates unverified', note: 'Replace the starter expense and financing assumptions with quotes.', comps: [], actuals: null,
        assumptions: { ...DEFAULTS, ...state.settings.defaults, price, rent: +d.rent, rehab, arv: d.arv ? +d.arv : price + rehab, closing: Math.round(price * 0.03), taxes: Math.round(price * 0.012), insurance: Math.max(900, Math.round(price * 0.005)) } };
      Object.assign(p, { units: [], rehabItems: [], ledger: [], comps: p.comps || [], updated: p.created, owner: '', team: '' });
      if (ui.pendingData && ui.pendingData.key === p.address.toLowerCase()) { p.data = ui.pendingData.data; const r = p.data.record; if (r && Number.isFinite(r.lat)) { p.lat = r.lat; p.lng = r.lng; } }
      ui.pendingData = null;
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
        budget: +d.budget || 0, preapproved: +d.preapproved || 0, timeline: d.timeline, minBeds: +d.minBeds || 0, strategy: d.strategy, minCoc: +d.minCoc || 0, note: d.note,
        tags: (d.tags || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 12), birthday: /^\d{4}-\d{2}-\d{2}$/.test(d.birthday) ? d.birthday : '', buyMax: +d.buyMax || 0, buyAreas: (d.buyAreas || '').trim(), buyStrategies: new FormData(form).getAll('buyStrategies'),
        lastContact: prev.lastContact || '', created: prev.created || new Date().toISOString(), updated: new Date().toISOString(), owner: prev.owner || '', team: prev.team || '' };
      const i = state.contacts.findIndex(x => x.id === cid);
      if (i < 0) { state.contacts.push(c); log(`Added ${c.name}`); if (d.plan) startPlan(c.id, d.plan); } else state.contacts[i] = c;
      save(i < 0 ? `${c.name} added.` : 'Saved.'); closeModal(); render();
      break;
    }
    case 'deal-form': {
      const id = form.dataset.id;
      const prev = id ? findDeal(id) : null;
      const deal = { ...(prev || { id: uid('d'), created: new Date().toISOString(), property: '' }), name: d.name.trim(), side: d.side, stage: d.stage, client: d.client, source: d.source.trim(), address: d.address.trim(),
        listPrice: +d.listPrice || 0, price: +d.price || 0, ratePct: +d.ratePct, referralPct: +d.referralPct || 0, splitPct: +d.splitPct, fee: +d.fee || 0, note: d.note,
        dates: Object.fromEntries(KEY_DATES.map(([k]) => [k, d[`date-${k}`] || ''])), updated: new Date().toISOString() };
      deal.listing = { ...(prev?.listing || { priceHistory: [], marketing: MARKETING_ITEMS.map(label => ({ label, done: false })) }), mls: (d.mls || '').trim() };
      if (!prev || prev.side !== deal.side) { const done = new Set((prev?.checklist || []).filter(x => x.done).map(x => x.label)); deal.checklist = checklistFor(deal.side).map((label, n) => ({ id: `${deal.id}-${n}-${Date.now()}`, label, done: done.has(label) })); }
      if (prev) Object.assign(prev, deal); else { state.deals.unshift(deal); log(`New transaction: ${deal.name}`); }
      save(prev ? 'Transaction saved.' : 'Transaction created.'); closeModal(); if (ui.view === 'transaction' && ui.deal === deal.id) render(); else nav('transaction', deal.id);
      break;
    }
    case 'task-form': {
      const t = { title: d.title.trim(), property: d.property, detail: d.detail, due: d.due, deal: d.deal || '', contact: d.contact || '', repeat: ['weekly', 'monthly', 'yearly'].includes(d.repeat) ? d.repeat : '', updated: new Date().toISOString() };
      if (form.dataset.id) Object.assign(state.tasks.find(x => x.id === form.dataset.id), t);
      else { state.tasks.unshift({ id: uid('t'), done: false, kind: /^(Call|Text|Email|Meeting)\b/.exec(t.title)?.[1] || '', plan: '', created: new Date().toISOString(), owner: '', team: '', ...t }); log(`New action: ${t.title}`); }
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
    case 'map-goto': gotoPlace(d.place || ''); break;
    case 'market-form': {
      ui.market = { ...(ui.market || {}), loading: true }; render();
      runMarketSearch(form).then(() => render());
      break;
    }
    case 'comm-form': { logComm(form); save('Activity logged.'); render(); break; }
    case 'showing-form': { const msg = saveShowing(form); save(msg); closeModal(); render(); break; }
    case 'signin-form': { signinVisitor(form); break; }
    case 'cma-form': { const deal = saveCma(form); save('Market analysis saved.'); closeModal(); render(); if (e.submitter?.value === 'present') printDoc(presentationHtml(deal.id), 'Listing presentation'); break; }
    case 'import-form': { snapshot('Import'); const msg = commitImport(form); save(msg); closeModal(); render(); toast(msg, { label: 'Undo', action: 'undo' }); break; }
    case 'ledger-form': { const msg = saveLedger(form); save(msg); closeModal(); render(); break; }
    case 'rehab-form': { addRehabItem(currentProperty(), form); save('Line added.'); refreshLab(); document.querySelector('#rehab-form [name="item"]')?.focus(); break; }
    case 'price-form': { const msg = savePrice(form); if (msg) save(msg); closeModal(); render(); break; }
    case 'pref-profile': case 'pref-commission': case 'pref-defaults': case 'pref-deadlines': case 'pref-checklists': case 'pref-data': { const msg = savePrefForm(form); save(msg); render(); break; }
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
  if (document.body.classList.contains('kiosk-on')) return;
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
  if (e.key === 'Enter' && e.target.matches?.('.deal-card')) { nav('transaction', e.target.dataset.id); return; }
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

window.addEventListener('hashchange', () => { const [v, id] = location.hash.slice(1).split('/'); if (VIEWS[v] && (v !== ui.view || (id && id !== (v === 'client' ? ui.client : v === 'transaction' ? ui.deal : ui.selected)))) nav(v, id); });
window.addEventListener('beforeunload', e => { if (ui.view === 'lab' && ui.dirty) e.preventDefault(); });

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});

initCharts();
window.addEventListener('keyline:mode', () => render());
window.addEventListener('keyline:create', e => (e.detail === 'property' ? D.propertyForm() : D.contactForm()));
parseHash();
render();
maybeShowTour();
