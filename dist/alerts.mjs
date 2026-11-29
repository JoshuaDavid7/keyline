// In-app alerts: computed from the workspace each render (nothing is sent anywhere). People can dismiss an alert;
// it comes back only if its underlying fact changes (the key includes the date or value it is about).
import { state, persist, KEY_DATES, findContact } from './store.mjs';
import { E, ico, fmtDate, today, modal, money } from './ui.mjs';
import { fmtTime } from './calendar.mjs';

const LABEL = Object.fromEntries(KEY_DATES);
const daysTo = iso => (iso ? Math.round((new Date(`${iso}T12:00:00`) - new Date(`${today()}T12:00:00`)) / 864e5) : null);
const rel = n => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 0 ? `${-n}d overdue` : `in ${n} days`);
/** Next occurrence of a month-day (birthdays, home anniversaries), as days from today. */
const nextYearly = iso => { if (!iso) return null; const t = new Date(`${today()}T12:00:00`); const d = new Date(`${t.getFullYear()}${iso.slice(4)}T12:00:00`); if (d < t) d.setFullYear(d.getFullYear() + 1); return Math.round((d - t) / 864e5); };

export function computeAlerts() {
  const out = [];
  const add = a => out.push(a);
  const mode = state.settings.mode;
  // Overdue next actions
  const overdue = state.tasks.filter(t => !t.done && t.due && t.due < today());
  if (overdue.length) add({ key: `overdue:${today()}:${overdue.length}`, level: 'urgent', icon: 'clock', title: `${overdue.length} overdue ${overdue.length === 1 ? 'action' : 'actions'}`, body: overdue.slice(0, 2).map(t => t.title).join(' · '), action: 'nav', view: 'tasks' });
  if (mode !== 'investor') {
    // Contract deadlines within 3 days (or missed) on deals under contract
    for (const d of state.deals.filter(x => x.stage === 'Under contract')) {
      for (const [k, v] of Object.entries(d.dates)) {
        if (!v || ['listed', 'contract'].includes(k)) continue;
        const n = daysTo(v);
        const done = (k === 'inspection' && d.checklist.some(c => /inspection/i.test(c.label) && c.done)) || (k === 'appraisal' && d.checklist.some(c => /appraisal/i.test(c.label) && c.done));
        if (n <= 3 && n >= -7 && !done) add({ key: `deadline:${d.id}:${k}:${v}`, level: n <= 1 ? 'urgent' : 'soon', icon: 'calendar', title: `${LABEL[k]} ${rel(n)}`, body: `${d.name} · ${fmtDate(v)}`, action: 'open-deal', id: d.id });
      }
    }
    // Showings and open houses today / tomorrow
    for (const s of state.showings.filter(x => x.status === 'Scheduled')) {
      const n = daysTo(s.date);
      if (n === 0 || n === 1) add({ key: `showing:${s.id}:${s.date}`, level: 'soon', icon: s.kind === 'Open house' ? 'people' : 'key', title: `${s.kind} ${rel(n)}${s.time ? ' at ' + fmtTime(s.time) : ''}`, body: s.address, action: 'open-showing', id: s.id });
    }
    // Feedback missing on showings in the last 3 days; visitors not yet followed up
    for (const s of state.showings) {
      const n = daysTo(s.date);
      if (s.kind === 'Showing' && s.status !== 'Cancelled' && n < 0 && n >= -3 && !s.feedback && !s.interest) add({ key: `feedback:${s.id}`, level: 'info', icon: 'chat', title: 'Get showing feedback', body: `${s.address} · ${fmtDate(s.date)}`, action: 'open-showing', id: s.id });
      const fresh = s.visitors.filter(v => !v.contact).length;
      if (fresh && n <= 0 && n >= -14) add({ key: `visitors:${s.id}:${s.visitors.length}`, level: 'soon', icon: 'people', title: `${fresh} open-house ${fresh === 1 ? 'visitor' : 'visitors'} to follow up`, body: `${s.address} · add them as leads`, action: 'open-showing', id: s.id });
    }
    // Listings that may need a price review: 21+ days on market with no change in 21 days
    for (const d of state.deals.filter(x => x.stage === 'Active' && x.side !== 'Buyer' && x.dates.listed)) {
      const dom = -daysTo(d.dates.listed), last = d.listing.priceHistory.at(-1)?.date || d.dates.listed;
      if (dom >= 21 && -daysTo(last) >= 21) add({ key: `price:${d.id}:${last}`, level: 'info', icon: 'chart', title: `Price review: ${dom} days on market`, body: `${d.name} · no price change since ${fmtDate(last)}`, action: 'open-deal', id: d.id });
    }
    // Clients going cold, birthdays, home anniversaries
    const cold = state.contacts.filter(c => ['Active client', 'Nurturing', 'Contacted'].includes(c.stage) && (!c.lastContact || -daysTo(c.lastContact) >= 14));
    if (cold.length) add({ key: `cold:${today().slice(0, 7)}:${cold.length}`, level: 'info', icon: 'people', title: `${cold.length} ${cold.length === 1 ? 'client' : 'clients'} not contacted in 14+ days`, body: cold.slice(0, 3).map(c => c.name).join(', '), action: 'nav', view: 'contacts' });
    for (const c of state.contacts) {
      const n = nextYearly(c.birthday);
      if (n != null && n <= 7) add({ key: `bday:${c.id}:${today().slice(0, 4)}`, level: 'info', icon: 'spark', title: `${c.name.split(' ')[0]}'s birthday ${n === 0 ? 'is today' : rel(n)}`, body: 'A quick text goes a long way', action: 'open-client', id: c.id });
    }
    for (const d of state.deals.filter(x => x.stage === 'Closed' && x.client && x.dates.closing && x.dates.closing < today())) {
      const n = nextYearly(d.dates.closing), years = new Date(Date.now() + n * 864e5).getFullYear() - +d.dates.closing.slice(0, 4);
      const c = findContact(d.client);
      if (c && n <= 7 && years >= 1) add({ key: `anniv:${d.id}:${today().slice(0, 4)}`, level: 'info', icon: 'home', title: `Home anniversary ${n === 0 ? 'today' : rel(n)}: ${c.name}`, body: `${years} ${years === 1 ? 'year' : 'years'} at ${d.address.split(',')[0]}`, action: 'open-client', id: c.id });
    }
  }
  if (mode !== 'agent') {
    // Leases ending within 45 days
    for (const p of state.properties) for (const u of p.units || []) {
      const n = daysTo(u.leaseEnd);
      if (u.leaseEnd && n <= 45 && n >= -7 && (u.status === 'Occupied' || u.status === 'Notice given')) add({ key: `lease:${p.id}:${u.id}:${u.leaseEnd}`, level: n <= 14 ? 'soon' : 'info', icon: 'key', title: `Lease ${n < 0 ? 'ended' : 'ends ' + rel(n)}: ${u.label}`, body: `${p.address}${u.status === 'Notice given' ? ' · tenant gave notice' : ''}`, action: 'deal', id: p.id });
    }
    // Last month's books not recorded for properties that keep a ledger
    const last = new Date(); last.setDate(1); last.setMonth(last.getMonth() - 1);
    const ym = `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, '0')}`;
    for (const p of state.properties.filter(x => x.stage === 'Closed' && (x.ledger || []).length && !x.ledger.some(l => l.month === ym))) {
      add({ key: `books:${p.id}:${ym}`, level: 'info', icon: 'wallet', title: `Record ${last.toLocaleDateString('en-US', { month: 'long' })} for ${p.address}`, body: 'Rent collected and expenses paid', action: 'ledger-add', id: p.id });
    }
  }
  const dismissed = new Set(state.dismissed || []);
  const order = { urgent: 0, soon: 1, info: 2 };
  return out.filter(a => !dismissed.has(a.key)).sort((a, b) => order[a.level] - order[b.level]);
}

export const alertCount = () => computeAlerts().filter(a => a.level !== 'info').length;

export function alertsPanel() {
  const list = computeAlerts();
  modal('Alerts', list.length ? `<div class="alert-list">${list.map(a => `<div class="alert-row ${a.level}"><button class="alert-main" data-action="${a.action}" ${a.view ? `data-view="${a.view}"` : ''} ${a.id ? `data-id="${E(a.id)}"` : ''}><span class="alert-icon">${ico(a.icon)}</span><span><b>${E(a.title)}</b><small>${E(a.body)}</small></span></button><button class="icon-button" data-action="dismiss-alert" data-id="${E(a.key)}" aria-label="Dismiss">${ico('close')}</button></div>`).join('')}</div>
  <div class="dialog-actions"><span class="micro muted" style="flex:1">Worked out from your data on this device. Dismissed alerts return if something changes.</span><button class="button" data-action="dismiss-all-alerts">Dismiss all</button></div>`
    : `<div class="empty-card"><span class="empty-icon">${ico('check')}</span><h2>You're all caught up</h2><p class="small muted">Deadlines, showings, follow-ups, lease renewals and anything overdue show up here.</p></div>`);
}

export function dismissAlert(key) { state.dismissed = [...new Set([...(state.dismissed || []), key])].slice(-300); persist(); }
export function dismissAll() { for (const a of computeAlerts()) dismissAlert(a.key); }
export { money };
