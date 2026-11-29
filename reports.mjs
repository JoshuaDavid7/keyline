// Reports: production (GCI, volume, sides), pipeline, lead sources, activity and portfolio — on screen, as CSV, or printed to PDF.
import { state, ui, DEAL_STAGES, STAGES, COMM_KINDS } from './store.mjs';
import { E, ico, money, compact, pct, today, download } from './ui.mjs';
import { columns, hbars, segBar } from './charts.mjs';
import { dealPrice, dealMoney, gci } from './agent.mjs';
import { pnl } from './ledger.mjs';
import { portfolioTotals } from './views.mjs';
import { brandHeader } from './prefs.mjs';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const toCSV = rows => rows.map(r => r.map(v => { let s = String(v ?? ''); if (/^[=+@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }).join(',')).join('\r\n');

/** All the numbers behind the reports for one calendar year. */
export function reportData(year) {
  const closed = state.deals.filter(d => d.stage === 'Closed' && (d.dates.closing || '').startsWith(year));
  const sum = (arr, f) => arr.reduce((n, d) => n + f(d), 0);
  const byMonth = MONTHS.map((label, i) => { const ym = `${year}-${String(i + 1).padStart(2, '0')}`; const ds = closed.filter(d => d.dates.closing.startsWith(ym)); return { label, count: ds.length, gci: sum(ds, gci), volume: sum(ds, dealPrice), net: sum(ds, d => dealMoney(d).net) }; });
  const sides = ['Buyer', 'Seller', 'Dual'].map(s => { const ds = closed.filter(d => d.side === s); return { side: s, count: ds.length, gci: sum(ds, gci), volume: sum(ds, dealPrice) }; }).filter(x => x.count);
  const pipeline = DEAL_STAGES.map(s => { const ds = state.deals.filter(d => d.stage === s && (s !== 'Closed' || (d.dates.closing || '').startsWith(year))); return { stage: s, count: ds.length, gci: sum(ds, gci), volume: sum(ds, dealPrice) }; });
  const sources = {};
  for (const c of state.contacts) { const k = c.source || 'Unknown'; (sources[k] ||= { source: k, leads: 0, clients: 0, closed: 0, gci: 0 }).leads++; if (['Active client', 'Past client'].includes(c.stage)) sources[k].clients++; }
  for (const d of closed) { const k = d.source || 'Unknown'; (sources[k] ||= { source: k, leads: 0, clients: 0, closed: 0, gci: 0 }); sources[k].closed++; sources[k].gci += gci(d); }
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const activity = { comms: COMM_KINDS.map(k => ({ kind: k, count: state.comms.filter(m => m.kind === k && m.at >= since).length })), tasksDone: state.tasks.filter(t => t.done && (t.updated || '') >= since).length, showings: state.showings.filter(s => s.status === 'Done' && s.date >= since.slice(0, 10)).length, newLeads: state.contacts.filter(c => (c.created || '') >= since).length };
  const acq = STAGES.map(s => ({ stage: s, count: state.properties.filter(p => p.stage === s).length, value: state.properties.filter(p => p.stage === s).reduce((n, p) => n + p.assumptions.price, 0) }));
  return { year, closed, byMonth, sides, pipeline, sources: Object.values(sources).sort((a, b) => b.gci - a.gci || b.leads - a.leads), activity, acq,
    totals: { count: closed.length, gci: sum(closed, gci), volume: sum(closed, dealPrice), net: sum(closed, d => dealMoney(d).net), avgGci: closed.length ? sum(closed, gci) / closed.length : 0, avgPrice: closed.length ? sum(closed, dealPrice) / closed.length : 0 },
    portfolio: portfolioTotals(), pl: pnl('all', year) };
}

export function reportsView() {
  const years = [...new Set([today().slice(0, 4), ...state.deals.map(d => (d.dates.closing || '').slice(0, 4)).filter(Boolean)])].sort().reverse();
  const year = years.includes(ui.reportYear) ? ui.reportYear : years[0];
  const r = reportData(year), mode = state.settings.mode, goal = state.settings.gciGoal || 0;
  const agent = mode !== 'investor', investor = mode !== 'agent';
  return `<div class="page-heading"><div><h1>Reports</h1><p>Production, pipeline, lead sources, activity${investor ? ' and portfolio' : ''} for ${year}.</p></div>
  <div class="button-row"><select class="select" id="report-year" aria-label="Year">${years.map(y => `<option ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select><button class="button" data-action="report-csv">${ico('download')}CSV</button><button class="button primary" data-action="report-print">${ico('print')}Print / PDF</button></div></div>
  ${agent ? `<section class="report-sec"><h2 class="band-title">Production</h2>
  <div class="rr-stats"><div><span>Closed GCI</span><b>${money(r.totals.gci)}</b><small>${goal ? `${pct(r.totals.gci / goal * 100, 0)} of ${compact(goal)} goal` : `${r.totals.count} closings`}</small></div><div><span>Net to you</span><b>${money(r.totals.net)}</b><small>after splits, cap and fees</small></div><div><span>Sales volume</span><b>${compact(r.totals.volume)}</b><small>${r.totals.count} ${r.totals.count === 1 ? 'closing' : 'closings'}</small></div><div><span>Average GCI</span><b>${money(r.totals.avgGci)}</b><small>avg price ${compact(r.totals.avgPrice)}</small></div></div>
  <div class="split"><div class="card"><h3 class="viz-title">Closed GCI by month</h3>${columns(r.byMonth.map(m => ({ label: m.label, value: Math.round(m.gci), note: `${m.count} ${m.count === 1 ? 'closing' : 'closings'} · ${compact(m.volume)} volume` })), { format: money, label: v => compact(v), title: `Closed GCI by month ${year}`, height: 190 })}</div>
  <div class="card"><h3 class="viz-title">By side</h3>${r.sides.length ? segBar(r.sides.map(s => ({ label: `${s.side} side · ${s.count} ${s.count === 1 ? 'closing' : 'closings'}`, value: s.gci })), { format: money, title: 'GCI by side' }) : '<p class="empty-cell">No closings this year.</p>'}</div></div></section>
  <section class="report-sec"><h2 class="band-title">Pipeline</h2><div class="card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Stage</th><th>Transactions</th><th>Volume</th><th>GCI</th></tr></thead><tbody>${r.pipeline.map(p => `<tr><td>${p.stage}${p.stage === 'Closed' ? ` (${year})` : ''}</td><td>${p.count}</td><td>${money(p.volume)}</td><td>${money(p.gci)}</td></tr>`).join('')}</tbody></table></div></div></section>
  <section class="report-sec"><h2 class="band-title">Lead sources</h2><div class="split"><div class="card"><h3 class="viz-title">Closed GCI by source · ${year}</h3>${hbars(r.sources.filter(s => s.gci).map(s => ({ label: s.source, value: s.gci })), { format: money, share: true, title: 'GCI by lead source' })}</div>
  <div class="card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Source</th><th>People</th><th>Clients</th><th>Closed</th><th>GCI</th></tr></thead><tbody>${r.sources.map(s => `<tr><td>${E(s.source)}</td><td>${s.leads}</td><td>${s.clients}</td><td>${s.closed}</td><td>${money(s.gci)}</td></tr>`).join('')}</tbody></table></div><p class="micro muted" style="margin-top:8px">People = contacts with that source. Clients = active or past clients. Closed = closings this year credited to the source.</p></div></div></section>
  <section class="report-sec"><h2 class="band-title">Activity · last 30 days</h2><div class="rr-stats">${r.activity.comms.filter(c => c.kind !== 'Note').map(c => `<div><span>${c.kind}s logged</span><b>${c.count}</b></div>`).join('')}<div><span>Actions done</span><b>${r.activity.tasksDone}</b></div><div><span>Showings</span><b>${r.activity.showings}</b></div><div><span>New contacts</span><b>${r.activity.newLeads}</b></div></div></section>` : ''}
  ${investor ? `<section class="report-sec"><h2 class="band-title">Portfolio & acquisitions</h2><div class="rr-stats"><div><span>Portfolio value</span><b>${compact(r.portfolio.value)}</b><small>${r.portfolio.count} owned</small></div><div><span>Equity</span><b>${compact(r.portfolio.equity)}</b><small>${compact(r.portfolio.debt)} debt</small></div><div><span>Cash flow</span><b>${money(r.portfolio.monthly)}/mo</b><small>forecast ${money(r.portfolio.forecast)}/mo</small></div><div><span>Net operating income</span><b>${money(r.pl.noi)}</b><small>${r.pl.rec.length} months recorded in ${year}</small></div></div>
  <div class="card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Acquisition stage</th><th>Properties</th><th>Purchase prices</th></tr></thead><tbody>${r.acq.map(a => `<tr><td>${a.stage}</td><td>${a.count}</td><td>${money(a.value)}</td></tr>`).join('')}</tbody></table></div></div></section>` : ''}
  <p class="footnote">Reports are calculated from what's in this workspace. GCI and net use your commission plan in Settings.</p>`;
}

export function reportCSV() {
  const r = reportData(ui.reportYear || today().slice(0, 4));
  const rows = [['Keyline report', r.year], [], ['Month', 'Closings', 'Volume', 'GCI', 'Net to you'], ...r.byMonth.map(m => [m.label, m.count, m.volume.toFixed(0), m.gci.toFixed(2), m.net.toFixed(2)]), ['Total', r.totals.count, r.totals.volume.toFixed(0), r.totals.gci.toFixed(2), r.totals.net.toFixed(2)], [],
    ['Pipeline stage', 'Transactions', 'Volume', 'GCI'], ...r.pipeline.map(p => [p.stage, p.count, p.volume.toFixed(0), p.gci.toFixed(2)]), [],
    ['Lead source', 'People', 'Clients', 'Closed', 'GCI'], ...r.sources.map(s => [s.source, s.leads, s.clients, s.closed, s.gci.toFixed(2)]), [],
    ['Portfolio value', r.portfolio.value.toFixed(0)], ['Portfolio equity', r.portfolio.equity.toFixed(0)], ['Portfolio cash flow / mo', r.portfolio.monthly.toFixed(2)]];
  download(toCSV(rows), `keyline-report-${r.year}.csv`, 'text/csv');
}

/** Printable report (letter size) with the same numbers, for a PDF. */
export function reportHtml() {
  const r = reportData(ui.reportYear || today().slice(0, 4)), b = state.settings.branding;
  const agent = state.settings.mode !== 'investor', investor = state.settings.mode !== 'agent';
  const t = (head, rows) => `<table><thead><tr>${head.map((h, i) => `<th class="${i ? 'r' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map((c, i) => `<td class="${i ? 'r' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const maxG = Math.max(1, ...r.byMonth.map(m => m.gci));
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Keyline report ${r.year}</title><style>
  @page{size:letter;margin:14mm}*{box-sizing:border-box}body{font:12px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif;color:#18242a;margin:0 auto;padding:26px;max-width:820px}
  h1{font-size:24px;margin:14px 0 2px}h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#0b6e69;margin:22px 0 8px}.muted{color:#5c6b70}
  .top{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0b6e69;padding-bottom:12px}.top>span{font:700 11px system-ui;letter-spacing:.1em;text-transform:uppercase;color:#0b6e69}
  .brand-head{display:flex;align-items:center;gap:10px}.brand-head img{width:40px;height:40px;object-fit:contain}.brand-mono{display:grid;place-items:center;width:38px;height:38px;border-radius:8px;background:#0b6e69;color:#fff;font:700 16px system-ui}.brand-head b{display:block}.brand-head small{display:block;color:#5c6b70;font-size:11px}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.kpis div{border:1px solid #dfe6e6;border-radius:8px;padding:10px}.kpis small{display:block;color:#5c6b70;font-size:10.5px;text-transform:uppercase;letter-spacing:.05em}.kpis b{font-size:17px}
  table{width:100%;border-collapse:collapse}td,th{padding:5px 7px;border-bottom:1px solid #edf1f1;text-align:left;font-variant-numeric:tabular-nums}th{font-size:10.5px;text-transform:uppercase;letter-spacing:.05em;color:#5c6b70}.r{text-align:right}
  .bars{display:flex;align-items:flex-end;gap:6px;height:110px;margin:6px 0 2px}.bars div{flex:1;background:#0b6e69;border-radius:3px 3px 0 0;min-height:1px}.bl{display:flex;gap:6px}.bl span{flex:1;text-align:center;font-size:10px;color:#5c6b70}
  .noprint{position:fixed;top:12px;right:12px;background:#0b6e69;color:#fff;border:0;border-radius:6px;padding:9px 14px;font:600 13px system-ui;cursor:pointer}@media print{body{padding:0}.noprint{display:none}}
  </style></head><body><button class="noprint" onclick="print()">Print / Save PDF</button>
  <div class="top">${b.name || b.brokerage || b.logoData ? brandHeader() : '<span></span>'}<span>Business report</span></div>
  <h1>${r.year} report</h1><p class="muted">Prepared ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
  ${agent ? `<h2>Production</h2><div class="kpis"><div><small>Closed GCI</small><b>${money(r.totals.gci)}</b></div><div><small>Net to you</small><b>${money(r.totals.net)}</b></div><div><small>Volume</small><b>${compact(r.totals.volume)}</b></div><div><small>Closings</small><b>${r.totals.count}</b></div></div>
  <div class="bars">${r.byMonth.map(m => `<div style="height:${m.gci / maxG * 100}%" title="${m.label}"></div>`).join('')}</div><div class="bl">${r.byMonth.map(m => `<span>${m.label}</span>`).join('')}</div>
  <h2>Pipeline</h2>${t(['Stage', 'Transactions', 'Volume', 'GCI'], r.pipeline.map(p => [p.stage, p.count, money(p.volume), money(p.gci)]))}
  <h2>Lead sources</h2>${t(['Source', 'People', 'Clients', 'Closed', 'GCI'], r.sources.map(s => [E(s.source), s.leads, s.clients, s.closed, money(s.gci)]))}` : ''}
  ${investor ? `<h2>Portfolio</h2><div class="kpis"><div><small>Value</small><b>${compact(r.portfolio.value)}</b></div><div><small>Equity</small><b>${compact(r.portfolio.equity)}</b></div><div><small>Cash flow / mo</small><b>${money(r.portfolio.monthly)}</b></div><div><small>NOI ${r.year}</small><b>${money(r.pl.noi)}</b></div></div>` : ''}
  <p class="muted" style="font-size:10px;margin-top:22px">Calculated from the Keyline workspace. GCI and net use the commission plan in Settings.</p></body></html>`;
}
