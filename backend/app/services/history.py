"""Nine prior business days of SYNTHETIC aggregates for trend charts."""
import random
from datetime import date, timedelta

from ..reference_data import EXCEPTION_TYPES, SCENARIO_DATE


def _prev_business_days(iso: str, n: int) -> list[str]:
    d = date.fromisoformat(iso)
    days = []
    while len(days) < n:
        d -= timedelta(days=1)
        if d.weekday() < 5:
            days.append(d.isoformat())
    return list(reversed(days))


def synthetic_history(seed: int = 77) -> list[dict]:
    rng = random.Random(seed)
    out = []
    for day in _prev_business_days(SCENARIO_DATE, 9):
        total = 44 + rng.randint(0, 13)
        ex = {
            "Quantity mismatch": 1 + rng.randint(0, 2),
            "Price mismatch": 1 + rng.randint(0, 2),
            "Settlement date mismatch": rng.randint(0, 2),
            "Missing settlement instructions": rng.randint(0, 2),
            "Counterparty confirmation mismatch": rng.randint(0, 2),
            "Failed settlement": rng.randint(0, 1),
        }
        assert set(ex) == set(EXCEPTION_TYPES)
        out.append({"date": day, "total_trades": total, "settled": total - sum(ex.values()), "exceptions": ex})
    return out
