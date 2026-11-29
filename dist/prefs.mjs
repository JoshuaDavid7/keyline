// Settings page: profile & branding, commission plan, default assumptions, templates, data server, data tools.
import { state, ui, persist, touch, COMM_KINDS, DEFAULT_TEMPLATES, KEY_DATES } from './store.mjs';
import { E, ico, money, toast, imageToDataUrl } from './ui.mjs';
import { DEFAULTS } from './finance.mjs';
import { testServer } from './realdata.mjs';

const DEFAULT_KEYS = [['down', 'Down payment', '%'], ['rate', 'Interest rate', '%'], ['years', 'Loan term', 'yr'], ['vacancy', 'Vacancy', '%'], ['management', 'Management', '%'], ['maintenance', 'Maintenance', '%'], ['capex', 'CapEx reserve', '%'], ['appreciation', 'Appreciation / yr', '%'], ['rentGrowth', 'Rent growth / yr', '%'], ['expenseGrowth', 'Expense growth / yr', '%'], ['selling', 'Selling costs', '%'], ['assignFee', 'Wholesale fee', '$']];
const SECTIONS = [['profile', 'Profile & branding', 'people'], ['commission', 'Commission plan', 'wallet'], ['defaults', 'Default assumptions', 'flask'], ['templates', 'Templates', 'tasks'], ['data', 'Property data', 'target'], ['backup', 'Backup & import', 'download']];
const field = (name, label, value, attrs = '') => `<label class="field-label">${label}<input class="field" name="${name}" value="${E(value ?? '')}" ${attrs}></label>`;

export function preferences() {
  const s = state.settings, b = s.branding, c = s.commission, sec = ui.prefSection || 'profile';
  const body = {
    profile: `<form id="pref-profile" class="card pref-card"><h2>Profile & branding</h2><p class="micro muted">Shown on deal briefs, market reports and the listing presentation.</p>
      <div class="pref-grid">${field('name', 'Your name', b.name || s.owner, 'maxlength="80"')}${field('brokerage', 'Brokerage / company', b.brokerage, 'maxlength="80"')}${field('phone', 'Phone', b.phone, 'type="tel" maxlength="40"')}${field('email', 'Email', b.email, 'type="email" maxlength="120"')}${field('license', 'License number', b.license, 'maxlength="40"')}${field('website', 'Website', b.website, 'maxlength="120" placeholder="https://"')}${field('workspace', 'Workspace name', s.workspace, 'maxlength="60"')}
      <label class="field-label">I use Keyline as<select class="select" name="mode">${[['agent', 'A real estate agent'], ['investor', 'An investor'], ['both', 'Both']].map(([v, l]) => `<option value="${v}" ${s.mode === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="field-label">Appearance<select class="select" name="theme">${[['system', 'Match system'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => `<option value="${v}" ${s.theme === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <div class="logo-row"><div class="logo-box">${b.logoData ? `<img src="${b.logoData}" alt="Your logo">` : '<span>No logo</span>'}</div><div><b>Logo</b><small class="muted">PNG or JPG, shown on PDFs. Stored in this browser.</small><div class="button-row" style="margin-top:8px"><label class="button small">${ico('upload')}Upload logo<input type="file" accept="image/*" id="logo-upload" hidden></label>${b.logoData ? '<button type="button" class="button small ghost" data-action="remove-logo">Remove</button>' : ''}</div></div></div>
      <div class="pref-preview">${brandHeader()}</div>
      <div class="pref-actions"><button class="button primary" type="submit">Save profile</button></div></form>`,
    commission: `<form id="pref-commission" class="card pref-card"><h2>Commission plan</h2><p class="micro muted">Defaults for new transactions and the math behind GCI and net income. You can still change any transaction individually.</p>
      <div class="pref-grid">${field('ratePct', 'Default commission rate (%)', c.ratePct, 'type="number" step="any" min="0" max="20"')}${field('splitPct', 'Your split before cap (%)', c.splitPct, 'type="number" step="any" min="0" max="100"')}${field('fee', 'Transaction fee ($)', c.fee, 'type="number" step="any" min="0"')}${field('cap', 'Annual cap: brokerage share ($, 0 = no cap)', c.cap, 'type="number" step="any" min="0"')}${field('capSplitPct', 'Your split after cap (%)', c.capSplitPct, 'type="number" step="any" min="0" max="100"')}${field('teamPct', 'Team split taken from your share (%)', c.teamPct, 'type="number" step="any" min="0" max="100"')}${field('anniversary', 'Cap year starts (MM-DD)', c.anniversary, 'pattern="\\d{2}-\\d{2}" placeholder="01-01"')}${field('gciGoal', 'Annual GCI goal ($)', s.gciGoal, 'type="number" step="any" min="0"')}</div>
      <div class="pref-actions"><button class="button primary" type="submit">Save commission plan</button></div></form>`,
    defaults: `<form id="pref-defaults" class="card pref-card"><h2>Default assumptions</h2><p class="micro muted">Starting values for every new property. Existing properties keep their own numbers.</p>
      <div class="pref-grid">${DEFAULT_KEYS.map(([k, l, u]) => field(k, `${l} (${u})`, s.defaults[k] ?? DEFAULTS[k], 'type="number" step="any"')).join('')}</div>
      <div class="pref-actions"><button type="button" class="button ghost" data-action="reset-defaults">Restore Keyline defaults</button><button class="button primary" type="submit">Save defaults</button></div></form>`,
    templates: templatesSection(),
    data: `<form id="pref-data" class="card pref-card"><h2>Property data server</h2><p class="micro muted">Connect RentCast for live owner, tax, sale-history, value, rent, listing and market data. Your key stays on your own private server. <a href="https://github.com/JoshuaDavid7/keyline/blob/main/server/README.md" target="_blank" rel="noopener noreferrer">10-minute setup guide</a>.</p>
      <div class="pref-grid one">${field('dataServer', 'Server address', s.dataServer, 'type="url" placeholder="https://keyline-data.yourname.workers.dev" maxlength="200"')}</div>
      <div class="server-status ${ui.serverStatus?.ok ? 'good' : ui.serverStatus ? 'bad' : ''}">${ui.serverStatus ? `${ico(ui.serverStatus.ok ? 'check' : 'warn')}<span>${E(ui.serverStatus.text)}</span>` : `${ico('info')}<span>${s.dataServer ? 'Press Test connection to check it.' : 'Not connected: Keyline shows demo property data.'}</span>`}</div>
      <p class="micro muted" style="margin-top:10px">Free public data (Census neighborhood stats, FEMA flood zones, OpenStreetMap) works without a server.</p>
      <div class="pref-actions"><button type="button" class="button" data-action="test-server">Test connection</button><button class="button primary" type="submit">Save</button></div></form>`,
    backup: `<div class="card pref-card"><h2>Backup & import</h2><p class="micro muted">Everything is saved in this browser until accounts and cloud sync are added. Export a backup regularly.</p>
      <div class="data-actions"><button type="button" class="button" data-action="backup">${ico('download')}Export backup (.json)</button><label class="button">${ico('upload')}Restore from backup<input type="file" accept="application/json,.json" id="import-file" hidden></label><button type="button" class="button" data-action="export-csv">${ico('download')}Properties (.csv)</button><button type="button" class="button" data-action="export-contacts">${ico('download')}Clients (.csv)</button><button type="button" class="button" data-action="export-deals">${ico('download')}Transactions (.csv)</button></div>
      <h3 style="margin-top:18px">Import from a spreadsheet</h3><p class="micro muted">CSV files from Excel, Google Sheets or another CRM. Keyline matches the columns and skips duplicates.</p>
      <div class="data-actions"><label class="button">${ico('people')}Import clients (.csv)<input type="file" accept=".csv,text/csv" id="import-contacts" hidden></label><label class="button">${ico('building')}Import properties (.csv)<input type="file" accept=".csv,text/csv" id="import-properties" hidden></label></div>
      <p class="micro muted" style="margin-top:8px">Works with exports from most CRMs and spreadsheets: Keyline matches common column names and checks for clients you already have. <button type="button" class="text-button" data-action="csv-template">Download a sample file</button></p>
      ${state.settings.onboardingHidden ? '<p class="micro muted" style="margin-top:8px"><button type="button" class="text-button" data-action="show-onboarding">Show the getting-started checklist again</button></p>' : ''}
      <div class="danger-zone"><h3>Start over</h3><p class="micro muted">Both options replace everything in this browser. Export a backup first. You can undo right after.</p><div class="button-row" style="margin-top:10px"><button type="button" class="button" data-action="reset-sample">Load sample workspace</button><button type="button" class="button danger-text" data-action="reset-empty">${ico('trash')}Start empty</button></div></div></div>`,
  }[sec];
  return `<div class="page-heading"><div><h1>Settings</h1><p class="keep">Your profile, commission plan, defaults, templates and data.</p></div></div>
  <div class="pref-layout"><nav class="pref-nav" aria-label="Settings sections">${SECTIONS.map(([k, l, i]) => `<button class="${sec === k ? 'active' : ''}" data-action="pref-section" data-value="${k}">${ico(i)}<span>${l}</span></button>`).join('')}</nav><div class="pref-body">${body}</div></div>`;
}

function templatesSection() {
  const t = state.templates, dl = t.deadlines;
  return `<form id="pref-deadlines" class="card pref-card"><h2>Contract deadlines</h2><p class="micro muted">When you set a contract date on a transaction, Keyline fills these deadlines automatically (days after contract). Your local contract may differ: adjust here.</p>
    <div class="pref-grid">${KEY_DATES.filter(([k]) => dl[k] != null).map(([k, l]) => field(k, `${l} (days)`, dl[k], 'type="number" min="0" max="365"')).join('')}</div>
    <div class="pref-actions"><button class="button primary" type="submit">Save deadlines</button></div></form>
  <form id="pref-checklists" class="card pref-card"><h2>Closing checklists</h2><p class="micro muted">One item per line. New transactions start with these lists.</p>
    <div class="pref-grid two"><label class="field-label">Buyer side<textarea class="field" name="Buyer" rows="9">${E(t.checklists.Buyer.join('\n'))}</textarea></label><label class="field-label">Seller side<textarea class="field" name="Seller" rows="9">${E(t.checklists.Seller.join('\n'))}</textarea></label></div>
    <div class="pref-actions"><button class="button primary" type="submit">Save checklists</button></div></form>
  <div class="card pref-card"><div class="section-heading"><div><h2>Follow-up plans</h2><p class="micro muted">Sequences of tasks you can start for any client. Each line: day, type, task.</p></div><button class="button small" data-action="new-plan">${ico('plus')}New plan</button></div>
    ${t.plans.map(p => `<form class="plan-form" data-plan="${E(p.id)}"><div class="plan-head"><input class="field" name="name" value="${E(p.name)}" maxlength="80" aria-label="Plan name"><button type="button" class="icon-button" data-action="delete-plan" data-id="${E(p.id)}" aria-label="Delete plan">${ico('trash')}</button></div>
      <textarea class="field" name="steps" rows="${Math.max(3, p.steps.length)}" aria-label="Plan steps">${E(p.steps.map(s => `${s[0]} | ${s[1]} | ${s[2]}`).join('\n'))}</textarea>
      <div class="pref-actions"><small class="muted">Types: ${COMM_KINDS.join(', ')}</small><button class="button small primary" type="submit">Save plan</button></div></form>`).join('')}</div>`;
}

/** Brand header used on PDFs and previews. */
export function brandHeader() {
  const b = state.settings.branding;
  const name = b.name || (state.settings.owner !== 'You' ? state.settings.owner : '');
  return `<div class="brand-head">${b.logoData ? `<img src="${b.logoData}" alt="">` : `<span class="brand-mono">${E((name || 'K')[0].toUpperCase())}</span>`}<div><b>${E(name || 'Your name')}</b><small>${E([b.brokerage, b.license && 'Lic. ' + b.license].filter(Boolean).join(' · ') || 'Your brokerage')}</small><small>${E([b.phone, b.email, b.website].filter(Boolean).join(' · ') || 'phone · email · website')}</small></div></div>`;
}

// ---------------------------------------------------------------- handlers (called from app.mjs)
export function savePrefForm(form) {
  const d = Object.fromEntries(new FormData(form));
  const s = state.settings;
  switch (form.id) {
    case 'pref-profile':
      Object.assign(s.branding, { name: d.name.trim(), brokerage: d.brokerage.trim(), phone: d.phone.trim(), email: d.email.trim(), license: d.license.trim(), website: d.website.trim() });
      s.owner = d.name.trim() || s.owner; s.workspace = d.workspace.trim() || 'My workspace'; s.mode = d.mode; s.theme = d.theme;
      return 'Profile saved.';
    case 'pref-commission':
      Object.assign(s.commission, { ratePct: +d.ratePct || 0, splitPct: +d.splitPct || 0, fee: +d.fee || 0, cap: +d.cap || 0, capSplitPct: +d.capSplitPct || 0, teamPct: +d.teamPct || 0, anniversary: /^\d{2}-\d{2}$/.test(d.anniversary) ? d.anniversary : '01-01' });
      s.gciGoal = +d.gciGoal || 0;
      return 'Commission plan saved.';
    case 'pref-defaults':
      s.defaults = Object.fromEntries(DEFAULT_KEYS.map(([k]) => [k, d[k]]).filter(([k, v]) => v !== '' && Number.isFinite(+v) && +v !== DEFAULTS[k]).map(([k, v]) => [k, +v]));
      return 'Default assumptions saved.';
    case 'pref-deadlines':
      for (const k of Object.keys(state.templates.deadlines)) if (d[k] !== '' && Number.isFinite(+d[k])) state.templates.deadlines[k] = Math.max(0, Math.round(+d[k]));
      return 'Deadline rules saved.';
    case 'pref-checklists':
      for (const side of ['Buyer', 'Seller']) { const items = d[side].split('\n').map(x => x.trim()).filter(Boolean).slice(0, 40); if (items.length) state.templates.checklists[side] = items; }
      return 'Checklists saved.';
    case 'pref-data':
      s.dataServer = d.dataServer.trim().replace(/\/+$/, '');
      if (s.dataServer && !/^https:\/\//.test(s.dataServer) && !/^http:\/\/localhost/.test(s.dataServer)) { s.dataServer = ''; return 'Use an https:// address for your data server.'; }
      ui.serverStatus = null;
      return s.dataServer ? 'Data server saved. Press Test connection.' : 'Data server removed. Showing demo data.';
  }
  if (form.classList.contains('plan-form')) {
    const plan = state.templates.plans.find(p => p.id === form.dataset.plan);
    if (!plan) return '';
    plan.name = d.name.trim() || plan.name;
    const steps = d.steps.split('\n').map(line => line.split('|').map(x => x.trim())).filter(parts => parts.length >= 2 && parts[0] !== '' && Number.isFinite(+parts[0]))
      .map(([day, kind, title]) => [Math.max(0, Math.round(+day)), COMM_KINDS.find(k => k.toLowerCase() === (kind || '').toLowerCase()) || 'Call', (title ?? kind ?? '').slice(0, 150)]);
    if (steps.length) plan.steps = steps.sort((a, b) => a[0] - b[0]);
    return `Plan "${plan.name}" saved.`;
  }
  return '';
}

export async function handleLogo(file) {
  state.settings.branding.logoData = await imageToDataUrl(file, 360);
  persist();
}

export async function runServerTest() {
  const url = state.settings.dataServer;
  if (!url) { ui.serverStatus = { ok: false, text: 'Enter and save your server address first.' }; return; }
  try {
    const r = await testServer(url);
    ui.serverStatus = { ok: true, text: `Connected.${r.monthlyLimit ? ` Monthly limit ${r.monthlyLimit} requests${r.usedThisMonth != null ? `, ${r.usedThisMonth} used this month` : ''}.` : ''}${r.capEnforced ? '' : ' Warning: the monthly cap is not enforced. Add the USAGE KV binding.'}` };
  } catch (err) { ui.serverStatus = { ok: false, text: err.message }; }
}

export function addPlan() {
  const p = { id: `plan-${Date.now().toString(36)}`, name: 'New plan', steps: [[0, 'Call', 'First call'], [3, 'Email', 'Follow-up email'], [7, 'Call', 'Check in']] };
  state.templates.plans.push(p);
  return p;
}
export function resetDefaults() { state.settings.defaults = {}; }
export { DEFAULT_TEMPLATES, touch };
