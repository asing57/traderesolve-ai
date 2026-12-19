"""Transparent, configurable settlement risk scoring.

risk score (0-100) = exception type points (up to 40)
                   + trade value points   (up to 35)
                   + urgency points       (up to 25)

Change DEFAULT_RISK_CONFIG to tune the model. The same config is served
at GET /api/config/risk so the UI can show exactly how scores are built.
"""
from dataclasses import asdict, dataclass, field


@dataclass(frozen=True)
class RiskConfig:
    type_points: dict[str, int] = field(default_factory=lambda: {
        "Failed settlement": 40,
        "Missing settlement instructions": 32,
        "Counterparty confirmation mismatch": 30,
        "Quantity mismatch": 26,
        "Settlement date mismatch": 18,
        "Price mismatch": 16,
    })
    value_points_max: int = 35
    value_full_points_usd: float = 25_000_000   # trades this large get the full value points
    urgency_bands: tuple[tuple[int, int], ...] = ((30, 25), (60, 18), (120, 10))  # (minutes <=, points)
    urgency_default_points: int = 4
    priority_thresholds: tuple[tuple[int, str, str], ...] = (
        (75, "P1", "Critical"), (55, "P2", "High"), (35, "P3", "Medium"),
    )
    lowest_priority: tuple[str, str] = ("P4", "Low")
    # Illustrative late-settlement cost per day, in basis points of trade value
    penalty_bps_per_day: dict[str, float] = field(default_factory=lambda: {"Equity": 1.0, "Fixed income": 0.5})

    def to_dict(self) -> dict:
        return asdict(self)


DEFAULT_RISK_CONFIG = RiskConfig()


@dataclass(frozen=True)
class RiskBreakdown:
    type_points: int
    value_points: int
    urgency_points: int
    total: int
    priority: str
    severity: str


def value_points(notional_usd: float, cfg: RiskConfig = DEFAULT_RISK_CONFIG) -> int:
    share = max(0.0, notional_usd) / cfg.value_full_points_usd
    return min(cfg.value_points_max, round(cfg.value_points_max * share))


def urgency_points(minutes_to_cutoff: int, cfg: RiskConfig = DEFAULT_RISK_CONFIG) -> int:
    for limit, points in cfg.urgency_bands:
        if minutes_to_cutoff <= limit:
            return points
    return cfg.urgency_default_points


def classify(total: int, cfg: RiskConfig = DEFAULT_RISK_CONFIG) -> tuple[str, str]:
    for threshold, priority, severity in cfg.priority_thresholds:
        if total >= threshold:
            return priority, severity
    return cfg.lowest_priority


def score(exception_type: str, notional_usd: float, minutes_to_cutoff: int,
          cfg: RiskConfig = DEFAULT_RISK_CONFIG) -> RiskBreakdown:
    tp = cfg.type_points[exception_type]
    vp = value_points(notional_usd, cfg)
    up = urgency_points(minutes_to_cutoff, cfg)
    total = min(100, tp + vp + up)
    priority, severity = classify(total, cfg)
    return RiskBreakdown(tp, vp, up, total, priority, severity)


def estimated_penalty_usd(notional_usd: float, asset_class: str, cfg: RiskConfig = DEFAULT_RISK_CONFIG) -> float:
    """Illustrative one-day late-settlement cost. Not a regulatory calculation."""
    return round(notional_usd * cfg.penalty_bps_per_day.get(asset_class, 1.0) / 10_000, 2)
