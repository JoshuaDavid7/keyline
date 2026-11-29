// Agent workspace: clients (CRM), transactions with key dates and checklists, commission tracking, calculators.
import { commission, piti, affordability, sellerNet, applyPlan, capYearStart, refinance } from './finance.mjs';
import { state, ui, DEAL_STAGES, CLIENT_STAGES, CONTACT_TYPES, KEY_DATES, findContact, findDeal } from './store.mjs';
import { E, ico, money, pct, compact, initials, fmtDate, today, modal, ring } from './ui.mjs';
import { strategyName } from './lab.mjs';
import { areaChart, segBar, sparkline, statTile, hbars } from './charts.mjs';

// ---------- Shared helpers ----------
export const dealPrice = d => d.price || d.listPrice || 0;
/** Projected settle date used to order deals against the cap: closing date, else contract + 30 days, else far future. */
const settleDate = d => d.dates.closing || (d.dates.contract ? new Date(new Date(`${d.dates.contract}T12:00:00`).getTime() + 30 * 864e5).toISOString().slice(0, 10) : '9999-12-31');
let planCache = { key: '', value: null };
/** Commission for every deal with the brokerage cap, post-cap split and team split applied in closing order. */
export function planLedger() {
  const cm = state.settings.commission;
  const live = state.deals.filter(d => d.stage !== 'Lost');
  const key = JSON.stringify([cm, live.map(d => [d.id, dealPrice(d), d.ratePct, d.referralPct, d.splitPct, d.fee, d.stage, d.dates.closing, d.dates.contract])]);
  if (planCache.key !== key) planCache = { key, value: applyPlan(live.map(d => ({ id: d.id, price: dealPrice(d), ratePct: d.ratePct, referralPct: d.referralPct, splitPct: d.splitPct, fee: d.fee, date: settleDate(d) })), cm) };
  return planCache.value;
}
export const dealMoney = d => planLedger().byDeal.get(d.id) || { ...commission({ price: dealPrice(d), ratePct: d.ratePct, referralPct: d.referralPct, splitPct: d.splitPct, fee: d.fee }), team: 0, gci: 0, capped: false, crossesCap: false };
/** Brokerage cap progress for the cap year containing today (closed deals only). */
export function capProgress() {
  const cm = state.settings.commission;
  if (!cm.cap) return null;
  const yr = capYearStart(today(), cm.anniversary);
  const L = planLedger().byDeal;
  const counted = Math.min(cm.cap, state.deals.filter(d => d.stage === 'Closed' && d.dates.closing && capYearStart(d.dates.closing, cm.anniversary) === yr).reduce((n, d) => { const r = L.get(d.id); return n + (r ? Math.min(r.capAfter - r.capBefore, r.brokerage) : 0); }, 0));
  const end = new Date(`${yr}T12:00:00`); end.setFullYear(end.getFullYear() + 1);
  return { cap: cm.cap, paid: counted, left: Math.max(0, cm.cap - counted), start: yr, resets: end.toISOString().slice(0, 10) };
}
/** Closed GCI this year grouped by lead source. */
export function gciBySource() {
  const year = today().slice(0, 4), out = {};
  for (const d of state.deals.filter(x => x.stage === 'Closed' && (x.dates.closing || '').startsWith(year))) { const k = d.source || 'Unknown'; out[k] = (out[k] || 0) + gci(d); }
  return Object.entries(out).sort((a, b) => b[1] - a[1]);
}
export const gci = d => { const c = dealMoney(d); return c.gross - c.referral; };
const daysFrom = iso => (iso ? Math.round((new Date(`${iso}T12:00:00`) - new Date(`${today()}T12:00:00`)) / 864e5) : null);
const rel = n => (n == null ? '' : n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 0 ? `in ${n}d` : `${-n}d ago`);
const sideTag = s => `<span class="pill side-${s.toLowerCase()}">${E(s)}</span>`;
const stagePill = s => `<span class="pill stage-${s.toLowerCase().replace(/[^a-z]+/g, '-')}">${E(s)}</span>`;
export const math = (expr, cls = '') => `<div class="math ${cls}">${expr}</div>`;

/** Next upcoming key date (or the most overdue one) for an open transaction. */
export function nextKeyDate(d) {
  if (d.stage === 'Closed' || d.stage === 'Lost') return null;
  const items = KEY_DATES.filter(([k]) => d.dates[k] && k !== 'listed' && k !== 'contract').map(([k, label]) => ({ k, label, date: d.dates[k], days: daysFrom(d.dates[k]) }));
  const done = new Set(d.checklist.filter(c => c.done).map(c => c.label.toLowerCase()));
  const open = items.filter(i => !(i.k === 'inspection' && done.has('inspection completed')) && !(i.k === 'appraisal' && done.has('appraisal received')));
  return open.sort((a, b) => a.days - b.days).find(i => i.days >= -7) || null;
}

export function agentTotals() {
  const year = today().slice(0, 4);
  const closedYtd = state.deals.filter(d => d.stage === 'Closed' && (d.dates.closing || '').startsWith(year));
  const pending = state.deals.filter(d => d.stage === 'Under contract');
  const active = state.deals.filter(d => d.stage === 'Active');
  const prospects = state.deals.filter(d => d.stage === 'Prospect');
  const sum = arr => arr.reduce((n, d) => n + gci(d), 0);
  const in30 = state.deals.filter(d => d.stage === 'Under contract' && d.dates.closing && daysFrom(d.dates.closing) >= 0 && daysFrom(d.dates.closing) <= 30);
  return {
    closedYtd, pending, active, prospects, in30,
    closedGci: sum(closedYtd), pendingGci: sum(pending), activeGci: sum(active), prospectGci: sum(prospects),
    volume: closedYtd.reduce((n, d) => n + dealPrice(d), 0),
    net: closedYtd.reduce((n, d) => n + dealMoney(d).net, 0),
    listings: active.filter(d => d.side !== 'Buyer').length,
  };
}

/** Closed GCI by month for the current year, plus the straight-line pace needed to reach the goal. */
export function gciByMonth() {
  const year = today().slice(0, 4), nowMonth = +today().slice(5, 7);
  const months = Array.from({ length: nowMonth }, (_, i) => i + 1);
  const labels = months.map(m => new Date(+year, m - 1, 1).toLocaleDateString('en-US', { month: 'short' }));
  const monthly = months.map(m => state.deals.filter(d => d.stage === 'Closed' && (d.dates.closing || '').startsWith(`${year}-${String(m).padStart(2, '0')}`)).reduce((n, d) => n + gci(d), 0));
  let run = 0;
  const cumulative = monthly.map(v => (run += v));
  const goal = state.settings.gciGoal || 0;
  const dayOfYear = d => (d - new Date(+year, 0, 0)) / 864e5;
  const pace = months.map(m => goal * Math.min(1, dayOfYear(m === nowMonth ? new Date(`${today()}T12:00:00`) : new Date(+year, m, 0)) / 365));
  return { labels, monthly, cumulative, pace, counts: months.map(m => state.deals.filter(d => d.stage === 'Closed' && (d.dates.closing || '').startsWith(`${year}-${String(m).padStart(2, '0')}`)).length) };
}

export function upcomingDates(limit = 6) {
  const rows = [];
  for (const d of state.deals) {
    if (d.stage === 'Closed' || d.stage === 'Lost') continue;
    for (const [k, label] of KEY_DATES) {
      const n = daysFrom(d.dates[k]);
      if (n != null && n >= -3 && n <= 30 && k !== 'listed' && k !== 'contract') rows.push({ d, label, date: d.dates[k], n });
    }
  }
  return rows.sort((a, b) => a.n - b.n).slice(0, limit);
}

export function staleClients(days = 14) {
  return state.contacts.filter(c => ['Buyer', 'Seller', 'Buyer & seller', 'Investor'].includes(c.type) && ['New lead', 'Contacted', 'Nurturing', 'Active client'].includes(c.stage) && (!c.lastContact || -daysFrom(c.lastContact) >= days))
    .sort((a, b) => (a.lastContact || '').localeCompare(b.lastContact || ''));
}

// ---------- Clients ----------
export function clients() {
  if (!state.contacts.length) return `<div class="page-heading"><div><h1>Clients & contacts</h1><p>Buyers, sellers, investors, cash buyers and partners.</p></div></div>
  ${emptyCard('people', 'Bring in your people', 'Add clients one at a time or import the list from your current CRM or a spreadsheet.', ['Duplicates are caught by email, phone or name', 'Log calls, texts and emails on each client\'s timeline', 'Follow-up plans schedule the next touches for you', 'Open-house visitors become leads in one tap'], `<button class="button primary" data-action="new-contact">${ico('plus')}Add a client</button><button class="button" data-action="pref-open" data-value="backup">${ico('upload')}Import a CSV</button>`)}`;
  const f = ui.clientFilter;
  const groups = { All: () => true, Buyers: c => /Buyer/.test(c.type), Sellers: c => /Seller/.test(c.type), Investors: c => /Investor/.test(c.type), 'Cash buyers': c => c.type === 'Cash buyer' || c.buyMax > 0, Partners: c => ['Agent', 'Agent-investor', 'Lender', 'Contractor', 'Other'].includes(c.type) };
  const q = f.query.toLowerCase();
  const list = state.contacts.filter(c => groups[f.group](c) && (f.stage === 'All stages' || c.stage === f.stage) && `${c.name} ${c.email} ${c.market} ${c.note} ${c.source}`.toLowerCase().includes(q))
    .sort((a, b) => CLIENT_STAGES.indexOf(a.stage) - CLIENT_STAGES.indexOf(b.stage) || a.name.localeCompare(b.name));
  const stale = staleClients().length;
  return `<div class="page-heading"><div><h1>Clients & contacts</h1><p class="keep">${state.contacts.length} people · ${state.contacts.filter(c => c.stage === 'Active client').length} active clients${stale ? ` · <b class="warn-text">${stale} due for follow-up</b>` : ''}</p></div><button class="button primary" data-action="new-contact">${ico('plus')}Add client</button></div>
  <div class="funnel">${CLIENT_STAGES.map(s => { const n = state.contacts.filter(c => c.stage === s).length; return `<button class="funnel-step ${f.stage === s ? 'on' : ''}" data-action="client-stage" data-value="${s}"><span>${s}</span><b>${n}</b></button>`; }).join('')}</div>
  <div class="toolbar"><div class="filters">${Object.keys(groups).map(g => `<button class="filter ${f.group === g ? 'active' : ''}" data-action="client-group" data-value="${g}">${g}</button>`).join('')}</div>
  <label class="inline-search">${ico('search')}<input id="client-search" placeholder="Search name, email, market…" value="${E(f.query)}" aria-label="Search clients"></label>
  ${f.stage !== 'All stages' ? `<button class="text-button" data-action="client-stage" data-value="All stages">Clear stage filter</button>` : ''}<span class="result-count">${list.length} shown</span></div>
  <div class="m-list m-only">${list.map(c => { const n = c.lastContact ? -daysFrom(c.lastContact) : null; const due = staleClients().includes(c);
    return `<button class="m-row" data-action="open-client" data-id="${c.id}"><span class="avatar">${E(initials(c.name))}</span><span class="m-row-main"><b>${E(c.name)}</b><small>${E(c.type)}${c.market ? ' · ' + E(c.market) : ''}${c.preapproved ? ' · ' + compact(c.preapproved) + ' pre-approved' : c.budget ? ' · ' + compact(c.budget) : ''}</small></span><span class="m-row-side">${stagePill(c.stage)}<small class="${due ? 'warn-text' : ''}">${due ? '● ' : ''}${n == null ? 'Never contacted' : rel(-n)}</small></span></button>`; }).join('') || '<p class="empty-cell">No people match these filters.</p>'}</div>
  <div class="table-wrap d-only"><table class="data-table crm"><thead><tr><th>Name</th><th>Type</th><th>Stage</th><th class="num">Budget</th><th>Market</th><th>Source</th><th class="num">Last contact</th><th class="num">Deals</th><th></th></tr></thead><tbody>
  ${list.map(c => { const n = c.lastContact ? -daysFrom(c.lastContact) : null; const deals = state.deals.filter(d => d.client === c.id).length + state.properties.filter(p => p.contact === c.id).length; const due = staleClients().includes(c);
    return `<tr class="row-link" data-action="open-client" data-id="${c.id}"><td><div class="who"><span class="avatar sm">${E(initials(c.name))}</span><div><b>${E(c.name)}</b><small>${E(c.email || c.phone || '—')}</small></div></div></td><td>${E(c.type)}</td><td>${stagePill(c.stage)}</td><td class="num">${c.preapproved ? `${compact(c.preapproved)}<small>pre-approved</small>` : c.budget ? compact(c.budget) : '—'}</td><td>${E(c.market || '—')}</td><td>${E(c.source || '—')}</td><td class="num ${due ? 'warn-text' : ''}">${n == null ? 'Never' : rel(-n)}</td><td class="num">${deals || '—'}</td><td class="row-actions"><button class="button small ghost" data-action="log-contact" data-id="${c.id}" title="Mark contacted today">${ico('check')}Contacted</button></td></tr>`; }).join('') || `<tr><td colspan="9" class="empty-cell">No people match these filters.</td></tr>`}
  </tbody></table></div>`;
}

// ---------- Transactions ----------
const emptyCard = (icon, title, text, points, actions) => `<section class="card empty-card big-empty"><span class="empty-icon">${ico(icon)}</span><h2>${title}</h2><p class="small muted">${text}</p>
  <ul class="empty-points">${points.map(p => `<li>${ico('check')}<span>${p}</span></li>`).join('')}</ul><div class="button-row" style="justify-content:center">${actions}</div></section>`;

export function transactions() {
  if (!state.deals.length) return `<div class="page-heading"><div><h1>Transactions</h1><p>Every listing and buyer deal from first conversation to closing.</p></div></div>
  ${emptyCard('doc', 'Track your first deal', 'Create a transaction for a listing or a buyer and Keyline keeps the details straight.', ['Deadlines fill in from the contract date', 'Buyer and seller checklists you can edit in Settings', 'Showings, feedback and a seller report for listings', 'Commission and net to you after your split, cap and fees'], `<button class="button primary" data-action="new-deal">${ico('plus')}New transaction</button>`)}`;
  const t = agentTotals();
  const goal = state.settings.gciGoal || 0;
  const visible = DEAL_STAGES.filter(s => s !== 'Lost');
  const lost = state.deals.filter(d => d.stage === 'Lost').length;
  return `<div class="page-heading"><div><h1>Transactions</h1><p>Every listing and buyer deal from first conversation to closing, with dates, checklist and commission.</p></div><button class="button primary" data-action="new-deal">${ico('plus')}New transaction</button></div>
  ${agentKpis(t, 'transactions')}
  ${planCards()}
  ${mobileDeals(visible)}
  <div class="board d-only">${visible.map(s => { let ds = state.deals.filter(d => d.stage === s); const all = ds.length;
    if (s === 'Closed') ds = [...ds].sort((a, b) => (b.dates.closing || '').localeCompare(a.dates.closing || '')).slice(0, ui.showAllClosed ? Infinity : 5);
    return `<section class="column" data-deal-stage="${s}"><div class="column-head">${s}<span>${all}</span></div><div class="column-total">${money(state.deals.filter(d => d.stage === s).reduce((n, d) => n + gci(d), 0))} GCI</div>${ds.map(dealCard).join('') || '<p class="column-empty">Drop a transaction here</p>'}${all > ds.length ? `<button class="text-button" data-action="show-closed">Show ${all - ds.length} more</button>` : s === 'Closed' && ui.showAllClosed && all > 5 ? `<button class="text-button" data-action="show-closed">Show fewer</button>` : ''}</section>`; }).join('')}</div>
  ${lost ? `<p class="micro muted" style="margin-top:10px">${lost} lost ${lost === 1 ? 'transaction is' : 'transactions are'} hidden from the board.</p>` : ''}
  <p class="footnote">GCI (gross commission income) = price × commission rate − referral fee. Net to you = GCI × your split − transaction fee. Listings without an accepted price use the list price.</p>`;
}

function planCards() {
  const cp = capProgress(), src = gciBySource();
  if (!cp && !src.length) return '';
  const cm = state.settings.commission;
  return `<div class="plan-cards">${cp ? `<section class="card"><div class="section-heading"><h2>Brokerage cap</h2><button class="text-button" data-action="pref-open" data-value="commission">Edit plan</button></div>
  <div class="cap-big"><b>${money(cp.paid)}</b><span>of ${money(cp.cap)} paid to your brokerage</span></div><div class="progress tall"><span style="width:${Math.min(100, cp.paid / cp.cap * 100)}%"></span></div>
  <p class="micro muted">${cp.left > 0 ? `${money(cp.left)} to go. After the cap you keep ${cm.capSplitPct}% instead of ${cm.splitPct}%.` : `Capped. You keep ${cm.capSplitPct}% until ${fmtDate(cp.resets)}.`} Cap year started ${fmtDate(cp.start)}.</p></section>` : ''}
  ${src.length ? `<section class="card"><div class="section-heading"><h2>GCI by lead source · ${today().slice(0, 4)}</h2></div>${hbars(src.map(([label, value]) => ({ label, value })), { format: money, share: true, title: 'Closed GCI by lead source this year' })}</section>` : ''}</div>`;
}

/** Phone: one stage at a time, chosen with scrollable chips, instead of side-scrolling columns. */
function mobileDeals(stages) {
  if (!stages.includes(ui.dealStage)) ui.dealStage = state.deals.some(d => d.stage === 'Under contract') ? 'Under contract' : stages.find(s => state.deals.some(d => d.stage === s)) || stages[0];
  let ds = state.deals.filter(d => d.stage === ui.dealStage);
  if (ui.dealStage === 'Closed') ds = [...ds].sort((a, b) => (b.dates.closing || '').localeCompare(a.dates.closing || ''));
  return `<div class="m-only"><div class="chips" role="tablist">${stages.map(s => { const n = state.deals.filter(d => d.stage === s).length; return `<button role="tab" class="chip ${ui.dealStage === s ? 'on' : ''}" aria-selected="${ui.dealStage === s}" data-action="deal-stage-tab" data-value="${s}">${s}<span>${n}</span></button>`; }).join('')}</div>
  <div class="m-stage-total"><span>${ds.length} ${ds.length === 1 ? 'transaction' : 'transactions'}</span><b class="mono">${money(ds.reduce((n, d) => n + gci(d), 0))} GCI</b></div>
  <div class="m-cards">${ds.map(dealCard).join('') || `<div class="empty">No transactions in ${E(ui.dealStage)}.<br><button class="button primary" style="margin-top:12px" data-action="new-deal">${ico('plus')}New transaction</button></div>`}</div></div>`;
}

/** The agent KPI strip, shared by the dashboard and the Transactions page. */
function agentKpis(t, where) {
  const goal = state.settings.gciGoal || 0, g = gciByMonth();
  const paceNow = g.pace.at(-1) || 0, ahead = t.closedGci - paceNow;
  const next = t.in30.map(d => d.name).join(', ');
  return `<div class="kpis">${statTile({ label: `Closed GCI · ${today().slice(0, 4)}`, value: money(t.closedGci), count: Math.round(t.closedGci), icon: 'chart', tint: 1,
      spark: sparkline(g.cumulative, { title: 'Closed GCI so far this year' }),
      delta: goal && state.deals.some(d => d.stage === 'Closed') ? { text: `${compact(Math.abs(ahead))} ${ahead >= 0 ? 'ahead of' : 'behind'} goal pace`, up: ahead >= 0, good: ahead >= 0 } : null,
      progress: goal ? Math.min(100, t.closedGci / goal * 100) : null, progressLabel: goal ? `${pct(t.closedGci / goal * 100, 0)} of ${compact(goal)} goal · ${t.closedYtd.length} closings` : '' })}
  ${statTile({ label: 'Pending GCI', value: money(t.pendingGci), count: Math.round(t.pendingGci), icon: 'doc', tint: 2, sub: `${t.pending.length} under contract${t.pending.length ? ' · ' + compact(t.pending.reduce((n, d) => n + dealPrice(d), 0)) + ' volume' : ''}`, action: where === 'overview' ? 'nav' : '', view: 'transactions' })}
  ${where === 'overview'
    ? statTile({ label: 'Active listings', value: String(t.listings), count: t.listings, fmt: 'int', icon: 'building', tint: 3, sub: `${t.active.length - t.listings} active ${t.active.length - t.listings === 1 ? 'buyer' : 'buyers'} · ${t.prospects.length} prospects`, action: 'nav', view: 'transactions' })
    : statTile({ label: 'Pipeline GCI', value: money(t.activeGci + t.prospectGci), count: Math.round(t.activeGci + t.prospectGci), icon: 'pipeline', tint: 3, sub: `${t.active.length} active · ${t.prospects.length} prospects` })}
  ${where === 'overview'
    ? statTile({ label: 'Clients to follow up', value: String(staleClients().length), count: staleClients().length, fmt: 'int', icon: 'people', tint: 4, sub: 'No contact in 14+ days', action: 'nav', view: 'contacts' })
    : statTile({ label: 'Closing in 30 days', value: String(t.in30.length), count: t.in30.length, fmt: 'int', icon: 'calendar', tint: 4, sub: next ? E(next) : 'None scheduled' })}</div>`;
}

/** Cumulative closed GCI against the straight-line goal pace (same dollar scale, one axis). */
function gciChart() {
  const g = gciByMonth(), goal = state.settings.gciGoal || 0;
  if (!g.monthly.some(v => v)) return '';
  const series = [{ name: 'Closed GCI, year to date', values: g.cumulative, area: true }];
  if (goal) series.push({ name: `Pace to ${compact(goal)} goal`, values: g.pace, muted: true });
  const best = g.monthly.indexOf(Math.max(...g.monthly));
  return `<section class="card chart-card"><div class="section-heading"><div><h2>Commission this year</h2><p class="micro muted">Hover or tap the chart for each month. Best month: <b>${g.labels[best]}</b> · ${money(g.monthly[best])}</p></div></div>
  ${areaChart(g.labels, series, { height: 220, format: money, title: 'Closed GCI by month, cumulative, against goal pace' })}
  <details class="chart-table"><summary>View as table</summary><div class="table-wrap"><table class="data-table"><thead><tr><th>Month</th><th>Closings</th><th>GCI</th><th>Year to date</th>${goal ? '<th>Goal pace</th>' : ''}</tr></thead><tbody>${g.labels.map((l, i) => `<tr><td>${l}</td><td>${g.counts[i]}</td><td>${money(g.monthly[i])}</td><td>${money(g.cumulative[i])}</td>${goal ? `<td>${money(g.pace[i])}</td>` : ''}</tr>`).join('')}</tbody></table></div></details></section>`;
}

function dealCard(d) {
  const c = findContact(d.client), next = nextKeyDate(d), done = d.checklist.filter(x => x.done).length;
  return `<article class="deal-card" draggable="true" data-drag-deal="${d.id}" data-action="open-deal" data-id="${d.id}" tabindex="0"><div class="deal-card-top">${sideTag(d.side)}<span class="mono">${money(gci(d))}</span></div><h3>${E(d.name)}</h3><p>${E(d.address)}</p>
  <div class="deal-card-price"><span>${d.price ? 'Price' : 'List price'}</span><b class="mono">${money(dealPrice(d))}</b></div>
  ${next ? `<div class="keydate ${next.days < 0 ? 'overdue' : next.days <= 3 ? 'soon' : ''}">${ico('calendar')}${E(next.label)} · ${rel(next.days)}</div>` : ''}
  ${d.checklist.length ? `<div class="progress" title="${done} of ${d.checklist.length} checklist items"><span style="width:${done / d.checklist.length * 100}%"></span></div><small class="micro muted">${done}/${d.checklist.length} checklist</small>` : ''}
  ${c ? `<div class="deal-card-client"><span class="avatar xs">${E(initials(c.name))}</span>${E(c.name)}</div>` : ''}</article>`;
}

const row = (k, v, total = false) => `<div class="ledger-row ${total ? 'total' : ''}"><span>${k}</span><b>${v}</b></div>`;

export function dealForm(id) {
  const cm = state.settings.commission;
  const d = findDeal(id) || { name: '', side: 'Buyer', client: '', address: '', price: 0, listPrice: 0, ratePct: cm.ratePct, referralPct: 0, splitPct: cm.splitPct, fee: cm.fee, stage: 'Prospect', source: '', note: '', dates: {}, listing: { mls: '' } };
  const o = (v, cur, l = v) => `<option value="${E(v)}" ${v === cur ? 'selected' : ''}>${E(l)}</option>`;
  modal(id ? 'Edit transaction' : 'New transaction', `<form id="deal-form" data-id="${id || ''}"><div class="dialog-form">
  <label class="full">Name<input class="field" name="name" required maxlength="120" value="${E(d.name)}" placeholder="e.g. Chen purchase"></label>
  <label>Side<select class="select" name="side">${['Buyer', 'Seller', 'Dual'].map(s => o(s, d.side, s === 'Dual' ? 'Dual (both sides)' : `${s} side`)).join('')}</select></label>
  <label>Stage<select class="select" name="stage">${DEAL_STAGES.map(s => o(s, d.stage)).join('')}</select></label>
  <label>Client<select class="select" name="client"><option value="">No client linked</option>${state.contacts.map(c => o(c.id, d.client, c.name)).join('')}</select></label>
  <label>Lead source<input class="field" name="source" maxlength="60" value="${E(d.source)}" placeholder="Referral, website, open house…"></label>
  <label class="full">Property address<input class="field" name="address" maxlength="160" value="${E(d.address)}"></label>
  <label>List price ($)<input class="field" type="number" min="0" step="any" name="listPrice" value="${d.listPrice || ''}"></label>
  <label>Contract / sale price ($)<input class="field" type="number" min="0" step="any" name="price" value="${d.price || ''}"></label>
  <label class="full listing-only" ${d.side === 'Buyer' ? 'hidden' : ''}>MLS number<input class="field" name="mls" maxlength="40" value="${E(d.listing?.mls || '')}" placeholder="Optional"></label>
  <label>Commission rate (%)<input class="field" type="number" min="0" max="20" step="any" name="ratePct" value="${d.ratePct}" required></label>
  <label>Referral fee (% of gross)<input class="field" type="number" min="0" max="100" step="any" name="referralPct" value="${d.referralPct}"></label>
  <label>Your split (%)<input class="field" type="number" min="0" max="100" step="any" name="splitPct" value="${d.splitPct}" required></label>
  <label>Transaction fee ($)<input class="field" type="number" min="0" step="any" name="fee" value="${d.fee}"></label>
  <fieldset class="full date-grid"><legend>Key dates</legend><p class="date-hint">Enter the contract date and the deadlines fill in from Settings → Templates.</p>${KEY_DATES.map(([k, l]) => `<label>${l}<input class="field" type="date" name="date-${k}" value="${E(d.dates?.[k] || '')}"></label>`).join('')}</fieldset>
  <label class="full">Notes<textarea class="field" name="note" rows="3" maxlength="3000">${E(d.note)}</textarea></label></div>
  <div class="dialog-actions"><span style="flex:1"></span><button type="button" class="button" data-action="close">Cancel</button><button type="submit" class="button primary">${id ? 'Save transaction' : 'Create transaction'}</button></div></form>`, true);
}

// ---------- Calculators ----------
const CALC_FIELDS = {
  payment: [['price', 'Home price', '$'], ['downPct', 'Down payment', '%'], ['rate', 'Interest rate', '%'], ['years', 'Loan term', 'yr'], ['taxRate', 'Property tax', '%/yr'], ['insurance', 'Home insurance', '$/yr'], ['hoa', 'HOA dues', '$/mo'], ['pmiRate', 'PMI rate', '%/yr'], ['closingPct', 'Buyer closing costs', '%']],
  afford: [['income', 'Gross household income', '$/yr'], ['debts', 'Monthly debt payments', '$/mo'], ['cash', 'Cash for down payment', '$'], ['rate', 'Interest rate', '%'], ['years', 'Loan term', 'yr'], ['taxRate', 'Property tax', '%/yr'], ['insurance', 'Home insurance', '$/yr'], ['hoa', 'HOA dues', '$/mo'], ['pmiRate', 'PMI rate', '%/yr'], ['frontDti', 'Housing ratio limit', '%'], ['backDti', 'Total debt ratio limit', '%']],
  net: [['price', 'Sale price', '$'], ['commissionPct', 'Total commission', '%'], ['closingPct', 'Seller closing costs', '%'], ['payoff', 'Mortgage payoff', '$'], ['concessions', 'Seller concessions', '$'], ['repairs', 'Repairs / credits', '$'], ['other', 'Other fees', '$']],
  commission: [['price', 'Sale price', '$'], ['ratePct', 'Commission rate', '%'], ['referralPct', 'Referral fee', '% of gross'], ['splitPct', 'Your split', '%'], ['fee', 'Transaction fee', '$']],
  refi: [['value', 'Current value', '$'], ['balance', 'Loan balance', '$'], ['rate', 'Current rate', '%'], ['yearsLeft', 'Years left on loan', 'yr'], ['newRate', 'New rate', '%'], ['newYears', 'New term', 'yr'], ['ltv', 'Cash-out LTV', '%'], ['closingPct', 'Closing costs', '% of loan']],
};
export const CALC_DEFAULTS = {
  payment: { price: 425000, downPct: 10, rate: 6.6, years: 30, taxRate: 1.15, insurance: 1600, hoa: 0, pmiRate: 0.55, closingPct: 3 },
  afford: { income: 135000, debts: 650, cash: 55000, rate: 6.6, years: 30, taxRate: 1.15, insurance: 1600, hoa: 0, pmiRate: 0.55, frontDti: 28, backDti: 36, closingPct: 0 },
  net: { price: 615000, commissionPct: 5.5, closingPct: 1.25, payoff: 288000, concessions: 5000, repairs: 2500, other: 600 },
  commission: { price: 489000, ratePct: 2.5, referralPct: 0, splitPct: 70, fee: 395 },
  refi: { value: 340000, balance: 182000, rate: 7.25, yearsLeft: 26, newRate: 6.4, newYears: 30, ltv: 75, closingPct: 2.5 },
};
const CALCS = [['payment', 'Monthly payment'], ['afford', 'Affordability'], ['net', 'Seller net sheet'], ['commission', 'Commission'], ['refi', 'Refinance']];

export function calculators() {
  const k = ui.calcTab;
  return `<div class="page-heading"><div><h1>Calculators</h1><p>Answer client questions in seconds. Every result shows the formula behind it.</p></div></div>
  <div class="tabs" role="tablist">${CALCS.map(([id, l]) => `<button role="tab" class="tab ${k === id ? 'active' : ''}" aria-selected="${k === id}" data-action="calc-tab" data-value="${id}">${l}</button>`).join('')}</div>
  <div class="calc-layout"><form class="card calc-inputs" id="calc-form" novalidate><div class="inputs">${CALC_FIELDS[k].map(([f, l, u]) => `<label class="field-label">${l}<span class="input-wrap"><input type="number" step="any" min="0" data-calc="${f}" id="calc-${k}-${f}" value="${ui.calc[k][f]}" inputmode="decimal"><span>${u}</span></span></label>`).join('')}</div><button type="button" class="text-button" data-action="calc-reset">Reset to example values</button></form><div id="calc-results">${calcResults()}</div></div>`;
}

export function calcResults() {
  const k = ui.calcTab, v = ui.calc[k];
  if (k === 'payment') {
    const p = piti(v);
    const parts = [['Principal & interest', p.pi], ['Property tax', p.taxes], ['Insurance', p.insurance], ['PMI', p.pmi], ['HOA', p.hoa]];
    return `<div class="result-hero"><small>Estimated monthly payment</small><div class="big mono">${money(p.total)}</div>${math(`P&amp;I = L·r / (1 − (1 + r)<sup>−n</sup>), L = ${money(p.loan)}, r = ${v.rate}%/12, n = ${v.years * 12}`)}</div>
    <div class="card">${segBar(parts.map(([label, value]) => ({ label, value })), { format: money, title: 'Monthly payment' })}
    <div class="ledger" style="margin-top:14px">${row('Loan amount', money(p.loan))}${row('Down payment', money(p.down))}${row(`Closing costs (${v.closingPct}%)`, money(p.closing))}${row('Cash to close', money(p.cashToClose), true)}</div>${p.pmi ? `<p class="footnote">PMI applies because the down payment is under 20%. It usually drops off once the loan reaches 78–80% of the original value.</p>` : ''}</div>`;
  }
  if (k === 'afford') {
    const a = affordability(v);
    return `<div class="result-hero"><small>Maximum home price</small><div class="big mono">${money(a.price)}</div>${math(`max housing = min(${v.frontDti}% × ${money(v.income / 12)}, ${v.backDti}% × ${money(v.income / 12)} − ${money(v.debts)}) = ${money(a.maxHousing)}/mo`)}</div>
    <div class="card"><div class="ratio-row">${ratio('Housing ratio', a.frontRatio, v.frontDti)}${ratio('Total debt ratio', a.backRatio, v.backDti)}</div>
    <div class="ledger" style="margin-top:14px">${row('Monthly payment at max price', money(a.payment.total))}${row('Loan amount', money(a.payment.loan))}${row('Down payment', `${money(a.payment.down)} (${pct(a.payment.down / Math.max(1, a.price) * 100)})`)}${row('Limiting rule', a.binding === 'front' ? 'Housing ratio' : 'Total debt ratio', true)}</div>
    <p class="footnote">Guideline estimate using common 28% / 36% debt-to-income limits. Lenders' actual limits vary by loan program and credit profile. This is not a loan approval.</p></div>`;
  }
  if (k === 'net') {
    const s = sellerNet(v);
    return `<div class="result-hero"><small>Estimated net proceeds to seller</small><div class="big mono ${s.net < 0 ? 'negative' : ''}">${money(s.net)}</div>${math(`${money(v.price)} − ${money(s.costs)} costs − ${money(v.payoff)} payoff = ${money(s.net)} (${pct(s.netPct)} of price)`)}</div>
    <div class="card"><div class="ledger">${row('Sale price', money(v.price))}${row(`Commission (${v.commissionPct}%)`, money(-s.commission))}${row(`Closing costs (${v.closingPct}%)`, money(-s.closing))}${v.concessions ? row('Seller concessions', money(-v.concessions)) : ''}${v.repairs ? row('Repairs / credits', money(-v.repairs)) : ''}${v.other ? row('Other fees', money(-v.other)) : ''}${row('Mortgage payoff', money(-v.payoff))}${row('Net to seller', money(s.net), true)}</div>
    <p class="footnote">Closing costs typically include title insurance, escrow, transfer taxes and recording fees and vary by state. Use the title company's estimate when available.</p></div>`;
  }
  if (k === 'refi') {
    const r = refinance(v);
    return `<div class="result-hero"><small>Cash out at closing</small><div class="big mono ${r.cashOut < 0 ? 'negative' : ''}">${money(r.cashOut)}</div>${math(`${money(v.value)} × ${v.ltv}% − ${money(v.balance)} payoff − ${money(r.closing)} closing = ${money(r.cashOut)}`)}</div>
    <div class="card"><div class="section-heading"><h2>Cash-out refinance</h2></div><div class="ledger">${row('New loan', money(r.newLoan))}${row('Current payment (P&amp;I)', money(r.oldPayment) + '/mo')}${row('New payment (P&amp;I)', money(r.newPayment) + '/mo')}${row('Payment change', `${r.change >= 0 ? '+' : '−'}${money(Math.abs(r.change))}/mo`, true)}${row('Equity after', money(r.equityAfter))}</div></div>
    <div class="card"><div class="section-heading"><h2>Rate-and-term instead</h2></div><div class="ledger">${row('Same balance at new rate', money(r.rtPayment) + '/mo')}${row('Monthly savings', money(r.rtSavings))}${row(`Closing costs (${v.closingPct}%)`, money(r.rtClosing))}${row('Break-even', r.rtBreakEven == null ? 'No savings' : `${Math.ceil(r.rtBreakEven)} months`, true)}</div>
    <p class="footnote">Principal and interest only; taxes and insurance don't change with a refinance. Lenders cap cash-out LTV (often 70–80% for rentals) and price the rate by credit, LTV and property type.</p></div>`;
  }
  const c = commission(v);
  return `<div class="result-hero"><small>Net to you</small><div class="big mono">${money(c.net)}</div>${math(`${money(v.price)} × ${v.ratePct}%${v.referralPct ? ` × (1 − ${v.referralPct}%)` : ''} × ${v.splitPct}% − ${money(v.fee)} = ${money(c.net)}`)}</div>
  <div class="card"><div class="ledger">${row('Gross commission', money(c.gross))}${v.referralPct ? row('Referral fee', money(-c.referral)) : ''}${row('GCI', money(c.gross - c.referral), true)}${row(`Brokerage (${100 - v.splitPct}%)`, money(-c.brokerage))}${v.fee ? row('Transaction fee', money(-v.fee)) : ''}${row('Net to you', money(c.net), true)}</div></div>`;
}
const ratio = (label, value, limit) => `<div class="ratio"><small>${label}</small><b class="mono">${pct(value)}</b><div class="meter"><span style="width:${Math.min(100, (value || 0) / limit * 100)}%"></span></div><small class="mono">limit ${limit}%</small></div>`;

// ---------- Agent dashboard blocks ----------
export function agentOverview() {
  const t = agentTotals(), goal = state.settings.gciGoal || 0, dates = upcomingDates(), stale = staleClients().slice(0, 5);
  return `${agentKpis(t, 'overview')}${gciChart()}
  <div class="split"><section class="card"><div class="section-heading"><h2>Upcoming deadlines</h2><button class="text-button" data-action="nav" data-view="transactions">Transactions</button></div>${dates.length ? `<table class="data-table compact-table"><tbody>${dates.map(r => `<tr class="row-link" data-action="open-deal" data-id="${r.d.id}"><td><b>${E(r.label)}</b><small>${E(r.d.name)}</small></td><td class="num ${r.n < 0 ? 'negative' : r.n <= 3 ? 'warn-text' : ''}">${fmtDate(r.date)}<small>${rel(r.n)}</small></td></tr>`).join('')}</tbody></table>` : '<p class="empty-cell">No deadlines in the next 30 days.</p>'}</section>
  <section class="card"><div class="section-heading"><h2>Follow up</h2><button class="text-button" data-action="nav" data-view="contacts">Clients</button></div>${stale.length ? `<table class="data-table compact-table"><tbody>${stale.map(c => `<tr><td><div class="who"><span class="avatar sm">${E(initials(c.name))}</span><div><b>${E(c.name)}</b><small>${E(c.stage)} · ${E(c.type)}</small></div></div></td><td class="num warn-text">${c.lastContact ? rel(daysFrom(c.lastContact)) : 'Never'}</td><td class="row-actions"><button class="button small ghost" data-action="log-contact" data-id="${c.id}">${ico('check')}Contacted</button></td></tr>`).join('')}</tbody></table>` : '<p class="empty-cell">Everyone is up to date.</p>'}</section></div>`;
}

export function buyerMatches(c) {
  return state.properties.filter(p => p.stage !== 'Closed').map(p => {
    const checks = [['Market', !!c.market && p.city.toLowerCase().includes(c.market.toLowerCase())], ['Budget', p.assumptions.price <= (c.preapproved || c.budget || Infinity)], ['Bedrooms', !c.minBeds || p.beds >= c.minBeds]];
    return { p, checks, score: checks.filter(x => x[1]).length / checks.length };
  }).sort((a, b) => b.score - a.score);
}
export { CONTACT_TYPES, CLIENT_STAGES, strategyName };
