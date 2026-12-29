from fastapi.testclient import TestClient

from hoppin_ml.main import app


def test_service_boundary():
    client = TestClient(app)
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/ready").status_code == 401
    assert client.post("/v1/assets/process", json={}).status_code == 401
