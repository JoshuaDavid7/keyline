// Cash buyers: match a wholesale (or flip) property against each buyer's buy box, email the deal, and track who it was sent to.
import { state, uid, touch, persist, log } from './store.mjs';
import { E, ico, money, compact, fmtDate } from './ui.mjs';
import { analyze, wholesale, flip, withDefaults } from './finance.mjs';

export const isCashBuyer = c => c.type === 'Cash buyer' || ((/Investor/.test(c.type)) && (c.buyMax > 0 || c.buyStrategies.length > 0));
const tokens = s => String(s || '').toLowerCase().split(/[,;/|]+/).map(t => t.trim()).filter(Boolean);

/** Score every cash buyer against the property at the price they would pay you (contract + assignment fee). */
export function cashBuyerMatches(p, draft) {
  const a = withDefaults(draft || p.assumptions), w = wholesale(a);
  const price = p.strategy === 'Wholesale' || !draft ? w.buyerPrice : a.price;
  const where = `${p.city} ${p.zip} ${p.neighborhood}`.toLowerCase();
  return state.contacts.filter(isCashBuyer).map(c => {
    const areas = tokens(c.buyAreas.length ? c.buyAreas : c.market);
    const fitsPrice = c.buyMax ? price <= c.buyMax : null;
    const fitsArea = areas.length ? areas.some(t => where.includes(t)) : null;
    const strategies = c.buyStrategies.length ? c.buyStrategies : [c.strategy];
    const flipProfit = flip({ ...a, price, flipLoanPct: 0, flipRehabFinanced: 0 }).profit;
    const rental = analyze({ ...a, price });
    const returns = strategies.includes('Flip') ? { label: 'Their flip profit', value: money(flipProfit), ok: flipProfit >= a.arv * 0.1 }
      : { label: 'Their cash flow', value: `${money(rental.monthly)}/mo`, ok: rental.monthly > 0 };
    const shownAreas = String(c.buyAreas || c.market || '').split(/[,;/|]+/).map(t => t.trim()).filter(Boolean);
    const checks = [['Price', fitsPrice, c.buyMax ? `up to ${compact(c.buyMax)}` : 'no max set'], ['Area', fitsArea, shownAreas.length ? shownAreas.slice(0, 3).join(', ') : 'any area'], [returns.label, returns.ok, returns.value]];
    const score = checks.reduce((n, [, ok]) => n + (ok === true ? 1 : ok === null ? 0.5 : 0), 0);
    const sent = state.comms.find(m => m.contact === c.id && m.property === p.id && /^Sent deal/.test(m.summary));
    return { c, checks, score, fits: fitsPrice !== false && fitsArea !== false, sent, price };
  }).sort((x, y) => y.score - x.score || x.c.name.localeCompare(y.c.name));
}

/** Plain-text deal sheet for an email to buyers. */
export function dealSheet(p, draft) {
  const a = withDefaults(draft || p.assumptions), w = wholesale(a);
  return [`${p.address}, ${p.city}`, `${p.beds} bd · ${p.baths} ba · ${p.sqft} sqft${p.year ? ' · built ' + p.year : ''}`, '',
    `Price: ${money(w.buyerPrice)}`, `After-repair value (ARV): ${money(a.arv)}`, `Estimated repairs: ${money(a.rehab)}`,
    `Price is ${a.arv ? Math.round(w.buyerPrice / a.arv * 100) : '—'}% of ARV`, '', 'Figures are estimates; verify before you buy. Reply to schedule a walkthrough.'].join('\n');
}

export function buyersCard(p, draft) {
  const list = cashBuyerMatches(p, draft);
  const fits = list.filter(x => x.fits);
  const sentCount = list.filter(x => x.sent).length;
  const subject = encodeURIComponent(`Off-market: ${p.address}, ${p.city.split(',')[0]}`);
  const body = encodeURIComponent(dealSheet(p, draft));
  const bcc = fits.map(x => x.c.email).filter(Boolean).join(',');
  if (!list.length) return `<div class="card buyers-card"><div class="section-heading"><h2>Cash buyers</h2></div><p class="small muted">Add your cash buyers as clients with type <b>Cash buyer</b> and their buy box (max price, areas, strategies). Keyline then lists who fits each deal.</p><button class="button" data-action="new-contact">${ico('plus')}Add a cash buyer</button></div>`;
  return `<div class="card buyers-card"><div class="section-heading"><div><h2>Cash buyers for this deal</h2><p class="micro muted">${fits.length} of ${list.length} fit at ${money(list[0].price)}${sentCount ? ` · sent to ${sentCount}` : ''}</p></div>${bcc ? `<a class="button small" href="mailto:?bcc=${encodeURIComponent(bcc)}&subject=${subject}&body=${body}">${ico('mail')}Email ${fits.length} ${fits.length === 1 ? 'buyer' : 'buyers'}</a>` : ''}</div>
  <div class="buyer-list">${list.map(x => `<div class="buyer-row ${x.fits ? '' : 'nofit'}"><button class="buyer-who" data-action="open-client" data-id="${x.c.id}"><span class="avatar sm">${E(x.c.name.split(/\s+/).map(w => w[0]).slice(0, 2).join(''))}</span><span><b>${E(x.c.name)}</b><small>${x.c.buyStrategies.length ? E(x.c.buyStrategies.join(', ')) : E(x.c.type)}${x.sent ? ` · sent ${fmtDate(x.sent.at.slice(0, 10))}` : ''}</small></span></button>
  <div class="buyer-checks">${x.checks.map(([label, ok, text]) => `<span class="tag ${ok === true ? 'green' : ok === false ? 'amber' : ''}" title="${E(label)}">${ok === true ? ico('check') : ''}${E(label === 'Price' || label === 'Area' ? text : `${label}: ${text}`)}</span>`).join('')}</div>
  <div class="buyer-acts">${x.c.email ? `<a class="icon-button" href="mailto:${E(x.c.email)}?subject=${subject}&body=${body}" aria-label="Email ${E(x.c.name)}">${ico('mail')}</a>` : ''}${x.c.phone ? `<a class="icon-button" href="sms:${E(String(x.c.phone).replace(/[^\d+]/g, ''))}" aria-label="Text ${E(x.c.name)}">${ico('chat')}</a>` : ''}<button class="button small" data-action="buyer-sent" data-id="${x.c.id}" ${x.sent ? 'disabled' : ''}>${x.sent ? 'Sent' : 'Mark sent'}</button></div></div>`).join('')}</div>
  <p class="micro muted" style="margin-top:10px">Price to buyers = your contract price + assignment fee. Buy boxes come from each client's profile.</p></div>`;
}

export function markSent(p, cid, price) {
  state.comms.unshift({ id: uid('m'), contact: cid, deal: '', property: p.id, kind: 'Email', summary: `Sent deal: ${p.address} at ${money(price)}`, at: new Date().toISOString(), created: new Date().toISOString(), updated: new Date().toISOString(), owner: '', team: '' });
  const c = state.contacts.find(x => x.id === cid);
  if (c) { c.lastContact = new Date().toISOString().slice(0, 10); touch(c); }
  log(`Sent ${p.address} to ${c?.name || 'buyer'}`); persist();
}
