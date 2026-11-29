# Keyline

A professional workspace for real estate agents and investors: clients, transactions, showings and commission for agents; underwriting, acquisitions, books and portfolio tracking for investors. Working name; no trademark clearance has been performed.

## Run locally

Use Node 20+ for the tests and Python 3 for the static preview:

```sh
python3 -m http.server 4317 --bind 127.0.0.1 --directory dist
node --test tests/*.test.mjs
```

Open http://127.0.0.1:4317. The app is buildless and uses browser ES modules. No package installation is needed.

## What works

**For agents**
- Clients: buyers, sellers, investors, cash buyers and partners with stages, source, tags, birthday and buy box. Each client has a page with call/text/email buttons, an activity log (calls, texts, emails, meetings, notes) and a timeline of everything that happened.
- Follow-up plans: scheduled sequences of calls, texts and emails (editable templates), progress on the client page, stop at any time. Repeating actions (weekly, monthly, yearly). Completing a call or email logs it on the timeline.
- Transactions: a full page per deal with a stage track, key dates that fill in from the contract date (Settings → Templates), editable buyer/seller checklists, activity, next actions and commission.
- Listings: MLS number, days on market, price history with "Change price", marketing checklist, showing and open-house stats, and a seller showing report to copy or email.
- Showings and open houses: schedule, record interest, price opinion and feedback; open-house sign-in mode for a phone or tablet at the door; visitors become leads with a follow-up call (duplicates are matched by email, phone or name).
- Market analysis (CMA): pick comparable sales, median $/sqft value and range, then a branded listing presentation (comps, pricing, estimated seller net, track record, marketing plan) to print or save as PDF.
- Commission plans: split, annual brokerage cap with post-cap split and cap year, team split and fees, applied in closing order; cap progress and GCI by lead source.
- Calendar: next actions, contract deadlines, closings, showings and open houses in a month view with a day agenda.
- Calculators: monthly payment, affordability, seller net sheet, commission, refinance (cash-out and rate-and-term break-even).

**For investors**
- Strategies: Buy & hold (long-term or short-term/nightly rental), BRRRR, Fix & flip and Wholesale, with live results, scenarios, sensitivity, max-offer solver and comps.
- Financing: conventional, interest-only (DSCR), seller financing with balloon, private/hard money with points, all cash; used in cash flow, projections and BRRRR payoff.
- Multifamily rent roll: units, rent vs market, status, lease ends, loss to lease; use in-place or market rents in the analysis.
- Itemized renovation budget with templates sized to the property, progress tracking and "use in analysis".
- Wholesale disposition: cash buyers matched on price, area and returns; email the deal and track who it was sent to.
- Portfolio: value, equity, loan balance, and a monthly P&L (rent, expenses by category, NOI, mortgage, cash flow) with actual vs forecast.

**Property data**
- Address lookup (facts, owner, taxes, last sale), value and rent estimates with comps, listing search and ZIP market stats through RentCast, via your own small server (`server/`) so the API key never reaches the browser. Without a server, clearly labeled demo data is used.
- Free neighborhood data (Census Reporter: income, home value, rent, population, age, owner share, vacancy) and FEMA flood zone.
- Property and market maps: MapLibre with OpenFreeMap vector tiles (free, no key), price tags colored by strategy, count bubbles for nearby homes, light and dark map styles.
- Homes for sale on the map: go to a city, address or ZIP, then "Show homes for sale here" searches the area in view (one request, newest 150 shown); tap a tag to add the home to Properties.

**Everyone**
- In-app alerts (bell): overdue actions, deadlines, showings, visitors to follow up, price reviews, cold clients, birthdays, home anniversaries, lease renewals, unrecorded months.
- Reports: production, pipeline, lead sources, activity and portfolio; CSV and print/PDF.
- Settings: profile and branding (logo on PDFs), commission plan, default assumptions, templates (deadlines, checklists, follow-up plans), property data server, backup and import.
- CSV import for clients and properties with preview and duplicate checks; CSV exports for clients, properties, transactions, P&L and reports; JSON backup and restore.
- Getting-started checklist, empty states, a first-run tour that asks "Agent, investor or both?", light and dark themes with a one-tap switch in the top bar, phone-first layouts, installable and offline.

## Code layout

| File | Purpose |
| --- | --- |
| `dist/finance.mjs` | Pure calculation engine: analysis, loans, STR, projections, BRRRR, flips, wholesale, commission plans, refinance (tested) |
| `dist/store.mjs` | State, localStorage persistence, v4 data model and migration, undo |
| `dist/seed.mjs` | Fictional sample workspace |
| `dist/ui.mjs` | Formatting, icons, toasts, sheets and dialogs |
| `dist/charts.mjs` | Interactive chart kit and stat tiles |
| `dist/app.mjs` | Shell, routing, printing and event handling |
| `dist/agent.mjs` | Clients list, transactions board, commission ledger, calculators |
| `dist/clients.mjs` | Client page, activity log, follow-up plans |
| `dist/deals.mjs` | Transaction page, listings, showings, open-house sign-in, seller report |
| `dist/cma.mjs` | Market analysis and listing presentation |
| `dist/calendar.mjs` | Calendar |
| `dist/alerts.mjs` | In-app alerts |
| `dist/reports.mjs` | Reports, CSV and PDF |
| `dist/csv.mjs` | CSV parsing, import preview and exports |
| `dist/lab.mjs` | Deal analysis |
| `dist/units.mjs` | Rent roll and renovation budget |
| `dist/buyers.mjs` | Cash-buyer matching |
| `dist/ledger.mjs` | Monthly P&L |
| `dist/realdata.mjs`, `dist/propdata.mjs` | Property data (RentCast via server, Census, FEMA) and its screens |
| `dist/map.mjs` | Maps (MapLibre + OpenFreeMap), geocoding, research links |
| `dist/prefs.mjs` | Settings page |
| `dist/views.mjs` | Overview, properties, pipeline, tasks, compare, portfolio |
| `dist/dialogs.mjs` | Forms, printable brief, command palette |
| `dist/tour.mjs` | First-run tour and role selection |
| `dist/sw.js`, `dist/manifest.webmanifest` | Offline support and install |
| `server/` | Cloudflare Worker that keeps the RentCast key private (see `server/README.md`) |
| `tests/` | Finance, workspace logic and server tests |

## Boundaries

Seed properties, addresses, people and figures are fictional. Photographs are illustrative stock imagery. No MLS, bank or e-signature service is connected; email and text buttons open your own apps and nothing is sent automatically. Records are stored in the browser (localStorage) on one device; there are no accounts, shared database or team collaboration yet. Export backups regularly; browser storage can be cleared by the browser and does not sync between devices. Open-house sign-in works on the device that runs Keyline; sign-in from visitors' own phones (QR code) and web lead forms need the cloud backend.

All results are before income tax and depreciation. Rental management applies to rent after vacancy; maintenance and CapEx reserve apply to scheduled rent. NOI excludes debt service, reserves and initial renovation. Projections start the property value at the after-repair value and sell at the end of the hold with the entered selling costs. BRRRR counts purchase-loan payments made before the refinance as cash in. Short-term rental revenue = nightly rate × occupied nights + cleaning fees − platform fee, with no separate vacancy. A market analysis is an opinion of price, not an appraisal.

## Design and assets

Static HTML/CSS/JavaScript; IBM Plex Sans and Mono via Google Fonts with system fallbacks. Illustrative images from Unsplash:

- https://images.unsplash.com/photo-1600596542815-ffad4c1539a9
- https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde
- https://images.unsplash.com/photo-1564013799919-ab600027ffc6

## Next: software work before a public launch

Accounts and cloud sync (also enables QR open-house sign-in and web lead forms), security and privacy review, legal review (terms, privacy policy, disclaimers, fair housing), own domain and production hosting.
