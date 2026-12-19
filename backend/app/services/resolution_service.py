"""Human approval workflow. Decisions update ONLY this local prototype.

Nothing here sends instructions to any bank, market or settlement system.
"""
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Resolution, Trade, utcnow
from . import audit

# Allowed status changes: current status -> {action: new status}
TRANSITIONS: dict[str, dict[str, str]] = {
    "Awaiting approval": {"approve": "Approved", "reject": "Rejected"},
    "Approved": {"resolve": "Resolved"},
}


class TransitionError(ValueError):
    pass


def decide(db: Session, resolution_id: int, action: str, reviewer: str, comment: str | None) -> Resolution:
    res = db.get(Resolution, resolution_id)
    if res is None:
        raise LookupError(f"Resolution {resolution_id} not found")
    allowed = TRANSITIONS.get(res.status, {})
    if action not in allowed:
        raise TransitionError(f"Cannot {action} a recommendation that is '{res.status}'")
    if action == "reject" and not (comment and comment.strip()):
        raise TransitionError("A reason is required to reject a recommendation")

    res.status = allowed[action]
    res.decided_by = reviewer
    res.decided_at = utcnow()
    res.comment = (comment or "").strip() or None
    trade = db.scalar(select(Trade).where(Trade.trade_id == res.trade_id))
    if trade:
        trade.resolution_status = res.status
    audit.record(db, reviewer, f"Recommendation {res.status.lower()}", "resolution", res.trade_id,
                 f"{res.recommended_action}" + (f" | Comment: {res.comment}" if res.comment else "")
                 + " | Prototype only: no transaction was sent to any system")
    db.commit()
    return res
