// Client detail page: profile, activity timeline, communication log, follow-up plans, linked records.
import { state, ui, persist, log, uid, touch, findContact, COMM_KINDS, CLIENT_STAGES } from './store.mjs';
import { E, ico, money, compact, initials, fmtDate, today, toast } from './ui.mjs';
import { photoSrc, strategyName, taskRow } from './lab.mjs';

export const KIND_ICON = { Call: 'phone', Text: 'chat', Email: 'mail', Meeting: 'people', Note: 'edit' };
const daysFrom = iso => (iso ? Math.round((new Date(`${iso}T12:00:00`) - new Date(`${today()}T12:00:00`)) / 864e5) : null);
const when = iso => { const d = new Date(iso); return Number.isNaN(+d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
const telHref = p => `tel:${String(p).replace(/[^\d+]/g, '')}`;

/** Everything that happened with a client, newest first. */
export function timeline(cid) {
  const items = [];
  for (const c of state.comms.filter(x => x.contact === cid)) items.push({ at: c.at, icon: KIND_ICON[c.kind] || 'edit', title: c.kind === 'Note' ? 'Note' : `${c.kind}`, body: c.summary, kind: 'comm', id: c.id });
  for (const t of state.tasks.filter(x => x.contact === cid && x.done)) items.push({ at: t.updated || `${t.due || today()}T09:00:00`, icon: 'check', title: `Done: ${t.title}`, body: t.detail, kind: 'done', id: t.id });
  for (const s of state.showings.filter(x => (x.contact === cid || x.visitors.some(v => v.contact === cid)) && (x.status === 'Done' || x.date <= today()) && x.status !== 'Cancelled')) items.push({ at: `${s.date}T${s.time || '12:00'}:00`, icon: 'key', title: `${s.kind}: ${s.address}`, body: [s.status, s.feedback].filter(Boolean).join(' · '), kind: 'showing', id: s.id });
  for (const d of state.deals.filter(x => x.client === cid)) {
    items.push({ at: d.created, icon: 'doc', title: `Transaction started: ${d.name}`, body: d.address, kind: 'deal', id: d.id });
    if (d.stage === 'Closed' && d.dates.closing) items.push({ at: `${d.dates.closing}T12:00:00`, icon: 'check', title: `Closed: ${d.name}`, body: money(d.price || d.listPrice), kind: 'deal', id: d.id });
  }
  return items.filter(i => i.at).sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

export function clientPage(cid) {
  const c = findContact(cid);
  if (!c) return `<div class="empty"><h3>Client not found</h3><button class="button" data-action="nav" data-view="contacts">Back to clients</button></div>`;
  const tl = timeline(c.id);
  const deals = state.deals.filter(d => d.client === c.id);
  const props = state.properties.filter(p => p.contact === c.id);
  const tasks = state.tasks.filter(t => t.contact === c.id && !t.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const n = c.lastContact ? -daysFrom(c.lastContact) : null;
  const detail = (label, value) => (value ? `<div class="cd-row"><span>${label}</span><b>${value}</b></div>` : '');
  return `<button class="back-link" data-action="nav" data-view="contacts">${ico('arrow')}Clients</button>
  <div class="client-head card"><span class="avatar xl">${E(initials(c.name))}</span><div class="client-id"><h1>${E(c.name)}</h1><div class="client-sub"><span class="pill stage-${c.stage.toLowerCase().replace(/[^a-z]+/g, '-')}">${E(c.stage)}</span><span>${E(c.type)}${c.market ? ' · ' + E(c.market) : ''}</span><span class="${n == null || n >= 14 ? 'warn-text' : 'muted'}">${n == null ? 'Never contacted' : n === 0 ? 'Contacted today' : `Last contact ${n}d ago`}</span></div></div>
  <div class="client-actions">${c.phone ? `<a class="button" href="${telHref(c.phone)}">${ico('phone')}<span>Call</span></a><a class="button" href="sms:${String(c.phone).replace(/[^\d+]/g, '')}">${ico('chat')}<span>Text</span></a>` : ''}${c.email ? `<a class="button" href="mailto:${E(c.email)}">${ico('mail')}<span>Email</span></a>` : ''}<button class="button" data-action="edit-contact" data-id="${c.id}">${ico('edit')}<span>Edit</span></button></div></div>
  <div class="client-layout"><section class="client-main">
    <form class="card log-form" id="comm-form" data-contact="${c.id}"><div class="log-kinds" role="radiogroup" aria-label="Activity type">${COMM_KINDS.map((k, i) => `<label class="log-kind"><input type="radio" name="kind" value="${k}" ${i === 0 ? 'checked' : ''}><span>${ico(KIND_ICON[k])}${k}</span></label>`).join('')}</div>
    <textarea class="field" name="summary" rows="2" maxlength="2000" placeholder="What happened? e.g. Discussed budget; wants 3 bed near downtown" required></textarea>
    <div class="log-foot"><input class="field" type="date" name="date" value="${today()}" max="${today()}" aria-label="Date"><button class="button primary" type="submit">${ico('plus')}Log activity</button></div></form>
    <div class="card"><div class="section-heading"><h2>Timeline</h2><span class="micro muted">${tl.length} ${tl.length === 1 ? 'item' : 'items'}</span></div>
    ${tl.length ? `<ol class="tl">${tl.map(i => `<li class="tl-item ${i.kind}"><span class="tl-icon">${ico(i.icon)}</span><div><div class="tl-top"><b>${E(i.title)}</b><small>${when(i.at)}</small></div>${i.body ? `<p>${E(i.body)}</p>` : ''}${i.kind === 'comm' ? `<button class="text-button small-link" data-action="delete-comm" data-id="${i.id}">Remove</button>` : i.kind === 'deal' ? `<button class="text-button small-link" data-action="open-deal" data-id="${i.id}">Open transaction</button>` : ''}</div></li>`).join('')}</ol>` : '<p class="empty-cell">No activity yet. Log your first call, text or note above.</p>'}</div>
  </section>
  <aside class="client-side">
    <div class="card"><div class="section-heading"><h2>Details</h2></div>
    ${detail('Email', c.email ? `<a href="mailto:${E(c.email)}">${E(c.email)}</a>` : '')}${detail('Phone', c.phone ? `<a href="${telHref(c.phone)}">${E(c.phone)}</a>` : '')}${detail('Lead source', E(c.source))}${detail('Budget', c.budget ? money(c.budget) : '')}${detail('Pre-approved', c.preapproved ? money(c.preapproved) : '')}${detail('Timeline', E(c.timeline))}${detail('Bedrooms', c.minBeds ? c.minBeds + '+' : '')}${c.type === 'Cash buyer' || /Investor/.test(c.type) ? detail('Buys up to', c.buyMax ? money(c.buyMax) : '') + detail('Buy areas', E(c.buyAreas)) + detail('Strategies', c.buyStrategies.map(strategyName).join(', ')) : ''}${detail('Birthday', c.birthday ? fmtDate(c.birthday) : '')}
    ${c.tags.length ? `<div class="tag-row">${c.tags.map(t => `<span class="tag">${E(t)}</span>`).join('')}</div>` : ''}
    ${c.note ? `<p class="cd-note">${E(c.note)}</p>` : ''}
    <label class="field-label" style="margin-top:12px">Stage<select class="select" id="client-stage" data-id="${c.id}">${CLIENT_STAGES.map(s => `<option ${s === c.stage ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
    <div class="card"><div class="section-heading"><h2>Follow-up plan</h2></div><p class="micro muted">Schedules a series of calls, texts and emails starting today.</p>
    ${activePlans(c.id)}<div class="plan-start"><select class="select" id="plan-select" aria-label="Follow-up plan">${state.templates.plans.map(p => `<option value="${E(p.id)}">${E(p.name)} · ${p.steps.length} steps</option>`).join('')}</select><button class="button" data-action="start-plan" data-id="${c.id}">Start</button></div></div>
    <div class="card"><div class="section-heading"><h2>Next actions</h2><button class="icon-button" data-action="new-task-contact" data-id="${c.id}" aria-label="Add next action">${ico('plus')}</button></div>${tasks.length ? `<div class="tasks">${tasks.slice(0, 6).map(taskRow).join('')}</div>${tasks.length > 6 ? `<p class="micro muted">+${tasks.length - 6} more</p>` : ''}` : '<p class="empty-cell">Nothing scheduled.</p>'}</div>
    <div class="card"><div class="section-heading"><h2>Transactions</h2><button class="icon-button" data-action="new-deal-contact" data-id="${c.id}" aria-label="New transaction">${ico('plus')}</button></div>${deals.length ? deals.map(d => `<button class="client-chip" data-action="open-deal" data-id="${d.id}"><span><b>${E(d.name)}</b><small>${E(d.stage)} · ${money(d.price || d.listPrice)}</small></span></button>`).join('') : '<p class="empty-cell">None yet.</p>'}</div>
    ${props.length ? `<div class="card"><div class="section-heading"><h2>Properties</h2></div>${props.map(p => `<button class="client-chip" data-action="deal" data-id="${p.id}"><img src="${photoSrc(p)}" alt=""><span><b>${E(p.address)}</b><small>${E(strategyName(p.strategy))} · ${compact(p.assumptions.price)}</small></span></button>`).join('')}</div>` : ''}
    ${/Buyer|Investor|Cash buyer/.test(c.type) ? `<button class="button full-w" data-action="contact-matches" data-id="${c.id}">${ico('search')}Find matching properties</button>` : ''}
  </aside></div>`;
}

function activePlans(cid) {
  const mine = state.tasks.filter(t => t.contact === cid && t.plan);
  const ids = [...new Set(mine.map(t => t.plan))];
  return ids.map(pid => { const ts = mine.filter(t => t.plan === pid), done = ts.filter(t => t.done).length, next = ts.filter(t => !t.done).sort((a, b) => a.due.localeCompare(b.due))[0];
    const name = state.templates.plans.find(p => p.id === pid)?.name || 'Follow-up plan';
    return `<div class="plan-live"><div class="plan-live-top"><b>${E(name)}</b><span class="micro muted">${done}/${ts.length} done</span></div><div class="progress"><span style="width:${done / ts.length * 100}%"></span></div>
    <div class="plan-live-foot"><small>${next ? `Next: ${E(next.title)} · ${fmtDate(next.due)}` : 'Complete'}</small>${next ? `<button class="text-button small-link" data-action="stop-plan" data-id="${cid}|${E(pid)}">Stop</button>` : ''}</div></div>`; }).join('');
}

export function logComm(form) {
  const d = Object.fromEntries(new FormData(form));
  const c = findContact(form.dataset.contact);
  if (!c || !d.summary.trim()) return;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : today();
  const at = date === today() ? new Date().toISOString() : `${date}T12:00:00`;
  state.comms.unshift({ id: uid('m'), contact: c.id, deal: form.dataset.deal || '', property: '', kind: d.kind, summary: d.summary.trim(), at, created: new Date().toISOString(), updated: new Date().toISOString(), owner: '', team: '' });
  if (d.kind !== 'Note' && (!c.lastContact || date > c.lastContact)) c.lastContact = date;
  if (c.stage === 'New lead' && d.kind !== 'Note') c.stage = 'Contacted';
  touch(c); log(`${d.kind} logged with ${c.name}`); persist();
}

export function startPlan(cid, planId) {
  const c = findContact(cid), plan = state.templates.plans.find(p => p.id === planId);
  if (!c || !plan) return 0;
  const base = new Date(`${today()}T12:00:00`);
  for (const [day, kind, title] of plan.steps) {
    const due = new Date(base.getTime() + day * 864e5).toISOString().slice(0, 10);
    state.tasks.push({ id: uid('t'), property: '', deal: '', contact: c.id, title: `${kind}: ${title}`, detail: `${plan.name} · ${c.name}`, due, done: false, kind, plan: plan.id, repeat: '', created: new Date().toISOString(), updated: new Date().toISOString(), owner: '', team: '' });
  }
  touch(c); log(`Started "${plan.name}" for ${c.name}`); persist();
  return plan.steps.length;
}

/** Completing a call/text/email task logs it on the client's timeline automatically. */
export function onTaskDone(t) {
  if (!t.done || !t.contact || !t.kind || t.kind === 'Note') return;
  const c = findContact(t.contact);
  if (!c) return;
  state.comms.unshift({ id: uid('m'), contact: c.id, deal: t.deal || '', property: t.property || '', kind: t.kind, summary: t.title.replace(/^(Call|Text|Email|Meeting): /, ''), at: new Date().toISOString(), created: new Date().toISOString(), updated: new Date().toISOString(), owner: '', team: '' });
  c.lastContact = today();
  touch(c);
}
