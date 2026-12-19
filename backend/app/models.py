"""Database tables (SQLAlchemy ORM)."""
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import TypeDecorator

from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class UTCDateTime(TypeDecorator):
    """SQLite forgets time zones; store UTC and always read back as timezone-aware UTC."""
    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is not None and value.tzinfo is not None:
            value = value.astimezone(timezone.utc).replace(tzinfo=None)
        return value

    def process_result_value(self, value, dialect):
        return value.replace(tzinfo=timezone.utc) if value is not None else None


class Trade(Base):
    __tablename__ = "trades"

    id: Mapped[int] = mapped_column(primary_key=True)
    trade_id: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    trade_date: Mapped[str] = mapped_column(String(10))
    settlement_date: Mapped[str] = mapped_column(String(10))
    isin: Mapped[str] = mapped_column(String(12))
    security: Mapped[str] = mapped_column(String(120))
    asset_class: Mapped[str] = mapped_column(String(20))
    market: Mapped[str] = mapped_column(String(40))
    side: Mapped[str] = mapped_column(String(4))
    quantity: Mapped[float] = mapped_column(Float)
    price: Mapped[float] = mapped_column(Float)
    currency: Mapped[str] = mapped_column(String(3))
    counterparty: Mapped[str] = mapped_column(String(120))
    custodian: Mapped[str] = mapped_column(String(120))
    # Counterparty's view of the trade (from their confirmation)
    cp_side: Mapped[str] = mapped_column(String(4))
    cp_quantity: Mapped[float] = mapped_column(Float)
    cp_price: Mapped[float] = mapped_column(Float)
    cp_settlement_date: Mapped[str] = mapped_column(String(10))
    ssi_status: Mapped[str] = mapped_column(String(10))
    settlement_status: Mapped[str] = mapped_column(String(10))
    failure_reason: Mapped[str] = mapped_column(String(200), default="")

    # Derived during trade processing
    notional_usd: Mapped[float] = mapped_column(Float)
    cutoff_offset_min: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(12))  # Settled | Pending | Unmatched | Failed
    exception_type: Mapped[str | None] = mapped_column(String(60), nullable=True)
    evidence: Mapped[list] = mapped_column(JSON, default=list)
    risk_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    severity: Mapped[str | None] = mapped_column(String(10), nullable=True)
    priority: Mapped[str | None] = mapped_column(String(4), nullable=True)
    # None for clean trades; otherwise Open | Awaiting approval | Approved | Rejected | Resolved
    resolution_status: Mapped[str | None] = mapped_column(String(20), nullable=True)


class Investigation(Base):
    __tablename__ = "investigations"

    id: Mapped[int] = mapped_column(primary_key=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utcnow)
    status: Mapped[str] = mapped_column(String(20), default="Completed")
    provider: Mapped[str] = mapped_column(String(40))
    simulated: Mapped[bool] = mapped_column(Boolean, default=True)
    trades_scanned: Mapped[int] = mapped_column(Integer)
    exceptions_count: Mapped[int] = mapped_column(Integer)
    total_duration_ms: Mapped[int] = mapped_column(Integer)
    executive_output: Mapped[dict] = mapped_column(JSON, default=dict)


class AgentRun(Base):
    __tablename__ = "agent_runs"

    id: Mapped[int] = mapped_column(primary_key=True)
    investigation_id: Mapped[int] = mapped_column(ForeignKey("investigations.id"), index=True)
    sequence: Mapped[int] = mapped_column(Integer)
    agent_key: Mapped[str] = mapped_column(String(40))
    agent_name: Mapped[str] = mapped_column(String(80))
    status: Mapped[str] = mapped_column(String(20))
    input_summary: Mapped[str] = mapped_column(Text)
    output_summary: Mapped[str] = mapped_column(Text)
    output: Mapped[dict] = mapped_column(JSON)
    duration_ms: Mapped[int] = mapped_column(Integer)


class Finding(Base):
    """All agent outputs for one trade in one investigation."""
    __tablename__ = "findings"

    id: Mapped[int] = mapped_column(primary_key=True)
    investigation_id: Mapped[int] = mapped_column(ForeignKey("investigations.id"), index=True)
    trade_id: Mapped[str] = mapped_column(String(32), index=True)
    surveillance: Mapped[dict] = mapped_column(JSON)
    root_cause: Mapped[dict] = mapped_column(JSON)
    risk: Mapped[dict] = mapped_column(JSON)
    resolution: Mapped[dict] = mapped_column(JSON)


class Resolution(Base):
    __tablename__ = "resolutions"

    id: Mapped[int] = mapped_column(primary_key=True)
    trade_id: Mapped[str] = mapped_column(String(32), index=True)
    investigation_id: Mapped[int] = mapped_column(ForeignKey("investigations.id"))
    recommended_action: Mapped[str] = mapped_column(Text)
    responsible_team: Mapped[str] = mapped_column(String(80))
    risk_score: Mapped[int] = mapped_column(Integer)
    priority: Mapped[str] = mapped_column(String(4))
    status: Mapped[str] = mapped_column(String(20), default="Awaiting approval")
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utcnow)
    decided_by: Mapped[str | None] = mapped_column(String(80), nullable=True)
    decided_at: Mapped[datetime | None] = mapped_column(UTCDateTime(), nullable=True)
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)


class AuditEvent(Base):
    __tablename__ = "audit_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    ts: Mapped[datetime] = mapped_column(UTCDateTime(), default=utcnow, index=True)
    actor: Mapped[str] = mapped_column(String(80))
    action: Mapped[str] = mapped_column(String(60))
    entity_type: Mapped[str] = mapped_column(String(40))
    entity_id: Mapped[str] = mapped_column(String(40))
    detail: Mapped[str] = mapped_column(Text)
