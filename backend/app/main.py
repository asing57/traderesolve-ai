"""TradeResolve AI backend (FastAPI).

Run from the backend folder:
    .venv\\Scripts\\python -m uvicorn app.main:app --reload --port 8000
API docs: http://localhost:8000/docs
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import Base, SessionLocal, engine
from .routers import trades, workflow
from .services.trade_store import load_sample_if_empty


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        load_sample_if_empty(db, get_settings().sample_data_path)
    yield


app = FastAPI(
    title="TradeResolve AI API",
    description="Prototype API. Synthetic data only; agent outputs are simulated.",
    version="0.1.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
app.include_router(trades.router)
app.include_router(workflow.router)


@app.get("/api/health", tags=["health"])
def health():
    s = get_settings()
    return {"status": "ok", "environment": s.app_env, "agent_provider": s.agent_provider, "simulated": s.agent_provider == "mock"}
