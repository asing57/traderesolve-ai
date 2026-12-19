"""Static, fictional reference data for the demo scenario.

Cut-offs are expressed as minutes after the scenario starts, so the
demo always opens with the same time on the clock.
"""

SCENARIO_DATE = "2026-12-18"  # a Friday: the settlement day in the demo
DESK_CUTOFF_MIN = 135         # end-of-day settlement cut-off

MARKETS: dict[str, dict] = {
    "Tokyo":     {"currency": "JPY", "fx_usd": 0.0066, "cutoff_min": 15,  "settle_lag": 2},
    "Hong Kong": {"currency": "HKD", "fx_usd": 0.128,  "cutoff_min": 40,  "settle_lag": 2},
    "London":    {"currency": "GBP", "fx_usd": 1.27,   "cutoff_min": 70,  "settle_lag": 1},
    "Frankfurt": {"currency": "EUR", "fx_usd": 1.08,   "cutoff_min": 95,  "settle_lag": 2},
    "New York":  {"currency": "USD", "fx_usd": 1.0,    "cutoff_min": 125, "settle_lag": 1},
}

ASSET_CLASSES = ("Equity", "Fixed income")
SIDES = ("Buy", "Sell")
SETTLEMENT_STATUSES = ("Settled", "Pending", "Failed")
SSI_STATUSES = ("On file", "Missing")

EXCEPTION_TYPES = (
    "Failed settlement",
    "Missing settlement instructions",
    "Counterparty confirmation mismatch",
    "Quantity mismatch",
    "Price mismatch",
    "Settlement date mismatch",
)

# A price difference above this (in basis points) counts as a mismatch.
PRICE_TOLERANCE_BPS = 5.0
