"""Application settings, read from environment variables or backend/.env.

No secrets are hard-coded. See backend/.env.example for the full list.
"""
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="TR_", env_file=BACKEND_DIR / ".env", env_file_encoding="utf-8", extra="ignore")

    app_env: str = "local"
    api_host: str = "127.0.0.1"
    api_port: int = 8000
    database_url: str = f"sqlite:///{(BACKEND_DIR / 'tradresolve.db').as_posix()}"
    cors_allowed_origins: str = "http://localhost:4200"
    # "mock" is the only implemented provider. See app/agents/factory.py.
    agent_provider: str = "mock"
    sample_data_path: str = str(REPO_DIR / "sample-data" / "synthetic_trades.csv")
    max_upload_bytes: int = 2_000_000
    max_upload_rows: int = 5_000

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.cors_allowed_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
