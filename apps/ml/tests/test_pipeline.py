from io import BytesIO
from time import monotonic

import pytest
from fastapi.testclient import TestClient

from hoppin_ml.main import app
from hoppin_ml.pipelines.exact_duplicates import fingerprint


def test_hash():
    assert (
        fingerprint(BytesIO(b"abc"), 3)
        == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    )


@pytest.mark.parametrize("size", [2, 4])
def test_changed_size(size):
    with pytest.raises(ValueError):
        fingerprint(BytesIO(b"abc"), size)


def test_hash_deadline():
    with pytest.raises(TimeoutError):
        fingerprint(BytesIO(b"abc"), 3, deadline=monotonic() - 1)


def test_service_boundary():
    client = TestClient(app)
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/ready").status_code == 401
    assert client.post("/v1/assets/process", json={}).status_code == 401
