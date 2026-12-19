"""Investigation, resolution, audit, report, dashboard and configuration endpoints."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..agents.factory import get_agent_provider
from ..config import get_settings
from ..database import get_db
from ..models import AgentRun, AuditEvent, Finding, Investigation, Resolution, Trade
from ..reference_data import DESK_CUTOFF_MIN, MARKETS, SCENARIO_DATE
from ..schemas import (
    AuditOut, DecisionIn, FindingOut, InvestigationDetail, InvestigationSummary, ResolutionOut,
)
from ..services import history, report_service, resolution_service, risk_scoring
from ..services.investigation_service import run_investigation

router = APIRouter(prefix="/api", tags=["workflow"])


def _detail(db: Session, inv: Investigation) -> InvestigationDetail:
    runs = list(db.scalars(select(AgentRun).where(AgentRun.investigation_id == inv.id).order_by(AgentRun.sequence)))
    return InvestigationDetail.model_validate({**InvestigationSummary.model_validate(inv).model_dump(),
                                               "agent_runs": runs, "executive_output": inv.executive_output})


# ---------------- Investigations
@router.post("/investigations", response_model=InvestigationDetail)
def start_investigation(db: Session = Depends(get_db)):
    if db.scalar(select(Trade.id).where(Trade.exception_type.is_not(None)).limit(1)) is None:
        raise HTTPException(409, "There are no exceptions to investigate. Load a trade file first.")
    provider = get_agent_provider(get_settings().agent_provider)
    inv = run_investigation(db, provider, actor="Ops user")
    return _detail(db, inv)


@router.get("/investigations", response_model=list[InvestigationSummary])
def list_investigations(db: Session = Depends(get_db)):
    return list(db.scalars(select(Investigation).order_by(Investigation.id.desc())))


@router.get("/investigations/latest", response_model=InvestigationDetail | None)
def latest_investigation(db: Session = Depends(get_db)):
    inv = db.scalar(select(Investigation).order_by(Investigation.id.desc()).limit(1))
    return _detail(db, inv) if inv else None


@router.get("/investigations/{inv_id}", response_model=InvestigationDetail)
def get_investigation(inv_id: int, db: Session = Depends(get_db)):
    inv = db.get(Investigation, inv_id)
    if inv is None:
        raise HTTPException(404, "Investigation not found")
    return _detail(db, inv)


@router.get("/investigations/{inv_id}/findings", response_model=list[FindingOut])
def get_findings(inv_id: int, db: Session = Depends(get_db)):
    return list(db.scalars(select(Finding).where(Finding.investigation_id == inv_id)))


# ---------------- Resolutions
@router.get("/resolutions", response_model=list[ResolutionOut])
def list_resolutions(status: str | None = None, db: Session = Depends(get_db)):
    q = select(Resolution).order_by(Resolution.risk_score.desc(), Resolution.id)
    if status:
        q = q.where(Resolution.status == status)
    return list(db.scalars(q))


@router.post("/resolutions/{res_id}/decision", response_model=ResolutionOut)
def decide(res_id: int, body: DecisionIn, db: Session = Depends(get_db)):
    try:
        return resolution_service.decide(db, res_id, body.action, body.reviewer.strip(), body.comment)
    except LookupError as e:
        raise HTTPException(404, str(e))
    except resolution_service.TransitionError as e:
        raise HTTPException(409, str(e))


# ---------------- Audit, reports, dashboard, config
@router.get("/audit", response_model=list[AuditOut])
def audit_trail(limit: int = Query(200, ge=1, le=1000), db: Session = Depends(get_db)):
    return list(db.scalars(select(AuditEvent).order_by(AuditEvent.id.desc()).limit(limit)))


@router.get("/reports/latest")
def report(db: Session = Depends(get_db)):
    data = report_service.latest_report(db)
    if data is None:
        raise HTTPException(404, "No investigation has been run yet. Run one from the Agent workflow page.")
    return data


@router.get("/dashboard/history")
def dashboard_history():
    return history.synthetic_history()


@router.get("/config")
def config():
    s = get_settings()
    return {
        "scenario_date": SCENARIO_DATE,
        "desk_cutoff_min": DESK_CUTOFF_MIN,
        "markets": MARKETS,
        "agent_provider": s.agent_provider,
        "simulated": s.agent_provider == "mock",
        "risk_config": risk_scoring.DEFAULT_RISK_CONFIG.to_dict(),
    }
