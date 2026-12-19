# TradeResolve AI

**Trade exception investigation and resolution command center (prototype)**

TradeResolve AI shows how a team of specialist AI agents could help a settlement
operations desk do four things: investigate trade exceptions, rank settlement risk,
recommend fixes, and report to senior management.

> **Prototype notice**
> - All data is **synthetic and fictional**. Securities, counterparties, custodians and ISINs (country code `XX`) are invented.
> - All AI findings are **simulated** by deterministic mock agents. This stays true until a real, authorized integration is built and tested.
> - Approvals update only this local prototype. Nothing connects to a bank, market or corporate system, and no trade correction is ever executed.

## What it does

| # | Module | What you can do |
|---|---|---|
| 1 | Executive dashboard | See live cut-off countdown, KPIs, exception trends, status mix, exposure by counterparty and the priority queue. Filter by asset class, market or counterparty. |
| 2 | Trade exceptions | Upload a trade CSV (checked row by row), then search and filter the blotter. Click a trade to compare our booking with the counterparty's. |
| 3 | Investigation center | See each exception's findings from all five agents. Confirmed facts are kept apart from unconfirmed hypotheses and missing information. |
| 4 | Agent workflow | Run the five agents and watch each one's input, output, execution time and progress. |
| 5 | Resolution queue | Approve, reject (reason required) or mark resolved. Every decision is written to the audit trail. |
| 6 | Executive report | Read a management report. Print it, save it as PDF, or export it as Markdown or CSV. |

The five simulated agents run in this order:
1. **Trade Surveillance**: finds exceptions and their evidence.
2. **Root Cause Detective**: separates facts from hypotheses.
3. **Settlement Risk Assessor**: scores risk and assigns a priority.
4. **Resolution Strategist**: recommends a fix and names the owning team.
5. **Executive Intelligence**: writes the summary.

## Technology

- **Frontend:** Angular 21, TypeScript, Angular Material, Apache ECharts
- **Backend:** Python FastAPI, SQLAlchemy, SQLite, REST APIs
- **Tests:** pytest (backend), Vitest (frontend)
- **Version control:** Git (local only, see below)

## Run it locally

You need **Python 3.11+**, **Node.js 20+** and **npm**. Use two terminals: one for the backend and one for the frontend.

### 1. Backend (first time only: setup)

```powershell
cd C:\dev\tradresolve-ai\backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
copy .env.example .env
```

### 2. Start the backend (terminal 1)

```powershell
cd C:\dev\tradresolve-ai\backend
.venv\Scripts\python -m uvicorn app.main:app --port 8000
```

Check it at http://127.0.0.1:8000/api/health. Interactive API docs are at http://127.0.0.1:8000/docs.
On first start, the backend creates `backend/tradresolve.db` and loads the 50 demo trades.

### 3. Start the frontend (terminal 2)

```powershell
cd C:\dev\tradresolve-ai\frontend
npm install
npm start
```

Open http://localhost:4200. The frontend forwards every `/api` call to the backend (see `frontend/proxy.conf.json`).

To walk through the app for an audience, follow [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).

### Run the tests

```powershell
cd C:\dev\tradresolve-ai\backend
.venv\Scripts\python -m pytest
```

```powershell
cd C:\dev\tradresolve-ai\frontend
npx ng test --watch=false
```

### Troubleshooting

| You see | Fix |
|---|---|
| "Cannot reach the backend" or "Backend offline" | Start the backend (step 2), then click **Try again**. |
| A blank page right after `npm start` | Refresh the browser once. The dev server is preparing its libraries. |
| `ModuleNotFoundError` when starting the backend | Run the setup step again, and make sure you used `.venv\Scripts\python`. |
| Port 8000 or 4200 already in use | Close the other terminal that is running it, or restart your computer. |
| You want a clean start | On the Trade exceptions page, click **Reload demo trades**. Or stop the backend and delete `backend/tradresolve.db`. |

## Configuration

All settings come from environment variables that start with `TR_`, or from `backend/.env`.
`backend/.env.example` lists every setting. The `TR_` prefix stops the app from picking up unrelated variables already on your machine (such as `DATABASE_URL`).

| Variable | Default | Purpose |
|---|---|---|
| `TR_APP_ENV` | `local` | Environment name |
| `TR_DATABASE_URL` | `sqlite:///backend/tradresolve.db` | Local SQLite file |
| `TR_CORS_ALLOWED_ORIGINS` | `http://localhost:4200` | Browser origins that may call the API |
| `TR_AGENT_PROVIDER` | `mock` | Agent implementation. Only `mock` exists today. |
| `TR_MAX_UPLOAD_BYTES` | `2000000` | Largest CSV upload accepted |
| `TR_MAX_UPLOAD_ROWS` | `5000` | Most rows per upload |

No passwords or API keys are needed, and none are stored in the code. `.env` files are excluded from Git.

## Uploading your own synthetic file

Click **Download sample CSV** on the Trade exceptions page. The file it gives you is the template. Required columns:

`trade_id, trade_date, settlement_date, isin, security, asset_class, market, side, quantity, price, currency, counterparty, custodian, cp_side, cp_quantity, cp_price, cp_settlement_date, ssi_status, settlement_status, failure_reason`

Each row is validated. If any row is wrong, nothing is loaded and the page lists every problem by row and column.
Use **fictional data only**.

## Risk scoring

The scoring rules live in one file, `backend/app/services/risk_scoring.py`. The score runs from 0 to 100 and is the sum of three parts:

- **Exception type**: Failed settlement 40, Missing SSI 32, Confirmation mismatch 30, Quantity 26, Settlement date 18, Price 16
- **Value**: up to 35 points, rising with USD notional (full points at $25m)
- **Urgency**: minutes to the market's cut-off. 30 minutes or less scores 25, 60 or less scores 18, 120 or less scores 10, anything later scores 4.

| Score | Priority |
|---|---|
| 75 and over | P1 Critical |
| 55 and over | P2 High |
| 35 and over | P3 Medium |
| Below 35 | P4 Low |

## Project structure

```
tradresolve-ai/
├── backend/
│   ├── app/
│   │   ├── agents/          Agent contract, mock agents, Workbench adapter stub
│   │   ├── routers/         REST endpoints
│   │   ├── services/        CSV processing, risk scoring, investigation, resolution, reports
│   │   ├── config.py        TR_ environment settings
│   │   ├── models.py        SQLite tables
│   │   └── main.py          FastAPI app
│   ├── scripts/             Synthetic data generator
│   └── tests/               pytest suite
├── frontend/src/app/
│   ├── core/                API service, models, shared state
│   ├── shared/              Chart wrapper, badges, pipes
│   ├── layout/shell/        Sidebar and top bar
│   └── features/            dashboard, exceptions, workflow, investigation, resolution, reports
├── sample-data/             50 synthetic trades (CSV)
└── docs/                    Architecture, demo script, Workbench integration spec
```

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/WORKBENCH_INTEGRATION_SPEC.md](docs/WORKBENCH_INTEGRATION_SPEC.md).

## Git and sharing

This repository is **local only**. It has no remote configured.
Do not push, publish or transfer this code anywhere until the applicable company approvals are confirmed.
