from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..models import AuditEvent, Finding, Resolution, Trade
from ..schemas import TradeDetail, TradeOut, UploadResult
from ..services.trade_processing import TradeFileError
from ..services.trade_store import replace_batch

router = APIRouter(prefix="/api/trades", tags=["trades"])


def _file_error(e: TradeFileError) -> HTTPException:
    return HTTPException(status_code=422, detail={
        "message": f"The file was not loaded: {len(e.issues)} problem(s) found. Fix them and upload again.",
        "issues": [{"row": i.row, "column": i.column, "message": i.message} for i in e.issues[:50]],
    })


@router.get("", response_model=list[TradeOut])
def list_trades(
    db: Session = Depends(get_db),
    search: str | None = Query(None, max_length=40, description="Trade ID contains"),
    exception_type: str | None = None,
    severity: str | None = None,
    status: str | None = None,
):
    q = select(Trade).order_by(Trade.trade_id)
    if search:
        q = q.where(Trade.trade_id.ilike(f"%{search}%"))
    if exception_type:
        q = q.where(Trade.exception_type == exception_type)
    if severity:
        q = q.where(Trade.severity == severity)
    if status:
        q = q.where(Trade.status == status)
    return list(db.scalars(q))


@router.get("/sample.csv", response_class=FileResponse)
def sample_csv():
    """Download the synthetic demo file, to use as a template."""
    path = Path(get_settings().sample_data_path)
    if not path.exists():
        raise HTTPException(404, "Demo file not found. Run scripts/generate_synthetic_trades.py")
    return FileResponse(path, media_type="text/csv", filename="synthetic_trades.csv")


@router.get("/{trade_id}", response_model=TradeDetail)
def get_trade(trade_id: str, db: Session = Depends(get_db)):
    trade = db.scalar(select(Trade).where(Trade.trade_id == trade_id))
    if trade is None:
        raise HTTPException(404, f"Trade {trade_id} not found")
    finding = db.scalar(select(Finding).where(Finding.trade_id == trade_id).order_by(Finding.id.desc()).limit(1))
    resolutions = list(db.scalars(select(Resolution).where(Resolution.trade_id == trade_id).order_by(Resolution.id.desc())))
    audit = list(db.scalars(select(AuditEvent).where(AuditEvent.entity_id == trade_id).order_by(AuditEvent.id.desc())))
    return TradeDetail(trade=trade, finding=finding, resolutions=resolutions, audit=audit)


@router.post("/upload", response_model=UploadResult)
async def upload_trades(file: UploadFile = File(...), db: Session = Depends(get_db)):
    settings = get_settings()
    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(415, "Upload a .csv file")
    content = await file.read(settings.max_upload_bytes + 1)
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(413, f"File is larger than {settings.max_upload_bytes // 1000} KB")
    try:
        return replace_batch(db, content, Path(file.filename).name, actor="Ops user", max_rows=settings.max_upload_rows)
    except TradeFileError as e:
        raise _file_error(e)


@router.post("/reset-demo", response_model=UploadResult)
def reset_demo(db: Session = Depends(get_db)):
    path = Path(get_settings().sample_data_path)
    if not path.exists():
        raise HTTPException(404, "Demo file sample-data/synthetic_trades.csv not found. Run the generator script.")
    try:
        return replace_batch(db, path.read_bytes(), path.name, actor="Ops user")
    except TradeFileError as e:
        raise _file_error(e)
