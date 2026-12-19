def test_health_reports_simulated(client):
    body = client.get("/api/health").json()
    assert body["status"] == "ok"
    assert body["simulated"] is True


def test_demo_data_loaded(client):
    trades = client.get("/api/trades").json()
    assert len(trades) == 50
    assert sum(1 for t in trades if t["exception_type"]) == 24


def test_search_by_trade_id(client):
    first = client.get("/api/trades").json()[0]["trade_id"]
    found = client.get("/api/trades", params={"search": first}).json()
    assert [t["trade_id"] for t in found] == [first]


def test_full_workflow_investigate_approve_resolve(client):
    inv = client.post("/api/investigations").json()
    assert len(inv["agent_runs"]) == 5
    assert inv["simulated"] is True

    pending = client.get("/api/resolutions", params={"status": "Awaiting approval"}).json()
    assert len(pending) == 24
    rid, tid = pending[0]["id"], pending[0]["trade_id"]

    r = client.post(f"/api/resolutions/{rid}/decision", json={"action": "approve", "reviewer": "Test reviewer"})
    assert r.status_code == 200 and r.json()["status"] == "Approved"
    r = client.post(f"/api/resolutions/{rid}/decision", json={"action": "resolve", "reviewer": "Test reviewer"})
    assert r.json()["status"] == "Resolved"

    detail = client.get(f"/api/trades/{tid}").json()
    assert detail["trade"]["resolution_status"] == "Resolved"
    assert detail["finding"]["root_cause"]["hypotheses"]
    assert any("prototype only" in a["detail"].lower() for a in detail["audit"])


def test_reject_needs_a_reason_and_invalid_transitions_blocked(client):
    client.post("/api/investigations")
    rid = client.get("/api/resolutions").json()[0]["id"]
    assert client.post(f"/api/resolutions/{rid}/decision", json={"action": "reject", "reviewer": "Rev"}).status_code == 409
    assert client.post(f"/api/resolutions/{rid}/decision", json={"action": "resolve", "reviewer": "Rev"}).status_code == 409
    ok = client.post(f"/api/resolutions/{rid}/decision", json={"action": "reject", "reviewer": "Rev", "comment": "Wrong team"})
    assert ok.json()["status"] == "Rejected"


def test_report_available_after_investigation(client):
    assert client.get("/api/reports/latest").status_code == 404
    client.post("/api/investigations")
    rep = client.get("/api/reports/latest").json()
    assert rep["simulated"] is True
    assert rep["executive"]["total_exceptions"] == 24
    assert len(rep["priorities"]) == 24


def test_invalid_upload_rejected_and_data_kept(client):
    r = client.post("/api/trades/upload", files={"file": ("bad.csv", b"trade_id,quantity\nX,abc\n", "text/csv")})
    assert r.status_code == 422
    assert r.json()["detail"]["issues"]
    assert len(client.get("/api/trades").json()) == 50


def test_non_csv_upload_rejected(client):
    r = client.post("/api/trades/upload", files={"file": ("x.txt", b"hello", "text/plain")})
    assert r.status_code == 415
