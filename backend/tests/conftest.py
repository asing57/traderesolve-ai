import os
import sys
import tempfile
from pathlib import Path

import pytest

# Use a throwaway database for tests, set BEFORE the app is imported.
_tmp = Path(tempfile.mkdtemp()) / "test.db"
os.environ["TR_DATABASE_URL"] = f"sqlite:///{_tmp.as_posix()}"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture()
def client():
    with TestClient(app) as c:
        c.post("/api/trades/reset-demo")
        yield c
