# Architecture

TradeResolve AI is a local, two-tier prototype. The Angular frontend calls a FastAPI backend over REST. The backend stores everything in a local SQLite file and runs five simulated agents through a replaceable provider interface.

```
Browser (Angular 21 + Material + ECharts)
   │   http://localhost:4200, /api forwarded by the dev proxy
   ▼
FastAPI (backend/app)
   ├── routers/        REST endpoints, input validation
   ├── services/       business rules (CSV checks, risk scoring, workflow, reports)
   ├── agents/         AgentProvider contract ─┬─ MockAgentProvider (in use, simulated)
   │                                           └─ WorkbenchAgentAdapter (stub, not implemented)
   └── models.py       SQLAlchemy tables
   ▼
SQLite (backend/tradresolve.db, local file, git-ignored)
```

## Design principles

1. **The business logic lives in the backend.** Exception detection, risk scoring and resolution rules are in Python services with unit tests. The frontend displays results and collects decisions.
2. **AI is behind one interface.** The rest of the app only calls `AgentProvider.run_agent(key, context)`. Replacing the mock agents never requires a UI or database change.
3. **Agents get plain data.** Agents receive dictionaries (trades, risk configuration, earlier agents' outputs), never database sessions. They cannot write to storage or call external systems.
4. **Simulation is always visible.** Every agent output carries `simulated: true` and a notice. The UI shows "Simulated" tags wherever findings appear, and the API health check reports `simulated: true`.
5. **People decide.** Recommendations are marked `human_approval_required: true` and `automated_execution: false`. A decision changes only rows in the local database and writes an audit event.
6. **Configuration comes from environment variables.** Settings use the `TR_` prefix. There are no secrets in the code.

## Data flow

1. **Load.** On first start, or when **Reload demo trades** is clicked, the backend reads `sample-data/synthetic_trades.csv`. Uploads go through `parse_trade_csv`, which validates every row. If any row fails, nothing is loaded.
2. **Enrich.** `trade_processing.enrich` works out each trade's USD notional, minutes to cut-off, status and exception type, and keeps the evidence (our value vs. the counterparty's value). `risk_scoring.score` then assigns a score, severity and priority.
3. **Investigate.** `POST /api/investigations` runs the five agents in order. Each agent receives the outputs of the agents before it. The backend stores the agent runs, one finding per exception, and new "Awaiting approval" resolutions, then writes audit events.
4. **Decide.** `POST /api/resolutions/{id}/decision` applies a state transition:
   - Awaiting approval → Approved or Rejected
   - Approved → Resolved

   A rejection needs a reason. A rejected item gets a fresh recommendation on the next run.
5. **Report.** `GET /api/reports/latest` combines the latest executive output, the decision counts, the priority items and the audit trail. The frontend exports it as print/PDF, Markdown or CSV.

## REST API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Status, environment, provider, `simulated` flag |
| GET | `/api/config` | Scenario date, cut-off times, markets, risk configuration |
| GET | `/api/trades` | Trades. Filters: `search`, `exception_type`, `severity`, `status` |
| GET | `/api/trades/sample.csv` | Download the synthetic template file |
| GET | `/api/trades/{trade_id}` | One trade with its finding, resolutions and audit events |
| POST | `/api/trades/upload` | Upload a CSV (multipart). Returns 422 with a list of issues if invalid. |
| POST | `/api/trades/reset-demo` | Reload the 50 demo trades |
| POST | `/api/investigations` | Run the five agents |
| GET | `/api/investigations`, `/latest`, `/{id}`, `/{id}/findings` | Investigation history and results |
| GET | `/api/resolutions?status=` | Resolution queue |
| POST | `/api/resolutions/{id}/decision` | Body `{action: approve\|reject\|resolve, reviewer, comment}` |
| GET | `/api/audit?limit=` | Audit trail, newest first |
| GET | `/api/reports/latest` | Executive report data |
| GET | `/api/dashboard/history` | Nine prior business days of synthetic aggregates |

Full request and response schemas are at http://127.0.0.1:8000/docs while the backend is running.

## Database tables

| Table | Holds |
|---|---|
| `trades` | Raw trade fields plus derived notional, cut-off, status, exception type, evidence, risk score, severity, priority, resolution status |
| `investigations` | One row per run: time, counts, provider, `simulated` |
| `agent_runs` | One row per agent per run: input and output summaries, full JSON output, simulated duration |
| `findings` | Per exception per run: surveillance, root cause, risk and resolution outputs |
| `resolutions` | Recommended action, owning team, status, reviewer, decision time, comment |
| `audit_events` | Who did what and when. Kept when trades are reloaded. |

## Frontend structure

- `core/services/api.service.ts` is the only place that knows the URLs. It turns HTTP errors into plain messages.
- `core/services/trade-data.service.ts` holds shared trade, history and config data as Angular signals. On first load it retries three times, in case the backend is still starting.
- Every page is a standalone component that loads lazily: `features/dashboard`, `exceptions`, `workflow`, `investigation`, `resolution`, `reports`.
- `shared/components/echart.component.ts` wraps ECharts, importing only the chart types in use.
- The visual style is defined once, in `src/styles.scss`: navy palette, severity colours, Archivo and IBM Plex Mono fonts.

## Tests

- **Backend (pytest)** covers:
  - risk scoring thresholds
  - CSV validation and exception detection
  - agent outputs, including that every output is marked simulated and that facts are separated from hypotheses
  - the full API flow: upload, investigate, approve, rejection rules, report
- **Frontend (Vitest)** covers:
  - the shell's simulated notice and navigation
  - currency formatting
  - API error handling
  - report CSV and Markdown export, including the guard against spreadsheet formula injection
