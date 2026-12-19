"""MockAgentProvider: five deterministic, SIMULATED specialist agents.

Nothing here calls an AI model. Each agent applies fixed rules and
templates to the synthetic trade data, so the same input always gives the
same output. Every output carries "simulated": True and the UI labels it.
"""
import hashlib
from collections import Counter
from typing import Any

from ..services import risk_scoring
from .base import AGENT_NAMES, AgentContext, AgentKey, AgentProvider, AgentResult

SIM_NOTICE = "Simulated output from a deterministic mock agent. Not an AI-generated finding."


def _pick(trade_id: str, n: int) -> int:
    """Stable index from a trade ID, so template choice never changes between runs."""
    return int(hashlib.sha256(trade_id.encode()).hexdigest(), 16) % n


def _usd(v: float) -> str:
    if v >= 1e6:
        return f"${v / 1e6:.1f}m"
    if v >= 1e3:
        return f"${v / 1e3:.0f}k"
    return f"${v:.0f}"


def _open_exceptions(trades: list[dict]) -> list[dict]:
    return [t for t in trades if t.get("exception_type") and t.get("resolution_status") != "Resolved"]


# ---------------------------------------------------------------- Root cause templates
ROOT_CAUSES: dict[str, dict[str, Any]] = {
    "Quantity mismatch": {
        "hypotheses": [
            ("Block trade allocated differently: our allocation and the counterparty's split do not agree", "Likely"),
            ("Partial fill booked as a full fill at trade capture", "Possible"),
            ("Manual booking error when the trade was keyed", "Possible"),
        ],
        "missing": ["Counterparty allocation breakdown", "Original execution report from the trading venue"],
    },
    "Price mismatch": {
        "hypotheses": [
            ("Commission or fees included in the counterparty's net price but not in our gross price", "Likely"),
            ("Average price calculated over a different set of fills", "Possible"),
            ("Rounding or price-precision convention differs between systems", "Possible"),
        ],
        "missing": ["Counterparty contract note", "Fee and commission schedule agreed for this account"],
    },
    "Settlement date mismatch": {
        "hypotheses": [
            ("Settlement cycle convention differs (for example T+1 against T+2)", "Likely"),
            ("Holiday calendar used by one party is out of date", "Possible"),
            ("Settlement date manually overridden at booking", "Possible"),
        ],
        "missing": ["Agreed settlement cycle in the trading agreement", "Holiday calendar version used by each party"],
    },
    "Missing settlement instructions": {
        "hypotheses": [
            ("Account is new and was not set up in static data before trading", "Likely"),
            ("Standing instructions expired or were changed by the counterparty", "Possible"),
            ("Trade was not enriched from the instruction database at booking", "Possible"),
        ],
        "missing": ["Counterparty's current standing settlement instructions", "Account onboarding record"],
    },
    "Counterparty confirmation mismatch": {
        "hypotheses": [
            ("Trade booked in the wrong direction at capture", "Likely"),
            ("Counterparty mapped the trade to the wrong account or principal", "Possible"),
            ("Agency or give-up trade misread by one party", "Possible"),
        ],
        "missing": ["Trader's order ticket", "Counterparty's trade capture record"],
    },
    "Failed settlement": {
        "by_reason": {
            "Insufficient securities": ("Counterparty did not receive securities from an onward trade (delivery chain fail)", "Likely"),
            "Cash shortfall": ("Counterparty funding shortfall at the cash cut-off", "Likely"),
            "account blocked": ("Depository account blocked pending a static data or compliance review", "Likely"),
        },
        "extra": [("Instruction mismatch at the depository not visible in our records", "Possible")],
        "missing": ["Counterparty's expected delivery time", "Depository status message history"],
    },
}

# ---------------------------------------------------------------- Resolution templates
RESOLUTIONS: dict[str, dict[str, Any]] = {
    "Quantity mismatch": {
        "action": "Agree the correct quantity with the counterparty, then amend the booking on the side that is wrong",
        "team": "Trade Support",
        "validation": ["Check the execution report against both bookings", "Trader confirms the intended quantity"],
        "steps": ["Request the counterparty's allocation", "Compare with the execution report", "Raise an amendment request for the incorrect booking"],
    },
    "Price mismatch": {
        "action": "Reconcile gross and net price with the counterparty and correct fee treatment",
        "team": "Middle Office",
        "validation": ["Recalculate net consideration including fees", "Confirm the agreed commission rate"],
        "steps": ["Obtain the counterparty contract note", "Recalculate consideration", "Agree the price and re-match"],
    },
    "Settlement date mismatch": {
        "action": "Confirm the agreed settlement cycle and re-instruct with the correct settlement date",
        "team": "Settlements",
        "validation": ["Check the trading agreement for the settlement cycle", "Verify both holiday calendars"],
        "steps": ["Contact the counterparty settlement desk", "Agree the date", "Cancel and re-instruct"],
    },
    "Missing settlement instructions": {
        "action": "Obtain and validate the counterparty's settlement instructions, then enrich and release the trade",
        "team": "Static Data",
        "validation": ["Call-back verification of new instructions with a known contact", "Four-eyes check on the static data change"],
        "steps": ["Request instructions from the counterparty", "Verify by call-back", "Update static data", "Re-enrich the trade"],
    },
    "Counterparty confirmation mismatch": {
        "action": "Escalate to the trader to confirm direction; amend the booking if ours is wrong",
        "team": "Trade Support",
        "validation": ["Trader confirms direction against the order ticket", "Supervisor sign-off on any amendment"],
        "steps": ["Contact the trader", "Compare with the order ticket", "Agree with the counterparty and re-confirm"],
    },
    "Failed settlement": {
        "action": "Chase the counterparty for delivery, assess a partial settlement, and prepare buy-in procedures if the fail persists",
        "team": "Settlements",
        "validation": ["Confirm the counterparty's expected delivery time", "Treasury confirms the funding impact"],
        "steps": ["Contact the counterparty settlement desk", "Evaluate partial settlement", "Notify Treasury of the funding impact", "Track for buy-in eligibility"],
    },
}


class MockAgentProvider(AgentProvider):
    provider_name = "mock"
    simulated = True

    def run_agent(self, key: AgentKey, context: AgentContext) -> AgentResult:
        handler = {
            AgentKey.SURVEILLANCE: self._surveillance,
            AgentKey.ROOT_CAUSE: self._root_cause,
            AgentKey.RISK: self._risk,
            AgentKey.RESOLUTION: self._resolution,
            AgentKey.EXECUTIVE: self._executive,
        }[key]
        input_summary, output_summary, output, duration = handler(context)
        output["simulated"] = True
        output["notice"] = SIM_NOTICE
        return AgentResult(key, AGENT_NAMES[key], "Completed", input_summary, output_summary,
                           output, duration, simulated=True)

    # ------------------------------------------------------------ Agent 1
    def _surveillance(self, ctx: AgentContext):
        found = []
        for t in _open_exceptions(ctx.trades):
            ev = t.get("evidence") or []
            other = [e["field"].lower() for e in ev[1:]]
            desc = f"{t['exception_type']} on {t['side'].lower()} of {t['security']} with {t['counterparty']}"
            if other:
                desc += f"; also differs on {', '.join(other)}"
            found.append({
                "trade_id": t["trade_id"],
                "exception_type": t["exception_type"],
                "description": desc + ".",
                "evidence": ev,
            })
        n = len(ctx.trades)
        k = len(found)
        out = {"trades_scanned": n, "exceptions_found": k, "clean_trades": n - k,
               "by_type": dict(Counter(f["exception_type"] for f in found)), "exceptions": found}
        return (f"{n} trades from the current batch", f"{k} exceptions identified across {len(out['by_type'])} types",
                out, 1400 + 20 * n)

    # ------------------------------------------------------------ Agent 2
    def _root_cause(self, ctx: AgentContext):
        trades = {t["trade_id"]: t for t in ctx.trades}
        findings = []
        for ex in ctx.prior_outputs[AgentKey.SURVEILLANCE]["exceptions"]:
            t = trades[ex["trade_id"]]
            et = ex["exception_type"]
            facts = [f"{e['field']}: our record shows {e['ours']}; {e['source'].lower()} shows {e['theirs']}" for e in ex["evidence"]]
            facts.append(f"Trade value {_usd(t['notional_usd'])}, {t['market']} cut-off in {t['cutoff_offset_min']} minutes")
            tmpl = ROOT_CAUSES[et]
            if et == "Failed settlement":
                reason = t.get("failure_reason", "")
                main = next((h for k, h in tmpl["by_reason"].items() if k.lower() in reason.lower()),
                            ("Counterparty unable to deliver at the depository", "Likely"))
                hyps = [main, *tmpl["extra"]]
            else:
                hyps = list(tmpl["hypotheses"])
                # Rotate the "Likely" lead deterministically for variety across trades
                lead = _pick(t["trade_id"], 2)
                if lead:
                    hyps[0], hyps[1] = (hyps[1][0], "Likely"), (hyps[0][0], "Possible")
            findings.append({
                "trade_id": t["trade_id"],
                "exception_type": et,
                "suspected_root_cause": hyps[0][0],
                "confirmed_facts": facts,
                "hypotheses": [{"statement": s, "likelihood": l, "status": "Unconfirmed hypothesis"} for s, l in hyps],
                "missing_information": tmpl["missing"],
                "investigation_findings": (f"The data confirms a {et.lower()} between our booking and "
                                           f"{t['counterparty']}. The cause is not confirmed; the leading "
                                           f"hypothesis needs the missing information to verify."),
            })
        themes = Counter(f["suspected_root_cause"] for f in findings)
        out = {"findings": findings, "themes": [{"theme": k, "count": v} for k, v in themes.most_common()]}
        k = len(findings)
        return (f"{k} exceptions with evidence from the Trade Surveillance Agent",
                f"{k} root-cause hypotheses formed, {len(themes)} distinct themes", out, 2600 + 60 * k)

    # ------------------------------------------------------------ Agent 3
    def _risk(self, ctx: AgentContext):
        cfg = risk_scoring.DEFAULT_RISK_CONFIG
        trades = {t["trade_id"]: t for t in ctx.trades}
        assessments = []
        for ex in ctx.prior_outputs[AgentKey.SURVEILLANCE]["exceptions"]:
            t = trades[ex["trade_id"]]
            b = risk_scoring.score(t["exception_type"], t["notional_usd"], t["cutoff_offset_min"], cfg)
            penalty = risk_scoring.estimated_penalty_usd(t["notional_usd"], t["asset_class"], cfg)
            if b.priority == "P1":
                esc = "Escalate now to the Head of Settlements and the counterparty relationship manager"
            elif b.priority == "P2":
                esc = "Escalate to the desk supervisor within 30 minutes"
            else:
                esc = "Handle in the team queue; escalate if unresolved one hour before cut-off"
            impact = (f"{_usd(t['notional_usd'])} at risk of missing the {t['market']} cut-off. "
                      f"Illustrative late-settlement cost {_usd(penalty)} per day.")
            if t["exception_type"] == "Failed settlement":
                impact += " Funding and counterparty credit exposure remain open until delivery."
            assessments.append({
                "trade_id": t["trade_id"],
                "risk_score": b.total,
                "priority": b.priority,
                "severity": b.severity,
                "breakdown": {"exception_type": b.type_points, "trade_value": b.value_points, "urgency": b.urgency_points},
                "minutes_to_cutoff": t["cutoff_offset_min"],
                "exposure_usd": t["notional_usd"],
                "estimated_penalty_usd": penalty,
                "business_impact": impact,
                "operational_impact": "Manual intervention needed before cut-off" if b.urgency_points >= 18 else "Can be worked in normal queue order",
                "escalation": esc,
            })
        assessments.sort(key=lambda a: -a["risk_score"])
        pri = Counter(a["priority"] for a in assessments)
        out = {"assessments": assessments, "by_priority": dict(pri),
               "total_exposure_usd": round(sum(a["exposure_usd"] for a in assessments), 2),
               "scoring_rules": "Risk score = exception type points (max 40) + trade value points (max 35) + urgency points (max 25)."}
        k = len(assessments)
        return (f"{k} exceptions, trade values and market cut-offs",
                f"{pri.get('P1', 0)} P1 and {pri.get('P2', 0)} P2 exceptions prioritized", out, 1500 + 30 * k)

    # ------------------------------------------------------------ Agent 4
    def _resolution(self, ctx: AgentContext):
        risk = {a["trade_id"]: a for a in ctx.prior_outputs[AgentKey.RISK]["assessments"]}
        recs = []
        for ex in ctx.prior_outputs[AgentKey.SURVEILLANCE]["exceptions"]:
            tmpl = RESOLUTIONS[ex["exception_type"]]
            a = risk[ex["trade_id"]]
            path = ["Operations analyst", f"{tmpl['team']} team lead"]
            if a["priority"] in ("P1", "P2"):
                path.append("Desk supervisor")
            if a["priority"] == "P1":
                path.append("Head of Settlements")
            recs.append({
                "trade_id": ex["trade_id"],
                "priority": a["priority"],
                "recommended_resolution": tmpl["action"],
                "steps": tmpl["steps"],
                "responsible_team": tmpl["team"],
                "required_validation": tmpl["validation"],
                "escalation_path": path,
                "human_approval_required": True,
                "automated_execution": False,
            })
        recs.sort(key=lambda r: -risk[r["trade_id"]]["risk_score"])
        teams = Counter(r["responsible_team"] for r in recs)
        out = {"recommendations": recs, "by_team": dict(teams),
               "policy": "Recommendations only. This system never executes trade corrections; every action needs human approval."}
        k = len(recs)
        return (f"{k} prioritized exceptions with root-cause findings",
                f"{k} corrective actions recommended across {len(teams)} teams", out, 2100 + 50 * k)

    # ------------------------------------------------------------ Agent 5
    def _executive(self, ctx: AgentContext):
        surv = ctx.prior_outputs[AgentKey.SURVEILLANCE]
        rc = ctx.prior_outputs[AgentKey.ROOT_CAUSE]
        risk = ctx.prior_outputs[AgentKey.RISK]
        res = ctx.prior_outputs[AgentKey.RESOLUTION]
        trades = {t["trade_id"]: t for t in ctx.trades}
        k = surv["exceptions_found"]
        pri = risk["by_priority"]
        top = risk["assessments"][:3]
        critical = [{
            "trade_id": a["trade_id"],
            "security": trades[a["trade_id"]]["security"],
            "exception_type": trades[a["trade_id"]]["exception_type"],
            "counterparty": trades[a["trade_id"]]["counterparty"],
            "exposure_usd": a["exposure_usd"],
            "risk_score": a["risk_score"],
            "priority": a["priority"],
        } for a in top]
        by_type = sorted(surv["by_type"].items(), key=lambda kv: -kv[1])
        summary = (
            f"{k} of {surv['trades_scanned']} trades in today's batch have exceptions, holding "
            f"{_usd(risk['total_exposure_usd'])} of settlement value. {pri.get('P1', 0)} need immediate escalation "
            f"and {pri.get('P2', 0)} more are high priority. The largest category is "
            f"{by_type[0][0].lower()} ({by_type[0][1]}). "
            f"The highest single risk is {critical[0]['trade_id']}, a {critical[0]['exception_type'].lower()} "
            f"worth {_usd(critical[0]['exposure_usd'])}." if k else
            "No open exceptions were found in the current batch."
        )
        actions = []
        for team, count in sorted(res["by_team"].items(), key=lambda kv: -kv[1]):
            actions.append(f"{team}: work {count} exception{'s' if count != 1 else ''} in risk order")
        if pri.get("P1"):
            actions.insert(0, f"Escalate the {pri['P1']} P1 exception{'s' if pri['P1'] != 1 else ''} to the Head of Settlements now")
        out = {
            "headline": f"{k} settlement exceptions, {_usd(risk['total_exposure_usd'])} at risk, {pri.get('P1', 0)} need escalation",
            "executive_summary": summary,
            "total_trades": surv["trades_scanned"],
            "total_exceptions": k,
            "total_exposure_usd": risk["total_exposure_usd"],
            "by_priority": pri,
            "by_type": dict(by_type),
            "critical_risks": critical,
            "root_cause_themes": rc["themes"][:5],
            "recommended_actions": actions,
            "audit_trail": ctx.prior_runs,
        }
        return ("Outputs of the four earlier agents", "Executive summary and report data prepared", out, 1800)
