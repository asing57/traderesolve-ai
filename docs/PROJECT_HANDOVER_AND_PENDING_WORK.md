# TradeResolve AI: Project handover and pending work

| | |
|---|---|
| Repository | `asing57/traderesolve-ai` |
| Branch / commit reviewed | `main` at `1efe0f5` |
| Review date | 19 December 2026 |
| Prototype status | Functional local prototype. Synthetic data only. All AI output is simulated. |
| Document purpose | Let any developer or AI coding assistant continue the work from the current implementation without starting again |

## How to read the status labels

The labels below show **how** a claim was checked. A feature is not counted as working just because its code exists.

| Label | Meaning |
|---|---|
| **Verified (T)** | Covered by an automated test that passed on 19 Dec 2026 (37 backend pytest tests, 11 frontend Vitest tests) |
| **Verified (B)** | Exercised by hand in a browser against the running backend on 19 Dec 2026 |
| **Code only** | Code exists and the production build compiles, but no test or browser check exercised it |
| **Partial** | Works, but with a known limitation described next to it |
| **Pending** | Not built |
| **Blocked** | Cannot start until an external approval or decision exists |

In the checklists, a task that is ~~struck through~~ is verified complete (T or B). Plain text means pending or unverified.

---

## Section 1: Project overview

### 1.1 Name and vision

**TradeResolve AI** is a trade exception investigation and resolution command center for a settlement operations desk. It shows how a team of five specialist AI agents could work together:
- **Find** trade exceptions in a daily batch.
- **Explain** each one, keeping confirmed facts apart from hypotheses.
- **Rank** them by settlement risk.
- **Recommend** corrective actions for a person to approve.
- **Summarize** the position for senior management.

### 1.2 Business problem

Settlement operations teams reconcile their own bookings against counterparty confirmations and custodian or depository status before market cut-offs. When something does not match, the team has to find out why, judge the risk, decide on a fix and escalate. Today this means many tools and spreadsheets and a lot of manual effort. Missed cut-offs lead to failed settlements, penalties, funding costs and reputational damage.

### 1.3 Capital Markets use cases covered

| Use case | Where it appears |
|---|---|
| Quantity mismatch (our booking vs. counterparty confirmation) | Exception detection, investigation, resolution |
| Price mismatch beyond a 5 bps tolerance | Same |
| Settlement date mismatch | Same |
| Missing standing settlement instructions (SSI) | Same |
| Counterparty confirmation mismatch (opposite direction confirmed) | Same |
| Failed settlement (depository rejection) | Same |
| Cut-off risk across Tokyo, Hong Kong, London, Frankfurt and New York | Dashboard cut-off rail, risk urgency score |
| Prioritization (P1 to P4) and escalation path | Risk agent, resolution agent |
| Maker-checker style approval with audit trail | Resolution queue |
| Management reporting | Executive report with export |

Asset classes: Equity and Fixed income. Sides: Buy and Sell. All securities, counterparties, custodians and ISINs (country code `XX`) are fictional.

### 1.4 Technology stack (from the repository)

| Layer | Technology | Evidence |
|---|---|---|
| Frontend | Angular 21.2 (standalone components, signals, zoneless, lazy routes), TypeScript 5.9 | `frontend/package.json`, `frontend/src/app/app.config.ts` |
| UI library | Angular Material 21.2 | `frontend/src/styles.scss` (`mat.theme`) |
| Charts | Apache ECharts 6.1, modular imports via a custom wrapper | `frontend/src/app/shared/components/echart.component.ts` |
| Backend | Python FastAPI, Uvicorn | `backend/app/main.py`, `backend/requirements.txt` |
| Data access | SQLAlchemy 2.x ORM, Pydantic 2, pydantic-settings | `backend/app/models.py`, `backend/app/schemas.py`, `backend/app/config.py` |
| Database | SQLite, a local file (`backend/tradresolve.db`, git-ignored) | `backend/app/database.py` |
| API style | REST/JSON under `/api` | `backend/app/routers/*.py` |
| Tests | pytest + httpx TestClient (backend); Vitest (frontend) | `backend/tests/`, `frontend/src/**/*.spec.ts` |
| Version control | Git, `main` branch | 7 commits |

The development machine used Python 3.14 and Node.js 24. The README states Python 3.11+ and Node 20+ as minimums; those lower versions have **not been tested**.

### 1.5 Application architecture

```
Browser: Angular SPA (http://localhost:4200)
  │  /api/* forwarded by the dev proxy (frontend/proxy.conf.json)
  ▼
FastAPI (http://127.0.0.1:8000)
  ├── routers/      trades.py, workflow.py: HTTP layer and validation
  ├── services/     trade_processing, risk_scoring, trade_store,
  │                 investigation_service, resolution_service,
  │                 report_service, history, audit
  ├── agents/       base.py: AgentProvider contract
  │                 mock_agents.py: MockAgentProvider (the only provider in use)
  │                 <adapter stub>.py: future adapter stub, raises NotImplementedError
  │                 factory.py: picks the provider from TR_AGENT_PROVIDER
  └── models.py     six tables
  ▼
SQLite file
```

Key design decisions already in place. Keep them.
1. **Business rules live in the backend.** Detection, scoring and transitions are Python services with tests. The frontend only displays data and collects decisions.
2. **Agents sit behind one interface:** `AgentProvider.run_agent(key, context)`.
3. **Agents receive plain dictionaries.** They never get database sessions, so an agent cannot write to storage.
4. **Every simulated output is labelled.** It carries `simulated: true` and the notice *"Simulated output from a deterministic mock agent. Not an AI-generated finding."*
5. **Recommendations are never executed.** Every one carries `human_approval_required: true` and `automated_execution: false`.
6. **Configuration comes from environment variables** with the `TR_` prefix. There are no secrets in the code.

### 1.6 Major modules

The six modules and their routes:

| # | Module | Route |
|---|---|---|
| 1 | Executive Dashboard | `/dashboard` |
| 2 | Trade Exception Management | `/exceptions` |
| 3 | AI Investigation Command Center | `/investigation` |
| 4 | Interactive Agent Workflow | `/workflow` |
| 5 | Intelligent Resolution | `/resolution` |
| 6 | Executive Reporting | `/reports` |

Module 3 is labelled "Investigation center" and module 5 "Resolution queue" in the UI.

### 1.7 Current development objectives

- Close the verification gaps in Sections 3 and 7, where features are built but have not been exercised.
- Fix the documentation inaccuracies listed in Section 10.3.
- Add automated UI and end-to-end coverage, and continuous integration.
- Prepare, but **do not build**, a future integration with an authorized AI platform. It is blocked on approvals (Section 5).

---

## Section 2: Current development status

### 2.1 Summary

| Area | Status | Evidence |
|---|---|---|
| Frontend (6 modules) | Built. All six pages render with live API data. | Production build passes; browser check on 19 Dec 2026 |
| Backend API (17 endpoints) | Built | 37 pytest tests pass |
| Database (6 tables) | Built. No migration tooling. | `backend/app/models.py`, `Base.metadata.create_all` in `main.py` |
| API integration (frontend to backend) | Built for every page | `frontend/src/app/core/services/api.service.ts` |
| AI agents | **Simulated only.** Five deterministic mock agents. | `backend/app/agents/mock_agents.py`; `tests/test_agents.py` |
| Real AI integration | **Blocked.** Stub only. | Adapter stub module in `backend/app/agents/` |
| Testing | Unit and API tests in place. No UI component tests for pages, no end-to-end tests, no CI. | `backend/tests/`, 4 frontend spec files |
| Documentation | README, architecture, demo script, integration spec, this document | `docs/` |

### 2.2 Completed functionality

- Synthetic data generator, seeded so every run gives the same output, writing 50 trades: 26 clean and 24 exceptions across all six exception types. **(T)**
- CSV parsing with row- and column-level validation. The whole batch is rejected if any row fails. **(T)**
- Exception detection, priority order: Failed > Missing SSI > Confirmation > Quantity > Price > Date. All evidence is kept. **(T)**
- Risk scoring (0 to 100) with P1 to P4 priorities and an illustrative penalty estimate. **(T)**
- A five-agent simulated investigation pipeline, with results stored per run. **(T, B)**
- Resolution state machine, with reviewer, timestamp, comment and an audit event for each decision. **(T)** Approval via the UI is **(B)**.
- Executive report data endpoint. **(T)** The report page is **(B)**.
- Frontend pages for all six modules, connected to the API. **(B)**: rendering and the main path; see Section 3 for gaps.
- Report export to CSV and Markdown, including a formula-injection guard. **(T)** at function level.

### 2.3 Partially implemented functionality

| Item | Limitation | Location |
|---|---|---|
| Agent workflow animation | The backend runs all five agents in one request. The UI then *replays* the stored results using the simulated durations. It is not live progress streaming. | `frontend/src/app/features/workflow/workflow.component.ts` (`run()`) |
| Dashboard trend chart | The 9 prior business days are synthetic aggregates and do not respond to filters. The UI labels this "Prior days unfiltered". | `backend/app/services/history.py` |
| Cut-off countdown | Counts down from the moment the page loads, using fixed minute offsets per market on a fixed scenario date (2026-12-18). It is not tied to real market hours. | `backend/app/reference_data.py`, `frontend/src/app/core/services/scenario-clock.service.ts` |
| Reviewer identity | The reviewer name is free text kept in browser `localStorage`. There is no authentication. The investigation actor is hard-coded as `"Ops user"`. | `resolution.component.ts`, `routers/workflow.py` |
| CSV upload | Replaces the whole batch; there is no append or merge. The audit history is kept. | `backend/app/services/trade_store.py` (`replace_batch`) |
| Database schema evolution | Uses `create_all` only. Any model change means deleting `backend/tradresolve.db`. | `backend/app/main.py` |

### 2.4 Pending functionality

- User authentication and role-based access, for example a maker-checker rule that the reviewer is not the requester.
- End-to-end tests (for example Playwright) and component tests for the six feature pages.
- A continuous integration pipeline.
- Responsive and mobile layout verification.
- Accessibility audit (keyboard and screen reader).
- Database migrations (for example Alembic).
- Pinned dependency versions or lock file for the backend (`requirements.txt` uses `>=`).
- Deployment packaging (containers, production web server, static hosting). Not started.
- Real AI integration. **Blocked**: see Section 5.

### 2.5 Frontend implementation status

| File / area | Status |
|---|---|
| `app.config.ts`, `app.routes.ts` | Router with input binding, `HttpClient` using fetch, six lazy routes plus a redirect |
| `layout/shell/*` | Sidebar navigation, top bar with "Synthetic data. AI findings are simulated." notice, scenario date, live clock, "Backend offline" indicator. **(T)** for the notice and nav links. |
| `core/services/api.service.ts` | Typed client for every endpoint; error-message helpers **(T)** |
| `core/services/trade-data.service.ts` | Shared state in signals; on first load retries 3 times with back-off |
| `core/services/scenario-clock.service.ts` | 1-second ticking clock and countdown helpers |
| `shared/components/*` | ECharts wrapper, severity badge, simulated tag, status pill, priority chip, loading/error/empty state |
| `shared/pipes/compact-usd.pipe.ts` | **(T)** |
| `features/*` | Six modules, detailed in Section 3 |
| Styling | Dark navy theme tokens in `src/styles.scss`. Fonts: Archivo and IBM Plex Mono, plus Material Symbols, all loaded from an external web font service. |

Build: `npx ng build` succeeds with no errors or warnings. The initial bundle is about 495 kB raw and 124 kB transferred. The size budgets in `angular.json` were raised to a 1 MB warning and a 2 MB error.

### 2.6 Backend implementation status

| File | Responsibility | Tested |
|---|---|---|
| `config.py` | `TR_` settings, `.env` support | Indirectly (conftest sets `TR_DATABASE_URL`) |
| `database.py` | Engine, session, `get_db` dependency | Indirectly |
| `reference_data.py` | Markets, cut-offs, FX, statuses, tolerance | Indirectly |
| `services/trade_processing.py` | CSV parse/validate, detection, enrichment | **(T)**, 13 tests |
| `services/risk_scoring.py` | Score, classify, penalty, config | **(T)**, 6 tests |
| `services/trade_store.py` | Replace batch, sample load | **(T)** via API tests |
| `services/investigation_service.py` | Run agents, persist runs, findings, resolutions | **(T)** via API tests |
| `services/resolution_service.py` | Transitions and audit | **(T)** via API tests |
| `services/report_service.py` | Report aggregation | **(T)**: returns 200 after an investigation |
| `services/history.py` | Synthetic 9-day history | Code only |
| `services/audit.py` | Write audit events | Indirectly |
| `agents/*` | See Section 4 | **(T)**, 9 tests |

### 2.7 Database implementation

| Table | Purpose | Notes |
|---|---|---|
| `trades` | Raw trade fields plus derived fields (`notional_usd`, `cutoff_offset_min`, `status`, `exception_type`, `evidence` JSON, `risk_score`, `severity`, `priority`, `resolution_status`) | Cleared on every upload or reset |
| `investigations` | One row per run, with counts, provider, `simulated` flag and executive output JSON | Cleared on upload or reset |
| `agent_runs` | One row per agent per run: summaries, output JSON, simulated duration, sequence | Cleared on upload or reset |
| `findings` | Per exception per run: surveillance, root cause, risk and resolution JSON | Cleared on upload or reset |
| `resolutions` | Recommended action, team, status (default "Awaiting approval"), `decided_by`, `decided_at`, comment | Cleared on upload or reset |
| `audit_events` | Actor, action, entity, detail, timestamp | **Kept** across uploads and resets |

Timestamps are stored as UTC and returned time-zone-aware through a custom `UTCDateTime` type. This fixed an earlier bug where times showed several hours off.

### 2.8 API integration status

| Method | Path | Used by | Status |
|---|---|---|---|
| GET | `/api/health` | Manual check | **(T)** |
| GET | `/api/config` | Shell, dashboard | **(B)** |
| GET | `/api/trades` | Dashboard, exceptions | **(T, B)** |
| GET | `/api/trades/sample.csv` | Exceptions "Download sample CSV" | Code only |
| GET | `/api/trades/{trade_id}` | Trade detail panel | **(B)** |
| POST | `/api/trades/upload` | Exceptions upload | **(T)**; UI upload not exercised |
| POST | `/api/trades/reset-demo` | Exceptions "Reload demo trades"; test fixture | **(T)** |
| POST | `/api/investigations` | Workflow "Run investigation" | **(T, B)** |
| GET | `/api/investigations` | Resolution page history | Code only |
| GET | `/api/investigations/latest` | Workflow, investigation | **(B)** |
| GET | `/api/investigations/{id}` | Not called by the UI | Code only |
| GET | `/api/investigations/{id}/findings` | Investigation center | **(B)** |
| GET | `/api/resolutions?status=` | Resolution queue | **(B)** |
| POST | `/api/resolutions/{id}/decision` | Decision dialog | **(T)**; approve **(B)** |
| GET | `/api/audit?limit=` | Resolution page timeline | **(T)** (API); UI not checked |
| GET | `/api/reports/latest` | Report page | **(T, B)** |
| GET | `/api/dashboard/history` | Dashboard trend | **(B)** (renders) |

### 2.9 AI agent implementation

All five agents are **deterministic, rule-based simulations**. They are not AI models. Their outputs are always the same for the same input. See Section 4.

### 2.10 Testing status

| Suite | Command | Result on 19 Dec 2026 |
|---|---|---|
| Backend | `backend/.venv/Scripts/python -m pytest backend` | **37 passed**, 1 warning (DeprecationWarnings are filtered in `pytest.ini`) |
| Frontend | `npx ng test --watch=false` (in `frontend/`) | **11 passed**, 4 files |
| Production build | `npx ng build` (in `frontend/`) | Success, no warnings |
| Manual browser check | Both servers running | Main path of every module (details in Section 3) |
| End-to-end / CI | None | Pending |

Frontend spec files:
- `app.spec.ts`: shell notice, six nav links
- `core/services/api.service.spec.ts`: error helpers
- `shared/pipes/compact-usd.pipe.spec.ts`
- `features/reports/report-export.spec.ts`: CSV and Markdown export, formula-injection guard

---

## Section 3: Application modules

### Module 1: Executive Dashboard

`frontend/src/app/features/dashboard/`

**Existing features**
- Cut-off rail: a large countdown to the desk cut-off (135 minutes after the scenario starts), each market's cut-off as a marker, and open exceptions stacked by severity at each market.
- Filters: asset class toggle (All, Equity, Fixed income), market and counterparty selects.
- Six KPI tiles:
  - Trades processed
  - Settled, with % against the 95% target
  - Unmatched
  - Failed
  - Critical exceptions
  - High-risk exposure
- Charts:
  - Exceptions by type over ten business days
  - Status mix
  - Further charts below these. They render; individual chart accuracy has not been reviewed one by one.
- Priority queue with links to `/exceptions?trade=<id>`.
- "Run investigation" shortcut, plus loading and error states with retry.

**Working functionality**
- Renders live API data, and the countdown ticks. **(B)**
- KPI values matched the dataset: 50 trades, 26 settled, 16 unmatched, 4 failed, 2 critical. **(B)**

**Missing / unverified**
- The filters were browser-verified only *before* the dashboard was rewired to the API. After the rewrite they are **code only**.
- No component tests.

**Known bugs**
- None observed.

**Known limitations**
- The countdown restarts on page reload, because it is anchored to page load time.
- Prior-day history is synthetic and unfiltered.

**Pending improvements**
- Make the countdown persist across reloads, for example anchored to the backend start time or a configured scenario start.
- `TradeDataService.refresh()` is already called after upload/reset (`exceptions.component.ts`), a decision (`resolution.component.ts`) and an investigation run (`workflow.component.ts`). That the dashboard updates afterwards has not been verified in the browser.

**Implementation requirements**
- Keep the computations in the existing `computed()` signals.
- Do not move business rules into the frontend.

**Acceptance criteria**
- Each filter combination updates every KPI and chart consistently.
- The KPI totals equal the counts from `GET /api/trades`.
- The P1 count matches the resolution queue.

### Module 2: Trade Exception Management

`frontend/src/app/features/exceptions/` (blotter and `trade-detail.component.*`)

**Existing features**
- **Header actions:**
  - Upload trade CSV (hidden file input, `.csv`)
  - Reload demo trades
  - Download sample CSV
- **Upload feedback:** success and error notices, with a table of validation issues (row, column, message).
- **Filters:**
  - Trade ID search
  - Exception type
  - Severity
  - Settlement status
  - "Exceptions only" toggle
  - Visible count ("24 of 50 trades")
- **Blotter:** a sortable Material table (default sort: risk score descending) with a paginator. Clicking a row sets `?trade=<id>`.
- **Detail panel:**
  - Our booking compared with the counterparty, field by field, with differences highlighted and the source shown
  - Trade facts
  - Investigation findings, tagged Simulated
  - Audit trail
  - "Go to agent workflow" when the trade is not yet investigated
  - Escape closes the panel

**Working functionality**
- **(B):** the blotter renders with live data, the row click opens the detail panel, and the comparison table, trade details and empty findings state show correctly.
- **(T)** at API level:
  - Upload validation (invalid file gives 422 and keeps existing data; non-CSV is rejected)
  - Search by trade ID

**Missing / unverified (code only)**
- Uploading through the UI
- The validation-issue table rendering
- Download sample CSV
- Each filter applied in the browser
- Sorting and paging
- The detail panel showing findings after an investigation

**Known bugs fixed**
- The detail panel was overlapped by the sticky table header. Fixed by raising its `z-index`, then browser-verified.

**Pending improvements**
- Optional append mode for uploads.
- Upload progress for large files.
- Export the filtered blotter.

**Acceptance criteria**
- Uploading `sample-data/synthetic_trades.csv` loads 50 trades and 24 exceptions.
- Uploading a file with a bad price shows the row and column, and leaves the existing data unchanged.
- Every filter narrows the table and updates the count.
- Deep link `/exceptions?trade=TRD-48476` opens that trade.

### Module 3: AI Investigation Command Center

`frontend/src/app/features/investigation/`

**Existing features**
- Findings list sorted by risk, with priority chip, exception type, counterparty and value.
- "Simulated findings" tag and the investigation number and time.
- Detail header: severity, resolution status, "Trade record" link.
- Four tabs:
  - **Surveillance:** description and supporting evidence
  - **Root cause:** suspected root cause, *Confirmed facts* and *Hypotheses* columns, missing information, narrative
  - **Settlement risk:** score breakdown bars, exposure, penalty, impact
  - **Resolution:** recommendation, steps, team, validation, escalation, human approval note
- Deep link `?trade=<id>`.

**Working functionality**
- **(B):** list, selection by deep link, Surveillance tab and Root cause tab.
- **(T):** facts are separated from hypotheses at agent level.

**Missing / unverified**
- The Settlement risk and Resolution tabs were not opened in the browser (code only).
- The empty state before any investigation has run is not verified.

**Known bugs**
- None observed. The timestamp time zone bug was fixed on 19 Dec 2026.

**Pending improvements**
- Compare findings across investigation runs.
- Let a reviewer mark a hypothesis as confirmed or refuted, with an audit event.

**Acceptance criteria**
- All four tabs render for every exception type.
- The score breakdown components add up to the risk score.
- No hypothesis appears among the confirmed facts.

### Module 4: Interactive Agent Workflow

`frontend/src/app/features/workflow/`

**Existing features**
- Pipeline strip: Trade data, then the 5 agents, then the report, each with a status and a progress ring.
- Agent cards: input summary, output summary, simulated execution time, progress bar, "View output" (formatted output and raw JSON).
- "Run investigation" / "Run investigation again".
- Run status line.
- Snackbar on completion.
- Final panel with links: "Review recommendations", "Open findings", "View report".
- Respects reduced motion.

**Working functionality**
- **(B):** a full run plays back all five agents in order, and the completion snackbar shows 24 exceptions.
- **(T):** the pipeline runs five agents in order.

**Partial**
- The playback is a replay of a completed backend call. If the backend call fails, the error path is code only.

**Missing**
- Live progress from the backend. This would need server-sent events or polling; it is not required while agents are simulated.
- Cancel a run.
- Run on a filtered subset.

**Known issues**
- A layout tweak on 19 Dec 2026 tightened the pipeline node widths. Re-check at roughly 1200 px wide.

**Acceptance criteria**
- A run creates one `investigations` row and five `agent_runs` rows.
- The UI shows each agent's real stored summaries.
- A second run supersedes earlier pending recommendations without touching decided ones (`DECIDED = ("Approved","Resolved")`).

### Module 5: Intelligent Resolution

`frontend/src/app/features/resolution/` (queue and `decision-dialog.component.ts`)

**Existing features**
- **Reviewer:** a name field, persisted in `localStorage`.
- **Summary:** counts for Awaiting approval (with exposure), Approved, Rejected and Resolved, with a "Recommendations are simulated" tag.
- **Queue:**
  - Status tabs: Awaiting approval, Approved, Rejected, Resolved, All
  - Table columns: priority, trade, recommended action, team, value, status
  - Row actions: Approve, Reject, Mark resolved
- **Decision dialog:**
  - Optional comment
  - A reason is required to reject
  - Notice: "This updates only the local prototype…"
- **History:** audit timeline and investigation history.

**Working functionality**
- **(B):** queue renders in risk order; approving with a comment succeeds and shows "approved (prototype only)".
- **(T):**
  - Transitions: approve, then resolve
  - Reject requires a reason (409 without one)
  - Invalid transitions are blocked
  - Audit detail includes "Prototype only: no transaction was sent to any system"

**Missing / unverified (code only)**
- Reject and Mark resolved through the UI.
- Audit timeline and investigation history rendering.
- Status tab switching.
- No authentication, and no separation of duties.

**Known limitations**
- The reviewer name is self-declared.
- Under 1400 px width the action buttons stack vertically (an intentional CSS rule); not visually re-checked.

**Pending improvements**
- Real user identity and roles (pending; needs an authentication decision).
- Bulk approval with confirmation.
- Filter by team.

**Acceptance criteria**
- Each decision changes `resolutions.status` and `trades.resolution_status`, and writes exactly one audit event.
- Rejected items get a new recommendation on the next investigation run.
- No code path calls any external system.

### Module 6: Executive Reporting

`frontend/src/app/features/reports/` (page and `report-export.ts`)

**Existing features**
- A document-style report with eight numbered sections:
  1. Executive summary
  2. Trade exception overview, with an exposure-by-type chart
  3. Settlement risk summary
  4. Root-cause analysis
  5. Priority recommendations
  6. Investigation evidence
  7. Resolution status
  8. Investigation audit trail
- Simulated banner.
- Export: Print or save as PDF (print stylesheet), Markdown, CSV.

**Working functionality**
- **(B):** sections 1 to 5 rendered with correct figures.
- **(T):** CSV and Markdown generation, with formula-injection protection.
- **(T):** `/api/reports/latest` returns 200 after an investigation. The 404 before any investigation is in code.

**Missing / unverified (code only)**
- Sections 6 to 8 in the browser.
- The export buttons in the browser: file download and print preview.
- The "no investigation yet" state.

**Pending improvements**
- Native PDF generation (currently browser print).
- Report history per investigation.
- Scheduled report generation (out of scope for a local prototype).

**Acceptance criteria**
- The figures in the report equal the dashboard and queue counts.
- The Markdown and CSV downloads open correctly.
- Print preview hides the sidebar and top bar and uses a white background.

---

## Section 4: The five AI agents

> **Simulated vs. AI-generated.** Every agent below is a **deterministic mock** in `backend/app/agents/mock_agents.py` (`MockAgentProvider`, `provider_name = "mock"`, `simulated = True`).
> - Outputs come from fixed templates and arithmetic on the input data.
> - **No language model or AI service is called anywhere in the repository.**
> - Every output includes `"simulated": true` and `"notice": "Simulated output from a deterministic mock agent. Not an AI-generated finding."`
> - The UI shows "Simulated" tags wherever the output appears.
> - Execution times are simulated figures, not measured ones.

Common interface: `run_agent(key: AgentKey, context: AgentContext) -> AgentResult` (`backend/app/agents/base.py`). The agents run in a fixed order: `AGENT_SEQUENCE`. Each agent receives `context.prior_outputs` from the agents before it.

### 4.1 Trade Surveillance Agent (`AgentKey.SURVEILLANCE`)

| | |
|---|---|
| Purpose | Identify every open exception in the batch, with supporting evidence |
| Input | `context.trades`: trades already enriched by `trade_processing.enrich`, which include `exception_type` and `evidence` |
| Output | `trades_scanned`, `exceptions_found`, `clean_trades`, `by_type`, `exceptions[]`. Each exception has `trade_id`, `exception_type`, `description`, `evidence`. |
| Simulation logic | Selects open exceptions (exception present and not Resolved) and builds a sentence from the template "type on side of security with counterparty", noting any secondary differing fields. Detection itself is done earlier by `detect_exception`. Simulated duration: 1400 + 20·n ms. |
| Tests | Finds the 24 scenario exceptions; deterministic; labelled simulated |
| Pending | Pattern detection across trades (for example repeated counterparty issues), which a real model could add |
| Future integration | Must return the same structure; facts must be traceable to input fields |

### 4.2 Root Cause Detective (`AgentKey.ROOT_CAUSE`)

| | |
|---|---|
| Purpose | Explain each exception, keeping confirmed facts separate from hypotheses |
| Input | Surveillance output plus trades |
| Output | `findings[]`. Each finding has `trade_id`, `exception_type`, `confirmed_facts[]`, `hypotheses[]` (`statement`, `likelihood`, `status: "Unconfirmed hypothesis"`), `missing_information[]`, `suspected_root_cause`, `investigation_findings`. The output also has `themes[]` (`theme`, `count`). |
| Simulation logic | Facts are generated directly from evidence rows ("Field: our record shows X; source shows Y"). Hypotheses and missing information come from the fixed `ROOT_CAUSES` template per exception type, with likelihood labels such as Likely and Possible. Simulated duration: 2600 + 60·k ms. |
| Tests | Facts separated from hypotheses; all hypotheses unconfirmed |
| Pending | Varying hypotheses using trade context (counterparty history, market); reviewer confirmation of hypotheses |
| Future integration | Model output must be validated so that no hypothesis appears as a fact, and every fact maps to an input field |

### 4.3 Settlement Risk Assessor (`AgentKey.RISK`)

| | |
|---|---|
| Purpose | Score and prioritize exceptions |
| Input | Trades plus `context.risk_config` (from `risk_scoring.RiskConfig.to_dict()`) |
| Output | `assessments[]`. Each has `trade_id`, `risk_score`, `priority`, `severity`, `breakdown` {`exception_type`, `trade_value`, `urgency`}, `minutes_to_cutoff`, `exposure_usd`, `estimated_penalty_usd`, `business_impact`, `operational_impact`, `escalation`. The output also has `by_priority`, `total_exposure_usd`, `scoring_rules`. |
| Simulation logic | Fully rule-based: `risk_scoring.score`.<br>• Type points (max 40)<br>• Value points (max 35, full at $25m notional)<br>• Urgency points (max 25, by minutes to cut-off)<br>Priorities: P1 at 75 and above, P2 at 55, P3 at 35, P4 below. The penalty uses illustrative bps (Equity 1, Fixed income 0.5). Simulated duration: 1500 + 30·k ms. |
| Tests | Thresholds, caps, urgency bands, penalty |
| Pending | Configurable weights through `/api/config` or the UI. The weights are hard-coded constants today. |
| Future integration | Risk scoring should probably **stay rule-based** for transparency; an AI platform might add narrative only. This is a decision for the business. |

### 4.4 Resolution Strategist (`AgentKey.RESOLUTION`)

| | |
|---|---|
| Purpose | Recommend a corrective action, owning team and escalation path |
| Input | Surveillance and risk outputs |
| Output | `recommendations[]`. Each has `trade_id`, `priority`, `recommended_resolution`, `steps[]`, `responsible_team`, `required_validation`, `escalation_path[]`, `human_approval_required: true`, `automated_execution: false`. The output also has `by_team` and `policy`. |
| Simulation logic | Fixed `RESOLUTIONS` template per exception type. The escalation path grows with priority (P1/P2 add Desk supervisor; P1 adds Head of Settlements). Sorted by risk. Simulated duration: 2100 + 50·k ms. |
| Persistence | `investigation_service` creates a `resolutions` row per recommendation. Its `recommended_action` column is filled from `recommended_resolution`. |
| Tests | Always requires human approval; never executes |
| Pending | Recommendations that reflect the specific root-cause hypothesis |
| Future integration | `human_approval_required` and `automated_execution` must be enforced by the app regardless of what a model returns |

### 4.5 Executive Intelligence Agent (`AgentKey.EXECUTIVE`)

| | |
|---|---|
| Purpose | Produce the management summary |
| Input | All four earlier outputs, plus `context.prior_runs` |
| Output | `headline`, `executive_summary`, `total_trades`, `total_exceptions`, `total_exposure_usd`, `by_priority`, `by_type`, `critical_risks[]` (top 3), `root_cause_themes[]` (top 5), `recommended_actions[]`, `audit_trail` |
| Simulation logic | String templates filled with the counts and the top risks. Simulated duration: fixed 1800 ms. |
| Tests | Summary counts match surveillance and risk |
| Pending | Tone and length options; trend comparison against prior days |
| Future integration | Any generated text must be labelled as AI-generated and needing review, and its numbers checked against the computed totals |

---

## Section 5: Future enterprise AI integration

> **Status: Blocked.** Nothing in this section may be built until the approvals in 5.10 are confirmed. This section assumes **no** specific AI platform, API, endpoint, SDK, authentication method or connector capability. The existing integration specification (the `*_INTEGRATION_SPEC.md` file in `docs/`) holds the detailed contract and open questions. Read it together with this section.

### 5.1 Current mock agent architecture

- `AgentProvider` (abstract base class) is defined in `backend/app/agents/base.py`.
- `MockAgentProvider` is the only implementation.
- `get_agent_provider(name)` in `backend/app/agents/factory.py` accepts only `"mock"`. Any other value raises `ValueError`.
- `TR_AGENT_PROVIDER` (default `mock`) selects the provider.
- `investigation_service.run_investigation` calls the provider once per agent, in order. It stores each `AgentResult` and builds findings and resolutions from the outputs.

### 5.2 Agent execution interface (must be preserved)

```python
def run_agent(self, key: AgentKey, context: AgentContext) -> AgentResult
```

| `AgentContext` field | Content |
|---|---|
| `trades` | `list[dict]` |
| `risk_config` | `dict` |
| `prior_outputs` | `dict[AgentKey, dict]` |
| `prior_runs` | `list[dict]` |

| `AgentResult` field | Content |
|---|---|
| `key`, `name` | Which agent |
| `status` | `"Completed"` or `"Failed"` |
| `input_summary`, `output_summary` | One sentence each |
| `output` | `dict` |
| `duration_ms` | `int` |
| `simulated` | `bool` |

### 5.3 Future adapter requirements

1. A new class implementing `AgentProvider`. It may replace the empty stub adapter class in `backend/app/agents/` (the module whose `run_agent` raises `NotImplementedError`), or be a new, generically named module.
2. Return the **same output structure per agent** as the mock (Section 4), so the services and UI work unchanged.
3. Set `simulated = False` only after the integration tests in 5.9 pass.
4. Register it in `factory.py` behind a new `TR_AGENT_PROVIDER` value. Keep `mock` available and as the default.
5. Do not change `MockAgentProvider`. It remains the reference implementation and the offline fallback.

### 5.4 Integration dependencies (to be confirmed)

- The supported integration method of the authorized AI platform: unknown.
- Network access from the hosting environment to that platform: unknown.
- Approved models and any prompt or agent registry: unknown.
- Data classification rules for trade fields: unknown.

### 5.5 Authentication requirements (to be confirmed)

The authentication method, how credentials are issued, rotated and stored, and per-user or per-application access controls are all **unknown and must not be assumed**.

Whatever is chosen:
- Credentials go in environment variables or an approved secrets store.
- They never go in code, `.env.example` or Git.

### 5.6 Security considerations

- **Data minimization:** send only the fields the approved policy allows. Masking or tokenization may be required.
- **No execution:** the app must never forward a recommendation to any settlement, booking or messaging system.
- **Output handling:** treat model output as untrusted input. Validate it against a schema before storing it, and escape it when rendering. Angular escapes interpolated text by default; keep it that way and avoid `innerHTML` bindings.
- **Repository hygiene:** the repository is hosted on a public Git service. Never commit configuration, credentials, real data or internal documents.

### 5.7 API communication requirements

- Unknown until the integration method is confirmed.
- The adapter must enforce timeouts and avoid blocking the server indefinitely.
- Consider running the investigation as a background job if real latency is high. This is a design change from today's single synchronous request.

### 5.8 Error handling, logging and audit

| Concern | Requirement |
|---|---|
| Failure or timeout | Return `status="Failed"` with a plain summary. The investigation records it, and the UI shows it. Never present a partial result as complete. |
| Fallback to mock | Only if policy allows. The fallback results must then be labelled simulated. |
| Validation failure | Reject output that marks a hypothesis as confirmed, or sets `automated_execution` to anything other than `false`, or is missing required fields |
| Logging | Log provider, agent, duration and status. Log trade data or prompts only if an approved policy allows it. |
| Audit | Keep the existing per-run storage (`agent_runs`) and decision audit (`audit_events`). Add the provider name and a model or version identifier if one is available. |

### 5.9 Integration testing (before `simulated = False`)

1. Schema validation passes for all five agents on the synthetic dataset.
2. Every confirmed fact traces to an input field (automated check plus a sampled manual review).
3. No output can bypass human approval.
4. Failure and timeout cases produce `Failed` runs.
5. A subject-matter expert has reviewed the results against agreed accuracy expectations.
6. The existing 37 backend tests still pass, plus new adapter tests using a fake platform client. These must not call a real service in CI.

### 5.10 Human approval controls (non-negotiable)

- Every recommendation stays in "Awaiting approval" until a person decides.
- A rejection needs a reason.
- Decisions update only the local prototype database.
- **Required approvals before any integration work:**
  - Authorization to integrate
  - Information security review
  - Data classification
  - AI or model governance review
  - Explicit approval for any non-synthetic data
  - Approval for hosting or sharing outside a local machine

---

## Section 6: Future environment migration

> Do not assume that approval to migrate, host or integrate has been granted. Confirm it first.

### 6.1 Repository migration prerequisites

- Access to the Git repository, and permission to clone it into the target environment.
- Confirmation that the target environment allows Python and Node tooling and package downloads from public registries (PyPI, npm). If it does not, an approved internal mirror is needed.
- Fonts load from an external web font service (`frontend/src/index.html`). In a restricted network, self-host them or accept fallback fonts.

### 6.2 Development environment setup

| Tool | Version used | Minimum (stated, untested) |
|---|---|---|
| Python | 3.14 | 3.11 (`StrEnum` requires 3.11+) |
| Node.js | 24.15 | 20 |
| npm | bundled with Node | — |
| Angular CLI | 21.2.8 (global, optional) | Use `npx ng` |
| Git | any recent | — |

### 6.3 Dependency installation

```powershell
# from the repository root
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
cd ..\frontend
npm install
```

On macOS or Linux, use `.venv/bin/python` instead of `.venv\Scripts\python`.

### 6.4 Environment variables

Copy `backend/.env.example` to `backend/.env`.

| Variable | Default | Notes |
|---|---|---|
| `TR_APP_ENV` | `local` | |
| `TR_API_HOST` / `TR_API_PORT` | `127.0.0.1` / `8000` | |
| `TR_DATABASE_URL` | `backend/tradresolve.db` (SQLite) | Optional |
| `TR_CORS_ALLOWED_ORIGINS` | `http://localhost:4200` | Comma-separated |
| `TR_AGENT_PROVIDER` | `mock` | Only valid value today |
| `TR_MAX_UPLOAD_BYTES` | `2000000` | |
| `TR_MAX_UPLOAD_ROWS` | `5000` | |

The `TR_` prefix is deliberate. A machine-wide `DATABASE_URL` pointing at another database once broke startup. Never remove the prefix.

The frontend API base URL is `/api` (`frontend/src/environments/environment.ts`). It is forwarded by `frontend/proxy.conf.json` to `http://127.0.0.1:8000`.

### 6.5 Database initialization

Automatic. On startup, `main.py` creates the tables and loads `sample-data/synthetic_trades.csv` if the database is empty.

To regenerate the CSV:
```powershell
backend\.venv\Scripts\python backend\scripts\generate_synthetic_trades.py
```

To reset the data, use "Reload demo trades" in the UI, or stop the backend and delete `backend/tradresolve.db`.

### 6.6 Startup commands

```powershell
# Terminal 1: backend (from repository root)
cd backend
.venv\Scripts\python -m uvicorn app.main:app --port 8000
```

```powershell
# Terminal 2: frontend
cd frontend
npm start
```

Open http://localhost:4200. API docs are at http://127.0.0.1:8000/docs, and the health check at `/api/health`.

The root `README.md` currently uses absolute paths (`C:\dev\tradresolve-ai\...`) from the original machine. Use the relative paths above.

### 6.7 Security requirements

- Commit no `.env` or `*.db` files. Both are git-ignored; keep it that way.
- Use synthetic data only.
- The API has **no authentication**. Bind it to `127.0.0.1` only (the default) and do not expose it on a network.

### 6.8 Testing requirements

```powershell
backend\.venv\Scripts\python -m pytest backend
```

```powershell
cd frontend
npx ng test --watch=false
npx ng build
```

All three must pass before and after every change.

### 6.9 Deployment prerequisites (not started)

- Approval to host.
- Authentication in front of the app.
- A production ASGI server setup and static hosting for `frontend/dist/frontend`.
- A production replacement for the dev proxy: a reverse proxy, or CORS configuration.
- A database choice beyond SQLite, if there will be multiple users.
- Migrations.
- Pinned dependencies.
- Container images, if required.

---

## Section 7: Complete pending work checklist

### Phase 1 to 2: environment and architecture
- ~~Angular 21 workspace with Material and ECharts~~ (T: build and spec)
- ~~FastAPI project with `TR_` settings and `.env.example`~~ (T)
- ~~`.gitignore` / `.gitattributes` excluding secrets, databases, build output~~ (inspected)
- Pin backend dependency versions (pending)
- Replace the default Angular CLI text in `frontend/README.md` and expand the stub `backend/README.md` (pending)

### Module 1: Executive Dashboard
- ~~Live KPIs from the API~~ (B)
- ~~Cut-off rail and countdown~~ (B)
- Filters re-verified after the API rewrite (unverified)
- Countdown persists across reloads (pending)
- Component tests (pending)

### Module 2: Trade Exception Management
- ~~Blotter with live data~~ (B)
- ~~Trade detail panel with booking-vs-counterparty comparison~~ (B)
- ~~CSV validation with row and column issues, all-or-nothing load~~ (T)
- ~~Non-CSV upload rejected~~ (T)
- UI upload of a valid file (unverified)
- UI display of validation issues (unverified)
- Download sample CSV (unverified)
- Filters, sort and paging in the browser (unverified)
- Detail panel showing findings after an investigation (unverified)
- Append-mode upload (pending, optional)

### Module 3: Investigation Command Center
- ~~Findings list and deep link~~ (B)
- ~~Surveillance and Root cause tabs~~ (B)
- ~~Facts separated from hypotheses~~ (T)
- Settlement risk and Resolution tabs in the browser (unverified)
- Empty state before the first investigation (unverified)
- Reviewer confirmation of hypotheses (pending)

### Module 4: Agent Workflow
- ~~Five agents run in order and are stored~~ (T)
- ~~Playback and completion in the UI~~ (B)
- Error path when the run fails (unverified)
- Layout check at about 1200 px after the width tweak (unverified)
- Live progress streaming (pending, optional)

### Module 5: Intelligent Resolution
- ~~Approve via UI~~ (B)
- ~~Transition rules, reject reason, audit detail~~ (T)
- Reject via UI (unverified)
- Mark resolved via UI (unverified)
- Audit timeline and investigation history rendering (unverified)
- Authentication and separation of duties (pending)

### Module 6: Executive Reporting
- ~~Report sections 1 to 5 render with correct figures~~ (B)
- ~~CSV and Markdown generation with injection guard~~ (T)
- Sections 6 to 8 in the browser (unverified)
- Export buttons download files; print preview (unverified)
- "No investigation yet" state (unverified)

### Phase 11: testing, documentation, Git
- ~~Backend unit and API tests (37)~~ (T)
- ~~Frontend unit tests (11)~~ (T)
- ~~README, ARCHITECTURE, DEMO_SCRIPT, integration spec~~ (inspected)
- Fix the README absolute paths (pending)
- Fix the field name in the integration spec: it says `recommended_action` for the Resolution agent output, but the code uses `recommended_resolution` (pending)
- End-to-end tests (pending)
- CI pipeline (pending)
- Responsive and accessibility checks (pending)

### Phase 12: future AI integration preparation
- ~~Provider interface and factory~~ (T)
- ~~Adapter stub that refuses to run~~ (T)
- ~~Integration specification with open questions and approvals~~ (inspected)
- Output JSON schemas per agent, for validating future adapter output (pending; can be built now against the mock)
- Real adapter (**blocked** on approvals)

---

## Section 8: Development priorities

**Priority 1: Critical missing functionality**
1. Run the unverified UI paths and fix any defects found: upload, reject, resolve, filters, exports, the remaining tabs and report sections. No real functionality is known to be missing; the risk is untested paths.
2. Fix the README's absolute paths so a new environment can start the app.

**Priority 2: Frontend and backend integration**
1. Verify in the browser that pages show current data after uploads, investigations and decisions. `TradeDataService.refresh()` is already called in all three places; this is a verification task, not new code.
2. Verify the UI error paths: backend down, a failed investigation, a 409 on a decision.
3. Make the countdown persist across reloads.

**Priority 3: AI agent functionality and investigation workflows**
1. Define JSON schemas for each agent output (Section 4) and validate the mock output against them in tests.
2. Optional: let reviewers confirm or refute hypotheses, with audit.
3. Optional: configurable risk weights, exposed read-only today via `/api/config`.

**Priority 4: Future enterprise AI integration preparation** (approval-gated)
1. Correct the field name in the integration spec.
2. Collect answers to the spec's open questions and secure the approvals. Write no adapter code before then.

**Priority 5: Testing, security, documentation and deployment readiness**
1. End-to-end tests for the main demo path.
2. CI running pytest, `ng test` and `ng build`.
3. Pin backend dependencies; add database migrations.
4. Accessibility and responsive review.
5. An authentication design, needed before any shared hosting.
6. Update `frontend/README.md` and `backend/README.md`.

---

## Section 9: Development continuation instructions

> When opening this repository in a new development environment, first read this document and inspect the existing application.
> Do not restart development from scratch.
> Preserve all verified working functionality.
> Identify completed, partially completed and pending tasks.
> Continue development from the current implementation.
> Complete one manageable task at a time.
> Provide exact file paths, complete working code, commands and testing instructions.
> Verify each feature before proceeding.
> Do not overwrite existing working functionality.
> Use synthetic data until other data usage is explicitly authorized.
> Keep mock AI agents independent from future enterprise AI integrations.
> Do not invent unsupported integration capabilities.

Additional project-specific rules:
- Keep business rules in the backend services. Change them together with their tests.
- Keep the `TR_` environment prefix.
- Keep every simulated output labelled, and keep the "Simulated" tags in the UI.
- Never add code that sends a recommendation, correction or instruction to any external system.
- Before committing, run the three commands in Section 6.8.
- Do not push, publish or deploy without the repository owner's explicit instruction.

---

## Section 10: Final handover checklist

### 10.1 Overall readiness

| Dimension | Rating |
|---|---|
| Local demo of the main path | **Ready.** Verified in the browser on 19 Dec 2026. |
| Full UI verification | **Partial.** See the unverified items in Section 7. |
| Automated testing | **Partial.** Unit and API tests are strong; there are no UI page or end-to-end tests. |
| Multi-user or hosted use | **Not ready.** No authentication, SQLite, no deployment setup. |
| Real AI integration | **Blocked.** Approvals required; interface ready. |

### 10.2 Verified completed features

- CSV parsing and validation; exception detection; risk scoring.
- Simulated five-agent pipeline; resolution state machine with audit.
- Report data and export functions.
- Every page renders live data.
- Main path: investigate, review findings, approve, view report.

### 10.3 Known technical issues

1. The README uses absolute Windows paths from the original machine.
2. In the integration specification (`docs/*_INTEGRATION_SPEC.md`) section 3.2, the Resolution agent field is listed as `recommended_action`; the actual output key is `recommended_resolution`. (`recommended_action` is the column name in the `resolutions` table.)
3. On the first `npm start`, the Vite dev server may return "504 Outdated Optimize Dep" and show a blank page until a refresh. This is development-only.
4. The countdown resets on page reload.
5. Reviewer identity is self-declared, and the investigation actor is hard-coded.
6. There are no database migrations.
7. Backend dependencies are unpinned.
8. DeprecationWarnings are suppressed in `backend/pytest.ini`; they should be reviewed.

### 10.4 Missing dependencies

None required to run locally.

Not yet added:
- An end-to-end test framework
- A migration tool
- An authentication library
- CI configuration

### 10.5 AI integration readiness

- The interface, factory, stub, labelling and approval controls are in place.
- Output schemas are not yet formalized.
- No platform details are known, and none are assumed.

### 10.6 Security considerations

- Synthetic data only.
- No secrets in the repository; a scan on 19 Dec 2026 found none.
- The API is unauthenticated and bound to localhost by default.
- The repository is public, so commit nothing sensitive.
- Uploads are limited by `TR_MAX_UPLOAD_BYTES` and `TR_MAX_UPLOAD_ROWS`.

### 10.7 Testing status

- 37/37 backend tests and 11/11 frontend tests pass.
- The production build passes.
- Manual browser verification covers the main path only.

### 10.8 Recommended next development task

**Do a scripted manual verification pass of every item marked "unverified" in Section 7.** Fix any defects found, then turn the same steps into end-to-end tests. Fix the README paths and the field name in the integration spec in the same pass, because they are small and affect anyone starting in a new environment.

---

## Section 11: Development phase tracking

| # | Phase | Status |
|---|---|---|
| 1 | Development environment setup | Complete |
| 2 | Angular application setup and architecture | Complete |
| 3 | Professional executive dashboard | Complete, filters need re-verification |
| 4 | Trade exception management screens | Built, partially verified |
| 5 | Synthetic CSV data and trade processing | Complete |
| 6 | FastAPI backend and SQLite database | Complete for local use |
| 7 | Five simulated AI agents | Complete (simulated) |
| 8 | Interactive investigation workflow | Complete, partially verified |
| 9 | Resolution approval and audit trail | Complete at API level, partially verified in UI |
| 10 | Executive reporting | Built, partially verified |
| 11 | Testing, documentation and Git commits | Partial |
| 12 | Future enterprise AI integration preparation | Preparation complete; integration blocked |

### Phase 1: Development environment setup
- **Status:** Complete.
- **Completed:**
  - Repository structure (`frontend/`, `backend/`, `sample-data/`, `docs/`)
  - Python virtual environment
  - npm dependencies
  - `.gitignore` and `.gitattributes`
  - The project was moved to a short path because Windows' 260-character path limit broke the build tool.
- **Pending:** pin backend versions.
- **Dependencies:** none.
- **Evidence:** the build and both test suites run.
- **Next:** pin dependencies.

### Phase 2: Angular application setup and architecture
- **Status:** Complete.
- **Completed:**
  - Standalone and zoneless app
  - Lazy routes
  - Shell layout
  - Material theme and design tokens
  - API service and shared state
- **Pending:** replace the default `frontend/README.md`.
- **Dependencies:** Phase 1.
- **Evidence:** `app.spec.ts` (2 tests); build passes.
- **Next:** documentation only.

### Phase 3: Professional executive dashboard
- **Status:** Complete, with filters to re-verify.
- **Completed:** see Module 1.
- **Pending:** filter re-verification, countdown persistence, component tests.
- **Dependencies:** Phases 5 and 6, for data.
- **Evidence:** browser check on 19 Dec 2026.
- **Next:** verify the filters.

### Phase 4: Trade exception management screens
- **Status:** Built, partially verified.
- **Completed:** blotter, filters, upload controls, detail panel.
- **Pending:** browser verification of upload, filters and sample download.
- **Dependencies:** Phase 6.
- **Evidence:** browser check (blotter, panel); API tests (upload rules).
- **Next:** verification pass.

### Phase 5: Synthetic CSV data and trade processing
- **Status:** Complete.
- **Completed:**
  - Generator: seeded, 50 trades, fictional names, `XX` ISINs
  - Validation, detection, enrichment, scoring
- **Pending:** none required.
- **Dependencies:** none.
- **Evidence:** 19 tests in `test_trade_processing.py` and `test_risk_scoring.py`.
- **Next:** none.

### Phase 6: FastAPI backend and SQLite database
- **Status:** Complete for local use.
- **Completed:** 17 endpoints, 6 tables, UTC timestamps, CORS, upload limits, health endpoint.
- **Pending:** migrations, authentication, production server setup.
- **Dependencies:** Phase 5.
- **Evidence:** 8 API tests; endpoints exercised from the UI.
- **Next:** add migrations when the schema next changes.

### Phase 7: Five simulated AI agents
- **Status:** Complete, as simulations.
- **Completed:**
  - Provider interface, mock provider, factory, stub adapter
  - Simulated labelling on every output
- **Pending:** formal output schemas.
- **Dependencies:** Phases 5 and 6.
- **Evidence:** 9 tests in `test_agents.py`.
- **Next:** write the JSON schemas and validate the mock output against them.

### Phase 8: Interactive investigation workflow
- **Status:** Complete, partially verified.
- **Completed:** workflow playback page and investigation center.
- **Pending:**
  - Error path check
  - Risk and Resolution tabs check
  - Optional live progress
- **Dependencies:** Phase 7.
- **Evidence:** browser run of all five agents; Root cause tab.
- **Next:** verification pass.

### Phase 9: Resolution approval and audit trail
- **Status:** Complete at API level, partially verified in the UI.
- **Completed:** state machine, decision dialog, audit events, queue.
- **Pending:**
  - Reject and Resolve in the UI
  - Audit timeline rendering
  - Authentication and roles
- **Dependencies:** Phase 7.
- **Evidence:** `test_full_workflow_investigate_approve_resolve` and `test_reject_needs_a_reason_and_invalid_transitions_blocked`; approval in the browser.
- **Next:** verification pass, then an authentication design.

### Phase 10: Executive reporting
- **Status:** Built, partially verified.
- **Completed:** eight-section report; print, Markdown and CSV export.
- **Pending:** browser check of sections 6 to 8, the downloads and print preview.
- **Dependencies:** Phases 7 and 9.
- **Evidence:** `report-export.spec.ts`; `test_report_available_after_investigation`; browser view of sections 1 to 5.
- **Next:** verification pass.

### Phase 11: Testing, documentation and Git commits
- **Status:** Partial.
- **Completed:**
  - 48 automated tests
  - README, architecture, demo script, integration spec and this handover
  - 7 commits on `main`
- **Pending:**
  - End-to-end tests and CI
  - README path fix and spec field-name fix
  - Sub-README updates
- **Dependencies:** none.
- **Evidence:** test runs on 19 Dec 2026; `git log`.
- **Next:** the documentation fixes, then end-to-end tests and CI.

### Phase 12: Future enterprise AI integration preparation
- **Status:** Preparation complete; integration blocked.
- **Completed:**
  - Provider interface
  - Stub adapter that refuses to run
  - Integration specification listing approvals and open questions
  - Human approval controls enforced in the services
- **Pending:**
  - Output schemas
  - Answers to the open questions
  - Approvals
  - Then, and only then, the adapter
- **Dependencies:** external approvals (Section 5.10).
- **Evidence:** `test_factory_only_offers_mock` and the adapter-not-implemented test in `backend/tests/test_agents.py`.
- **Next:** prepare the output schemas. Build nothing platform-specific.
