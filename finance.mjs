// Keyline finance engine. Pure functions, no DOM access, so they can be unit tested in Node.
// All percentages are entered as whole numbers (7 = 7%). Money is in dollars.

export const DEFAULTS = {
  down: 25, rate: 7, years: 30, vacancy: 5, management: 8, maintenance: 5, capex: 5, hoa: 0, utilities: 80,
  selling: 7, holding: 1800, holdMonths: 6,
  // Long-term hold projection
  appreciation: 3, rentGrowth: 3, expenseGrowth: 3, holdYears: 10,
  // BRRRR refinance
  refiLtv: 75, refiRate: 7, refiYears: 30, refiClosing: 4000, refiMonths: 6,
  // Flip financing (hard money style, interest only)
  flipLoanPct: 0, flipRehabFinanced: 0, flipRate: 11, flipPoints: 2,
  // Wholesale (assignment of contract)
  assignFee: 10000, wsRule: 70, wsCosts: 1500, emd: 1000,
};

/** Fill in any assumption that is missing (older saved records) with defaults. */
export function withDefaults(a) {
  const out = { ...DEFAULTS, ...a };
  for (const k of Object.keys(DEFAULTS)) if (!Number.isFinite(Number(out[k]))) out[k] = DEFAULTS[k];
  return out;
}

/** Monthly payment for a fully amortizing fixed-rate loan. */
export function payment(principal, annualRatePct, years) {
  if (principal <= 0) return 0;
  const r = annualRatePct / 1200, n = years * 12;
  return r === 0 ? principal / n : principal * r / (1 - Math.pow(1 + r, -n));
}

/** Remaining balance after `months` payments. */
export function balanceAfter(principal, annualRatePct, years, months) {
  if (principal <= 0) return 0;
  const n = years * 12, k = Math.min(Math.max(0, months), n);
  const r = annualRatePct / 1200, pmt = payment(principal, annualRatePct, years);
  if (r === 0) return Math.max(0, principal - pmt * k);
  const g = Math.pow(1 + r, k);
  return Math.max(0, principal * g - pmt * (g - 1) / r);
}

export function analyze(a) {
  // loanAmount / cashIn are optional overrides (used to model a BRRRR deal after its refinance).
  const principal = a.loanAmount != null ? a.loanAmount : a.price * (1 - a.down / 100);
  const debtMonthly = payment(principal, a.rate, a.years);
  const gross = a.rent * 12;
  const vacancyLoss = gross * a.vacancy / 100;
  const income = gross - vacancyLoss;
  const management = income * a.management / 100;
  const maintenance = gross * a.maintenance / 100;
  const capex = gross * a.capex / 100;
  const operating = a.taxes + a.insurance + a.hoa * 12 + a.utilities * 12 + management + maintenance;
  const noi = income - operating;
  const debt = debtMonthly * 12;
  const cashflow = noi - debt - capex;
  const cash = a.cashIn != null ? a.cashIn : a.price * a.down / 100 + a.closing + a.rehab;
  const saleCosts = a.arv * a.selling / 100;
  const holding = a.holding * a.holdMonths;
  const flipCost = a.price + a.closing + a.rehab + holding + saleCosts;
  const flipProfit = a.arv - flipCost;
  return {
    principal, debtMonthly, gross, vacancyLoss, income, management, maintenance, capex, operating, noi, debt, cashflow,
    monthly: cashflow / 12, cash,
    capRate: noi / a.price * 100,
    coc: cash > 0 ? cashflow / cash * 100 : null,
    dscr: debt > 0 ? noi / debt : null,
    saleCosts, holding, flipCost, flipProfit,
    flipMargin: a.arv > 0 ? flipProfit / a.arv * 100 : null,
    // Quick screening ratios
    onePercent: a.price > 0 ? a.rent / a.price * 100 : null,
    grm: gross > 0 ? a.price / gross : null,
    breakEven: gross > 0 ? (operating + debt + capex) / gross * 100 : null,
    rule70: a.arv * 0.7 - a.rehab,
  };
}

export function scenario(a, kind) {
  if (kind === 'downside') return { ...a, rent: a.rent * .9, vacancy: Math.min(100, a.vacancy + 3), insurance: a.insurance * 1.15, rehab: a.rehab * 1.15, arv: a.arv * .9, holdMonths: a.holdMonths + 2 };
  if (kind === 'upside') return { ...a, rent: a.rent * 1.05, vacancy: Math.max(0, a.vacancy - 1), arv: a.arv * 1.05 };
  return { ...a };
}

/** Internal rate of return for evenly spaced cash flows (flows[0] is usually negative). Returns % or null. */
export function irr(flows) {
  const npv = r => flows.reduce((s, f, t) => s + f / Math.pow(1 + r, t), 0);
  let lo = -0.9999, hi = 10;
  let flo = npv(lo), fhi = npv(hi);
  if (!Number.isFinite(flo) || !Number.isFinite(fhi) || flo * fhi > 0) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2, fm = npv(mid);
    if (Math.abs(fm) < 1e-7) return mid * 100;
    if (flo * fm < 0) { hi = mid; fhi = fm; } else { lo = mid; flo = fm; }
  }
  return (lo + hi) / 2 * 100;
}

/**
 * Year-by-year hold projection. Property value starts at the after-repair value (or price when ARV is empty),
 * rent and expenses grow annually, the loan amortizes, and the property is sold at the end of the hold
 * with `selling`% sale costs. Returns rows, IRR, equity multiple and total profit (before income tax).
 */
export function project(input, years) {
  const a = withDefaults(input);
  const n = Math.max(1, Math.round(years ?? a.holdYears));
  const base = analyze(a);
  const startValue = a.arv > 0 ? a.arv : a.price;
  const rows = [];
  let cumulative = 0;
  for (let y = 1; y <= n; y++) {
    const rg = Math.pow(1 + a.rentGrowth / 100, y - 1), eg = Math.pow(1 + a.expenseGrowth / 100, y - 1);
    const gross = a.rent * 12 * rg;
    const income = gross * (1 - a.vacancy / 100);
    const management = income * a.management / 100;
    const maintenance = gross * a.maintenance / 100;
    const capex = gross * a.capex / 100;
    const fixed = (a.taxes + a.insurance + a.hoa * 12 + a.utilities * 12) * eg;
    const noi = income - fixed - management - maintenance;
    const cashflow = noi - base.debt - capex;
    const balance = balanceAfter(base.principal, a.rate, a.years, y * 12);
    const value = startValue * Math.pow(1 + a.appreciation / 100, y);
    cumulative += cashflow;
    rows.push({ year: y, gross, noi, debt: base.debt, cashflow, cumulative, balance, value, equity: value - balance, principalPaid: base.principal - balance });
  }
  const last = rows[n - 1];
  const saleProceeds = last.value * (1 - a.selling / 100) - last.balance;
  const flows = [-base.cash, ...rows.map((r, i) => r.cashflow + (i === n - 1 ? saleProceeds : 0))];
  const inflows = flows.slice(1).reduce((s, f) => s + f, 0);
  return {
    rows, saleProceeds, flows,
    irr: base.cash > 0 ? irr(flows) : null,
    equityMultiple: base.cash > 0 ? inflows / base.cash : null,
    totalProfit: inflows - base.cash,
    cash: base.cash,
  };
}

/** BRRRR: buy, rehab, rent, refinance at a share of ARV after `refiMonths`, repeat. */
export function brrrr(input) {
  const a = withDefaults(input);
  const base = analyze(a);
  const payoff = balanceAfter(base.principal, a.rate, a.years, a.refiMonths);
  const carry = base.debtMonthly * a.refiMonths; // original loan payments made before the refinance
  const newLoan = a.arv * a.refiLtv / 100;
  const cashOut = newLoan - payoff - a.refiClosing;
  const totalIn = base.cash + carry;
  const cashLeft = totalIn - cashOut;
  const newDebtMonthly = payment(newLoan, a.refiRate, a.refiYears);
  const cashflow = base.noi - newDebtMonthly * 12 - base.capex;
  return {
    payoff, carry, newLoan, cashOut, totalIn, cashLeft, newDebtMonthly, cashflow,
    monthly: cashflow / 12,
    equity: a.arv - newLoan,
    infinite: cashLeft <= 0,
    coc: cashLeft > 0 ? cashflow / cashLeft * 100 : null,
    dscr: newDebtMonthly > 0 ? base.noi / (newDebtMonthly * 12) : null,
    recovered: totalIn > 0 ? Math.min(100, Math.max(0, cashOut / totalIn * 100)) : null,
  };
}

/** Flip with optional interest-only financing (points + interest), giving return on cash invested. */
export function flip(input) {
  const a = withDefaults(input);
  const base = analyze(a);
  const loan = a.price * a.flipLoanPct / 100 + (a.flipRehabFinanced ? a.rehab : 0);
  const points = loan * a.flipPoints / 100;
  const interest = loan * a.flipRate / 1200 * a.holdMonths;
  const profit = base.flipProfit - points - interest;
  const cashNeeded = a.price + a.closing + a.rehab + base.holding + points + interest - loan;
  const roi = cashNeeded > 0 ? profit / cashNeeded * 100 : null;
  const annualized = roi != null && a.holdMonths > 0 && roi > -100 ? (Math.pow(1 + roi / 100, 12 / a.holdMonths) - 1) * 100 : null;
  return { loan, points, interest, profit, cashNeeded, roi, annualized, margin: a.arv > 0 ? profit / a.arv * 100 : null, saleCosts: base.saleCosts, holding: base.holding };
}

/**
 * Wholesale: put a property under contract and assign the contract to an investor buyer for a fee.
 * The buyer's ceiling is ARV × rule% − repairs (the classic 70% rule); your fee comes out of the
 * spread between that ceiling and your contract price.
 */
export function wholesale(input) {
  const a = withDefaults(input);
  const buyerMax = a.arv * a.wsRule / 100 - a.rehab;
  const mao = buyerMax - a.assignFee;
  const spread = buyerMax - a.price;
  const fee = Math.max(0, Math.min(a.assignFee, spread));
  const profit = fee - a.wsCosts;
  const atRisk = a.emd + a.wsCosts;
  const buyerPrice = a.price + fee;
  const buyer = flip({ ...a, price: buyerPrice, flipLoanPct: 0, flipRehabFinanced: 0 });
  return {
    buyerMax, mao, spread, fee, profit, atRisk, buyerPrice,
    roi: atRisk > 0 ? profit / atRisk * 100 : null,
    buyerProfit: buyer.profit, buyerMargin: buyer.margin,
    works: spread >= a.assignFee, cut: Math.max(0, a.price - mao),
    priceToArv: a.arv > 0 ? a.price / a.arv * 100 : null,
  };
}

/** Metric used to rank or solve for a strategy. */
export function metric(a, kind) {
  switch (kind) {
    case 'coc': return analyze(a).coc;
    case 'cashflow': return analyze(a).monthly;
    case 'cap': return analyze(a).capRate;
    case 'brrrrCashflow': return brrrr(a).monthly;
    case 'flipProfit': return flip(a).profit;
    case 'flipRoi': return flip(a).roi;
    case 'wsProfit': return wholesale(a).profit;
    default: throw new Error(`Unknown metric ${kind}`);
  }
}

/**
 * Highest purchase price at which `metric` still meets `target`, holding every other input fixed.
 * Returns null when even a $1 price misses the target.
 */
export function maxOffer(input, kind, target) {
  const a = withDefaults(input);
  const ok = price => { const v = metric({ ...a, price }, kind); return v != null && v >= target; };
  let lo = 1, hi = Math.max(a.price, a.arv, 1) * 5;
  if (!ok(lo)) return null;
  if (ok(hi)) return hi;
  for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; }
  return Math.floor(lo / 100) * 100;
}

/** Two-way sensitivity grid: price change (rows) x rent or ARV change (columns). */
export function sensitivity(input, kind, steps = [-10, -5, 0, 5, 10]) {
  const a = withDefaults(input);
  const colKey = kind.startsWith('flip') || kind.startsWith('ws') ? 'arv' : 'rent';
  return {
    colKey, steps,
    grid: steps.map(dp => steps.map(dc => metric({ ...a, price: a.price * (1 + dp / 100), [colKey]: a[colKey] * (1 + dc / 100) }, kind))),
  };
}

/** Comparable sales: median price per square foot and a suggested value for the subject. */
export function compValue(comps, sqft) {
  const ppsf = comps.filter(c => c.price > 0 && c.sqft > 0).map(c => c.price / c.sqft).sort((x, y) => x - y);
  if (!ppsf.length) return null;
  const mid = Math.floor(ppsf.length / 2);
  const median = ppsf.length % 2 ? ppsf[mid] : (ppsf[mid - 1] + ppsf[mid]) / 2;
  return { count: ppsf.length, median, low: ppsf[0], high: ppsf[ppsf.length - 1], value: sqft > 0 ? median * sqft : null };
}

/** Annual amortization schedule summary. */
export function amortization(principal, ratePct, years) {
  const out = [];
  const pmt = payment(principal, ratePct, years);
  for (let y = 1; y <= years; y++) {
    const start = balanceAfter(principal, ratePct, years, (y - 1) * 12), end = balanceAfter(principal, ratePct, years, y * 12);
    out.push({ year: y, principal: start - end, interest: pmt * 12 - (start - end), balance: end });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Agent tools: buyer payment, affordability, seller net sheet, commission.
// ---------------------------------------------------------------------------

/**
 * Monthly housing payment (PITI + HOA + PMI) for a buyer.
 * b: { price, downPct, rate, years, taxRate (% of price per year), insurance ($/yr), hoa ($/mo), pmiRate (% of loan per year, applied when down < 20%), closingPct }
 */
export function piti(b) {
  const loan = b.price * (1 - b.downPct / 100);
  const pi = payment(loan, b.rate, b.years);
  const taxes = b.price * b.taxRate / 100 / 12;
  const insurance = b.insurance / 12;
  const pmi = b.downPct < 20 ? loan * b.pmiRate / 100 / 12 : 0;
  const total = pi + taxes + insurance + (b.hoa || 0) + pmi;
  const down = b.price * b.downPct / 100;
  const closing = b.price * (b.closingPct || 0) / 100;
  return { loan, pi, taxes, insurance, hoa: b.hoa || 0, pmi, total, down, closing, cashToClose: down + closing };
}

/**
 * Maximum purchase price a buyer can afford under front-end and back-end debt-to-income limits.
 * f: { income ($/yr), debts ($/mo), cash (down payment $), rate, years, taxRate, insurance, hoa, pmiRate, frontDti, backDti }
 */
export function affordability(f) {
  const monthlyIncome = f.income / 12;
  const maxHousing = Math.max(0, Math.min(monthlyIncome * f.frontDti / 100, monthlyIncome * f.backDti / 100 - f.debts));
  const costAt = price => piti({ ...f, price, downPct: price > 0 ? Math.min(100, f.cash / price * 100) : 100 }).total;
  let lo = 0, hi = Math.max(1, f.cash) + maxHousing * 12 * 60;
  for (let i = 0; i < 90; i++) { const mid = (lo + hi) / 2; if (costAt(mid) <= maxHousing) lo = mid; else hi = mid; }
  const price = Math.floor(lo / 1000) * 1000;
  const at = piti({ ...f, price, downPct: price > 0 ? Math.min(100, f.cash / price * 100) : 100 });
  return { maxHousing, price, payment: at, binding: monthlyIncome * f.frontDti / 100 <= monthlyIncome * f.backDti / 100 - f.debts ? 'front' : 'back', frontRatio: monthlyIncome > 0 ? at.total / monthlyIncome * 100 : null, backRatio: monthlyIncome > 0 ? (at.total + f.debts) / monthlyIncome * 100 : null };
}

/** Seller net sheet. s: { price, commissionPct, closingPct, payoff, concessions, repairs, other } */
export function sellerNet(s) {
  const commission = s.price * s.commissionPct / 100;
  const closing = s.price * s.closingPct / 100;
  const costs = commission + closing + (s.concessions || 0) + (s.repairs || 0) + (s.other || 0);
  const net = s.price - costs - (s.payoff || 0);
  return { commission, closing, costs, net, netPct: s.price > 0 ? net / s.price * 100 : null };
}

/** Agent commission on one side. c: { price, ratePct, referralPct, splitPct (agent share after referral), fee (flat $) } */
export function commission(c) {
  const gross = c.price * c.ratePct / 100;
  const referral = gross * (c.referralPct || 0) / 100;
  const afterReferral = gross - referral;
  const agent = afterReferral * c.splitPct / 100;
  const brokerage = afterReferral - agent;
  const net = agent - (c.fee || 0);
  return { gross, referral, brokerage, agent, net };
}
