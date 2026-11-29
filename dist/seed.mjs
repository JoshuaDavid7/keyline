// Fictional sample workspace. Addresses, people and figures are made up; photos are illustrative.
import { DEFAULTS } from './finance.mjs';

const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const A = over => ({ ...DEFAULTS, ...over });
const at = (n, h = 10, m = 0) => { const d = new Date(Date.now() + n * 864e5); d.setHours(h, m, 0, 0); return d.toISOString(); };
const BUYER = ['Pre-approval letter on file', 'Buyer representation agreement signed', 'Offer submitted', 'Earnest money deposited', 'Inspection completed', 'Appraisal received', 'Loan clear to close', 'Final walkthrough', 'Closing documents signed'];
const SELLER = ['Listing agreement signed', 'Market analysis and price set', 'Photos and marketing ready', 'Listed on MLS', 'Offer accepted', 'Inspection response sent', 'Appraisal received', 'Buyer clear to close', 'Closing documents signed'];

export function makeSeed() {
  return {
    version: 2,
    settings: { workspace: 'My workspace', owner: 'You', mode: 'both', gciGoal: 175000, theme: 'system' },
    properties: [
      { id: 'p1', lat: 39.7892, lng: -86.1421, address: '248 Maple Grove', city: 'Indianapolis, IN', neighborhood: 'Maple Grove', type: 'Duplex', beds: 4, baths: 2, sqft: 2260, year: 1962, strategy: 'Rental', stage: 'Analyzing', saved: true, contact: 'c1', photo: 1, source: 'Example listing', note: 'Confirm both unit leases and request a roof inspection.',
        assumptions: A({ price: 265000, rent: 2850, taxes: 2900, insurance: 1600, closing: 7950, rehab: 12000, arv: 325000 }),
        units: [{ id: 'u1', label: 'Unit A', beds: 2, baths: 1, sqft: 1130, rent: 1395, marketRent: 1450, status: 'Occupied', leaseEnd: day(52), tenant: 'Lease on file' }, { id: 'u2', label: 'Unit B', beds: 2, baths: 1, sqft: 1130, rent: 1400, marketRent: 1450, status: 'Notice given', leaseEnd: day(28), tenant: '' }],
        rehabItems: [{ id: 'r1', category: 'Paint', item: 'Unit B turn: paint', cost: 2600, done: false }, { id: 'r2', category: 'Flooring', item: 'Unit B: LVP in living areas', cost: 3900, done: false }, { id: 'r3', category: 'HVAC', item: 'Service both furnaces', cost: 700, done: true }, { id: 'r4', category: 'Exterior & landscaping', item: 'Gutter repair, trim', cost: 1800, done: false }, { id: 'r5', category: 'Contingency', item: '10% contingency', cost: 900, done: false }],
        comps: [
          { id: 'k1', address: '212 Maple Grove', price: 318000, sqft: 2180, date: day(-41) },
          { id: 'k2', address: '19 Ash Street', price: 334000, sqft: 2310, date: day(-77) },
          { id: 'k3', address: '402 Elm Row', price: 301000, sqft: 2050, date: day(-102) },
        ] },
      { id: 'p2', lat: 39.8351, lng: -86.1048, address: '715 Linden Lane', city: 'Indianapolis, IN', neighborhood: 'Linden Park', type: 'Single family', beds: 3, baths: 2, sqft: 1720, year: 1958, strategy: 'Flip', stage: 'New lead', saved: false, contact: 'c2', photo: 2, source: 'Example referral', note: 'Get two renovation bids before making an offer.',
        assumptions: A({ price: 218000, rent: 2100, taxes: 2400, insurance: 1450, closing: 6540, rehab: 42000, arv: 335000, flipLoanPct: 85, flipRehabFinanced: 1 }),
        rehabItems: [['Kitchen', 'Cabinets, quartz counters, appliances', 16500], ['Bathrooms', 'Hall bath remodel', 7800], ['Bathrooms', 'Primary bath refresh', 4200], ['Flooring', 'LVP throughout', 5600], ['Paint', 'Interior paint', 3100], ['Electrical', 'Panel upgrade', 2400], ['Contingency', '~6% contingency', 2400]].map(([category, item, cost], i) => ({ id: `rb${i}`, category, item, cost, done: false })),
        comps: [
          { id: 'k4', address: '688 Linden Lane', price: 342000, sqft: 1760, date: day(-30) },
          { id: 'k5', address: '91 Park Circle', price: 329000, sqft: 1690, date: day(-64) },
        ] },
      { id: 'p3', lat: 39.9832, lng: -82.9683, address: '92 Hawthorn Court', city: 'Columbus, OH', neighborhood: 'Hawthorn', type: 'Single family', beds: 3, baths: 2, sqft: 1840, year: 1979, strategy: 'Rental', stage: 'Offer', saved: true, contact: 'c3', photo: 3, source: 'Example agent lead', note: 'Review insurance quote and confirm property taxes after transfer.',
        assumptions: A({ price: 239000, rent: 2450, taxes: 3200, insurance: 1500, closing: 7170, rehab: 6000, arv: 275000 }), comps: [] },
      { id: 'p4', lat: 39.1284, lng: -84.4972, address: '136 Willow Terrace', city: 'Cincinnati, OH', neighborhood: 'Willow Terrace', type: 'Duplex', beds: 4, baths: 3, sqft: 2480, year: 1948, strategy: 'BRRRR', stage: 'Due diligence', saved: false, contact: 'c1', photo: 1, source: 'Example referral', note: 'Request itemized operating expenses for the prior year.',
        assumptions: A({ price: 248000, rent: 3400, taxes: 4100, insurance: 1900, closing: 7400, rehab: 46000, arv: 365000, down: 20 }), comps: [] },
      { id: 'p5', lat: 39.7419, lng: -86.1953, address: '480 Birch Avenue', city: 'Indianapolis, IN', neighborhood: 'Birch Commons', type: 'Single family', beds: 3, baths: 2, sqft: 1580, year: 1954, strategy: 'Flip', stage: 'New lead', saved: false, contact: 'c2', photo: 2, source: 'Example listing', note: 'Resolve scope of foundation work with a qualified contractor.',
        assumptions: A({ price: 185000, rent: 1950, taxes: 2200, insurance: 1350, closing: 5550, rehab: 48000, arv: 305000 }), comps: [] },
      { id: 'p6', lat: 40.0121, lng: -83.0312, address: '53 Oakridge Drive', city: 'Columbus, OH', neighborhood: 'Oakridge', type: 'Single family', beds: 4, baths: 3, sqft: 2350, year: 1994, strategy: 'Rental', stage: 'Closed', saved: false, contact: 'c3', photo: 3, source: 'Example closed deal', note: 'Sample completed acquisition. Actuals below are fictional.',
        assumptions: A({ price: 329000, rent: 2850, taxes: 4200, insurance: 1700, closing: 9870, rehab: 4000, arv: 360000 }), comps: [],
        actuals: { acquired: day(-420), rent: 2925, expenses: 820, value: 371000 },
        ledger: Array.from({ length: 11 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 11 + i); const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          const vacant = i === 4, repairs = [180, 0, 420, 95, 1250, 0, 310, 140, 0, 560, 75][i];
          return { id: `l${i}`, month, rent: vacant ? 1462 : 2925, taxes: 350, insurance: 142, repairs, management: vacant ? 117 : 234, utilities: vacant ? 145 : 0, hoa: 0, other: i === 4 ? 300 : 0, note: vacant ? 'Tenant turnover: half month vacant, listing fee' : i === 2 ? 'Dishwasher replaced' : '' }; }) },
      { id: 'p7', lat: 39.8063, lng: -86.2214, address: '1720 Oak Hollow Road', city: 'Indianapolis, IN', neighborhood: 'Oak Hollow', type: 'Single family', beds: 3, baths: 1, sqft: 1410, year: 1951, strategy: 'Wholesale', stage: 'Offer', saved: true, contact: 'c2', photo: 2, source: 'Example direct-mail lead', note: 'Motivated seller (inherited property). Line up two cash buyers before the inspection period ends.',
        assumptions: A({ price: 112000, rent: 1450, taxes: 1700, insurance: 1200, closing: 3400, rehab: 48000, arv: 255000, assignFee: 12000 }), comps: [
          { id: 'k6', address: '1688 Oak Hollow Road', price: 249000, sqft: 1380, date: day(-52) },
          { id: 'k7', address: '33 Laurel Bend', price: 262000, sqft: 1450, date: day(-88) },
        ] },
    ],
    contacts: [
      { id: 'c4', name: 'Maya Chen', role: 'Buyer', type: 'Buyer', stage: 'Active client', source: 'Referral', email: 'maya@example.com', phone: '(555) 014-2231', market: 'Columbus', budget: 520000, preapproved: 500000, timeline: '0–3 months', minBeds: 3, strategy: 'Rental', minCoc: 0, lastContact: day(-2), tags: ['First-time buyer', 'FHA'], birthday: '1991-04-18', note: 'First-time buyer. Wants a short commute to downtown and a fenced yard.' },
      { id: 'c5', name: 'Daniel & Priya Shah', role: 'Seller', type: 'Seller', stage: 'Active client', source: 'Past client', email: 'shah@example.com', phone: '(555) 018-7740', market: 'Indianapolis', budget: 0, strategy: 'Rental', minCoc: 0, lastContact: day(-1), tags: ['Relocation'], note: 'Relocating for work in March. Prefer a quick close over top dollar.' },
      { id: 'c6', name: 'Robert King', role: 'Buyer', type: 'Buyer', stage: 'New lead', source: 'Website', email: 'rking@example.com', phone: '', market: 'Indianapolis', budget: 360000, preapproved: 0, timeline: '3–6 months', minBeds: 3, strategy: 'Rental', minCoc: 0, lastContact: day(-9), note: 'Asked about the Birch Commons area. Not yet pre-approved.' },
      { id: 'c7', name: 'Lena Ortiz', role: 'Seller', type: 'Seller', stage: 'Nurturing', source: 'Open house', email: 'lena@example.com', phone: '', market: 'Columbus', budget: 0, strategy: 'Rental', minCoc: 0, lastContact: day(-21), note: 'Thinking of selling in spring once the kitchen update is done.' },
      { id: 'c8', name: 'Marcus Bell', role: 'Seller', type: 'Buyer & seller', stage: 'Past client', source: 'Sphere', email: 'marcus@example.com', phone: '', market: 'Indianapolis', budget: 0, strategy: 'Rental', minCoc: 0, lastContact: day(-40), tags: ['Sphere', 'Repeat client'], note: 'Sold in October, bought a condo. Send a home-anniversary note.' },
      { id: 'c9', name: 'Tasha Greene', role: 'Investor', type: 'Cash buyer', stage: 'Active client', source: 'Investor meetup', email: 'tasha@example.com', phone: '(555) 016-4410', market: 'Indianapolis', budget: 0, strategy: 'Flip', minCoc: 0, lastContact: day(-5), buyMax: 190000, buyAreas: 'Indianapolis, Lawrence', buyStrategies: ['Flip', 'BRRRR'], tags: ['Closes in 10 days'], note: 'Buys 6–8 flips a year. Proof of funds on file.' },
      { id: 'c10', name: 'Northside Holdings LLC', role: 'Investor', type: 'Cash buyer', stage: 'Active client', source: 'Website', email: 'deals@example.com', phone: '', market: 'Columbus', budget: 0, strategy: 'Rental', minCoc: 0, lastContact: day(-15), buyMax: 320000, buyAreas: 'Columbus, Westerville', buyStrategies: ['Rental', 'BRRRR'], tags: ['Buy-and-hold'], note: 'Small multifamily and single family rentals.' },
      { id: 'c1', name: 'Alex Morgan', role: 'Investor', type: 'Investor', stage: 'Active client', source: 'Referral', lastContact: day(-6), email: 'alex@example.com', phone: '', market: 'Indianapolis', budget: 350000, strategy: 'Rental', minCoc: 6, note: 'Interested in small multifamily properties. Confirm the downside case before touring.' },
      { id: 'c2', name: 'Jordan Lee', role: 'Agent', type: 'Agent', stage: 'Active client', source: 'Brokerage', lastContact: day(-12), email: 'jordan@example.com', phone: '', market: 'Indianapolis', budget: 400000, strategy: 'Flip', minCoc: 0, note: 'Local agent working with renovation investors.' },
      { id: 'c3', name: 'Sam Rivera', role: 'Investor', type: 'Investor', stage: 'Active client', source: 'Investor meetup', lastContact: day(-17), email: 'sam@example.com', phone: '', market: 'Columbus', budget: 300000, strategy: 'Rental', minCoc: 5, note: 'Prefers a long-term hold with a clear maintenance plan.' },
    ],
    tasks: [
      { id: 't1', property: 'p1', title: 'Verify the rent roll', detail: 'The rent assumption needs supporting leases.', due: day(-1), done: false },
      { id: 't2', property: 'p3', title: 'Review offer assumptions', detail: 'Recheck taxes and insurance before the next step.', due: day(0), done: false },
      { id: 't3', property: 'p4', title: 'Collect operating statements', detail: 'Replace sample expenses with documented costs.', due: day(3), done: false },
      { id: 't5', property: '', deal: 'd1', contact: 'c4', title: 'Attend home inspection', detail: '1180 Bexley Park Rd · 10:00 AM with Maya.', due: day(1), done: false },
      { id: 't6', property: '', deal: 'd2', contact: 'c5', title: 'Send weekly showing report', detail: 'Include feedback from Saturday showings.', due: day(0), done: false },
      { id: 't7', property: '', deal: 'd3', contact: 'c6', title: 'Follow up: lender introduction', detail: 'Connect Robert with two local lenders.', due: day(-2), done: false },
      { id: 't4', property: 'p2', title: 'Schedule contractor walkthrough', detail: 'Two bids: kitchen, roof, electrical panel.', due: day(6), done: false },
    ],
    deals: [
      { id: 'd1', name: 'Chen purchase', side: 'Buyer', client: 'c4', address: '1180 Bexley Park Rd, Columbus, OH', price: 489000, ratePct: 2.5, referralPct: 0, splitPct: 70, fee: 395, stage: 'Under contract', source: 'Referral',
        dates: { listed: '', contract: day(-9), inspection: day(1), appraisal: day(8), financing: day(16), closing: day(24) }, checks: 4, note: 'Seller agreed to a $4,000 credit for the water heater.' },
      { id: 'd2', name: 'Shah listing', side: 'Seller', client: 'c5', address: '412 Elm Street, Indianapolis, IN', price: 0, listPrice: 615000, ratePct: 2.75, referralPct: 0, splitPct: 70, fee: 395, stage: 'Active', source: 'Past client',
        dates: { listed: day(-12), contract: '', inspection: '', appraisal: '', financing: '', closing: '' }, checks: 4,
        cma: { subject: { zip: '46220', beds: 4, baths: 3, sqft: 3350, year: 2006 }, price: 629000, low: 598000, high: 635000, ppsf: 184.1, totalCommissionPct: 5.5, closingPct: 1.25, payoff: 288000, source: 'demo', at: at(-15, 11, 0),
          comps: [['388 Elm St', 604000, 3280, 4, 3, 0.1, -38], ['902 Westfield Ave', 629900, 3410, 4, 3.5, 0.8, -24], ['1210 Kessler Blvd', 649500, 3520, 5, 3, 0.6, -52], ['57 Ashbury Ct', 587000, 3190, 4, 2.5, 0.4, -71], ['45 Laurel Way', 662000, 3600, 5, 3.5, 1.1, -95], ['2204 Cedar Ridge Dr', 512000, 2950, 3, 2.5, 1.3, -130]]
            .map(([address, price, sqft, beds, baths, distance, d], i) => ({ address, price, sqft, beds, baths, distance, date: day(d), use: i < 5 })) },
        listing: { mls: 'MIBOR 22014587', priceHistory: [{ date: day(-12), price: 629000 }, { date: day(-4), price: 615000 }], marketing: [{ label: 'Professional photos', done: true }, { label: 'Floor plan', done: true }, { label: 'Listing description', done: true }, { label: 'MLS entry', done: true }, { label: 'Yard sign', done: true }, { label: 'Social media post', done: true }, { label: 'Email to sphere', done: false }, { label: 'Open house scheduled', done: true }, { label: 'Virtual tour', done: false }] }, note: '23 showings, 2 second visits. Review pricing at the 21-day mark.' },
      { id: 'd3', name: 'King home search', side: 'Buyer', client: 'c6', address: 'Searching · Birch Commons', price: 350000, ratePct: 2.5, referralPct: 0, splitPct: 70, fee: 395, stage: 'Prospect', source: 'Website',
        dates: {}, checks: 0, note: 'Send a lender introduction before touring.' },
      { id: 'd4', name: 'Ortiz listing', side: 'Seller', client: 'c7', address: '27 Larkspur Way, Columbus, OH', price: 0, listPrice: 389000, ratePct: 2.75, referralPct: 0, splitPct: 70, fee: 395, stage: 'Prospect', source: 'Open house',
        dates: {}, checks: 0, note: 'Prepare a market analysis for a spring listing.' },
      { id: 'd5', name: 'Bell sale', side: 'Seller', client: 'c8', address: '905 Wren Court, Indianapolis, IN', price: 455000, listPrice: 459000, ratePct: 2.75, referralPct: 0, splitPct: 70, fee: 395, stage: 'Closed', source: 'Sphere',
        dates: { listed: day(-96), contract: day(-74), inspection: day(-67), appraisal: day(-60), financing: day(-55), closing: day(-45) }, checks: 9, note: '' },
      { id: 'd6', name: 'Bell condo purchase', side: 'Buyer', client: 'c8', address: '300 N Meridian #1204, Indianapolis, IN', price: 298000, ratePct: 2.5, referralPct: 0, splitPct: 70, fee: 395, stage: 'Closed', source: 'Sphere',
        dates: { contract: day(-70), inspection: day(-63), appraisal: day(-57), financing: day(-50), closing: day(-44) }, checks: 9, note: '' },
      { id: 'd7', name: 'Nguyen purchase', side: 'Buyer', client: '', address: '64 Cedar Hollow, Westerville, OH', price: 372000, ratePct: 2.5, referralPct: 25, splitPct: 70, fee: 395, stage: 'Closed', source: 'Referral network',
        dates: { contract: day(-150), closing: day(-118) }, checks: 9, note: 'Referral fee paid to out-of-state agent.' },
      ...[['Alvarez purchase', 'Buyer', '18 Juniper Lane, Carmel, IN', 512000, -322], ['Park listing', 'Seller', '2210 Summit Ave, Columbus, OH', 438000, -290], ['Hughes purchase', 'Buyer', '77 Old Mill Rd, Fishers, IN', 401000, -251],
        ['Brooks listing', 'Seller', '14 Ivy Terrace, Dublin, OH', 689000, -214], ['Foster purchase', 'Buyer', '930 Cherry St, Indianapolis, IN', 268000, -188], ['Ramirez listing', 'Seller', '5 Harbor Point, Westerville, OH', 547000, -162],
        ['Kim purchase', 'Buyer', '410 Prairie View Dr, Noblesville, IN', 359000, -97], ['Walsh listing', 'Seller', '61 Elmwood Ct, Upper Arlington, OH', 725000, -73], ['Patel purchase', 'Buyer', '1290 Lakeshore Dr, Carmel, IN', 618000, -31]]
        .map(([name, side, address, price, close], n) => ({ id: `dh${n}`, name, side, client: '', address, price, listPrice: side === 'Seller' ? Math.round(price * 1.02 / 1000) * 1000 : 0, ratePct: side === 'Seller' ? 2.75 : 2.5, referralPct: 0, splitPct: 70, fee: 395, stage: 'Closed', source: ['Sphere', 'Referral', 'Website', 'Open house'][n % 4],
          dates: { contract: day(close - 32), closing: day(close) }, checks: 9, note: '' })),
    ].map(x => ({ ...x, created: `${[x.dates.listed, x.dates.contract].filter(Boolean).sort()[0] ? new Date(new Date(`${[x.dates.listed, x.dates.contract].filter(Boolean).sort()[0]}T12:00:00`).getTime() - 7 * 864e5).toISOString().slice(0, 10) : day(-14)}T10:00:00`, property: '', checklist: (x.side === 'Seller' ? SELLER : BUYER).map((label, i) => ({ id: `${x.id}-${i}`, label, done: i < x.checks })) })),
    comms: [
      { id: 'm1', contact: 'c4', deal: 'd1', kind: 'Call', summary: 'Walked through the inspection plan. Maya wants the roof and HVAC checked closely.', at: at(-2, 16, 20) },
      { id: 'm2', contact: 'c4', deal: 'd1', kind: 'Email', summary: 'Sent the signed purchase agreement and earnest money instructions.', at: at(-8, 11, 5) },
      { id: 'm3', contact: 'c4', deal: '', kind: 'Meeting', summary: 'Toured 4 homes in Bexley. 1180 Bexley Park Rd was the clear favorite.', at: at(-12, 14, 0) },
      { id: 'm4', contact: 'c5', deal: 'd2', kind: 'Text', summary: 'Shared Saturday showing feedback: buyers love the kitchen, two thought the price is high.', at: at(-1, 18, 40) },
      { id: 'm5', contact: 'c5', deal: 'd2', kind: 'Call', summary: 'Agreed to a price adjustment to $615,000.', at: at(-4, 9, 30) },
      { id: 'm6', contact: 'c6', deal: 'd3', kind: 'Email', summary: 'Sent 6 listings in Birch Commons under $360k.', at: at(-9, 10, 15) },
      { id: 'm7', contact: 'c7', deal: 'd4', kind: 'Note', summary: 'Kitchen update finishes in March. Prepare a CMA in late February.', at: at(-21, 13, 0) },
      { id: 'm8', contact: 'c8', deal: '', kind: 'Call', summary: 'Checked in after the condo move. Happy with the purchase; may refer his sister.', at: at(-40, 17, 0) },
      { id: 'm9', contact: 'c1', deal: '', kind: 'Meeting', summary: 'Reviewed the Maple Grove downside case. Wants to see the rent roll before touring.', at: at(-6, 12, 30) },
      { id: 'm10', contact: 'c9', deal: '', kind: 'Call', summary: 'Confirmed buy box: flips under $190k in Indianapolis and Lawrence. Can close in 10 days.', at: at(-5, 15, 10) },
    ],
    showings: [
      { id: 's1', kind: 'Open house', property: '', deal: 'd2', contact: 'c5', address: '412 Elm Street, Indianapolis, IN', date: day(-5), time: '13:00', end: '16:00', status: 'Done', interest: 4, priceOpinion: 'Too high', feedback: '14 groups. Strong interest in the kitchen; several said the price felt high for the street.',
        visitors: [{ id: 'v1', name: 'Hannah Cole', email: 'hannah@example.com', phone: '', hasAgent: false, buying: '0–3 months', contact: '', at: at(-5, 13, 25) }, { id: 'v2', name: 'Victor Ruiz', email: 'victor@example.com', phone: '(555) 011-9024', hasAgent: true, buying: '3–6 months', contact: '', at: at(-5, 14, 10) }, { id: 'v3', name: 'Grace Ito', email: 'grace@example.com', phone: '', hasAgent: false, buying: 'Just looking', contact: '', at: at(-5, 15, 2) }] },
      { id: 's2', kind: 'Showing', property: '', deal: 'd2', contact: 'c5', address: '412 Elm Street, Indianapolis, IN', date: day(-3), time: '17:30', end: '18:00', status: 'Done', interest: 5, priceOpinion: 'About right', feedback: 'Second visit. Buyer agent says an offer is likely this week.', visitors: [] },
      { id: 's3', kind: 'Showing', property: '', deal: 'd2', contact: 'c5', address: '412 Elm Street, Indianapolis, IN', date: day(1), time: '11:00', end: '11:30', status: 'Scheduled', interest: 0, priceOpinion: '', feedback: '', visitors: [] },
      { id: 's4', kind: 'Open house', property: '', deal: 'd2', contact: 'c5', address: '412 Elm Street, Indianapolis, IN', date: day(2), time: '12:00', end: '15:00', status: 'Scheduled', interest: 0, priceOpinion: '', feedback: '', visitors: [] },
      { id: 's5', kind: 'Showing', property: '', deal: 'd3', contact: 'c6', address: '58 Birch Commons Dr, Indianapolis, IN', date: day(4), time: '16:00', end: '16:45', status: 'Scheduled', interest: 0, priceOpinion: '', feedback: '', visitors: [] },
    ],
    activity: [{ message: 'Sample workspace created', at: new Date().toISOString() }],
  };
}
