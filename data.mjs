const assumptions = { down:25, rate:7, years:30, vacancy:5, management:8, maintenance:5, capex:5, hoa:0, utilities:80, selling:7, holding:1800, holdMonths:6 };
export const seed = {
 version:1,
 properties:[
 { id:'p1',address:'248 Maple Grove',city:'Indianapolis, IN',neighborhood:'Maple Grove',type:'Duplex',beds:4,baths:2,sqft:2260,strategy:'Rental',stage:'Analyzing',saved:true,contact:'c1',photo:1,source:'Example listing',note:'Confirm both unit leases and request a roof inspection.',assumptions:{...assumptions,price:265000,rent:2850,taxes:2900,insurance:1600,closing:7950,rehab:12000,arv:325000}},
 { id:'p2',address:'715 Linden Lane',city:'Indianapolis, IN',neighborhood:'Linden Park',type:'Single family',beds:3,baths:2,sqft:1720,strategy:'Flip',stage:'New lead',saved:false,contact:'c2',photo:2,source:'Example referral',note:'Get two renovation bids before making an offer.',assumptions:{...assumptions,price:218000,rent:2100,taxes:2400,insurance:1450,closing:6540,rehab:42000,arv:335000}},
 { id:'p3',address:'92 Hawthorn Court',city:'Columbus, OH',neighborhood:'Hawthorn',type:'Single family',beds:3,baths:2,sqft:1840,strategy:'Rental',stage:'Offer',saved:true,contact:'c3',photo:3,source:'Example agent lead',note:'Review insurance quote and confirm property taxes after transfer.',assumptions:{...assumptions,price:239000,rent:2450,taxes:3200,insurance:1500,closing:7170,rehab:6000,arv:275000}},
 { id:'p4',address:'136 Willow Terrace',city:'Cincinnati, OH',neighborhood:'Willow Terrace',type:'Duplex',beds:4,baths:3,sqft:2480,strategy:'Rental',stage:'Due diligence',saved:false,contact:'c1',photo:1,source:'Example referral',note:'Request itemized operating expenses for the prior year.',assumptions:{...assumptions,price:310000,rent:3400,taxes:4100,insurance:1900,closing:9300,rehab:8000,arv:355000}},
 { id:'p5',address:'480 Birch Avenue',city:'Indianapolis, IN',neighborhood:'Birch Commons',type:'Single family',beds:3,baths:2,sqft:1580,strategy:'Flip',stage:'New lead',saved:false,contact:'c2',photo:2,source:'Example listing',note:'Resolve scope of foundation work with a qualified contractor.',assumptions:{...assumptions,price:185000,rent:1950,taxes:2200,insurance:1350,closing:5550,rehab:48000,arv:305000}},
 { id:'p6',address:'53 Oakridge Drive',city:'Columbus, OH',neighborhood:'Oakridge',type:'Single family',beds:4,baths:3,sqft:2350,strategy:'Rental',stage:'Closed',saved:false,contact:'c3',photo:3,source:'Example closed deal',note:'Sample completed acquisition; operating actuals are not connected.',assumptions:{...assumptions,price:329000,rent:2850,taxes:4200,insurance:1700,closing:9870,rehab:4000,arv:360000}}
 ],
 contacts:[
 {id:'c1',name:'Alex Morgan',role:'Investor',email:'alex@example.com',market:'Indianapolis',budget:350000,strategy:'Rental',minCoc:6,note:'Interested in small multifamily properties. Confirm the downside case before touring.'},
 {id:'c2',name:'Jordan Lee',role:'Agent',email:'jordan@example.com',market:'Indianapolis',budget:400000,strategy:'Flip',minCoc:0,note:'Local agent working with renovation investors.'},
 {id:'c3',name:'Sam Rivera',role:'Investor',email:'sam@example.com',market:'Columbus',budget:300000,strategy:'Rental',minCoc:5,note:'Prefers a long-term hold with a clear maintenance plan.'}
 ],
 tasks:[{id:'t1',property:'p1',title:'Verify the rent roll',detail:'The rent assumption needs supporting leases.',done:false},{id:'t2',property:'p3',title:'Review offer assumptions',detail:'Recheck taxes and insurance before the next step.',done:false},{id:'t3',property:'p4',title:'Collect operating statements',detail:'Replace sample expenses with documented costs.',done:false}],
 activity:[]
};
export const competitors = [
 ['Follow Up Boss','Agents','Open CRM, lead routing, daily follow-up and team accountability.','Make every lead’s next action obvious.','https://www.followupboss.com/'],
 ['Lofty','Agents','IDX websites, CRM, Smart Plans, mobile tools and AI agents.','All-in-one and AI alone are not a differentiator.','https://lofty.com/'],
 ['BoldTrail / kvCORE','Agents','Brokerage CRM, marketing and IDX; a separate BackOffice product handles operations.','Connect the front-office workflow without copying an entire brokerage stack.','https://boldtrail.com/platform/'],
 ['Rechat','Agents','Branded marketing, people, deals and Lucy AI in a modular platform.','Create polished, reviewable outputs from the property record.','https://rechat.ai/'],
 ['Real Geeks','Agents','IDX websites, CRM, visitor activity and lead nurturing.','Carry property interest directly into the follow-up workflow.','https://www.realgeeks.com/'],
 ['CINC','Agents','Lead generation, IDX, CRM, nurturing and team conversion tools.','Measure conversion and response, not the count of features.','https://www.cincpro.com/'],
 ['PropStream','Investors','Property research, comparable data, filters, lists and outreach.','Show where evidence comes from and when it was refreshed.','https://www.propstream.com/pricing'],
 ['DealMachine','Investors','Driving for Dollars, field capture, owner research and direct mail.','A property captured in the field should use the same record at the desk.','https://www.dealmachine.com/solutions/investors'],
 ['REsimpli','Investors','Investor CRM, outreach, e-signatures, accounting, KPIs and AI.','Win on decision quality and handoffs; the broad bundle already exists.','https://resimpli.com/features/'],
 ['DealCheck','Investors','Rental, BRRRR, flip and multifamily analysis, comparisons and reports.','Editable underwriting and readable investment briefs are essential.','https://dealcheck.io/'],
 ['BiggerPockets','Investors','Investment calculators, education, community and professional discovery.','Explain decisions and help users work with the right people.','https://www.biggerpockets.com/investment-calculators'],
 ['Stessa','Investors','Rental accounting, reporting, rent collection and portfolio operations.','Eventually compare actual operations with the original investment case.','https://www.stessa.com/pricing/']
];
