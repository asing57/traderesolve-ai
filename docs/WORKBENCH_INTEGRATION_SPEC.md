# Workbench integration specification (draft)

**Status:** Draft for discussion. Nothing in this document has been implemented or confirmed.
**Scope:** What would be needed to replace TradeResolve AI's simulated agents with agents running on an authorized enterprise AI platform (referred to here as "Workbench").

## 1. Ground rules

- This document makes **no assumptions** about how Workbench works. It does not assume REST APIs, endpoints, authentication methods, SDKs, connectors, data formats or rate limits. Each of these is listed as an open question in section 6.
- No Workbench configuration, credentials, client data or internal documents were used to build the prototype or write this document.
- The prototype runs only on simulated agents (`TR_AGENT_PROVIDER=mock`). `WorkbenchAgentAdapter` in `backend/app/agents/workbench_adapter.py` is an empty placeholder that raises `NotImplementedError` on purpose.
- Integration work starts only after the approvals in section 5 are confirmed.

## 2. Where an integration would plug in

The application calls agents through one interface (`backend/app/agents/base.py`):

```python
class AgentProvider(ABC):
    provider_name: str
    simulated: bool

    def run_agent(self, key: AgentKey, context: AgentContext) -> AgentResult: ...
```

`backend/app/agents/factory.py` picks the provider from `TR_AGENT_PROVIDER`. An approved adapter would:

1. Implement `run_agent` for each of the five `AgentKey` values.
2. Set `simulated = False` only after the integration passes the acceptance tests in section 7.
3. Be registered in the factory under a new provider name.

Nothing else would change: the UI, database, workflow, approval rules, audit trail and reports stay as they are.

## 3. Data contract the adapter must honour

### 3.1 Input (`AgentContext`)

| Field | Content |
|---|---|
| `trades` | List of trade dictionaries. Every exception trade includes `exception_type` and `evidence` (field, our value, their value, source), along with the risk score and priority. |
| `risk_config` | Scoring weights and thresholds (from `risk_scoring.RiskConfig`) |
| `prior_outputs` | Outputs of the agents that already ran in this investigation, by `AgentKey` |
| `prior_runs` | Name, status and duration of earlier agent runs |

**Data minimisation question.** Which of these fields may be sent to the platform at all? See Q-D1 to Q-D3.

### 3.2 Output (`AgentResult`)

| Field | Requirement |
|---|---|
| `status` | `Completed` or `Failed` |
| `input_summary`, `output_summary` | One plain-language sentence each, shown in the workflow screen |
| `output` | A JSON object with the same structure the mock agent produces for that key (see below) |
| `duration_ms` | Measured execution time |
| `simulated` | `False` only for verified real results |

What each agent's `output` must contain (the mock agents in `backend/app/agents/mock_agents.py` are the reference):

| Agent | Required content |
|---|---|
| Surveillance | `exceptions`: one entry per exception, with type, summary and evidence; counts by type |
| Root cause | Per exception:<br>• `confirmed_facts` (must be traceable to the input data)<br>• `hypotheses` (each with a likelihood label, never presented as confirmed)<br>• `missing_information`<br>• `suspected_root_cause`<br>• `investigation_findings` (plain-language summary) |
| Risk | Per exception: score, priority, a breakdown of the score into components, estimated penalty |
| Resolution | Per exception:<br>• `recommended_action`, `responsible_team`, `steps`<br>• `human_approval_required: true`<br>• `automated_execution: false` |
| Executive | `headline`, `executive_summary`, totals, `critical_risks`, `root_cause_themes`, `recommended_actions` |

### 3.3 Rules that may not change

1. **No execution.** A recommendation is never executed by the platform or by the app. A person must approve it in the resolution queue.
2. **Facts vs. hypotheses.** Model output must keep confirmed facts (taken from input data) separate from hypotheses. If the output cannot be validated against this structure, it is rejected (see 4.3).
3. **Labelling.** Results are labelled simulated until the acceptance tests pass. After that, they are labelled "AI-generated, requires human review", never presented as verified fact.
4. **Audit.** Every agent run is stored with its input summary, output, provider name and duration. Every decision records the reviewer and the time.

## 4. Behaviour the adapter needs

### 4.1 Configuration

All settings come from `TR_`-prefixed environment variables or a secrets store approved by the platform owners. No credentials go in code, in `.env.example`, or in Git.

### 4.2 Failure handling

- If a call fails or times out, the adapter returns `status="Failed"` with a plain-language summary. The investigation records the failure.
- Whether to fall back to the mock provider is a policy decision (Q-O3). If fallback is used, results must be labelled simulated.

### 4.3 Output validation

- Validate every response against the output structure in 3.2 before storing it.
- Reject any output that marks a hypothesis as confirmed, or sets `automated_execution` to anything other than `false`.

### 4.4 Logging

- Log provider, agent, duration and status.
- Do not log full trade data or model prompts unless an approved policy allows it (Q-D4).

## 5. Approvals required before any work starts

| # | Approval | Typical owner (to be confirmed) |
|---|---|---|
| A1 | Authorization to integrate this prototype with Workbench | Platform owner / business sponsor |
| A2 | Information security review of the data flow | Information security |
| A3 | Data classification of trade fields to be sent | Data governance |
| A4 | Approval for any use of client or real trade data, if ever proposed | Compliance / data owner |
| A5 | Model risk / AI governance review | Model risk or AI governance function |
| A6 | Approval to host, publish or share the code outside the local machine | As required by company policy |

## 6. Open questions for the platform owners

**Integration method**
- Q-I1. Which integration methods does Workbench officially support for an external application? For example: an API, an SDK, a connector, a file exchange, or none.
- Q-I2. Is there a sandbox or non-production environment for prototypes?
- Q-I3. Can one request run a multi-step agent chain, or must each agent be called separately?

**Authentication and access**
- Q-A1. Which authentication method is supported for applications?
- Q-A2. How are credentials issued, rotated and stored?
- Q-A3. What access controls apply per user and per application?

**Data**
- Q-D1. Which data classifications may be sent to the platform?
- Q-D2. Is data retained by the platform? If so, for how long and where?
- Q-D3. Must data be masked or tokenised first? Which fields?
- Q-D4. What may be logged on each side?

**Models and outputs**
- Q-M1. Which models are approved for this use case?
- Q-M2. Is structured (JSON) output supported or enforced?
- Q-M3. Is there an approved prompt or agent registry, with version control?
- Q-M4. What evaluation evidence is required before the "simulated" label can be removed?

**Operations**
- Q-O1. What are the latency, rate limits and cost model?
- Q-O2. Who supports the integration, and how are incidents raised?
- Q-O3. If the platform is unavailable, is falling back to rule-based (simulated) output acceptable?

## 7. Acceptance tests before `simulated = False`

1. Every output passes structure validation for all five agents on the synthetic dataset.
2. Every `confirmed_fact` can be traced to a field in the input trade data. A sampled manual review finds zero untraceable facts.
3. No output sets `automated_execution` to `true` or skips human approval.
4. Failures and timeouts produce `Failed` runs. They never produce partial results presented as complete.
5. Results are reviewed by a subject-matter expert. Accuracy expectations are agreed with the business sponsor.
6. The existing pytest suite still passes, plus new tests written for the adapter.

## 8. Suggested next steps

1. Share this draft internally with the relevant owners, through approved channels only.
2. Collect answers to section 6.
3. Obtain the approvals in section 5.
4. Only then design the adapter, against the documented, supported method. Test it on synthetic data first.
