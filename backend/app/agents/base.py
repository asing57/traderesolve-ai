"""Agent execution interface.

The rest of the application only talks to AgentProvider. Today the only
implementation is MockAgentProvider (deterministic, simulated). A future
adapter for an authorized platform would implement the same interface,
so no business logic or UI needs to change.

Agents receive plain dictionaries, never database objects, which keeps
this layer independent of storage and of any specific AI platform.
"""
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any


class AgentKey(StrEnum):
    SURVEILLANCE = "surveillance"
    ROOT_CAUSE = "root_cause"
    RISK = "risk"
    RESOLUTION = "resolution"
    EXECUTIVE = "executive"


AGENT_SEQUENCE: list[AgentKey] = [
    AgentKey.SURVEILLANCE, AgentKey.ROOT_CAUSE, AgentKey.RISK, AgentKey.RESOLUTION, AgentKey.EXECUTIVE,
]

AGENT_NAMES: dict[AgentKey, str] = {
    AgentKey.SURVEILLANCE: "Trade Surveillance Agent",
    AgentKey.ROOT_CAUSE: "Root Cause Detective",
    AgentKey.RISK: "Settlement Risk Assessor",
    AgentKey.RESOLUTION: "Resolution Strategist",
    AgentKey.EXECUTIVE: "Executive Intelligence Agent",
}


@dataclass
class AgentContext:
    """Everything an agent may read: the trade batch and earlier agents' outputs."""
    trades: list[dict[str, Any]]
    risk_config: dict[str, Any]
    prior_outputs: dict[AgentKey, dict[str, Any]] = field(default_factory=dict)
    prior_runs: list[dict[str, Any]] = field(default_factory=list)  # name, status, duration_ms


@dataclass
class AgentResult:
    key: AgentKey
    name: str
    status: str                 # Completed | Failed
    input_summary: str
    output_summary: str
    output: dict[str, Any]
    duration_ms: int            # simulated execution time for mock agents
    simulated: bool


class AgentProvider(ABC):
    """Contract every agent provider must meet."""

    provider_name: str = "abstract"
    simulated: bool = True

    @abstractmethod
    def run_agent(self, key: AgentKey, context: AgentContext) -> AgentResult:
        """Run one agent and return its structured output."""
