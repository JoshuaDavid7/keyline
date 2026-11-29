import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze,scenario} from '../dist/finance.mjs';
const a={price:100000,down:20,rate:6,years:30,rent:1000,vacancy:5,management:10,maintenance:5,capex:5,taxes:1200,insurance:600,hoa:25,utilities:50,closing:5000,rehab:10000,arv:150000,selling:6,holding:1000,holdMonths:6};
const near=(actual,expected,tolerance=.001)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} != ${expected}`);
test('rental fixture reconciles operating income, amortization, reserves and total initial cash',()=>{const r=analyze(a);near(r.income,11400);near(r.operating,4440);near(r.noi,6960);near(r.debtMonthly,479.640420122);near(r.cashflow,604.31495853);near(r.cash,35000);near(r.capRate,6.96);near(r.coc,1.72661416);});
test('zero-rate financing amortizes principal without NaN',()=>{near(analyze({...a,price:120000,down:0,rate:0,years:10}).debtMonthly,1000)});
test('all-cash purchase has no debt service and no meaningless DSCR',()=>{const r=analyze({...a,down:100});assert.equal(r.debt,0);assert.equal(r.dscr,null);near(r.cash,115000)});
test('no invested cash produces undefined cash-on-cash instead of infinity',()=>{assert.equal(analyze({...a,down:0,closing:0,rehab:0}).coc,null)});
test('flip fixture includes acquisition, renovation, selling and carry costs',()=>{const r=analyze(a);near(r.flipCost,130000);near(r.flipProfit,20000);near(r.flipMargin,13.333333)});
test('scenario assumptions do not mutate base and bound vacancy',()=>{const copy={...a};const d=scenario(a,'downside');near(d.rent,900);near(d.insurance,690);near(d.rehab,11500);near(d.arv,135000);near(d.holdMonths,8);assert.deepEqual(a,copy);assert.equal(scenario({...a,vacancy:0},'upside').vacancy,0);assert.equal(scenario({...a,vacancy:99},'downside').vacancy,100);assert.ok(analyze(d).monthly<analyze(a).monthly);assert.ok(analyze(d).flipProfit<analyze(a).flipProfit)});

// ---- v2 engine ----
import {payment,balanceAfter,irr,project,brrrr,flip,maxOffer,sensitivity,compValue,amortization,withDefaults,metric} from '../dist/finance.mjs';
test('loan balance reaches zero at term and matches principal at start',()=>{near(balanceAfter(100000,6,30,0),100000);near(balanceAfter(100000,6,30,360),0,1e-6);near(balanceAfter(120000,0,10,60),60000)});
test('amortization schedule principal sums to the loan',()=>{const s=amortization(80000,6,30);near(s.reduce((n,r)=>n+r.principal,0),80000,1e-4);near(s[0].principal+s[0].interest,payment(80000,6,30)*12,1e-6)});
test('irr recovers a known rate and rejects flows without a sign change',()=>{near(irr([-1000,100,100,1100]),10,1e-4);near(irr([-100,0,121]),10,1e-4);assert.equal(irr([100,100]),null)});
test('projection with no growth repeats year-one cash flow and sells at value less costs',()=>{const b={...a,appreciation:0,rentGrowth:0,expenseGrowth:0,holdYears:5};const p=project(b);assert.equal(p.rows.length,5);near(p.rows[4].cashflow,analyze(b).cashflow,1e-6);near(p.saleProceeds,150000*(1-.06)-balanceAfter(80000,6,30,60),1e-6);near(p.flows[0],-35000)});
test('projection equity grows with appreciation and amortization',()=>{const p=project({...a,holdYears:10});assert.ok(p.rows[9].equity>p.rows[0].equity);assert.ok(p.irr>0);assert.ok(p.equityMultiple>1)});
test('brrrr refinance returns cash and handles all-cash-out deals',()=>{const b=withDefaults({...a,down:20,refiLtv:75,refiRate:6,refiYears:30,refiClosing:2000,refiMonths:0});const r=brrrr(b);near(r.newLoan,112500);near(r.payoff,80000);near(r.cashOut,30500);near(r.cashLeft,4500);const all=brrrr({...b,refiLtv:100});assert.equal(all.infinite,true);assert.equal(all.coc,null)});
test('unfinanced flip equals project profit; financing adds points and interest',()=>{const b=withDefaults(a);near(flip(b).profit,20000);near(flip(b).cashNeeded,121000);const f=flip({...b,flipLoanPct:90,flipRate:12,flipPoints:2});near(f.loan,90000);near(f.points,1800);near(f.interest,5400);near(f.profit,12800);near(f.cashNeeded,121000+1800+5400-90000);assert.ok(f.roi>flip(b).roi)});
test('max offer meets the target and a higher price misses it',()=>{const b=withDefaults(a);const p=maxOffer(b,'flipProfit',10000);assert.ok(metric({...b,price:p},'flipProfit')>=10000);assert.ok(metric({...b,price:p+200},'flipProfit')<10000);const q=maxOffer(b,'coc',8);assert.ok(analyze({...b,price:q}).coc>=8);assert.equal(maxOffer(b,'coc',10000),null)});
test('sensitivity grid centre equals base case',()=>{const b=withDefaults(a);const s=sensitivity(b,'cashflow');near(s.grid[2][2],analyze(b).monthly);assert.ok(s.grid[0][4]>s.grid[4][0])});
test('comps use median price per square foot',()=>{const c=compValue([{price:200000,sqft:1000},{price:300000,sqft:1000},{price:330000,sqft:1100}],1500);near(c.median,300);near(c.value,450000);assert.equal(compValue([],1000),null)});
test('screening ratios',()=>{const r=analyze(a);near(r.onePercent,1);near(r.grm,100000/12000);near(r.rule70,95000)});

// ---- agent tools ----
import {piti,affordability,sellerNet,commission} from '../dist/finance.mjs';
test('piti adds principal & interest, taxes, insurance, HOA and PMI below 20% down',()=>{const p=piti({price:400000,downPct:10,rate:6,years:30,taxRate:1.2,insurance:1800,hoa:50,pmiRate:0.6,closingPct:3});near(p.loan,360000);near(p.pi,payment(360000,6,30));near(p.taxes,400);near(p.insurance,150);near(p.pmi,180);near(p.total,p.pi+400+150+50+180);near(p.cashToClose,52000);assert.equal(piti({price:400000,downPct:20,rate:6,years:30,taxRate:1.2,insurance:1800,hoa:0,pmiRate:0.6}).pmi,0)});
test('affordability respects both debt-to-income limits',()=>{const f={income:120000,debts:500,cash:60000,rate:6.5,years:30,taxRate:1.1,insurance:1500,hoa:0,pmiRate:0.5,frontDti:28,backDti:36};const r=affordability(f);near(r.maxHousing,2800);assert.ok(r.payment.total<=2800+1e-6);assert.ok(r.frontRatio<=28+1e-6&&r.backRatio<=36+1e-6);const more=affordability({...f,debts:1500});assert.ok(more.price<r.price);assert.equal(more.binding,'back')});
test('seller net subtracts commission, closing costs, concessions and payoff',()=>{const s=sellerNet({price:500000,commissionPct:5,closingPct:1.5,payoff:300000,concessions:5000,repairs:2000,other:500});near(s.commission,25000);near(s.closing,7500);near(s.net,500000-25000-7500-5000-2000-500-300000)});
test('commission splits gross after referral between agent and brokerage',()=>{const c=commission({price:400000,ratePct:2.5,referralPct:25,splitPct:70,fee:395});near(c.gross,10000);near(c.referral,2500);near(c.agent,5250);near(c.brokerage,2250);near(c.net,4855)});

// ---- wholesale ----
import {wholesale} from '../dist/finance.mjs';
test('wholesale MAO, spread and assignment fee follow the 70% rule',()=>{const w=wholesale({...a,arv:255000,rehab:48000,price:112000,assignFee:12000,wsRule:70,wsCosts:1500,emd:1000});near(w.buyerMax,130500);near(w.mao,118500);near(w.spread,18500);near(w.fee,12000);near(w.profit,10500);near(w.atRisk,2500);near(w.roi,420);near(w.buyerPrice,124000);assert.equal(w.works,true);near(w.cut,0)});
test('wholesale fee is capped by the spread when the contract price is too high',()=>{const w=wholesale({...a,arv:255000,rehab:48000,price:125000,assignFee:12000,wsRule:70,wsCosts:1500,emd:1000});near(w.spread,5500);near(w.fee,5500);near(w.profit,4000);assert.equal(w.works,false);near(w.cut,6500);const none=wholesale({...a,arv:200000,rehab:60000,price:150000,assignFee:10000});near(none.fee,0);assert.ok(none.profit<0)});
test('max wholesale contract price meets the target profit',()=>{const b={...a,arv:255000,rehab:48000,assignFee:12000,wsRule:70,wsCosts:1500,emd:1000};const p=maxOffer(b,'wsProfit',10500);assert.ok(wholesale({...b,price:p}).profit>=10500-1e-9);assert.ok(wholesale({...b,price:p+200}).profit<10500)});

import { applyPlan, capYearStart } from '../dist/finance.mjs';

test('cap year honours the anniversary date', () => {
  assert.equal(capYearStart('2026-03-15', '01-01'), '2026-01-01');
  assert.equal(capYearStart('2026-03-15', '06-01'), '2025-06-01');
  assert.equal(capYearStart('2026-06-01', '06-01'), '2026-06-01');
});

test('no cap: brokerage keeps its split, team and fee come off the agent share', () => {
  const { byDeal } = applyPlan([{ id: 'a', price: 400000, ratePct: 2.5, referralPct: 0, splitPct: 70, fee: 395, date: '2026-02-01' }], { cap: 0, teamPct: 10 });
  const r = byDeal.get('a');
  assert.equal(r.gci, 10000);
  assert.equal(r.brokerage, 3000);
  assert.equal(r.team, 700);
  assert.equal(r.net, 10000 - 3000 - 700 - 395);
});

test('cap: brokerage share stops at the cap, then the post-cap split applies', () => {
  const deals = [
    { id: 'a', price: 400000, ratePct: 2.5, splitPct: 70, fee: 0, date: '2026-02-01' }, // GCI 10k → 3k to brokerage
    { id: 'b', price: 400000, ratePct: 2.5, splitPct: 70, fee: 0, date: '2026-03-01' }, // only 2k room left
    { id: 'c', price: 400000, ratePct: 2.5, splitPct: 70, fee: 0, date: '2026-04-01' }, // fully capped
  ];
  const { byDeal, paid } = applyPlan(deals, { cap: 5000, capSplitPct: 100, anniversary: '01-01' });
  assert.equal(byDeal.get('a').brokerage, 3000);
  assert.ok(Math.abs(byDeal.get('b').brokerage - 2000) < 1e-9);
  assert.ok(byDeal.get('b').crossesCap);
  assert.equal(byDeal.get('c').brokerage, 0);
  assert.ok(byDeal.get('c').capped);
  assert.equal(paid['2026-01-01'], 5000);
});

test('cap resets on the anniversary', () => {
  const deals = [
    { id: 'a', price: 1000000, ratePct: 3, splitPct: 70, fee: 0, date: '2026-05-01' },
    { id: 'b', price: 400000, ratePct: 2.5, splitPct: 70, fee: 0, date: '2026-07-01' },
  ];
  const { byDeal } = applyPlan(deals, { cap: 5000, capSplitPct: 100, anniversary: '06-01' });
  assert.equal(byDeal.get('a').brokerage, 5000);
  assert.equal(byDeal.get('b').brokerage, 3000);
});

import { loanTerms, brrrr as brrrr2, project as project2, analyze as analyze2, withDefaults as wd } from '../dist/finance.mjs';
const base = wd({ price: 200000, down: 20, rate: 6, years: 30, rent: 2000, taxes: 2400, insurance: 1200, closing: 4000, rehab: 0, arv: 200000 });

test('conventional loan is unchanged by the loan-type option', () => {
  const r = analyze2(base);
  near(r.debtMonthly, 959.28, 0.01);
  near(r.cash, 40000 + 4000, 0.001);
});

test('interest-only: interest payments for the IO period, then amortizes over the rest', () => {
  const l = loanTerms({ ...base, loanType: 1, ioYears: 10 });
  near(l.monthlyAt(1), 800, 1e-9);
  near(l.balanceAt(120), 160000, 1e-9);
  assert.ok(l.monthlyAt(121) > 959); // 20-year amortization on the full balance
  near(analyze2({ ...base, loanType: 1, ioYears: 10 }).debtMonthly, 800, 1e-9);
});

test('seller financing reports the balloon balance', () => {
  const r = analyze2({ ...base, loanType: 2, balloonYears: 5 });
  assert.equal(r.balloon.month, 60);
  assert.ok(r.balloon.amount < 160000 && r.balloon.amount > 145000);
});

test('private / hard money: interest only, points added to cash needed', () => {
  const r = analyze2({ ...base, loanType: 3, down: 10, rate: 12, loanPoints: 2 });
  near(r.debtMonthly, 180000 * 0.01, 1e-9);
  near(r.points, 3600, 1e-9);
  near(r.cash, 20000 + 4000 + 3600, 1e-9);
});

test('all cash: no debt, cash is the full price', () => {
  const r = analyze2({ ...base, loanType: 4 });
  assert.equal(r.debtMonthly, 0);
  near(r.cash, 204000, 1e-9);
  assert.equal(r.dscr, null);
});

test('BRRRR with a hard-money purchase pays off the full balance at refinance', () => {
  const b = brrrr2({ ...base, loanType: 3, down: 10, rate: 12, refiMonths: 6, refiLtv: 75, arv: 260000, rehab: 30000 });
  near(b.payoff, 180000, 1e-9);
  near(b.carry, 180000 * 0.01 * 6, 1e-9);
});

test('projection debt switches when interest-only ends', () => {
  const pr = project2({ ...base, loanType: 1, ioYears: 2, holdYears: 4 });
  near(pr.rows[0].debt, 9600, 1e-6);
  assert.ok(pr.rows[2].debt > 9600);
  near(pr.rows[1].balance, 160000, 1e-6);
});

import { refinance } from '../dist/finance.mjs';
test('refinance: cash out and rate-and-term break-even', () => {
  const r = refinance({ value: 400000, balance: 200000, rate: 7, yearsLeft: 25, newRate: 6, newYears: 30, ltv: 75, closingPct: 2 });
  near(r.newLoan, 300000, 1e-9);
  near(r.closing, 6000, 1e-9);
  near(r.cashOut, 94000, 1e-9);
  assert.ok(r.rtSavings > 0);
  near(r.rtBreakEven, 4000 / r.rtSavings, 1e-9);
});

import { strAdjust, analyze as analyze3, withDefaults as wd3 } from '../dist/finance.mjs';
test('short-term rental: nightly revenue becomes monthly rent, long-term input passes through', () => {
  const ltr = wd3({ price: 300000, rent: 2000 });
  assert.equal(strAdjust(ltr), ltr);
  const s = strAdjust(wd3({ price: 300000, incomeType: 1, adr: 200, occupancy: 60, cleaningFee: 100, avgStay: 3, platformFee: 3, rehab: 0, furnishing: 12000, utilities: 100, strSupplies: 200, strMgmt: 20 }));
  const nights = 365 / 12 * 0.6, stays = nights / 3;
  near(s.rent, (200 * nights + 100 * stays) * 0.97, 1e-9);
  assert.equal(s.vacancy, 0);
  assert.equal(s.management, 20);
  assert.equal(s.utilities, 300);
  assert.equal(s.rehab, 12000);
  const r = analyze3(wd3({ price: 300000, incomeType: 1, adr: 200, occupancy: 60, furnishing: 12000, rehab: 0, closing: 0, down: 25 }));
  near(r.cash, 75000 + 12000 + 0, 1e-6);
  assert.ok(r.str && r.str.net > 0);
});
