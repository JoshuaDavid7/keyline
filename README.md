# Keyline

A research-informed real estate workspace prototype for agents and investors. Working name; no trademark clearance has been performed.

## Run locally

Use Node 20+ for the calculation tests and Python 3 for the static preview:

```sh
python3 -m http.server 4317 --bind 127.0.0.1 --directory dist
node --test tests/finance.test.mjs
```

Open http://127.0.0.1:4317. The app is buildless and uses browser ES modules. No package installation is needed.

## What works

- Property search, market/strategy filters, shortlist and sorting.
- Create property records and link a person.
- Rental analysis with financing, operating expenses, CapEx reserves and scenario comparisons.
- Flip project-profit analysis with explicit holding costs and scenario comparisons.
- Stage updates, notes, next actions and contact criteria.
- Downloadable text investment briefs, CSV exports, research summary and JSON backup export.
- Persistence in localStorage for the same browser and origin.
- A sourced review of twelve agent and investor products and phased development roadmap.

## Boundaries

Seed properties, addresses, people and figures are fictional. Photographs are illustrative stock imagery. No MLS, bank, CRM, communications, rent-estimate, AI or other data service is connected. Hosted access is private, but application records are browser-local; there is no shared database, application account model or team collaboration. Backup exports are downloadable data files; a restore/import UI has not yet been implemented. Browser storage can be cleared by the browser and does not synchronize between localhost and the hosted site.

Rental results are before income tax, exclude appreciation and use a fully amortizing fixed-rate loan. Management applies to rent after vacancy; maintenance and reserve percentages apply to scheduled rent. NOI excludes debt service, capital reserves and initial renovation. Cash flow subtracts debt and reserves. Initial invested cash includes down payment, closing and initial renovation. No lease-up timeline or future rent growth is modeled.

Flip results are total project profit and profit divided by sale price, not leveraged equity ROI or IRR. Enter all financing and carry expenses in monthly holding costs; the flip calculator does not apply a separate loan model.

## Design and assets

Static HTML/CSS/JavaScript; fonts DM Sans and Manrope via Google Fonts with sans-serif fallbacks. Illustrative images downloaded from Unsplash:

- https://images.unsplash.com/photo-1600596542815-ffad4c1539a9
- https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde
- https://images.unsplash.com/photo-1564013799919-ab600027ffc6

## Next product gate

Validate the workflow with agents serving residential investors. Then add accounts, authorization, durable shared storage, source provenance and licensed property data before making production workflow claims. Current integration candidates and evidence are documented in the app's Research & roadmap screen. RESO is a standard, not a source of MLS access.
