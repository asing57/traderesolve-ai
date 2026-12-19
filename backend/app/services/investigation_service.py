"""Runs the five-agent investigation pipeline and stores every result."""
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..agents.base import AGENT_SEQUENCE, AgentContext, AgentKey, AgentProvider
from ..models import AgentRun, Finding, Investigation, Resolution, Trade
from . import audit, risk_scoring
from .trade_store import trade_to_dict

DECIDED = ("Approved", "Resolved")  # rejected items get a fresh recommendation on the next run


def run_investigation(db: Session, provider: AgentProvider, actor: str) -> Investigation:
    trades = [trade_to_dict(t) for t in db.scalars(select(Trade).order_by(Trade.trade_id))]
    ctx = AgentContext(trades=trades, risk_config=risk_scoring.DEFAULT_RISK_CONFIG.to_dict())

    inv = Investigation(provider=provider.provider_name, simulated=provider.simulated,
                        trades_scanned=len(trades), exceptions_count=0, total_duration_ms=0, status="Running")
    db.add(inv)
    db.flush()
    audit.record(db, actor, "Investigation started", "investigation", inv.id,
                 f"Provider '{provider.provider_name}' (simulated={provider.simulated}) on {len(trades)} trades")

    total = 0
    for seq, key in enumerate(AGENT_SEQUENCE, start=1):
        result = provider.run_agent(key, ctx)
        ctx.prior_outputs[key] = result.output
        ctx.prior_runs.append({"agent": result.name, "status": result.status, "duration_ms": result.duration_ms,
                               "output_summary": result.output_summary})
        total += result.duration_ms
        db.add(AgentRun(investigation_id=inv.id, sequence=seq, agent_key=key.value, agent_name=result.name,
                        status=result.status, input_summary=result.input_summary,
                        output_summary=result.output_summary, output=result.output, duration_ms=result.duration_ms))
        audit.record(db, result.name, "Agent completed", "investigation", inv.id,
                     f"{result.output_summary} (simulated, {result.duration_ms} ms)")

    exec_out = ctx.prior_outputs[AgentKey.EXECUTIVE]
    exec_out["audit_trail"] = ctx.prior_runs  # include the executive agent itself
    _store_findings(db, inv, ctx)

    inv.exceptions_count = ctx.prior_outputs[AgentKey.SURVEILLANCE]["exceptions_found"]
    inv.total_duration_ms = total
    inv.executive_output = exec_out
    inv.status = "Completed"
    audit.record(db, actor, "Investigation completed", "investigation", inv.id,
                 f"{inv.exceptions_count} exceptions investigated; recommendations sent for human approval")
    db.commit()
    return inv


def _store_findings(db: Session, inv: Investigation, ctx: AgentContext) -> None:
    def index(key: AgentKey, list_key: str) -> dict:
        return {x["trade_id"]: x for x in ctx.prior_outputs[key][list_key]}

    surv = index(AgentKey.SURVEILLANCE, "exceptions")
    rc = index(AgentKey.ROOT_CAUSE, "findings")
    risk = index(AgentKey.RISK, "assessments")
    res = index(AgentKey.RESOLUTION, "recommendations")
    trades = {t.trade_id: t for t in db.scalars(select(Trade).where(Trade.trade_id.in_(list(surv))))}

    # Earlier recommendations that nobody decided on are replaced by this run's
    db.execute(delete(Resolution).where(Resolution.status == "Awaiting approval"))

    for tid in surv:
        db.add(Finding(investigation_id=inv.id, trade_id=tid, surveillance=surv[tid],
                       root_cause=rc[tid], risk=risk[tid], resolution=res[tid]))
        trade = trades[tid]
        trade.risk_score = risk[tid]["risk_score"]
        trade.priority = risk[tid]["priority"]
        trade.severity = risk[tid]["severity"]
        if trade.resolution_status in DECIDED:
            continue  # keep the human decision already made
        db.add(Resolution(trade_id=tid, investigation_id=inv.id,
                          recommended_action=res[tid]["recommended_resolution"],
                          responsible_team=res[tid]["responsible_team"],
                          risk_score=risk[tid]["risk_score"], priority=risk[tid]["priority"]))
        trade.resolution_status = "Awaiting approval"
