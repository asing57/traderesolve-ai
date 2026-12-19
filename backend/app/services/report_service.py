"""Builds the executive report from the latest investigation and current decisions."""
from collections import Counter

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import AuditEvent, Finding, Investigation, Resolution, Trade
from .trade_store import trade_to_dict


def latest_report(db: Session) -> dict | None:
    inv = db.scalar(select(Investigation).where(Investigation.status == "Completed")
                    .order_by(Investigation.id.desc()).limit(1))
    if inv is None:
        return None
    trades = {t.trade_id: t for t in db.scalars(select(Trade))}
    findings = list(db.scalars(select(Finding).where(Finding.investigation_id == inv.id)))
    findings.sort(key=lambda f: -f.risk["risk_score"])
    resolutions = {r.trade_id: r for r in db.scalars(select(Resolution).order_by(Resolution.id))}

    status_counts = Counter(t.resolution_status for t in trades.values() if t.exception_type)
    priorities = []
    for f in findings:
        t = trades.get(f.trade_id)
        r = resolutions.get(f.trade_id)
        priorities.append({
            "trade_id": f.trade_id,
            "security": t.security if t else "",
            "counterparty": t.counterparty if t else "",
            "exception_type": f.surveillance["exception_type"],
            "priority": f.risk["priority"],
            "severity": f.risk["severity"],
            "risk_score": f.risk["risk_score"],
            "exposure_usd": f.risk["exposure_usd"],
            "suspected_root_cause": f.root_cause["suspected_root_cause"],
            "confirmed_facts": f.root_cause["confirmed_facts"],
            "missing_information": f.root_cause["missing_information"],
            "recommended_resolution": f.resolution["recommended_resolution"],
            "responsible_team": f.resolution["responsible_team"],
            "evidence": f.surveillance["evidence"],
            "resolution_status": t.resolution_status if t else None,
            "decided_by": r.decided_by if r else None,
            "comment": r.comment if r else None,
        })
    events = db.scalars(select(AuditEvent).order_by(AuditEvent.id.desc()).limit(40))
    return {
        "investigation_id": inv.id,
        "generated_at": inv.created_at.isoformat(),
        "provider": inv.provider,
        "simulated": inv.simulated,
        "executive": inv.executive_output,
        "resolution_status": dict(status_counts),
        "priorities": priorities,
        "trades": [trade_to_dict(t) for t in trades.values()],
        "audit_trail": [{"ts": e.ts.isoformat(), "actor": e.actor, "action": e.action, "detail": e.detail} for e in events],
    }
