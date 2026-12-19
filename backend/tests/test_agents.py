from pathlib import Path

import pytest

from app.agents.base import AGENT_SEQUENCE, AgentContext, AgentKey
from app.agents.factory import get_agent_provider
from app.agents.mock_agents import MockAgentProvider
from app.agents.workbench_adapter import WorkbenchAgentAdapter
from app.services.trade_processing import enrich, parse_trade_csv

SAMPLE = Path(__file__).resolve().parents[2] / "sample-data" / "synthetic_trades.csv"


def run_all():
    trades = [enrich(r) for r in parse_trade_csv(SAMPLE.read_bytes())]
    ctx = AgentContext(trades=trades, risk_config={})
    provider = MockAgentProvider()
    results = []
    for key in AGENT_SEQUENCE:
        r = provider.run_agent(key, ctx)
        ctx.prior_outputs[key] = r.output
        ctx.prior_runs.append({"agent": r.name, "duration_ms": r.duration_ms})
        results.append(r)
    return results


def test_pipeline_runs_five_agents_in_order():
    results = run_all()
    assert [r.key for r in results] == AGENT_SEQUENCE
    assert all(r.status == "Completed" for r in results)


def test_every_output_is_labelled_simulated():
    for r in run_all():
        assert r.simulated is True
        assert r.output["simulated"] is True
        assert "Simulated" in r.output["notice"]


def test_outputs_are_deterministic():
    a = [r.output for r in run_all()]
    b = [r.output for r in run_all()]
    assert a == b


def test_surveillance_finds_the_24_scenario_exceptions():
    surv = run_all()[0].output
    assert surv["trades_scanned"] == 50
    assert surv["exceptions_found"] == 24


def test_root_cause_separates_facts_from_hypotheses():
    for f in run_all()[1].output["findings"]:
        assert f["confirmed_facts"]
        assert all(h["status"] == "Unconfirmed hypothesis" for h in f["hypotheses"])
        assert f["missing_information"]


def test_resolutions_always_need_human_approval_and_never_execute():
    for rec in run_all()[3].output["recommendations"]:
        assert rec["human_approval_required"] is True
        assert rec["automated_execution"] is False


def test_executive_summary_counts_match():
    out = run_all()[4].output
    assert out["total_exceptions"] == 24
    assert len(out["critical_risks"]) == 3


def test_factory_only_offers_mock():
    assert isinstance(get_agent_provider("mock"), MockAgentProvider)
    with pytest.raises(ValueError):
        get_agent_provider("workbench")


def test_workbench_adapter_is_not_implemented():
    with pytest.raises(NotImplementedError):
        WorkbenchAgentAdapter().run_agent(AgentKey.SURVEILLANCE, AgentContext(trades=[], risk_config={}))
