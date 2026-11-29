// Portfolio bookkeeping: monthly income and expenses per owned property, a simple P&L, and actual-vs-forecast cash flow.
import { state, ui, uid, touch, persist, LEDGER_FIELDS, findProperty } from './store.mjs';
import { E, ico, money, compact, pct, today, modal, download } from './ui.mjs';
import { analyze, withDefaults, loanTerms } from './finance.mjs';
import { columns, hbars } from './charts.mjs';
const toCSV = rows => rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthsSince = (from, ym) => { if (!from) return 1; const [y, m] = ym.split('-').map(Number); const [fy, fm] = from.split('-').map(Number); return Math.max(1, (y - fy) * 12 + (m - fm) + 1); };
export const expensesOf = l => LEDGER_FIELDS.reduce((n, [k]) => n + (l[k] || 0), 0);
/** Loan payment for the month of a ledger entry (handles interest-only periods), from the property's saved analysis. */
export function debtFor(p, ym) {
  const a = withDefaults(p.assumptions);
  return loanTerms(a).monthlyAt(monthsSince(p.actuals?.acquired?.slice(0, 7), ym));
}

/** Actual monthly cash flow: average of the last three recorded months, else the averages entered under Record actuals. */
export function actualMonthly(p) {
  const recent = [...(p.ledger || [])].sort((a, b) => b.month.localeCompare(a.month)).slice(0, 3);
  if (recent.length) return recent.reduce((n, l) => n + l.rent - expensesOf(l) - debtFor(p, l.month), 0) / recent.length;
  const act = p.actuals || {};
  return act.rent ? act.rent - (act.expenses || 0) - analyze(withDefaults(p.assumptions)).debtMonthly : null;
}

const owned = () => state.properties.filter(p => p.stage === 'Closed');

/** P&L for one property or all owned properties, for one calendar year. */
export function pnl(pid, year) {
  const props = pid === 'all' ? owned() : owned().filter(p => p.id === pid);
  const months = MONTHS.map((label, i) => {
    const ym = `${year}-${String(i + 1).padStart(2, '0')}`;
    const rows = props.flatMap(p => (p.ledger || []).filter(l => l.month === ym).map(l => ({ p, l })));
    const sum = k => rows.reduce((n, { l }) => n + (l[k] || 0), 0);
    const income = sum('rent');
    const byField = Object.fromEntries(LEDGER_FIELDS.map(([k]) => [k, sum(k)]));
    const expenses = Object.values(byField).reduce((a, b) => a + b, 0);
    const debt = rows.reduce((n, { p, l }) => n + debtFor(p, l.month), 0);
    return { label, ym, has: rows.length > 0, income, byField, expenses, noi: income - expenses, debt, cashflow: income - expenses - debt };
  });
  const rec = months.filter(m => m.has);
  const tot = k => rec.reduce((n, m) => n + m[k], 0);
  const forecast = props.reduce((n, p) => n + analyze(withDefaults(p.assumptions)).monthly, 0);
  return { props, months, rec, income: tot('income'), expenses: tot('expenses'), noi: tot('noi'), debt: tot('debt'), cashflow: tot('cashflow'), byField: Object.fromEntries(LEDGER_FIELDS.map(([k]) => [k, rec.reduce((n, m) => n + m.byField[k], 0)])), forecast };
}

export function plSection() {
  const props = owned();
  if (!props.length) return '';
  const years = [...new Set([today().slice(0, 4), ...props.flatMap(p => (p.ledger || []).map(l => l.month.slice(0, 4)))])].sort().reverse();
  const pid = ui.plProp && (ui.plProp === 'all' || props.some(p => p.id === ui.plProp)) ? ui.plProp : 'all';
  const year = years.includes(ui.plYear) ? ui.plYear : years[0];
  const r = pnl(pid, year);
  const single = pid !== 'all' ? findProperty(pid) : null;
  const avg = r.rec.length ? r.cashflow / r.rec.length : null;
  const head = `<div class="section-heading pl-head"><div><h2>Monthly P&L</h2><p class="micro muted">Rent collected and expenses you record each month. Mortgage payments come from each property's saved loan.</p></div>
  <div class="button-row"><select class="select" id="pl-prop" aria-label="Property"><option value="all">All owned properties</option>${props.map(p => `<option value="${p.id}" ${p.id === pid ? 'selected' : ''}>${E(p.address)}</option>`).join('')}</select><select class="select" id="pl-year" aria-label="Year">${years.map(y => `<option ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select>
  <button class="button primary" data-action="ledger-add" data-id="${single ? single.id : props[0].id}">${ico('plus')}Record a month</button>${r.rec.length ? `<button class="button" data-action="pl-csv">${ico('download')}CSV</button>` : ''}</div></div>`;
  if (!r.rec.length) return `<section class="card pl-card">${head}<p class="empty-cell">No months recorded for ${year} yet. Record rent collected and each expense to see a P&L and real cash flow against your forecast.</p></section>`;
  const cell = v => `<td class="${v < 0 ? 'negative' : ''}">${v ? money(v) : '—'}</td>`;
  const shown = r.months.filter(m => m.has);
  return `<section class="card pl-card">${head}
  <div class="rr-stats"><div><span>Rent collected</span><b>${money(r.income)}</b><small>${r.rec.length} ${r.rec.length === 1 ? 'month' : 'months'} recorded</small></div><div><span>Expenses</span><b>${money(r.expenses)}</b><small>${r.income ? pct(r.expenses / r.income * 100, 0) + ' of rent' : ''}</small></div><div><span>Net operating income</span><b>${money(r.noi)}</b><small>before mortgage</small></div><div><span>Cash flow</span><b class="${r.cashflow < 0 ? 'negative' : ''}">${money(r.cashflow)}</b><small>${avg != null ? `${money(avg)}/mo avg vs ${money(r.forecast)} forecast` : ''}</small></div></div>
  <div class="pl-grid"><div><h3 class="viz-title">Cash flow by month · ${year}</h3>${columns(r.months.map(m => ({ label: m.label, value: m.has ? Math.round(m.cashflow) : 0, note: m.has ? `Rent ${money(m.income)} · expenses ${money(m.expenses)} · mortgage ${money(m.debt)}` : 'Not recorded' })), { format: money, label: v => (Math.abs(v) >= 1000 ? compact(v) : money(v)), title: `Monthly cash flow ${year}`, height: 180 })}</div>
  <div><h3 class="viz-title">Expenses by category</h3>${hbars(LEDGER_FIELDS.map(([k, label]) => ({ label, value: r.byField[k] })).filter(x => x.value > 0).sort((a, b) => b.value - a.value), { format: money, share: true, title: 'Expenses by category' })}</div></div>
  <div class="table-wrap pl-table"><table class="data-table"><thead><tr><th>${year}</th>${shown.map(m => `<th>${single ? `<button class="text-button" data-action="ledger-edit" data-id="${single.id}" data-value="${m.ym}">${m.label}</button>` : m.label}</th>`).join('')}<th>Total</th></tr></thead><tbody>
  <tr><td>Rent collected</td>${shown.map(m => cell(m.income)).join('')}${cell(r.income)}</tr>
  ${LEDGER_FIELDS.filter(([k]) => r.byField[k]).map(([k, label]) => `<tr class="sub"><td>${label}</td>${shown.map(m => cell(-m.byField[k])).join('')}${cell(-r.byField[k])}</tr>`).join('')}
  <tr class="strong"><td>Net operating income</td>${shown.map(m => cell(m.noi)).join('')}${cell(r.noi)}</tr>
  <tr class="sub"><td>Mortgage (P&I)</td>${shown.map(m => cell(-m.debt)).join('')}${cell(-r.debt)}</tr>
  <tr class="strong"><td>Cash flow</td>${shown.map(m => cell(m.cashflow)).join('')}${cell(r.cashflow)}</tr></tbody></table></div>
  ${single ? '<p class="micro muted" style="margin-top:8px">Select a month in the table header to edit it.</p>' : '<p class="micro muted" style="margin-top:8px">Pick one property to edit its months.</p>'}</section>`;
}

export function ledgerForm(pid, month) {
  const p = findProperty(pid);
  const props = owned();
  const l = (p.ledger || []).find(x => x.month === month) || { month: month || today().slice(0, 7), rent: Math.round(p.units?.length ? p.units.reduce((n, u) => n + (u.status === 'Occupied' || u.status === 'Notice given' ? u.rent : 0), 0) : withDefaults(p.assumptions).rent), note: '' };
  modal(month ? `${p.address} · ${month}` : 'Record a month', `<form id="ledger-form" data-id="${pid}" data-month="${month || ''}"><div class="dialog-form">
  ${month ? '' : `<label>Property<select class="select" name="pid">${props.map(x => `<option value="${x.id}" ${x.id === pid ? 'selected' : ''}>${E(x.address)}</option>`).join('')}</select></label>`}
  <label>Month<input class="field" type="month" name="month" value="${E(l.month)}" max="${today().slice(0, 7)}" required></label>
  <label class="full">Rent collected ($)<input class="field" type="number" name="rent" min="0" step="any" value="${l.rent || 0}" required></label>
  <fieldset class="full date-grid"><legend>Expenses paid (exclude the mortgage)</legend>${LEDGER_FIELDS.map(([k, label]) => `<label>${label} ($)<input class="field" type="number" name="${k}" min="0" step="any" value="${l[k] || ''}" placeholder="0"></label>`).join('')}</fieldset>
  <label class="full">Note<input class="field" name="note" maxlength="300" value="${E(l.note || '')}" placeholder="e.g. Water heater replaced, Unit B vacant 2 weeks"></label></div>
  <div class="dialog-actions">${month ? `<button type="button" class="button danger-text" data-action="ledger-delete" data-id="${pid}" data-value="${month}">${ico('trash')}Delete</button>` : ''}<span style="flex:1"></span><button type="button" class="button" data-action="close">Cancel</button><button type="submit" class="button primary">Save month</button></div></form>`);
}

export function saveLedger(form) {
  const f = Object.fromEntries(new FormData(form));
  const p = findProperty(f.pid || form.dataset.id);
  if (!/^\d{4}-\d{2}$/.test(f.month)) return 'Pick a month.';
  const entry = { id: uid('l'), month: f.month, rent: Math.max(0, +f.rent || 0), ...Object.fromEntries(LEDGER_FIELDS.map(([k]) => [k, Math.max(0, +f[k] || 0)])), note: (f.note || '').trim().slice(0, 300) };
  const old = form.dataset.month || f.month;
  p.ledger = (p.ledger || []).filter(l => l.month !== old && l.month !== f.month);
  p.ledger.push(entry);
  p.ledger.sort((a, b) => a.month.localeCompare(b.month));
  touch(p); persist();
  ui.plYear = f.month.slice(0, 4);
  return `${f.month} saved for ${p.address}.`;
}

export function exportPnl() {
  const pid = ui.plProp || 'all', year = ui.plYear || today().slice(0, 4);
  const r = pnl(pid, year), shown = r.months.filter(m => m.has);
  const rows = [[`${year}`, ...shown.map(m => m.label), 'Total'], ['Rent collected', ...shown.map(m => m.income), r.income],
    ...LEDGER_FIELDS.map(([k, label]) => [label, ...shown.map(m => m.byField[k]), r.byField[k]]), ['Net operating income', ...shown.map(m => m.noi), r.noi], ['Mortgage (P&I)', ...shown.map(m => m.debt.toFixed(2)), r.debt.toFixed(2)], ['Cash flow', ...shown.map(m => m.cashflow.toFixed(2)), r.cashflow.toFixed(2)]];
  download(toCSV(rows), `keyline-pnl-${pid === 'all' ? 'portfolio' : findProperty(pid).address.replace(/\W+/g, '-').toLowerCase()}-${year}.csv`, 'text/csv');
}
export { compact };
