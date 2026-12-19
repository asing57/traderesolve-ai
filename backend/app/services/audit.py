"""Append-only audit trail. Every state change in the prototype is recorded here."""
from sqlalchemy.orm import Session

from ..models import AuditEvent


def record(db: Session, actor: str, action: str, entity_type: str, entity_id: str | int, detail: str) -> AuditEvent:
    event = AuditEvent(actor=actor, action=action, entity_type=entity_type, entity_id=str(entity_id), detail=detail)
    db.add(event)
    return event
