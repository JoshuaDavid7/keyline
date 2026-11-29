// Calendar: tasks, contract deadlines, showings and open houses on one month view with a day agenda.
import { state, ui, KEY_DATES, findContact } from './store.mjs';
import { E, ico, today, fmtDate } from './ui.mjs';

const LABEL = Object.fromEntries(KEY_DATES);
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** All dated items. Each has a date, type (task|deadline|closing|showing), title, sub and an action to open it. */
export function calendarEvents() {
  const ev = [];
  for (const t of state.tasks) if (t.due) ev.push({ date: t.due, type: 'task', done: t.done, title: t.title, sub: (findContact(t.contact)?.name) || state.properties.find(p => p.id === t.property)?.address || state.deals.find(d => d.id === t.deal)?.name || '', action: 'edit-task', id: t.id });
  for (const d of state.deals) {
    if (d.stage === 'Lost') continue;
    for (const [k, v] of Object.entries(d.dates)) if (v && k !== 'contract' && !(k === 'listed' && d.stage === 'Closed')) ev.push({ date: v, type: k === 'closing' ? 'closing' : 'deadline', done: d.stage === 'Closed', title: `${LABEL[k]}`, sub: d.name, action: 'open-deal', id: d.id });
  }
  for (const s of state.showings) if (s.date && s.status !== 'Cancelled') ev.push({ date: s.date, time: s.time, type: 'showing', done: s.status === 'Done', title: `${s.kind}${s.time ? ' · ' + fmtTime(s.time) : ''}`, sub: s.address, action: 'open-showing', id: s.id });
  return ev.sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')));
}
export const fmtTime = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };
const TYPE_NAME = { task: 'Next action', deadline: 'Contract deadline', closing: 'Closing', showing: 'Showing / open house' };
const TYPE_CLASS = { task: 's1', showing: 's2', deadline: 's3', closing: 's4' };

export function calendarView() {
  const month = ui.calMonth || today().slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const start = new Date(first); start.setDate(1 - first.getDay());
  const sel = ui.calDay || today();
  const events = calendarEvents();
  const byDay = events.reduce((acc, e) => ((acc[e.date] = acc[e.date] || []).push(e), acc), {});
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const weeks = days[35].getMonth() !== m - 1 ? 5 : 6;
  const agenda = byDay[sel] || [];
  const upcoming = events.filter(e => e.date >= today() && !e.done).slice(0, 8);
  return `<div class="page-heading"><div><h1>Calendar</h1><p class="keep">Next actions, contract deadlines, closings, showings and open houses.</p></div></div>
  <div class="cal-layout"><section class="card cal-card"><div class="cal-head"><h2>${first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2><div class="button-row"><button class="icon-button bordered" data-action="cal-move" data-value="-1" aria-label="Previous month">${ico('arrow')}</button><button class="button small" data-action="cal-today">Today</button><button class="icon-button bordered" data-action="cal-move" data-value="1" aria-label="Next month">${ico('arrow')}</button></div></div>
  <div class="cal-legend">${Object.entries(TYPE_NAME).map(([k, l]) => `<span><i class="key rect ${TYPE_CLASS[k]}"></i>${l}</span>`).join('')}</div>
  <div class="cal-grid" role="grid"><div class="cal-dow">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<span>${d}</span>`).join('')}</div>
  ${days.slice(0, weeks * 7).map(d => { const key = ymd(d), list = byDay[key] || [], other = d.getMonth() !== m - 1;
    return `<button class="cal-day ${other ? 'other' : ''} ${key === today() ? 'today' : ''} ${key === sel ? 'sel' : ''}" data-action="cal-day" data-value="${key}" aria-label="${d.toDateString()}, ${list.length} items"><span class="cal-num">${d.getDate()}</span>
    <span class="cal-chips">${list.slice(0, 3).map(e => `<i class="cal-chip ${TYPE_CLASS[e.type]} ${e.done ? 'done' : ''}">${E(e.title)}</i>`).join('')}${list.length > 3 ? `<i class="cal-more">+${list.length - 3}</i>` : ''}</span>
    <span class="cal-dots">${list.slice(0, 4).map(e => `<i class="${TYPE_CLASS[e.type]}"></i>`).join('')}</span></button>`; }).join('')}</div></section>
  <aside class="cal-side"><div class="card"><div class="section-heading"><h2>${sel === today() ? 'Today' : fmtDate(sel)}</h2><button class="icon-button" data-action="new-task-date" data-value="${sel}" aria-label="Add next action on this day">${ico('plus')}</button></div>
  ${agenda.length ? agenda.map(agendaItem).join('') : '<p class="empty-cell">Nothing scheduled.</p>'}</div>
  <div class="card"><div class="section-heading"><h2>Coming up</h2></div>${upcoming.length ? upcoming.map(e => agendaItem(e, true)).join('') : '<p class="empty-cell">Nothing coming up.</p>'}</div></aside></div>`;
}

function agendaItem(e, withDate = false) {
  return `<button class="agenda-item ${e.done ? 'done' : ''}" data-action="${e.action}" data-id="${E(e.id)}"><i class="key rect ${TYPE_CLASS[e.type]}"></i><span><b>${E(e.title)}</b><small>${withDate ? fmtDate(e.date) + ' · ' : ''}${E(e.sub)}</small></span>${ico('arrow')}</button>`;
}
