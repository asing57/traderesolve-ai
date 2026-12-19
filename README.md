# TradeResolve AI

**Intelligent trade exception investigation and resolution command center (prototype)**

TradeResolve AI shows how a team of specialist AI agents could help a settlement
operations desk investigate trade exceptions, rank settlement risk, recommend
fixes and report to senior management.

> **Prototype notice**
> - All data is **synthetic and fictional**: securities, counterparties, custodians and ISINs (country code `XX`) are invented.
> - All AI findings are **simulated** by deterministic mock agents until a real, authorized integration is built and tested.
> - Approvals update only this local prototype. Nothing connects to a bank, market or corporate system.

## Status

| Phase | Module | Status |
|---|---|---|
| 1 | Development environment | Done |
| 2 | Angular application and architecture | Done |
| 3 | Executive dashboard | Done |
| 4 | Trade exception management | Planned |
| 5 | Synthetic CSV upload and trade processing | Planned |
| 6 | FastAPI backend and SQLite | Planned |
| 7 | Five simulated AI agents | Planned |
| 8 | Interactive agent workflow | Planned |
| 9 | Resolution approval and audit trail | Planned |
| 10 | Executive reporting | Planned |
| 11 | Testing, documentation, commits | Ongoing |
| 12 | Workbench integration specification | Planned |

## Technology

- **Frontend:** Angular 21, TypeScript, Angular Material, Apache ECharts
- **Backend (Phase 6):** Python FastAPI, SQLite
- **Tests:** Vitest (frontend), pytest (backend, later)

## Run it locally

Requirements: Node.js 20+ and npm.

```powershell
cd C:\dev\tradresolve-ai\frontend
npm install
npm start
```

Open http://localhost:4200.

Run the unit tests:

```powershell
cd C:\dev\tradresolve-ai\frontend
npx ng test --watch=false
```

## Project structure

```
tradresolve-ai/
├── frontend/                      Angular application
│   └── src/app/
│       ├── core/
│       │   ├── models/            Trade, exception and severity types
│       │   ├── data/              Synthetic data generator (seeded, repeatable)
│       │   ├── rules/             Configurable severity scoring + tests
│       │   └── services/          Trade data service, scenario clock
│       ├── shared/                Chart wrapper, severity badge, currency pipe
│       ├── layout/shell/          Sidebar, top bar
│       └── features/
│           ├── dashboard/         Executive dashboard
│           └── coming-soon/       Placeholder for planned modules
├── backend/                       FastAPI service (Phase 6)
├── .env.example                   Example configuration (copy to .env)
└── README.md
```

## Severity scoring

Severity is calculated by transparent rules in
`frontend/src/app/core/rules/severity.rules.ts`:

- base points by exception type (failed settlement 3; missing instructions,
  confirmation and quantity mismatch 2; price and date mismatch 1)
- +2 if value is $10m or more, +1 if $2m or more
- +1 if the market cut-off is within 60 minutes
- 5+ Critical, 4 High, 2–3 Medium, otherwise Low

## Configuration and secrets

Configuration comes from environment variables. Copy `.env.example` to `.env`.
`.env` is git-ignored. No passwords or API keys are stored in the code.

## Source control

This is a **local** Git repository. Do not push it to any remote, or transfer
the code, until the applicable organizational approvals are confirmed.
