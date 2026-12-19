"""Generate the demo file sample-data/synthetic_trades.csv.

SYNTHETIC DATA ONLY: fictional securities, counterparties, custodians and
ISINs (country code "XX"). The same seed always produces the same file.

Run from the backend folder:
    .venv\\Scripts\\python scripts\\generate_synthetic_trades.py
"""
import csv
import random
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.reference_data import MARKETS, SCENARIO_DATE  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / "sample-data" / "synthetic_trades.csv"

SECURITIES = [
    ("Aurora Grid Holdings", "London", "Equity", 18.4),
    ("Velantis Therapeutics", "New York", "Equity", 142.1),
    ("Northmere Logistics", "Frankfurt", "Equity", 64.25),
    ("Osprey Semiconductor", "Tokyo", "Equity", 4820),
    ("Halcyon Retail Group", "Hong Kong", "Equity", 38.6),
    ("Calder Rail", "London", "Equity", 7.85),
    ("Brightwater Foods", "New York", "Equity", 56.3),
    ("Tessaro Mining", "Frankfurt", "Equity", 22.4),
    ("Republic of Valdoria 4.25% 2034", "Frankfurt", "Fixed income", 98.75),
    ("Kestrel Energy 5.10% 2031", "New York", "Fixed income", 101.4),
    ("Lumen Telecom 3.875% 2029", "London", "Fixed income", 96.2),
    ("Port Avalon Water 4.60% 2036", "New York", "Fixed income", 99.1),
]
COUNTERPARTIES = [
    "Northbridge Capital Markets", "Halden & Rowe Securities", "Kestrel Bay Partners",
    "Meridian Crest Bank", "Ashgrove Clearing", "Solent Prime Brokerage",
]
CUSTODIANS = ["Stoneharbor Custody", "Bluegate Trust Services", "Fairlane Custodial"]
FAIL_REASONS = [
    "Insufficient securities at counterparty",
    "Cash shortfall at counterparty",
    "Rejected by depository: account blocked",
]

# 26 clean trades + 24 exceptions = 50
MIX = (["clean"] * 26 + ["qty"] * 5 + ["price"] * 5 + ["date"] * 3
       + ["ssi"] * 4 + ["confirm"] * 3 + ["failed"] * 4)


def shift_business_days(iso: str, days: int) -> str:
    d = date.fromisoformat(iso)
    step = 1 if days > 0 else -1
    left = abs(days)
    while left:
        d += timedelta(days=step)
        if d.weekday() < 5:
            left -= 1
    return d.isoformat()


def fake_isin(rng: random.Random) -> str:
    chars = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789"
    return "XX" + "".join(rng.choice(chars) for _ in range(9)) + str(rng.randint(0, 9))


def generate(seed: int = 20261218) -> list[dict]:
    rng = random.Random(seed)
    mix = MIX[:]
    rng.shuffle(mix)
    isins = {s[0]: fake_isin(rng) for s in SECURITIES}
    bonds = [s for s in SECURITIES if s[2] == "Fixed income"]
    rows = []
    for i, kind in enumerate(mix):
        # Failed settlements lean towards large bond trades: the scenario's pain point
        name, market, asset, base_price = rng.choice(bonds) if kind == "failed" and rng.random() < 0.75 else rng.choice(SECURITIES)
        m = MARKETS[market]
        if asset == "Equity":
            qty = round((5_000 + rng.random() * 395_000) / 100) * 100
        else:
            qty = round((1_000_000 + rng.random() * 24_000_000) / 250_000) * 250_000
        price = round(base_price * (0.985 + rng.random() * 0.03), 0 if base_price > 1000 else 2)
        side = rng.choice(["Buy", "Sell"])
        settle = SCENARIO_DATE

        row = {
            "trade_id": f"TRD-{48210 + i * 7}",
            "trade_date": shift_business_days(settle, -m["settle_lag"]),
            "settlement_date": settle,
            "isin": isins[name],
            "security": name,
            "asset_class": asset,
            "market": market,
            "side": side,
            "quantity": qty,
            "price": price,
            "currency": m["currency"],
            "counterparty": rng.choice(COUNTERPARTIES),
            "custodian": rng.choice(CUSTODIANS),
            "cp_side": side,
            "cp_quantity": qty,
            "cp_price": price,
            "cp_settlement_date": settle,
            "ssi_status": "On file",
            "settlement_status": "Settled",
            "failure_reason": "",
        }
        if kind != "clean":
            row["settlement_status"] = "Pending"
        if kind == "qty":
            delta = round(qty * (0.02 + rng.random() * 0.08) / 100) * 100
            row["cp_quantity"] = qty + (delta if rng.random() < 0.5 else -delta)
        elif kind == "price":
            row["cp_price"] = round(price * (1 + (1 if rng.random() < 0.5 else -1) * (0.002 + rng.random() * 0.012)), 4)
        elif kind == "date":
            row["cp_settlement_date"] = shift_business_days(settle, 1)
        elif kind == "ssi":
            row["ssi_status"] = "Missing"
        elif kind == "confirm":
            row["cp_side"] = "Sell" if side == "Buy" else "Buy"
        elif kind == "failed":
            row["settlement_status"] = "Failed"
            row["failure_reason"] = rng.choice(FAIL_REASONS)
        rows.append(row)
    return rows


def main() -> None:
    rows = generate()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
    print(f"Wrote {len(rows)} synthetic trades to {OUT}")


if __name__ == "__main__":
    main()
