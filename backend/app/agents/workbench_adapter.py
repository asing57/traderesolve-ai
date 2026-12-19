"""Placeholder for a future, authorized agent platform integration.

NOT IMPLEMENTED ON PURPOSE.

No endpoints, authentication methods or connector capabilities are
assumed here. This class exists only to show where an adapter would plug
in. It must be implemented only after:
  1. organizational authorization is confirmed, and
  2. the platform's supported integration method is documented and tested.

See docs/WORKBENCH_INTEGRATION_SPEC.md.
"""
from .base import AgentContext, AgentKey, AgentProvider, AgentResult


class WorkbenchAgentAdapter(AgentProvider):
    provider_name = "workbench"
    simulated = False

    def run_agent(self, key: AgentKey, context: AgentContext) -> AgentResult:
        raise NotImplementedError(
            "Workbench integration is not implemented. It requires authorization and a confirmed, "
            "supported integration method. Use TR_AGENT_PROVIDER=mock."
        )
