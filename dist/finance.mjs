export function analyze(a) {
  const principal = a.price * (1 - a.down / 100);
  const monthlyRate = a.rate / 1200;
  const months = a.years * 12;
  const debtMonthly = principal <= 0 ? 0 : monthlyRate === 0 ? principal / months : principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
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
  const cash = a.price * a.down / 100 + a.closing + a.rehab;
  const saleCosts = a.arv * a.selling / 100;
  const holding = a.holding * a.holdMonths;
  const flipCost = a.price + a.closing + a.rehab + holding + saleCosts;
  const flipProfit = a.arv - flipCost;
  return { principal, debtMonthly, gross, vacancyLoss, income, management, maintenance, capex, operating, noi, debt, cashflow, monthly: cashflow / 12, cash, capRate: noi / a.price * 100, coc: cash > 0 ? cashflow / cash * 100 : null, dscr: debt > 0 ? noi / debt : null, saleCosts, holding, flipCost, flipProfit, flipMargin: a.arv > 0 ? flipProfit / a.arv * 100 : null };
}
export function scenario(a, kind) {
  if (kind === 'downside') return { ...a, rent: a.rent * .9, vacancy: Math.min(100,a.vacancy+3), insurance: a.insurance * 1.15, rehab: a.rehab * 1.15, arv: a.arv * .9, holdMonths: a.holdMonths + 2 };
  if (kind === 'upside') return { ...a, rent: a.rent * 1.05, vacancy: Math.max(0,a.vacancy-1), arv: a.arv * 1.05 };
  return { ...a };
}
