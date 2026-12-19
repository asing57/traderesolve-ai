"""Load a trade batch into the database (replacing the previous batch)."""
from collections import Counter
from pathlib import Path

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..models import AgentRun, Finding, Investigation, Resolution, Trade
from . import audit
from .trade_processing import enrich, parse_trade_csv


def trade_to_dict(t: Trade) -> dict:
    return {c.name: getattr(t, c.name) for c in Trade.__table__.columns if c.name != "id"}


def replace_batch(db: Session, content: bytes, source: str, actor: str, max_rows: int = 5_000) -> dict:
    """Validate, process and store a trade file. Raises TradeFileError on invalid input."""
    rows = parse_trade_csv(content, max_rows=max_rows)   # validates before anything is deleted
    enriched = [enrich(r) for r in rows]

    for model in (Finding, AgentRun, Resolution, Investigation, Trade):
        db.execute(delete(model))
    db.add_all(Trade(**r) for r in enriched)

    exceptions = [r for r in enriched if r["exception_type"]]
    by_type = dict(Counter(r["exception_type"] for r in exceptions))
    audit.record(db, actor, "Trade file loaded", "batch", source,
                 f"{len(enriched)} trades loaded from {source}; {len(exceptions)} exceptions detected by validation rules")
    db.commit()
    return {"source": source, "trades_loaded": len(enriched), "exceptions_detected": len(exceptions), "by_type": by_type}


def load_sample_if_empty(db: Session, sample_path: str) -> None:
    if db.scalar(select(Trade.id).limit(1)) is None and Path(sample_path).exists():
        replace_batch(db, Path(sample_path).read_bytes(), Path(sample_path).name, actor="System")
