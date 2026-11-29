// Workspace state, persistence (localStorage), schema migration, backup import and undo.
import { makeSeed } from './seed.mjs';
import { withDefaults } from './finance.mjs';

const KEY = 'keyline:v2';
const LEGACY_KEY = 'keyline:v1';
export const STAGES = ['New lead', 'Analyzing', 'Offer', 'Due diligence', 'Closed'];
export const STRATEGIES = ['Rental', 'BRRRR', 'Flip', 'Wholesale'];
export const DEAL_STAGES = ['Prospect', 'Active', 'Under contract', 'Closed', 'Lost'];
export const CLIENT_STAGES = ['New lead', 'Contacted', 'Nurturing', 'Active client', 'Past client'];
export const CONTACT_TYPES = ['Buyer', 'Seller', 'Buyer & seller', 'Investor', 'Cash buyer', 'Agent', 'Agent-investor', 'Lender', 'Contractor', 'Other'];
export const KEY_DATES = [['listed', 'Listed'], ['contract', 'Under contract'], ['inspection', 'Inspection deadline'], ['appraisal', 'Appraisal deadline'], ['financing', 'Financing deadline'], ['closing', 'Closing']];
export const COMM_KINDS = ['Call', 'Text', 'Email', 'Meeting', 'Note'];
export const UNIT_STATUSES = ['Occupied', 'Vacant', 'Notice given', 'Renovating'];
export const LEDGER_FIELDS = [['taxes', 'Taxes'], ['insurance', 'Insurance'], ['repairs', 'Repairs & maintenance'], ['management', 'Management'], ['utilities', 'Utilities'], ['hoa', 'HOA'], ['other', 'Other']];
export const REHAB_CATEGORIES = ['Kitchen', 'Bathrooms', 'Roof', 'HVAC', 'Plumbing', 'Electrical', 'Flooring', 'Paint', 'Windows & doors', 'Exterior & landscaping', 'Foundation & structure', 'Permits & fees', 'Contingency', 'Other'];
export const CHECKLISTS = {
  Buyer: ['Pre-approval letter on file', 'Buyer representation agreement signed', 'Offer submitted', 'Earnest money deposited', 'Inspection completed', 'Appraisal received', 'Loan clear to close', 'Final walkthrough', 'Closing documents signed'],
  Seller: ['Listing agreement signed', 'Market analysis and price set', 'Photos and marketing ready', 'Listed on MLS', 'Offer accepted', 'Inspection response sent', 'Appraisal received', 'Buyer clear to close', 'Closing documents signed'],
};
CHECKLISTS.Dual = [...new Set([...CHECKLISTS.Seller, ...CHECKLISTS.Buyer])];
export const MARKETING_ITEMS = ['Professional photos', 'Floor plan', 'Virtual tour', 'Yard sign', 'MLS listing live', 'Social media post', 'Email blast', 'Open house scheduled'];
const ROLE_TYPES = { Investor: 'Investor', Agent: 'Agent', 'Agent-investor': 'Agent-investor', Lender: 'Lender', Contractor: 'Contractor', Seller: 'Seller', Other: 'Other' };

/** Templates people can edit in Settings: follow-up plans, closing checklists and deadline rules. */
export const DEFAULT_TEMPLATES = {
  plans: [
    { id: 'plan-buyer', name: 'New buyer lead', steps: [[0, 'Call', 'Intro call: budget, timeline, must-haves'], [1, 'Text', 'Send lender introduction'], [3, 'Email', 'Send matching listings'], [7, 'Call', 'Check in and book first showings'], [14, 'Email', 'Market update for their area'], [30, 'Call', 'Monthly check-in']] },
    { id: 'plan-seller', name: 'New seller lead', steps: [[0, 'Call', 'Intro call: goals and timeline'], [2, 'Email', 'Send comparative market analysis'], [5, 'Call', 'Review pricing and listing plan'], [14, 'Email', 'Neighborhood sales update'], [30, 'Call', 'Monthly check-in']] },
    { id: 'plan-openhouse', name: 'Open house visitor', steps: [[0, 'Text', 'Thank-you text'], [1, 'Call', 'Follow-up call: feedback and needs'], [3, 'Email', 'Send similar listings'], [10, 'Call', 'Check in']] },
    { id: 'plan-past', name: 'Past client nurture', steps: [[30, 'Call', 'Settling-in check'], [90, 'Email', 'Home value update'], [180, 'Text', 'Six-month hello'], [365, 'Note', 'Home anniversary card']] },
  ],
  checklists: { Buyer: [...CHECKLISTS.Buyer], Seller: [...CHECKLISTS.Seller] },
  deadlines: { inspection: 10, appraisal: 21, financing: 30, closing: 35 },
};

const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v);
const isMonth = v => /^\d{4}-\d{2}$/.test(v);

/** Normalise any v1–v4 workspace object into the current v4 shape. Throws on invalid input. */
export function migrate(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.properties) || !Array.isArray(raw.contacts)) {
    throw new Error('This file is not a Keyline workspace backup.');
  }
  const now = new Date().toISOString();
  const str = (v, max = 3000) => String(v ?? '').slice(0, max);
  const num = (v, d = 0) => (v !== '' && v != null && Number.isFinite(Number(v)) ? Number(v) : d);
  const opt = v => (v !== '' && v != null && Number.isFinite(Number(v)) ? Number(v) : null);
  const arr = v => (Array.isArray(v) ? v : []);
  // Every record carries timestamps and owner/team slots so cloud sync can be added without reshaping data.
  const meta = r => ({ created: str(r.created, 40) || now, updated: str(r.updated, 40) || str(r.created, 40) || now, owner: str(r.owner, 80), team: str(r.team, 80) });

  const properties = raw.properties.filter(p => p && p.id && p.assumptions).map(p => ({
    id: str(p.id, 80), address: str(p.address, 160) || 'Untitled property', city: str(p.city, 100), zip: str(p.zip, 10) || (str(p.city).match(/\b\d{5}\b/) || [''])[0], neighborhood: str(p.neighborhood, 100),
    type: str(p.type, 40) || 'Single family', beds: num(p.beds), baths: num(p.baths), sqft: num(p.sqft), year: p.year ? num(p.year) : '', lot: num(p.lot),
    strategy: STRATEGIES.includes(p.strategy) ? p.strategy : 'Rental', stage: STAGES.includes(p.stage) ? p.stage : 'New lead',
    saved: !!p.saved, contact: str(p.contact, 80), photo: [1, 2, 3].includes(p.photo) ? p.photo : 1,
    photoData: typeof p.photoData === 'string' && p.photoData.startsWith('data:image/') ? p.photoData : '',
    source: str(p.source, 200), note: str(p.note), custom: !!p.custom, ...meta(p),
    assumptions: withDefaults(Object.fromEntries(Object.entries(p.assumptions).map(([k, v]) => [k, num(v)]))),
    comps: arr(p.comps).map(c => ({ id: str(c.id, 80), address: str(c.address, 160), price: num(c.price), sqft: num(c.sqft), date: str(c.date, 10), beds: opt(c.beds), baths: opt(c.baths), distance: opt(c.distance), source: str(c.source, 20) })),
    lat: opt(p.lat), lng: opt(p.lng),
    actuals: p.actuals ? { acquired: str(p.actuals.acquired, 10), rent: num(p.actuals.rent), expenses: num(p.actuals.expenses), value: num(p.actuals.value) } : null,
    units: arr(p.units).map(u => ({ id: str(u.id, 80), label: str(u.label, 40) || 'Unit', beds: num(u.beds), baths: num(u.baths), sqft: num(u.sqft), rent: num(u.rent), marketRent: num(u.marketRent), status: UNIT_STATUSES.includes(u.status) ? u.status : 'Occupied', leaseEnd: isDate(u.leaseEnd) ? u.leaseEnd : '', tenant: str(u.tenant, 80) })),
    rehabItems: arr(p.rehabItems).map(r => ({ id: str(r.id, 80), category: REHAB_CATEGORIES.includes(r.category) ? r.category : 'Other', item: str(r.item, 120), cost: num(r.cost), done: !!r.done })),
    ledger: arr(p.ledger).filter(l => isMonth(l.month)).map(l => ({ id: str(l.id, 80), month: l.month, rent: num(l.rent), ...Object.fromEntries(LEDGER_FIELDS.map(([k]) => [k, num(l[k])])), note: str(l.note, 300) })),
    data: p.data && typeof p.data === 'object' ? p.data : null,
  }));

  const contacts = raw.contacts.filter(c => c && c.id).map(c => ({
    id: str(c.id, 80), name: str(c.name, 100) || 'Unnamed', role: str(c.role, 40) || 'Investor', email: str(c.email, 200), phone: str(c.phone, 40),
    market: str(c.market, 80), budget: num(c.budget), strategy: STRATEGIES.includes(c.strategy) ? c.strategy : 'Rental', minCoc: num(c.minCoc), note: str(c.note),
    type: CONTACT_TYPES.includes(c.type) ? c.type : ROLE_TYPES[c.role] || 'Investor',
    stage: CLIENT_STAGES.includes(c.stage) ? c.stage : 'Active client', source: str(c.source, 60), preapproved: num(c.preapproved),
    timeline: str(c.timeline, 40), minBeds: num(c.minBeds), lastContact: isDate(c.lastContact) ? c.lastContact : '',
    tags: arr(c.tags).map(t => str(t, 30)).filter(Boolean).slice(0, 12),
    buyMax: num(c.buyMax), buyAreas: str(c.buyAreas, 200), buyStrategies: arr(c.buyStrategies).filter(x => STRATEGIES.includes(x)),
    birthday: isDate(c.birthday) ? c.birthday : '', ...meta(c),
  }));

  const deals = arr(raw.deals).filter(d => d && d.id).map(d => ({
    id: str(d.id, 80), name: str(d.name, 120) || 'Untitled transaction', side: ['Buyer', 'Seller', 'Dual'].includes(d.side) ? d.side : 'Buyer',
    client: str(d.client, 80), property: str(d.property, 80), address: str(d.address, 160), price: num(d.price), listPrice: num(d.listPrice),
    ratePct: num(d.ratePct, 2.5), referralPct: num(d.referralPct), splitPct: num(d.splitPct, 70), fee: num(d.fee),
    stage: DEAL_STAGES.includes(d.stage) ? d.stage : 'Prospect', source: str(d.source, 60), note: str(d.note), ...meta(d),
    dates: Object.fromEntries(KEY_DATES.map(([k]) => [k, isDate(d.dates?.[k]) ? d.dates[k] : ''])),
    checklist: arr(d.checklist).map(x => ({ id: str(x.id, 80), label: str(x.label, 160), done: !!x.done })),
    cma: d.cma && typeof d.cma === 'object' ? {
      subject: { zip: str(d.cma.subject?.zip, 10), beds: num(d.cma.subject?.beds), baths: num(d.cma.subject?.baths), sqft: num(d.cma.subject?.sqft), year: num(d.cma.subject?.year) },
      comps: arr(d.cma.comps).slice(0, 12).map(c => ({ address: str(c.address, 160), price: num(c.price), sqft: num(c.sqft), beds: opt(c.beds), baths: opt(c.baths), distance: opt(c.distance), date: isDate(c.date) ? c.date : '', use: !!c.use })),
      price: num(d.cma.price), low: num(d.cma.low), high: num(d.cma.high), ppsf: num(d.cma.ppsf), totalCommissionPct: num(d.cma.totalCommissionPct), closingPct: num(d.cma.closingPct), payoff: num(d.cma.payoff),
      source: d.cma.source === 'rentcast' ? 'rentcast' : 'demo', at: str(d.cma.at, 40) || now,
    } : null,
    listing: {
      mls: str(d.listing?.mls, 40),
      priceHistory: arr(d.listing?.priceHistory).filter(h => isDate(h.date)).map(h => ({ date: h.date, price: num(h.price) })),
      marketing: arr(d.listing?.marketing).length ? arr(d.listing.marketing).map(m => ({ label: str(m.label, 80), done: !!m.done })) : MARKETING_ITEMS.map(label => ({ label, done: false })),
    },
  }));

  const tasks = arr(raw.tasks).filter(t => t && t.id).map(t => ({
    id: str(t.id, 80), property: str(t.property, 80), deal: str(t.deal, 80), contact: str(t.contact, 80), title: str(t.title, 150), detail: str(t.detail, 1000),
    due: isDate(t.due) ? t.due : '', done: !!t.done, repeatOf: str(t.repeatOf, 80), kind: COMM_KINDS.includes(t.kind) ? t.kind : '', plan: str(t.plan, 80), repeat: ['', 'weekly', 'monthly', 'yearly'].includes(t.repeat) ? t.repeat : '', ...meta(t),
  }));

  const comms = arr(raw.comms).filter(c => c && c.id).map(c => ({
    id: str(c.id, 80), contact: str(c.contact, 80), deal: str(c.deal, 80), property: str(c.property, 80),
    kind: COMM_KINDS.includes(c.kind) ? c.kind : 'Note', summary: str(c.summary, 2000), at: str(c.at, 40) || now, ...meta(c),
  }));

  const showings = arr(raw.showings).filter(s => s && s.id).map(s => ({
    id: str(s.id, 80), kind: s.kind === 'Open house' ? 'Open house' : 'Showing', property: str(s.property, 80), deal: str(s.deal, 80), contact: str(s.contact, 80),
    address: str(s.address, 160), date: isDate(s.date) ? s.date : '', time: str(s.time, 5), end: str(s.end, 5),
    status: ['Scheduled', 'Done', 'Cancelled'].includes(s.status) ? s.status : 'Scheduled',
    interest: Math.max(0, Math.min(5, num(s.interest))), priceOpinion: ['', 'Too high', 'About right', 'Good value'].includes(s.priceOpinion) ? s.priceOpinion : '', feedback: str(s.feedback, 2000),
    visitors: arr(s.visitors).map(v => ({ id: str(v.id, 80), name: str(v.name, 100), email: str(v.email, 200), phone: str(v.phone, 40), hasAgent: !!v.hasAgent, buying: str(v.buying, 40), contact: str(v.contact, 80), at: str(v.at, 40) })),
    ...meta(s),
  }));

  const activity = arr(raw.activity).slice(0, 80).map(a => ({ message: str(a.message, 300), at: str(a.at, 40) }));
  const rs = raw.settings || {};
  const tp = raw.templates || {};
  const templates = {
    plans: arr(tp.plans).length ? arr(tp.plans).map(p => ({ id: str(p.id, 80), name: str(p.name, 80) || 'Plan', steps: arr(p.steps).map(s => [num(s[0]), COMM_KINDS.includes(s[1]) ? s[1] : 'Call', str(s[2], 150)]) })) : structuredClone(DEFAULT_TEMPLATES.plans),
    checklists: { Buyer: arr(tp.checklists?.Buyer).length ? tp.checklists.Buyer.map(x => str(x, 160)) : [...DEFAULT_TEMPLATES.checklists.Buyer], Seller: arr(tp.checklists?.Seller).length ? tp.checklists.Seller.map(x => str(x, 160)) : [...DEFAULT_TEMPLATES.checklists.Seller] },
    deadlines: Object.fromEntries(Object.entries(DEFAULT_TEMPLATES.deadlines).map(([k, v]) => [k, num(tp.deadlines?.[k], v)])),
  };
  const settings = {
    workspace: str(rs.workspace, 60) || 'My workspace', owner: str(rs.owner, 60) || 'You',
    mode: ['agent', 'investor', 'both'].includes(rs.mode) ? rs.mode : 'both',
    gciGoal: num(rs.gciGoal, 150000), theme: ['system', 'light', 'dark'].includes(rs.theme) ? rs.theme : 'system',
    commission: { ratePct: num(rs.commission?.ratePct, 2.5), splitPct: num(rs.commission?.splitPct, 70), fee: num(rs.commission?.fee, 395), cap: num(rs.commission?.cap, 0), capSplitPct: num(rs.commission?.capSplitPct, 100), teamPct: num(rs.commission?.teamPct, 0), anniversary: str(rs.commission?.anniversary, 5) || '01-01' },
    branding: { name: str(rs.branding?.name, 80), brokerage: str(rs.branding?.brokerage, 80), phone: str(rs.branding?.phone, 40), email: str(rs.branding?.email, 120), license: str(rs.branding?.license, 40), website: str(rs.branding?.website, 120), logoData: typeof rs.branding?.logoData === 'string' && rs.branding.logoData.startsWith('data:image/') ? rs.branding.logoData : '' },
    defaults: Object.fromEntries(Object.entries(rs.defaults || {}).filter(([, v]) => Number.isFinite(Number(v))).map(([k, v]) => [k, Number(v)])),
    dataServer: str(rs.dataServer, 200),
    onboardingHidden: !!rs.onboardingHidden,
  };
  const dismissed = arr(raw.dismissed).filter(k => typeof k === 'string').slice(-300);
  return { version: 4, settings, templates, properties, contacts, tasks, activity, deals, comms, showings, dismissed };
}

/** Mark a record as changed now. */
export function touch(r) { if (r) r.updated = new Date().toISOString(); return r; }

function load() {
  try {
    const v2 = localStorage.getItem(KEY);
    if (v2) return { state: migrate(JSON.parse(v2)), sample: false };
    const v1 = localStorage.getItem(LEGACY_KEY);
    if (v1) return { state: migrate(JSON.parse(v1)), sample: false };
  } catch { /* fall through to sample data */ }
  return { state: migrate(makeSeed()), sample: true };
}

const loaded = load();
export let state = loaded.state;
export const ui = {
  storageUnavailable: false,
  isSample: loaded.sample,
  undo: null,
};

export function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    localStorage.setItem('keyline:touched', '1');
    ui.storageUnavailable = false;
    return true;
  } catch {
    ui.storageUnavailable = true;
    return false;
  }
}

export function log(message) {
  state.activity.unshift({ message, at: new Date().toISOString() });
  state.activity = state.activity.slice(0, 80);
}

export function replaceState(next) { state = next; persist(); }
export function resetToSample() { const mode = state.settings?.mode; state = migrate(makeSeed()); if (mode) state.settings.mode = mode; persist(); }
export function startEmpty() {
  const s = migrate(makeSeed());
  state = { ...s, settings: { ...s.settings, mode: state.settings?.mode || 'both' }, properties: [], contacts: [], tasks: [], deals: [], comms: [], showings: [], dismissed: [], activity: [{ message: 'Empty workspace created', at: new Date().toISOString() }] };
  persist();
}

/** Remember a snapshot so the last destructive action can be undone from the toast. */
export function snapshot(label) { ui.undo = { label, data: JSON.stringify(state) }; }
export function undo() {
  if (!ui.undo) return false;
  state = JSON.parse(ui.undo.data);
  ui.undo = null;
  persist();
  return true;
}

export const uid = prefix => `${prefix}${crypto.randomUUID().slice(0, 13)}`;
export const findProperty = id => state.properties.find(p => p.id === id);
export const findContact = id => state.contacts.find(c => c.id === id);
export const findDeal = id => state.deals.find(d => d.id === id);
export const findShowing = id => state.showings.find(s => s.id === id);
