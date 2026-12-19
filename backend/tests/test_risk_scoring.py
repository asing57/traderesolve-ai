from app.services import risk_scoring as rs


def test_large_urgent_failed_settlement_is_critical():
    b = rs.score("Failed settlement", 25_000_000, 20)
    assert (b.type_points, b.value_points, b.urgency_points) == (40, 35, 25)
    assert b.total == 100
    assert (b.priority, b.severity) == ("P1", "Critical")


def test_small_non_urgent_price_mismatch_is_low():
    b = rs.score("Price mismatch", 100_000, 200)
    assert b.total == 16 + 0 + 4
    assert b.severity == "Low"


def test_value_points_are_capped():
    assert rs.value_points(1_000_000_000) == 35
    assert rs.value_points(12_500_000) == 18  # half of the full-points value, rounded


def test_urgency_bands():
    assert rs.urgency_points(30) == 25
    assert rs.urgency_points(31) == 18
    assert rs.urgency_points(120) == 10
    assert rs.urgency_points(121) == 4


def test_priority_thresholds_are_inclusive():
    assert rs.classify(75) == ("P1", "Critical")
    assert rs.classify(74) == ("P2", "High")
    assert rs.classify(35) == ("P3", "Medium")
    assert rs.classify(34) == ("P4", "Low")


def test_penalty_is_illustrative_bps_of_value():
    assert rs.estimated_penalty_usd(10_000_000, "Equity") == 1_000.0
    assert rs.estimated_penalty_usd(10_000_000, "Fixed income") == 500.0
