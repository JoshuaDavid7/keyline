# Keyline

A professional workspace for real estate agents and investors: clients, transactions and commission for agents; underwriting, acquisitions and portfolio tracking for investors. Working name; no trademark clearance has been performed.

## Run locally

Use Node 20+ for the calculation tests and Python 3 for the static preview:

```sh
python3 -m http.server 4317 --bind 127.0.0.1 --directory dist
node --test tests/finance.test.mjs
```

Open http://127.0.0.1:4317. The app is buildless and uses browser ES modules. No package installation is needed.

## What works

**For agents (buyers and sellers)**
- Clients & contacts CRM: buyers, sellers, investors and partners; lead stages (New lead → Past client), source, pre-approval, timeline, bedroom needs; follow-up flags after 14 days without contact; one-click "Contacted".
- Transactions board (Prospect → Active → Under contract → Closed) with drag and drop, key dates (listing, contract, inspection, appraisal, financing, closing), buyer/seller closing checklists and a commission breakdown (GCI, referral, split, fees, net).
- GCI dashboard: closed GCI for the year against an annual goal, pending GCI, pipeline GCI, closings in the next 30 days, upcoming deadlines.
- Calculators: monthly payment (PITI + PMI), affordability (28/36 debt-to-income), seller net sheet, commission. Every result shows its formula.
- Buyer matching: properties scored against a buyer's market, budget and bedrooms.

**Wholesale**
- Fourth strategy next to Buy & hold, BRRRR and Fix & flip: maximum allowable offer (ARV × buyer rule − repairs − your fee), spread, net assignment fee after costs, cash at risk, the buyer's all-in price and estimated flip profit, and a clear "works / renegotiate by $X" verdict.
- What-if sliders, scenarios, sensitivity grid and offer solver all support wholesale.

**Map & research**
- Map screen with every property as a pin colored by strategy (OpenStreetMap tiles, Leaflet loaded on demand); tap a pin for price and headline numbers; drag to fine-tune a location.
- "Locate on map" looks up an address with OpenStreetMap Nominatim (only that address is sent, only when tapped).
- Deal analysis → Map & research: mini map plus one-tap research links (Google Maps, Zillow, sold-price history, county records, FEMA flood map, schools, Walk Score, Census Reporter).
- Live property data (owner, AVM value and rent estimates, sales history) is not connected; it needs a licensed provider and a small server to keep the API key private.

**Interactive charts**
- Commission this year: cumulative GCI against the pace needed to hit your goal, with a crosshair tooltip and a table view.
- Deal analysis: What-if sliders (price, rent, rate, down payment; renovation, ARV, refinance LTV or months to sell for BRRRR and flips) that update every result live; "Where each rent dollar goes" segmented bar; expense bars; 10-year value, equity and debt chart.
- Stat tiles with count-up values, sparklines and ahead/behind indicators; tap or hover any bar, segment or point for exact values (keyboard arrows work too).
- Chart colors are validated for colorblind safety in light and dark themes.

**Role-aware workspace**
- The first-run tour asks "Agent, investor or both?" and arranges navigation and the dashboard around the answer (changeable in Settings).
- Light and dark themes (follows the system or set manually).

**Underwriting (Deal lab)**
- Three strategies on one property record: Buy & hold, BRRRR and Fix & flip.
- Live results as you type, with Summary, Projection, Sensitivity, Offer calculator and Comps tabs.
- Rentals: cash flow, cash-on-cash, cap rate, DSCR, 1% rule, break-even occupancy, GRM, price/sqft.
- Long-term projection: appreciation, rent and expense growth, loan amortization, sale at the end of the hold, IRR, equity multiple and total profit, with a chart and year-by-year table.
- BRRRR: cash-out refinance at a chosen LTV, purchase-loan payoff, cash left in the deal, share of capital recovered, cash flow and DSCR after the refinance.
- Flips: optional interest-only (hard money) loan with points and lender-funded renovation, return on cash and annualized return, 70% rule.
- Sensitivity grid (price × rent or ARV), downside/base/upside scenarios.
- Max-offer solver: highest price that still meets a target cash-on-cash, cash flow, cap rate, flip profit or flip return.
- Comparable sales: median $/sqft and a suggested after-repair value you can apply in one click.

**Workflow**
- Dashboard with pipeline and cash-flow charts, dated next actions and an activity feed.
- Drag-and-drop pipeline (stage dropdowns remain for keyboard users). Moving a deal to Closed adds it to the portfolio.
- Next actions with due dates, overdue/today/upcoming groups and quick-date buttons.
- Side-by-side comparison of up to four properties, best value per row highlighted.
- Portfolio: value, amortized loan balance, equity, and recorded actual cash flow versus the original forecast.
- People with buying criteria and a match score against every active deal; email draft links (`mailto:`, nothing is sent automatically).
- Edit, duplicate and delete properties (delete has Undo), photo upload (resized and stored with the property).

**Data and polish**
- Printable one-page decision brief (print or save as PDF), plain-text brief, CSV export.
- JSON backup **and restore**, load sample data or start empty (with Undo). Older v1 browser data is migrated automatically.
- Quick find / command palette (⌘K or Ctrl+K), shortcuts: `/` search, `n` new property, `t` new action, ⌘S save assumptions.
- Installable as an app and works offline (web app manifest + service worker).
- Responsive down to phone width.

## Code layout

| File | Purpose |
| --- | --- |
| `dist/finance.mjs` | Pure calculation engine (tested) |
| `dist/store.mjs` | State, localStorage persistence, migration, backup validation, undo |
| `dist/seed.mjs` | Fictional sample workspace |
| `dist/ui.mjs` | Formatting, icons, toasts, dialogs, SVG charts |
| `dist/lab.mjs` | Deal analysis |
| `dist/agent.mjs` | Clients, transactions, GCI, agent calculators |
| `dist/tour.mjs` | First-run tour and role selection |
| `dist/charts.mjs` | Interactive chart kit and stat tiles |
| `dist/map.mjs` | Property map, address lookup, research links |
| `dist/views.mjs` | Overview, opportunities, pipeline, tasks, compare, portfolio, people, research |
| `dist/dialogs.mjs` | Forms, printable brief, command palette, exports |
| `dist/app.mjs` | Shell, routing and event handling |
| `dist/sw.js`, `dist/manifest.webmanifest` | Offline support and install |

## Boundaries

Seed properties, addresses, people and figures are fictional. Photographs are illustrative stock imagery. No MLS, bank, CRM, communications, rent-estimate, AI or other data service is connected. Records are stored in the browser (localStorage) on one device; there are no accounts, shared database or team collaboration yet. Export backups regularly; browser storage can be cleared by the browser and does not sync between devices or between localhost and a hosted copy.

All results are before income tax and depreciation. Rental management applies to rent after vacancy; maintenance and CapEx reserve apply to scheduled rent. NOI excludes debt service, reserves and initial renovation. Initial invested cash includes down payment, closing and initial renovation. Projections start the property value at the after-repair value and sell at the end of the hold with the entered selling costs. BRRRR counts purchase-loan payments made before the refinance as cash in. Flip loans are interest-only with points paid at closing; carry costs should exclude loan interest when a loan is entered. The offer solver holds every other dollar input (closing, taxes) fixed as price changes.

## Design and assets

Static HTML/CSS/JavaScript; fonts DM Sans and Manrope via Google Fonts with sans-serif fallbacks. Illustrative images downloaded from Unsplash:

- https://images.unsplash.com/photo-1600596542815-ffad4c1539a9
- https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde
- https://images.unsplash.com/photo-1564013799919-ab600027ffc6

## Next product gate

Validate the workflow with agents serving residential investors. Then add accounts, authorization, durable shared storage, source provenance and licensed property data before making production workflow claims. Current integration candidates and evidence are documented in the app's Research & roadmap screen. RESO is a standard, not a source of MLS access.
