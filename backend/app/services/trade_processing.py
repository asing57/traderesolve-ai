"""Trade file validation and exception detection.

1. parse_trade_csv() checks every row and reports all problems with row numbers.
2. detect_exception() compares our booking with the counterparty's view.
3. enrich() adds value in USD, cut-off, status, exception and risk score.
"""
import csv
import io
from dataclasses import dataclass
from datetime import date

from ..reference_data import (
    ASSET_CLASSES, MARKETS, PRICE_TOLERANCE_BPS, SETTLEMENT_STATUSES, SIDES, SSI_STATUSES,
)
from . import risk_scoring

REQUIRED_COLUMNS = [
    "trade_id", "trade_date", "settlement_date", "isin", "security", "asset_class", "market",
    "side", "quantity", "price", "currency", "counterparty", "custodian", "cp_side",
    "cp_quantity", "cp_price", "cp_settlement_date", "ssi_status", "settlement_status", "failure_reason",
]


@dataclass
class ValidationIssue:
    row: int          # 1 = header row, 2 = first data row (matches what Excel shows)
    column: str
    message: str


class TradeFileError(ValueError):
    def __init__(self, issues: list[ValidationIssue]):
        super().__init__(f"{len(issues)} problem(s) in trade file")
        self.issues = issues


def _num(value: str, col: str, row: int, issues: list[ValidationIssue]) -> float | None:
    try:
        n = float(value)
    except (TypeError, ValueError):
        issues.append(ValidationIssue(row, col, f"'{value}' is not a number"))
        return None
    if n <= 0:
        issues.append(ValidationIssue(row, col, "must be greater than zero"))
        return None
    return n


def _date(value: str, col: str, row: int, issues: list[ValidationIssue]) -> str | None:
    try:
        return date.fromisoformat(value).isoformat()
    except (TypeError, ValueError):
        issues.append(ValidationIssue(row, col, f"'{value}' is not a date in YYYY-MM-DD format"))
        return None


def _choice(value: str, allowed, col: str, row: int, issues: list[ValidationIssue]) -> str | None:
    if value not in allowed:
        issues.append(ValidationIssue(row, col, f"'{value}' must be one of: {', '.join(allowed)}"))
        return None
    return value


def parse_trade_csv(content: bytes, max_rows: int = 5_000) -> list[dict]:
    """Return clean rows, or raise TradeFileError listing every problem found."""
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise TradeFileError([ValidationIssue(0, "file", "File must be UTF-8 encoded CSV")])

    reader = csv.DictReader(io.StringIO(text))
    header = [h.strip() for h in (reader.fieldnames or [])]
    missing = [c for c in REQUIRED_COLUMNS if c not in header]
    if missing:
        raise TradeFileError([ValidationIssue(1, c, "required column is missing") for c in missing])

    issues: list[ValidationIssue] = []
    rows: list[dict] = []
    seen: set[str] = set()
    for i, raw in enumerate(reader, start=2):
        if i - 1 > max_rows:
            issues.append(ValidationIssue(i, "file", f"File has more than {max_rows} trades"))
            break
        r = {k.strip(): (v or "").strip() for k, v in raw.items() if k}
        before = len(issues)
        tid = r["trade_id"]
        if not tid:
            issues.append(ValidationIssue(i, "trade_id", "is empty"))
        elif tid in seen:
            issues.append(ValidationIssue(i, "trade_id", f"'{tid}' appears more than once"))
        seen.add(tid)
        for col in ("isin", "security", "counterparty", "custodian", "currency"):
            if not r[col]:
                issues.append(ValidationIssue(i, col, "is empty"))
        row = {
            "trade_id": tid,
            "trade_date": _date(r["trade_date"], "trade_date", i, issues),
            "settlement_date": _date(r["settlement_date"], "settlement_date", i, issues),
            "isin": r["isin"],
            "security": r["security"],
            "asset_class": _choice(r["asset_class"], ASSET_CLASSES, "asset_class", i, issues),
            "market": _choice(r["market"], list(MARKETS), "market", i, issues),
            "side": _choice(r["side"], SIDES, "side", i, issues),
            "quantity": _num(r["quantity"], "quantity", i, issues),
            "price": _num(r["price"], "price", i, issues),
            "currency": r["currency"].upper(),
            "counterparty": r["counterparty"],
            "custodian": r["custodian"],
            "cp_side": _choice(r["cp_side"], SIDES, "cp_side", i, issues),
            "cp_quantity": _num(r["cp_quantity"], "cp_quantity", i, issues),
            "cp_price": _num(r["cp_price"], "cp_price", i, issues),
            "cp_settlement_date": _date(r["cp_settlement_date"], "cp_settlement_date", i, issues),
            "ssi_status": _choice(r["ssi_status"], SSI_STATUSES, "ssi_status", i, issues),
            "settlement_status": _choice(r["settlement_status"], SETTLEMENT_STATUSES, "settlement_status", i, issues),
            "failure_reason": r["failure_reason"],
        }
        if len(issues) == before:
            rows.append(row)

    if issues:
        raise TradeFileError(issues)
    if not rows:
        raise TradeFileError([ValidationIssue(2, "file", "File contains no trades")])
    return rows


def _fmt(n: float, dp: int = 0) -> str:
    return f"{n:,.{dp}f}"


def detect_exception(row: dict) -> tuple[str | None, list[dict]]:
    """Return (primary exception type, evidence list). Most serious issue wins."""
    evidence: list[dict] = []
    if row["settlement_status"] == "Failed":
        evidence.append({"field": "Delivery", "ours": "Delivery instructed",
                         "theirs": row["failure_reason"] or "Failure reported by depository", "source": "Depository status"})
    if row["ssi_status"] == "Missing":
        evidence.append({"field": "Settlement instructions", "ours": "None on file for this account",
                         "theirs": f"Required by {row['custodian']}", "source": "Static data check"})
    if row["side"] != row["cp_side"]:
        evidence.append({"field": "Trade side", "ours": f"Booked as {row['side']}",
                         "theirs": f"Confirmed as {row['cp_side']}", "source": "Counterparty confirmation"})
    if row["quantity"] != row["cp_quantity"]:
        evidence.append({"field": "Quantity", "ours": _fmt(row["quantity"]),
                         "theirs": _fmt(row["cp_quantity"]), "source": "Counterparty confirmation"})
    price_diff_bps = abs(row["cp_price"] - row["price"]) / row["price"] * 10_000
    if price_diff_bps > PRICE_TOLERANCE_BPS:
        evidence.append({"field": "Price", "ours": _fmt(row["price"], 2),
                         "theirs": _fmt(row["cp_price"], 2), "source": "Counterparty confirmation",
                         "note": f"{price_diff_bps:.1f} bps difference"})
    if row["settlement_date"] != row["cp_settlement_date"]:
        evidence.append({"field": "Settlement date", "ours": row["settlement_date"],
                         "theirs": row["cp_settlement_date"], "source": "Counterparty confirmation"})

    field_to_type = {
        "Delivery": "Failed settlement",
        "Settlement instructions": "Missing settlement instructions",
        "Trade side": "Counterparty confirmation mismatch",
        "Quantity": "Quantity mismatch",
        "Price": "Price mismatch",
        "Settlement date": "Settlement date mismatch",
    }
    primary = field_to_type[evidence[0]["field"]] if evidence else None
    return primary, evidence


def derive_status(row: dict, exception_type: str | None) -> str:
    if row["settlement_status"] == "Settled" and exception_type is None:
        return "Settled"
    if row["settlement_status"] == "Failed":
        return "Failed"
    if exception_type in ("Quantity mismatch", "Price mismatch", "Settlement date mismatch",
                          "Counterparty confirmation mismatch"):
        return "Unmatched"
    return "Pending"


def notional_usd(row: dict) -> float:
    m = MARKETS[row["market"]]
    local = row["quantity"] * row["price"]
    if row["asset_class"] == "Fixed income":
        local /= 100  # bond prices are quoted per 100 of face value
    return round(local * m["fx_usd"], 2)


def enrich(row: dict, cfg: risk_scoring.RiskConfig = risk_scoring.DEFAULT_RISK_CONFIG) -> dict:
    exception_type, evidence = detect_exception(row)
    cutoff = MARKETS[row["market"]]["cutoff_min"]
    value = notional_usd(row)
    out = {**row, "notional_usd": value, "cutoff_offset_min": cutoff, "evidence": evidence,
           "exception_type": exception_type, "status": derive_status(row, exception_type),
           "risk_score": None, "severity": None, "priority": None, "resolution_status": None}
    if exception_type:
        b = risk_scoring.score(exception_type, value, cutoff, cfg)
        out.update(risk_score=b.total, severity=b.severity, priority=b.priority, resolution_status="Open")
    return out
