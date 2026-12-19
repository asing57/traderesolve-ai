import pytest

from app.services.trade_processing import (
    REQUIRED_COLUMNS, TradeFileError, derive_status, detect_exception, enrich, notional_usd, parse_trade_csv,
)

BASE = {
    "trade_id": "TRD-1", "trade_date": "2026-12-16", "settlement_date": "2026-12-18", "isin": "XXAAAAAAAAA1",
    "security": "Test Co", "asset_class": "Equity", "market": "New York", "side": "Buy", "quantity": 1000.0,
    "price": 50.0, "currency": "USD", "counterparty": "Cpty", "custodian": "Cust", "cp_side": "Buy",
    "cp_quantity": 1000.0, "cp_price": 50.0, "cp_settlement_date": "2026-12-18", "ssi_status": "On file",
    "settlement_status": "Settled", "failure_reason": "",
}


def row(**kw):
    return {**BASE, **kw}


def to_csv(rows):
    lines = [",".join(REQUIRED_COLUMNS)]
    for r in rows:
        lines.append(",".join(str(r[c]) for c in REQUIRED_COLUMNS))
    return "\n".join(lines).encode()


def test_clean_trade_has_no_exception():
    assert detect_exception(row()) == (None, [])
    assert derive_status(row(), None) == "Settled"


@pytest.mark.parametrize("change, expected", [
    ({"cp_quantity": 900.0}, "Quantity mismatch"),
    ({"cp_price": 50.5}, "Price mismatch"),
    ({"cp_settlement_date": "2026-12-21"}, "Settlement date mismatch"),
    ({"ssi_status": "Missing"}, "Missing settlement instructions"),
    ({"cp_side": "Sell"}, "Counterparty confirmation mismatch"),
    ({"settlement_status": "Failed", "failure_reason": "Cash shortfall"}, "Failed settlement"),
])
def test_each_exception_type_is_detected(change, expected):
    exc, evidence = detect_exception(row(**change))
    assert exc == expected
    assert evidence


def test_price_within_tolerance_is_not_a_mismatch():
    assert detect_exception(row(cp_price=50.02))[0] is None  # 4 bps < 5 bps tolerance


def test_most_serious_issue_wins_and_all_evidence_kept():
    exc, evidence = detect_exception(row(settlement_status="Failed", cp_quantity=900.0))
    assert exc == "Failed settlement"
    assert [e["field"] for e in evidence] == ["Delivery", "Quantity"]


def test_bond_notional_uses_price_per_100():
    assert notional_usd(row(asset_class="Fixed income", quantity=1_000_000, price=99.0)) == 990_000.0


def test_enrich_scores_exceptions():
    out = enrich(row(cp_quantity=900.0, settlement_status="Pending"))
    assert out["status"] == "Unmatched"
    assert out["risk_score"] is not None
    assert out["resolution_status"] == "Open"


def test_valid_csv_parses():
    rows = parse_trade_csv(to_csv([row(), row(trade_id="TRD-2")]))
    assert len(rows) == 2


def test_invalid_csv_reports_every_problem_with_row_numbers():
    with pytest.raises(TradeFileError) as e:
        parse_trade_csv(to_csv([row(quantity="abc"), row(trade_id="TRD-1", market="Mars")]))
    issues = {(i.row, i.column) for i in e.value.issues}
    assert (2, "quantity") in issues
    assert (3, "trade_id") in issues   # duplicate
    assert (3, "market") in issues


def test_missing_columns_rejected():
    with pytest.raises(TradeFileError) as e:
        parse_trade_csv(b"trade_id,quantity\nX,1\n")
    assert any(i.column == "price" for i in e.value.issues)
