// Workspace state, persistence (localStorage), schema migration, backup import and undo.
import { makeSeed } from './seed.mjs';
import { withDefaults } from './finance.mjs';

const KEY = 'keyline:v2';
const LEGACY_KEY = 'keyline:v1';
export const STAGES = ['New lead', 'Analyzing', 'Offer', 'Due diligence', 'Closed'];
export const STRATEGIES = ['Rental', 'BRRRR', 'Flip', 'Wholesale'];
export const DEAL_STAGES = ['Prospect', 'Active', 'Under contract', 'Closed', 'Lost'];
export const CLIENT_STAGES = ['New lead', 'Contacted', 'Nurturing', 'Active client', 'Past client'];
export const CONTACT_TYPES = ['Buyer', 'Seller', 'Buyer & seller', 'Investor', 'Agent', 'Agent-investor', 'Lender', 'Contractor', 'Other'];
export const KEY_DATES = [['listed', 'Listed'], ['contract', 'Under contract'], ['inspection', 'Inspection deadline'], ['appraisal', 'Appraisal deadline'], ['financing', 'Financing deadline'], ['closing', 'Closing']];
export const CHECKLISTS = {
  Buyer: ['Pre-approval letter on file', 'Buyer representation agreement signed', 'Offer submitted', 'Earnest money deposited', 'Inspection completed', 'Appraisal received', 'Loan clear to close', 'Final walkthrough', 'Closing documents signed'],
  Seller: ['Listing agreement signed', 'Market analysis and price set', 'Photos and marketing ready', 'Listed on MLS', 'Offer accepted', 'Inspection response sent', 'Appraisal received', 'Buyer clear to close', 'Closing documents signed'],
};
CHECKLISTS.Dual = [...new Set([...CHECKLISTS.Seller, ...CHECKLISTS.Buyer])];
const ROLE_TYPES = { Investor: 'Investor', Agent: 'Agent', 'Agent-investor': 'Agent-investor', Lender: 'Lender', Contractor: 'Contractor', Seller: 'Seller', Other: 'Other' };

/** Normalise any v1 or v2 workspace object into the current v2 shape. Throws on invalid input. */
export function migrate(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.properties) || !Array.isArray(raw.contacts)) {
    throw new Error('This file is not a Keyline workspace backup.');
  }
  const str = (v, max = 3000) => String(v ?? '').slice(0, max);
  const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const properties = raw.properties.filter(p => p && p.id && p.assumptions).map(p => ({
    id: str(p.id, 80), address: str(p.address, 160) || 'Untitled property', city: str(p.city, 100), neighborhood: str(p.neighborhood, 100),
    type: str(p.type, 40) || 'Single family', beds: num(p.beds), baths: num(p.baths), sqft: num(p.sqft), year: p.year ? num(p.year) : '',
    strategy: STRATEGIES.includes(p.strategy) ? p.strategy : 'Rental', stage: STAGES.includes(p.stage) ? p.stage : 'New lead',
    saved: !!p.saved, contact: str(p.contact, 80), photo: [1, 2, 3].includes(p.photo) ? p.photo : 1,
    photoData: typeof p.photoData === 'string' && p.photoData.startsWith('data:image/') ? p.photoData : '',
    source: str(p.source, 200), note: str(p.note), custom: !!p.custom, updated: p.updated || '', created: p.created || '',
    assumptions: withDefaults(Object.fromEntries(Object.entries(p.assumptions).map(([k, v]) => [k, num(v)]))),
    comps: Array.isArray(p.comps) ? p.comps.map(c => ({ id: str(c.id, 80), address: str(c.address, 160), price: num(c.price), sqft: num(c.sqft), date: str(c.date, 10) })) : [],
    lat: Number.isFinite(+p.lat) && p.lat !== '' && p.lat != null ? +p.lat : null, lng: Number.isFinite(+p.lng) && p.lng !== '' && p.lng != null ? +p.lng : null,
    actuals: p.actuals ? { acquired: str(p.actuals.acquired, 10), rent: num(p.actuals.rent), expenses: num(p.actuals.expenses), value: num(p.actuals.value) } : null,
  }));
  const contacts = raw.contacts.filter(c => c && c.id).map(c => ({
    id: str(c.id, 80), name: str(c.name, 100) || 'Unnamed', role: str(c.role, 40) || 'Investor', email: str(c.email, 200), phone: str(c.phone, 40),
    market: str(c.market, 80), budget: num(c.budget), strategy: STRATEGIES.includes(c.strategy) ? c.strategy : 'Rental', minCoc: num(c.minCoc), note: str(c.note),
    type: CONTACT_TYPES.includes(c.type) ? c.type : ROLE_TYPES[c.role] || 'Investor',
    stage: CLIENT_STAGES.includes(c.stage) ? c.stage : 'Active client', source: str(c.source, 60), preapproved: num(c.preapproved),
    timeline: str(c.timeline, 40), minBeds: num(c.minBeds), lastContact: /^\d{4}-\d{2}-\d{2}$/.test(c.lastContact) ? c.lastContact : '',
  }));
  const deals = (Array.isArray(raw.deals) ? raw.deals : []).filter(d => d && d.id).map(d => ({
    id: str(d.id, 80), name: str(d.name, 120) || 'Untitled transaction', side: ['Buyer', 'Seller', 'Dual'].includes(d.side) ? d.side : 'Buyer',
    client: str(d.client, 80), property: str(d.property, 80), address: str(d.address, 160), price: num(d.price), listPrice: num(d.listPrice),
    ratePct: num(d.ratePct, 2.5), referralPct: num(d.referralPct), splitPct: num(d.splitPct, 70), fee: num(d.fee),
    stage: DEAL_STAGES.includes(d.stage) ? d.stage : 'Prospect', source: str(d.source, 60), note: str(d.note), created: str(d.created, 40),
    dates: Object.fromEntries(KEY_DATES.map(([k]) => [k, /^\d{4}-\d{2}-\d{2}$/.test(d.dates?.[k]) ? d.dates[k] : ''])),
    checklist: Array.isArray(d.checklist) ? d.checklist.map(x => ({ id: str(x.id, 80), label: str(x.label, 160), done: !!x.done })) : [],
  }));
  const tasks = (Array.isArray(raw.tasks) ? raw.tasks : []).filter(t => t && t.id).map(t => ({
    id: str(t.id, 80), property: str(t.property, 80), deal: str(t.deal, 80), contact: str(t.contact, 80), title: str(t.title, 150), detail: str(t.detail, 1000), due: /^\d{4}-\d{2}-\d{2}$/.test(t.due) ? t.due : '', done: !!t.done,
  }));
  const activity = (Array.isArray(raw.activity) ? raw.activity : []).slice(0, 60).map(a => ({ message: str(a.message, 300), at: str(a.at, 40) }));
  const settings = {
    workspace: str(raw.settings?.workspace, 60) || 'My workspace', owner: str(raw.settings?.owner, 60) || 'You',
    mode: ['agent', 'investor', 'both'].includes(raw.settings?.mode) ? raw.settings.mode : 'both',
    gciGoal: num(raw.settings?.gciGoal, 150000), theme: ['system', 'light', 'dark'].includes(raw.settings?.theme) ? raw.settings.theme : 'system',
  };
  return { version: 3, settings, properties, contacts, tasks, activity, deals };
}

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
  state.activity = state.activity.slice(0, 60);
}

export function replaceState(next) { state = next; persist(); }
export function resetToSample() { const mode = state.settings?.mode; state = migrate(makeSeed()); if (mode) state.settings.mode = mode; persist(); }
export function startEmpty() {
  const s = migrate(makeSeed());
  state = { ...s, settings: { ...s.settings, mode: state.settings?.mode || 'both' }, properties: [], contacts: [], tasks: [], deals: [], activity: [{ message: 'Empty workspace created', at: new Date().toISOString() }] };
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
