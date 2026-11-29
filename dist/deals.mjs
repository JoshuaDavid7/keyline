// Transaction page: stage, key dates (auto-filled from the contract date), listing details, showings and open houses,
// open-house sign-in (kiosk), seller showing report, checklist, commission and activity.
import { state, ui, persist, log, uid, touch, findContact, findDeal, findShowing, DEAL_STAGES, KEY_DATES, CONTACT_TYPES, COMM_KINDS } from './store.mjs';
import { E, ico, money, compact, initials, fmtDate, today, modal } from './ui.mjs';
import { dealPrice, dealMoney, math, nextKeyDate } from './agent.mjs';
import { KIND_ICON } from './clients.mjs';
import { fmtTime } from './calendar.mjs';
import { brandHeader } from './prefs.mjs';

const daysFrom = iso => (iso ? Math.round((new Date(`${iso}T12:00:00`) - new Date(`${today()}T12:00:00`)) / 864e5) : null);
const rel = n => (n == null ? '' : n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 0 ? `in ${n}d` : `${-n}d ago`);
const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const sideTag = s => `<span class="pill side-${s.toLowerCase()}">${E(s === 'Dual' ? 'Dual agency' : s + ' side')}</span>`;
const stagePill = s => `<span class="pill stage-${s.toLowerCase().replace(/[^a-z]+/g, '-')}">${E(s)}</span>`;
const row = (k, v, total = false) => `<div class="ledger-row ${total ? 'total' : ''}"><span>${k}</span><b>${v}</b></div>`;
const isListing = d => d.side !== 'Buyer';
export const PRICE_OPINIONS = ['Too high', 'About right', 'Good value'];
export const BUYING = ['0–3 months', '3–6 months', '6–12 months', 'Just looking'];

// ---------- Deadlines from templates ----------
/** Deadlines computed from the contract date using the Settings → Templates offsets. Only blank dates are filled unless overwrite. */
export function deadlinesFrom(contract, current = {}, overwrite = false) {
  const out = { ...current };
  if (!contract) return out;
  for (const [k, n] of Object.entries(state.templates.deadlines)) if (overwrite || !out[k]) out[k] = addDays(contract, n);
  return out;
}
export const checklistFor = side => (side === 'Dual' ? [...new Set([...state.templates.checklists.Seller, ...state.templates.checklists.Buyer])] : state.templates.checklists[side] || state.templates.checklists.Buyer);

// ---------- Listing facts ----------
export function listingStats(d) {
  const shows = state.showings.filter(s => s.deal === d.id && s.status !== 'Cancelled');
  const done = shows.filter(s => s.status === 'Done');
  const rated = done.filter(s => s.interest);
  const visitors = done.reduce((n, s) => n + s.visitors.length, 0);
  const end = d.dates.contract || (d.stage === 'Closed' ? d.dates.closing : '') || today();
  const dom = d.dates.listed ? Math.max(0, -daysFrom(d.dates.listed) + daysFrom(end)) : null;
  const hist = d.listing.priceHistory;
  const original = hist[0]?.price || d.listPrice;
  const opinions = Object.fromEntries(PRICE_OPINIONS.map(o => [o, done.filter(s => s.priceOpinion === o).length]));
  return { shows, done, upcoming: shows.filter(s => s.status === 'Scheduled' && s.date >= today()), showings: done.filter(s => s.kind === 'Showing').length, openHouses: done.filter(s => s.kind === 'Open house').length, visitors,
    interest: rated.length ? rated.reduce((n, s) => n + s.interest, 0) / rated.length : null, dom, original, current: d.listPrice, cuts: Math.max(0, hist.length - 1), opinions,
    marketingDone: d.listing.marketing.filter(m => m.done).length };
}

// ---------- Page ----------
export function dealPage(id) {
  const d = findDeal(id);
  if (!d) return `<div class="empty"><h3>Transaction not found</h3><button class="button" data-action="nav" data-view="transactions">Back to transactions</button></div>`;
  const c = findContact(d.client), m = dealMoney(d), next = nextKeyDate(d), L = listingStats(d);
  const done = d.checklist.filter(x => x.done).length;
  const tasks = state.tasks.filter(t => t.deal === d.id && !t.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const comms = state.comms.filter(x => x.deal === d.id).sort((a, b) => b.at.localeCompare(a.at));
  const stageIdx = DEAL_STAGES.indexOf(d.stage);
  const missingDeadlines = d.dates.contract && Object.keys(state.templates.deadlines).some(k => !d.dates[k]);
  const facts = [
    [d.price ? 'Contract price' : 'List price', money(dealPrice(d))],
    ['GCI', money(m.gross - m.referral)],
    ['Net to you', money(m.net)],
    isListing(d) && L.dom != null ? ['Days on market', String(L.dom)] : ['Next date', next ? `${E(next.label.replace(' deadline', ''))} · ${rel(next.days)}` : '—'],
  ];
  return `<button class="back-link" data-action="nav" data-view="transactions">${ico('arrow')}Transactions</button>
  <div class="client-head card deal-head"><span class="avatar xl deal-avatar ${d.side.toLowerCase()}">${ico(isListing(d) ? 'building' : 'key')}</span><div class="client-id"><h1>${E(d.name)}</h1><div class="client-sub">${sideTag(d.side)}${stagePill(d.stage)}<span>${E(d.address)}</span></div></div>
  <div class="client-actions"><button class="button" data-action="new-task-deal" data-id="${d.id}">${ico('plus')}<span>Next action</span></button><button class="button" data-action="new-showing" data-id="${d.id}">${ico('calendar')}<span>Showing</span></button>${isListing(d) ? `<button class="button" data-action="seller-report" data-id="${d.id}">${ico('doc')}<span>Report</span></button>` : ''}<button class="button" data-action="edit-deal" data-id="${d.id}">${ico('edit')}<span>Edit</span></button></div></div>
  <div class="deal-facts">${facts.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
  <div class="stage-track" role="group" aria-label="Transaction stage">${DEAL_STAGES.filter(s => s !== 'Lost').map((s, i) => `<button class="${i < stageIdx && d.stage !== 'Lost' ? 'past' : ''} ${s === d.stage ? 'on' : ''}" data-action="deal-set-stage" data-id="${d.id}" data-value="${s}" ${s === d.stage ? 'aria-current="step"' : ''}><i>${i < stageIdx && d.stage !== 'Lost' ? ico('check') : i + 1}</i><span>${s}</span></button>`).join('')}
  <button class="lost ${d.stage === 'Lost' ? 'on' : ''}" data-action="deal-set-stage" data-id="${d.id}" data-value="${d.stage === 'Lost' ? 'Prospect' : 'Lost'}">${d.stage === 'Lost' ? 'Reopen' : 'Mark lost'}</button></div>
  <div class="client-layout"><section class="client-main">
    <div class="card"><div class="section-heading"><h2>Key dates</h2>${missingDeadlines ? `<button class="button small" data-action="fill-deadlines" data-id="${d.id}">${ico('spark')}Fill from contract date</button>` : `<button class="icon-button" data-action="edit-deal" data-id="${d.id}" aria-label="Edit dates">${ico('edit')}</button>`}</div>
    <ol class="timeline">${KEY_DATES.map(([k, label]) => { const n = daysFrom(d.dates[k]); const st = !d.dates[k] ? 'unset' : n < 0 ? 'past' : n <= 3 ? 'soon' : 'future';
      return `<li class="${st}"><span class="dot"></span><div><b>${label}</b><small>${d.dates[k] ? `${fmtDate(d.dates[k])} · ${rel(n)}` : 'Not set'}</small></div></li>`; }).join('')}</ol>
    ${!d.dates.contract && d.stage !== 'Closed' ? '<p class="micro muted">Add the contract date and Keyline fills the inspection, appraisal, financing and closing deadlines from your templates.</p>' : ''}</div>
    ${isListing(d) ? cmaCard(d) + listingCard(d, L) : ''}
    ${showingsCard(d, L)}
    <div class="card"><div class="section-heading"><h2>Activity</h2><span class="micro muted">${comms.length} logged</span></div>
    ${c ? `<form class="log-form inline" id="comm-form" data-contact="${c.id}" data-deal="${d.id}"><div class="log-kinds" role="radiogroup" aria-label="Activity type">${COMM_KINDS.map((k, i) => `<label class="log-kind"><input type="radio" name="kind" value="${k}" ${i === 0 ? 'checked' : ''}><span>${ico(KIND_ICON[k])}${k}</span></label>`).join('')}</div>
    <textarea class="field" name="summary" rows="2" maxlength="2000" placeholder="Log a call, text, email or note with ${E(c.name)}" required></textarea><div class="log-foot"><input class="field" type="date" name="date" value="${today()}" max="${today()}" aria-label="Date"><button class="button primary" type="submit">${ico('plus')}Log</button></div></form>` : '<p class="micro muted">Link a client to log calls, texts and emails here.</p>'}
    ${comms.length ? `<ol class="tl">${comms.slice(0, 12).map(x => `<li class="tl-item comm"><span class="tl-icon">${ico(KIND_ICON[x.kind] || 'edit')}</span><div><div class="tl-top"><b>${E(x.kind)}</b><small>${fmtDate(x.at.slice(0, 10))}</small></div><p>${E(x.summary)}</p></div></li>`).join('')}</ol>` : ''}</div>
  </section>
  <aside class="client-side">
    ${commissionCard(d, m)}
    <div class="card"><div class="section-heading"><h2>Checklist</h2><span class="micro muted">${done}/${d.checklist.length}</span></div><div class="progress"><span style="width:${d.checklist.length ? done / d.checklist.length * 100 : 0}%"></span></div>
    <ul class="checklist">${d.checklist.map(x => `<li><label><input type="checkbox" data-deal-check="${d.id}" data-item="${x.id}" ${x.done ? 'checked' : ''}> <span>${E(x.label)}</span></label></li>`).join('')}</ul></div>
    ${c ? `<div class="card"><div class="section-heading"><h2>Client</h2></div><button class="client-chip" data-action="open-client" data-id="${c.id}"><span class="avatar sm">${E(initials(c.name))}</span><span><b>${E(c.name)}</b><small>${E(c.phone || c.email || c.type)}</small></span></button></div>` : ''}
    <div class="card"><div class="section-heading"><h2>Next actions</h2><button class="icon-button" data-action="new-task-deal" data-id="${d.id}" aria-label="Add next action">${ico('plus')}</button></div>${tasks.length ? `<div class="mini-tasks">${tasks.map(t => `<label class="mini-task"><input type="checkbox" data-action="task" data-id="${t.id}"><span><b>${E(t.title)}</b><small class="${t.due && t.due < today() ? 'neg-text' : ''}">${t.due ? fmtDate(t.due) + ' · ' + rel(daysFrom(t.due)) : 'No date'}</small></span></label>`).join('')}</div>` : '<p class="empty-cell">Nothing scheduled.</p>'}</div>
    ${d.note ? `<div class="card"><div class="section-heading"><h2>Notes</h2></div><p class="small pre">${E(d.note)}</p></div>` : ''}
    <button class="button danger-text full-w" data-action="delete-deal" data-id="${d.id}">${ico('trash')}Delete transaction</button>
  </aside></div>`;
}

function cmaCard(d) {
  const c = d.cma;
  if (!c) return `<div class="card cta-card"><div><h2>Price it with a market analysis</h2><p class="micro muted">Pick comparable sales, set a recommended price and turn it into a branded listing presentation with the seller's estimated net.</p></div><button class="button primary" data-action="cma" data-id="${d.id}">${ico('chart')}Start market analysis</button></div>`;
  const used = c.comps.filter(x => x.use).length;
  return `<div class="card"><div class="section-heading"><h2>Market analysis</h2><span class="micro muted">${fmtDate(c.at.slice(0, 10))}${c.source === 'demo' ? ' · demo comps' : ''}</span></div>
  <div class="listing-facts"><div><span>Recommended price</span><b>${money(c.price)}</b></div><div><span>Value range</span><b>${c.low ? `${compact(c.low)} – ${compact(c.high)}` : '—'}</b></div><div><span>Comparable sales</span><b>${used}${c.ppsf ? ` · ${money(c.ppsf)}/sqft` : ''}</b></div></div>
  <div class="button-row" style="margin-top:14px"><button class="button" data-action="cma" data-id="${d.id}">${ico('edit')}Edit analysis</button><button class="button primary" data-action="present" data-id="${d.id}">${ico('print')}Listing presentation</button></div></div>`;
}

function commissionCard(d, m) {
  const cm = state.settings.commission, gciV = m.gross - m.referral;
  const brokerLabel = m.capped ? `Brokerage share (capped, ${100 - cm.capSplitPct}%)` : m.crossesCap ? 'Brokerage share (hits your cap)' : `Brokerage share (${100 - d.splitPct}%)`;
  const simple = !m.capped && !m.crossesCap;
  return `<div class="card"><div class="section-heading"><h2>Commission</h2>${d.stage !== 'Closed' ? '<span class="micro muted">Projected</span>' : ''}</div><div class="ledger">${row('Price', money(dealPrice(d)))}${row(`Gross commission (${d.ratePct}%)`, money(m.gross))}${d.referralPct ? row(`Referral fee (${d.referralPct}%)`, money(-m.referral)) : ''}${row('GCI', money(gciV), true)}${row(brokerLabel, money(-m.brokerage || 0))}${m.team ? row(`Team split (${cm.teamPct}%)`, money(-m.team)) : ''}${d.fee ? row('Transaction fee', money(-d.fee)) : ''}${row('Net to you', money(m.net), true)}</div>
  ${simple ? math(`${money(dealPrice(d))} × ${d.ratePct}%${d.referralPct ? ` × (1 − ${d.referralPct}%)` : ''} × ${d.splitPct}%${m.team ? ` × (1 − ${cm.teamPct}%)` : ''}${d.fee ? ` − ${money(d.fee)}` : ''} = ${money(m.net)}`)
    : `<p class="micro muted" style="margin-top:8px">${m.capped ? `Your ${money(cm.cap)} cap was already reached this cap year, so you keep ${cm.capSplitPct}% of GCI.` : `${money(Math.max(0, cm.cap - m.capBefore))} of brokerage share was left before your ${money(cm.cap)} cap; the rest of this deal is paid at your ${cm.capSplitPct}% post-cap split.`}</p>`}</div>`;
}

function listingCard(d, L) {
  const hist = d.listing.priceHistory;
  const mk = d.listing.marketing;
  return `<div class="card"><div class="section-heading"><h2>Listing</h2><button class="button small" data-action="price-change" data-id="${d.id}">${ico('edit')}Change price</button></div>
  <div class="listing-facts">
    <div><span>MLS number</span><b>${E(d.listing.mls) || '<i class="faint">Not set</i>'}</b></div>
    <div><span>Listed</span><b>${d.dates.listed ? fmtDate(d.dates.listed) : '<i class="faint">Not set</i>'}</b></div>
    <div><span>Days on market</span><b>${L.dom ?? '—'}</b></div>
    <div><span>Original price</span><b>${money(L.original)}</b></div>
    <div><span>Current price</span><b>${money(L.current)}${L.original && L.current && L.current !== L.original ? ` <small class="${L.current < L.original ? 'neg-text' : 'pos-text'}">${L.current < L.original ? '−' : '+'}${(Math.abs(L.current - L.original) / L.original * 100).toFixed(1)}%</small>` : ''}</b></div>
    <div><span>Showings · open houses</span><b>${L.showings} · ${L.openHouses}</b></div>
  </div>
  ${hist.length > 1 ? `<h3 class="sub-head">Price history</h3><ol class="price-hist">${[...hist].reverse().map((h, i, a) => { const prev = a[i + 1]; return `<li><span>${fmtDate(h.date)}</span><b>${money(h.price)}</b><small>${prev ? `${h.price < prev.price ? 'Reduced' : 'Raised'} ${money(Math.abs(h.price - prev.price))}` : 'Listed'}</small></li>`; }).join('')}</ol>` : ''}
  <h3 class="sub-head">Marketing <span class="muted">${L.marketingDone}/${mk.length}</span></h3>
  <div class="mk-grid">${mk.map((x, i) => `<label class="mk-item ${x.done ? 'done' : ''}"><input type="checkbox" data-marketing="${d.id}" data-index="${i}" ${x.done ? 'checked' : ''}><span>${E(x.label)}</span></label>`).join('')}</div></div>`;
}

const stars = n => `<span class="stars" aria-label="Interest ${n} of 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;

function showingsCard(d, L) {
  const list = [...L.shows].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const title = isListing(d) ? 'Showings & open houses' : 'Tours';
  return `<div class="card"><div class="section-heading"><h2>${title}</h2><div class="button-row">${isListing(d) ? `<button class="button small" data-action="new-showing" data-id="${d.id}" data-kind="Open house">${ico('people')}Open house</button>` : ''}<button class="button small" data-action="new-showing" data-id="${d.id}">${ico('plus')}${isListing(d) ? 'Showing' : 'Tour'}</button></div></div>
  ${isListing(d) && L.done.length ? `<div class="show-sum"><div><b>${L.done.length}</b><span>completed</span></div><div><b>${L.visitors}</b><span>open-house visitors</span></div><div><b>${L.interest ? L.interest.toFixed(1) : '—'}</b><span>avg interest / 5</span></div><div><b>${L.opinions['Too high']}</b><span>said price is high</span></div></div>` : ''}
  ${list.length ? `<div class="show-list">${list.map(s => showRow(s)).join('')}</div>` : `<p class="empty-cell">${isListing(d) ? 'No showings yet. Log each showing and its feedback to build the seller report.' : 'No tours yet.'}</p>`}</div>`;
}

export function showRow(s, withAddress = false) {
  const past = s.status === 'Done';
  const buyer = findContact(s.contact);
  return `<button class="show-row ${past ? 'done' : ''}" data-action="open-showing" data-id="${s.id}"><span class="show-date"><b>${new Date(`${s.date}T12:00:00`).getDate() || '—'}</b><small>${s.date ? new Date(`${s.date}T12:00:00`).toLocaleDateString('en-US', { month: 'short' }) : ''}</small></span>
  <span class="show-main"><b>${E(s.kind)}${s.time ? ` · ${fmtTime(s.time)}` : ''}${s.kind === 'Open house' && s.visitors.length ? ` · ${s.visitors.length} visitors` : ''}</b><small>${withAddress ? E(s.address) : s.feedback ? E(s.feedback) : buyer && s.kind === 'Showing' && buyer.id !== findDeal(s.deal)?.client ? E(buyer.name) : past ? 'No feedback yet' : s.status === 'Cancelled' ? 'Cancelled' : s.end ? `Until ${fmtTime(s.end)}` : 'Upcoming'}</small></span>
  ${past && s.interest ? stars(s.interest) : `<span class="pill ${s.status === 'Scheduled' ? 'stage-contacted' : ''}">${E(s.status)}</span>`}</button>`;
}

// ---------- Showing form ----------
export function showingForm(sid, preset = {}) {
  const d0 = findDeal(preset.deal);
  const s = findShowing(sid) || { kind: preset.kind || 'Showing', deal: preset.deal || '', contact: d0 && d0.side === 'Buyer' ? d0.client : '', address: d0 && !/^Searching/.test(d0.address) ? d0.address : '', date: preset.date || today(), time: preset.kind === 'Open house' ? '13:00' : '', end: preset.kind === 'Open house' ? '16:00' : '', status: 'Scheduled', interest: 0, priceOpinion: '', feedback: '', visitors: [] };
  const o = (v, cur, l = v) => `<option value="${E(v)}" ${v === cur ? 'selected' : ''}>${E(l)}</option>`;
  const vis = s.visitors || [];
  modal(sid ? `${s.kind} · ${fmtDate(s.date)}` : preset.kind === 'Open house' ? 'Schedule an open house' : 'Schedule a showing', `
  ${sid && s.kind === 'Open house' ? `<div class="oh-bar"><div><b>${vis.length} ${vis.length === 1 ? 'visitor' : 'visitors'} signed in</b><small>Hand your phone or tablet to visitors at the door.</small></div><button type="button" class="button primary" data-action="start-signin" data-id="${sid}">${ico('people')}Start sign-in</button></div>
  ${vis.length ? `<div class="visitor-list">${vis.map(v => `<div class="visitor"><span class="avatar sm">${E(initials(v.name))}</span><span><b>${E(v.name)}</b><small>${E([v.email, v.phone].filter(Boolean).join(' · ') || 'No contact info')}${v.buying ? ' · ' + E(v.buying) : ''}${v.hasAgent ? ' · Has an agent' : ''}</small></span>${v.contact && findContact(v.contact) ? `<button type="button" class="text-button" data-action="open-client" data-id="${v.contact}">Client</button>` : `<button type="button" class="button small" data-action="visitor-lead" data-id="${sid}" data-visitor="${v.id}">${ico('plus')}Add lead</button>`}</div>`).join('')}</div>
  ${vis.some(v => !v.contact) ? `<button type="button" class="button full-w" data-action="visitors-leads" data-id="${sid}" style="margin-bottom:14px">${ico('people')}Add all new visitors as leads</button>` : ''}` : ''}` : ''}
  <form id="showing-form" data-id="${sid || ''}"><div class="dialog-form">
  <div class="full segctl" role="radiogroup" aria-label="Type">${['Showing', 'Open house'].map(k => `<label><input type="radio" name="kind" value="${k}" ${s.kind === k ? 'checked' : ''}><span>${k}</span></label>`).join('')}</div>
  <label>Transaction<select class="select" name="deal" id="showing-deal"><option value="">None</option>${state.deals.filter(x => x.stage !== 'Lost' && (x.stage !== 'Closed' || x.id === s.deal)).map(x => o(x.id, s.deal, x.name)).join('')}</select></label>
  <label>Buyer / visitor<select class="select" name="contact"><option value="">Not linked</option>${state.contacts.map(x => o(x.id, s.contact, x.name)).join('')}</select></label>
  <label class="full">Address<input class="field" name="address" maxlength="160" value="${E(s.address)}" required placeholder="Property address"></label>
  <label>Date<input class="field" type="date" name="date" value="${E(s.date)}" required></label>
  <label>Status<select class="select" name="status">${['Scheduled', 'Done', 'Cancelled'].map(x => o(x, s.status)).join('')}</select></label>
  <label>Starts<input class="field" type="time" name="time" value="${E(s.time)}"></label>
  <label>Ends<input class="field" type="time" name="end" value="${E(s.end)}"></label>
  ${sid ? `<fieldset class="full feedback-set"><legend>Feedback</legend>
  <div class="full rate" role="radiogroup" aria-label="Buyer interest"><span>Interest</span>${[1, 2, 3, 4, 5].map(i => `<label><input type="radio" name="interest" value="${i}" ${s.interest === i ? 'checked' : ''}><i aria-hidden="true"></i><span class="sr-only">${i} of 5</span></label>`).join('')}<label class="rate-clear"><input type="radio" name="interest" value="0" ${!s.interest ? 'checked' : ''}><span>None</span></label></div>
  <label class="full">Opinion of price<select class="select" name="priceOpinion"><option value="">Not given</option>${PRICE_OPINIONS.map(x => o(x, s.priceOpinion)).join('')}</select></label>
  <label class="full">Comments<textarea class="field" name="feedback" rows="3" maxlength="2000" placeholder="What did the buyer or their agent say?">${E(s.feedback)}</textarea></label></fieldset>` : ''}
  </div><div class="dialog-actions">${sid ? `<button type="button" class="button danger-text" data-action="delete-showing" data-id="${sid}">${ico('trash')}Delete</button>` : ''}<span style="flex:1"></span><button type="button" class="button" data-action="close">Cancel</button><button type="submit" class="button primary">${sid ? 'Save' : 'Schedule'}</button></div></form>`);
}

export function saveShowing(form) {
  const f = Object.fromEntries(new FormData(form));
  const prev = findShowing(form.dataset.id);
  const s = { ...(prev || { id: uid('s'), visitors: [], created: new Date().toISOString(), owner: '', team: '' }), kind: f.kind === 'Open house' ? 'Open house' : 'Showing', deal: f.deal, contact: f.contact, address: f.address.trim(),
    property: findDeal(f.deal)?.property || prev?.property || '', date: f.date, time: f.time, end: f.end, status: f.status, interest: +f.interest || 0, priceOpinion: f.priceOpinion || '', feedback: (f.feedback || '').trim(), updated: new Date().toISOString() };
  if (prev) Object.assign(prev, s); else { state.showings.push(s); log(`${s.kind} scheduled: ${s.address}`); }
  return prev ? 'Saved.' : `${s.kind} scheduled for ${fmtDate(s.date)}.`;
}

// ---------- Open-house sign-in (kiosk) ----------
export function startSignin(sid) {
  const s = findShowing(sid);
  if (!s) return;
  document.getElementById('kiosk')?.remove();
  const b = state.settings.branding;
  const k = document.createElement('div');
  k.id = 'kiosk';
  k.setAttribute('role', 'dialog');
  k.setAttribute('aria-label', 'Open house sign-in');
  k.innerHTML = `<div class="kiosk-inner"><div class="kiosk-top">${b.name || b.brokerage || b.logoData ? brandHeader() : '<span class="kiosk-brand">Welcome</span>'}<button class="kiosk-exit" data-action="exit-signin" aria-label="Exit sign-in">${ico('close')}</button></div>
  <h1>Welcome to the open house</h1><p class="kiosk-addr">${E(s.address)}</p>
  <form id="signin-form" data-id="${sid}" autocomplete="off"><label>Full name<input class="field" name="name" required maxlength="100" autocomplete="off"></label>
  <label>Email<input class="field" type="email" name="email" maxlength="200" inputmode="email" autocomplete="off"></label>
  <label>Phone<input class="field" type="tel" name="phone" maxlength="40" inputmode="tel" autocomplete="off"></label>
  <div class="kiosk-q"><span>Are you working with an agent?</span><div class="segctl">${['No', 'Yes'].map((v, i) => `<label><input type="radio" name="hasAgent" value="${v}" ${i === 0 ? 'checked' : ''}><span>${v}</span></label>`).join('')}</div></div>
  <div class="kiosk-q"><span>When are you planning to buy?</span><div class="segctl wrap">${BUYING.map((v, i) => `<label><input type="radio" name="buying" value="${v}" ${i === 3 ? 'checked' : ''}><span>${v}</span></label>`).join('')}</div></div>
  <p class="kiosk-consent">By signing in you agree that ${E(b.name || 'the listing agent')} may contact you about this home and similar homes. Your details are not shown to other visitors.</p>
  <button class="button primary kiosk-submit" type="submit">Sign in</button></form>
  <div class="kiosk-thanks" hidden><span>${ico('check')}</span><h2></h2><p>Enjoy the tour.</p></div></div>`;
  document.body.append(k);
  document.body.classList.add('kiosk-on');
  k.querySelector('input[name="name"]').focus({ preventScroll: true });
}

export function signinVisitor(form) {
  const s = findShowing(form.dataset.id);
  const f = Object.fromEntries(new FormData(form));
  if (!s || !f.name.trim()) return;
  s.visitors.push({ id: uid('v'), name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), hasAgent: f.hasAgent === 'Yes', buying: f.buying, contact: '', at: new Date().toISOString() });
  if (s.status === 'Scheduled' && s.date <= today()) s.status = 'Done';
  touch(s); persist();
  const k = document.getElementById('kiosk');
  form.hidden = true;
  const t = k.querySelector('.kiosk-thanks');
  t.querySelector('h2').textContent = `Thanks, ${f.name.trim().split(/\s+/)[0]}!`;
  t.hidden = false;
  setTimeout(() => { form.reset(); form.hidden = false; t.hidden = true; form.querySelector('input[name="name"]').focus({ preventScroll: true }); }, 2600);
}

export function exitSignin() { document.getElementById('kiosk')?.remove(); document.body.classList.remove('kiosk-on'); }

// ---------- Visitors → leads (with duplicate detection) ----------
const norm = v => String(v || '').toLowerCase().replace(/[^a-z0-9@.]/g, '');
const digits = v => String(v || '').replace(/\D/g, '').slice(-10);
/** Find an existing contact that is probably the same person: same email, same phone, or same full name. */
export function findDuplicate({ name, email, phone }) {
  return state.contacts.find(c => (email && norm(c.email) === norm(email)) || (phone && digits(phone).length >= 7 && digits(c.phone) === digits(phone)) || (name && norm(c.name) === norm(name) && name.trim().includes(' '))) || null;
}

export function visitorToLead(sid, vid) {
  const s = findShowing(sid), v = s?.visitors.find(x => x.id === vid);
  if (!v) return { created: false };
  const dup = findDuplicate(v);
  if (dup) { v.contact = dup.id; if (!dup.email && v.email) dup.email = v.email; if (!dup.phone && v.phone) dup.phone = v.phone; touch(dup); return { created: false, contact: dup }; }
  const c = { id: uid('c'), name: v.name, role: 'Buyer', type: 'Buyer', stage: 'New lead', source: 'Open house', email: v.email, phone: v.phone, market: '', budget: 0, preapproved: 0, timeline: v.buying === 'Just looking' ? '' : v.buying, minBeds: 0, strategy: 'Rental', minCoc: 0, lastContact: '',
    note: `Signed in at the ${fmtDate(s.date)} open house at ${s.address}.${v.hasAgent ? ' Said they are working with an agent.' : ''}`, tags: v.hasAgent ? ['Has an agent'] : [], birthday: '', buyMax: 0, buyAreas: '', buyStrategies: [], created: new Date().toISOString(), updated: new Date().toISOString(), owner: '', team: '' };
  state.contacts.push(c);
  v.contact = c.id;
  state.tasks.push({ id: uid('t'), property: '', deal: '', contact: c.id, title: `Call: Thank ${c.name.split(' ')[0]} for visiting ${s.address.split(',')[0]}`, detail: 'Open house follow-up', due: addDays(s.date > today() ? s.date : today(), 1), done: false, kind: 'Call', plan: '', repeat: '', created: new Date().toISOString(), updated: new Date().toISOString(), owner: '', team: '' });
  log(`Open house lead: ${c.name}`);
  return { created: true, contact: c };
}

// ---------- Price change ----------
export function priceChangeForm(id) {
  const d = findDeal(id);
  modal('Change list price', `<form id="price-form" data-id="${id}"><div class="dialog-form">
  <p class="full small muted">Current list price: <b>${money(d.listPrice)}</b>${d.dates.listed ? ` · listed ${fmtDate(d.dates.listed)}` : ''}</p>
  <label>New list price ($)<input class="field" type="number" name="price" min="1" step="any" required value="${d.listPrice || ''}"></label>
  <label>Effective date<input class="field" type="date" name="date" value="${today()}" required></label></div>
  <div class="dialog-actions"><span style="flex:1"></span><button type="button" class="button" data-action="close">Cancel</button><button type="submit" class="button primary">Save price</button></div></form>`);
}
export function savePrice(form) {
  const d = findDeal(form.dataset.id), f = Object.fromEntries(new FormData(form));
  const price = +f.price;
  if (!price) return '';
  if (!d.listing.priceHistory.length && d.listPrice) d.listing.priceHistory.push({ date: d.dates.listed || f.date, price: d.listPrice });
  d.listing.priceHistory.push({ date: f.date, price });
  d.listing.priceHistory.sort((a, b) => a.date.localeCompare(b.date));
  const old = d.listPrice;
  d.listPrice = price;
  touch(d); log(`${d.name}: price ${price < old ? 'reduced' : 'changed'} to ${money(price)}`);
  return `List price set to ${money(price)}.`;
}

// ---------- Seller showing report ----------
export function sellerReport(id) {
  const d = findDeal(id), L = listingStats(d), c = findContact(d.client);
  const fb = L.done.filter(s => s.feedback).sort((a, b) => b.date.localeCompare(a.date));
  const lines = [
    `Showing report · ${d.address}`, `${fmtDate(today())}`, '',
    `Days on market: ${L.dom ?? '—'}`, `List price: ${money(L.current)}${L.cuts ? ` (originally ${money(L.original)})` : ''}`,
    `Showings: ${L.showings} · Open houses: ${L.openHouses} (${L.visitors} visitors)`,
    L.interest ? `Average buyer interest: ${L.interest.toFixed(1)} / 5` : '',
    `Price feedback: ${PRICE_OPINIONS.map(o => `${o.toLowerCase()} ${L.opinions[o]}`).join(', ')}`,
    L.upcoming.length ? `Coming up: ${L.upcoming.map(s => `${s.kind.toLowerCase()} ${fmtDate(s.date)}${s.time ? ' ' + fmtTime(s.time) : ''}`).join('; ')}` : '',
    '', fb.length ? 'Feedback' : '', ...fb.map(s => `• ${fmtDate(s.date)} (${s.kind.toLowerCase()}): ${s.feedback}`),
    '', state.settings.branding.name ? `${state.settings.branding.name}${state.settings.branding.phone ? ' · ' + state.settings.branding.phone : ''}` : '',
  ].filter((l, i, a) => l !== '' || (a[i - 1] !== '' && i > 0));
  const text = lines.join('\n').trim();
  modal('Seller showing report', `<div class="report-preview"><pre>${E(text)}</pre></div>
  <p class="micro muted">Review before sending. Feedback is shared as you entered it.</p>
  <div class="dialog-actions"><span style="flex:1"></span><button class="button" data-action="copy-text" data-text="${E(text)}">${ico('copy')}Copy</button>${c?.email ? `<a class="button primary" href="mailto:${E(c.email)}?subject=${encodeURIComponent('Showing report · ' + d.address.split(',')[0])}&body=${encodeURIComponent(text)}">${ico('mail')}Email ${E(c.name.split(' ')[0])}</a>` : ''}</div>`);
}
