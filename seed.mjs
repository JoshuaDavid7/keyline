// Fictional sample workspace. Addresses, people and figures are made up; photos are illustrative.
import { DEFAULTS } from './finance.mjs';

const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const A = over => ({ ...DEFAULTS, ...over });

export function makeSeed() {
  return {
    version: 2,
    settings: { workspace: 'My workspace', owner: 'You' },
    properties: [
      { id: 'p1', address: '248 Maple Grove', city: 'Indianapolis, IN', neighborhood: 'Maple Grove', type: 'Duplex', beds: 4, baths: 2, sqft: 2260, year: 1962, strategy: 'Rental', stage: 'Analyzing', saved: true, contact: 'c1', photo: 1, source: 'Example listing', note: 'Confirm both unit leases and request a roof inspection.',
        assumptions: A({ price: 265000, rent: 2850, taxes: 2900, insurance: 1600, closing: 7950, rehab: 12000, arv: 325000 }),
        comps: [
          { id: 'k1', address: '212 Maple Grove', price: 318000, sqft: 2180, date: day(-41) },
          { id: 'k2', address: '19 Ash Street', price: 334000, sqft: 2310, date: day(-77) },
          { id: 'k3', address: '402 Elm Row', price: 301000, sqft: 2050, date: day(-102) },
        ] },
      { id: 'p2', address: '715 Linden Lane', city: 'Indianapolis, IN', neighborhood: 'Linden Park', type: 'Single family', beds: 3, baths: 2, sqft: 1720, year: 1958, strategy: 'Flip', stage: 'New lead', saved: false, contact: 'c2', photo: 2, source: 'Example referral', note: 'Get two renovation bids before making an offer.',
        assumptions: A({ price: 218000, rent: 2100, taxes: 2400, insurance: 1450, closing: 6540, rehab: 42000, arv: 335000, flipLoanPct: 85, flipRehabFinanced: 1 }),
        comps: [
          { id: 'k4', address: '688 Linden Lane', price: 342000, sqft: 1760, date: day(-30) },
          { id: 'k5', address: '91 Park Circle', price: 329000, sqft: 1690, date: day(-64) },
        ] },
      { id: 'p3', address: '92 Hawthorn Court', city: 'Columbus, OH', neighborhood: 'Hawthorn', type: 'Single family', beds: 3, baths: 2, sqft: 1840, year: 1979, strategy: 'Rental', stage: 'Offer', saved: true, contact: 'c3', photo: 3, source: 'Example agent lead', note: 'Review insurance quote and confirm property taxes after transfer.',
        assumptions: A({ price: 239000, rent: 2450, taxes: 3200, insurance: 1500, closing: 7170, rehab: 6000, arv: 275000 }), comps: [] },
      { id: 'p4', address: '136 Willow Terrace', city: 'Cincinnati, OH', neighborhood: 'Willow Terrace', type: 'Duplex', beds: 4, baths: 3, sqft: 2480, year: 1948, strategy: 'BRRRR', stage: 'Due diligence', saved: false, contact: 'c1', photo: 1, source: 'Example referral', note: 'Request itemized operating expenses for the prior year.',
        assumptions: A({ price: 248000, rent: 3400, taxes: 4100, insurance: 1900, closing: 7400, rehab: 46000, arv: 365000, down: 20 }), comps: [] },
      { id: 'p5', address: '480 Birch Avenue', city: 'Indianapolis, IN', neighborhood: 'Birch Commons', type: 'Single family', beds: 3, baths: 2, sqft: 1580, year: 1954, strategy: 'Flip', stage: 'New lead', saved: false, contact: 'c2', photo: 2, source: 'Example listing', note: 'Resolve scope of foundation work with a qualified contractor.',
        assumptions: A({ price: 185000, rent: 1950, taxes: 2200, insurance: 1350, closing: 5550, rehab: 48000, arv: 305000 }), comps: [] },
      { id: 'p6', address: '53 Oakridge Drive', city: 'Columbus, OH', neighborhood: 'Oakridge', type: 'Single family', beds: 4, baths: 3, sqft: 2350, year: 1994, strategy: 'Rental', stage: 'Closed', saved: false, contact: 'c3', photo: 3, source: 'Example closed deal', note: 'Sample completed acquisition. Actuals below are fictional.',
        assumptions: A({ price: 329000, rent: 2850, taxes: 4200, insurance: 1700, closing: 9870, rehab: 4000, arv: 360000 }), comps: [],
        actuals: { acquired: day(-420), rent: 2925, expenses: 820, value: 371000 } },
    ],
    contacts: [
      { id: 'c1', name: 'Alex Morgan', role: 'Investor', email: 'alex@example.com', phone: '', market: 'Indianapolis', budget: 350000, strategy: 'Rental', minCoc: 6, note: 'Interested in small multifamily properties. Confirm the downside case before touring.' },
      { id: 'c2', name: 'Jordan Lee', role: 'Agent', email: 'jordan@example.com', phone: '', market: 'Indianapolis', budget: 400000, strategy: 'Flip', minCoc: 0, note: 'Local agent working with renovation investors.' },
      { id: 'c3', name: 'Sam Rivera', role: 'Investor', email: 'sam@example.com', phone: '', market: 'Columbus', budget: 300000, strategy: 'Rental', minCoc: 5, note: 'Prefers a long-term hold with a clear maintenance plan.' },
    ],
    tasks: [
      { id: 't1', property: 'p1', title: 'Verify the rent roll', detail: 'The rent assumption needs supporting leases.', due: day(-1), done: false },
      { id: 't2', property: 'p3', title: 'Review offer assumptions', detail: 'Recheck taxes and insurance before the next step.', due: day(0), done: false },
      { id: 't3', property: 'p4', title: 'Collect operating statements', detail: 'Replace sample expenses with documented costs.', due: day(3), done: false },
      { id: 't4', property: 'p2', title: 'Schedule contractor walkthrough', detail: 'Two bids: kitchen, roof, electrical panel.', due: day(6), done: false },
    ],
    activity: [{ message: 'Sample workspace created', at: new Date().toISOString() }],
  };
}
