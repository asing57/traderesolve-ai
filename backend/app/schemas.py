"""Request and response models (validated by Pydantic)."""
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class TradeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    trade_id: str
    trade_date: str
    settlement_date: str
    isin: str
    security: str
    asset_class: str
    market: str
    side: str
    quantity: float
    price: float
    currency: str
    counterparty: str
    custodian: str
    cp_side: str
    cp_quantity: float
    cp_price: float
    cp_settlement_date: str
    ssi_status: str
    settlement_status: str
    failure_reason: str
    notional_usd: float
    cutoff_offset_min: int
    status: str
    exception_type: str | None
    evidence: list[dict[str, Any]]
    risk_score: int | None
    severity: str | None
    priority: str | None
    resolution_status: str | None


class UploadResult(BaseModel):
    source: str
    trades_loaded: int
    exceptions_detected: int
    by_type: dict[str, int]


class AgentRunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    sequence: int
    agent_key: str
    agent_name: str
    status: str
    input_summary: str
    output_summary: str
    output: dict[str, Any]
    duration_ms: int


class InvestigationSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    status: str
    provider: str
    simulated: bool
    trades_scanned: int
    exceptions_count: int
    total_duration_ms: int


class InvestigationDetail(InvestigationSummary):
    agent_runs: list[AgentRunOut]
    executive_output: dict[str, Any]


class FindingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    investigation_id: int
    trade_id: str
    surveillance: dict[str, Any]
    root_cause: dict[str, Any]
    risk: dict[str, Any]
    resolution: dict[str, Any]


class ResolutionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    trade_id: str
    investigation_id: int
    recommended_action: str
    responsible_team: str
    risk_score: int
    priority: str
    status: str
    created_at: datetime
    decided_by: str | None
    decided_at: datetime | None
    comment: str | None


class DecisionIn(BaseModel):
    action: Literal["approve", "reject", "resolve"]
    reviewer: str = Field(min_length=2, max_length=80)
    comment: str | None = Field(default=None, max_length=1000)


class AuditOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    ts: datetime
    actor: str
    action: str
    entity_type: str
    entity_id: str
    detail: str


class TradeDetail(BaseModel):
    trade: TradeOut
    finding: FindingOut | None
    resolutions: list[ResolutionOut]
    audit: list[AuditOut]
