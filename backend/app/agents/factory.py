"""Choose the agent provider from configuration (AGENT_PROVIDER)."""
from .base import AgentProvider
from .mock_agents import MockAgentProvider


def get_agent_provider(name: str) -> AgentProvider:
    if name == "mock":
        return MockAgentProvider()
    raise ValueError(
        f"Agent provider '{name}' is not available. Only 'mock' is implemented in this prototype."
    )
