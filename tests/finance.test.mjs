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
