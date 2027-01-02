from io import BytesIO
from time import monotonic
from types import SimpleNamespace
from uuid import uuid4

import pytest

from hoppin_ml import tasks
from hoppin_ml.pipelines.exact_duplicates import (
    DISCARD_JOB_KIND,
    MAX_JOB_ATTEMPTS,
    compute_sha256,
)


def test_hash():
    assert (
        compute_sha256(BytesIO(b"abc"), 3)
        == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    )


@pytest.mark.parametrize("size", [2, 4])
def test_changed_size(size):
    file_stream = BytesIO(b"abc")
    with pytest.raises(ValueError):
        compute_sha256(file_stream, size)


def test_hash_deadline():
    file_stream = BytesIO(b"abc")
    expired_deadline = monotonic() - 1
    with pytest.raises(TimeoutError):
        compute_sha256(file_stream, 3, deadline=expired_deadline)


def test_same_size_different_contents():
    assert compute_sha256(BytesIO(b"abc"), 3) != compute_sha256(BytesIO(b"abd"), 3)


class _FakeCursor:
    def __init__(self, row=None):
        self._row = row

    def fetchone(self):
        return self._row


class _FakeDB:
    def __init__(self, responses):
        self._responses = list(responses)
        self.calls: list[tuple[str, tuple | None]] = []

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def execute(self, query: str, params=None):
        self.calls.append((" ".join(query.split()), params))
        if self._responses:
            return _FakeCursor(self._responses.pop(0))
        return _FakeCursor(None)


class _FakeStorage:
    def __init__(self, data: bytes):
        self._data = data

    def get_object(self, **_kwargs):
        return {"Body": BytesIO(self._data)}


def _patch_env(monkeypatch, db: _FakeDB, data: bytes):
    monkeypatch.setattr(
        tasks, "settings", lambda: SimpleNamespace(s3_bucket="hoppin-test")
    )
    monkeypatch.setattr(tasks, "storage", lambda: _FakeStorage(data))
    monkeypatch.setattr(tasks, "connect", lambda: db)


def test_verify_merges_duplicate_object(monkeypatch):
    job_id, room_id, obj_id, canonical_id = uuid4(), uuid4(), uuid4(), uuid4()
    db = _FakeDB([(1,), (job_id,), (canonical_id,)])
    _patch_env(monkeypatch, db, b"abc")

    tasks.process_exact_duplicate_job((job_id, room_id, obj_id, 3, 1))

    assert any(
        "UPDATE assets SET object_id=%s WHERE object_id=%s" in q
        and p == (canonical_id, obj_id)
        for q, p in db.calls
    )
    assert any(
        "UPDATE processing_jobs SET kind=%s WHERE id=%s" in q
        and p == (DISCARD_JOB_KIND, job_id)
        for q, p in db.calls
    )


def test_verify_records_unique_sha256(monkeypatch):
    job_id, room_id, obj_id = uuid4(), uuid4(), uuid4()
    db = _FakeDB([(1,), (job_id,), None])
    _patch_env(monkeypatch, db, b"abc")

    tasks.process_exact_duplicate_job((job_id, room_id, obj_id, 3, 1))

    expected_sha = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    assert any(
        "UPDATE asset_objects SET sha256=%s WHERE id=%s" in q
        and p == (expected_sha, obj_id)
        for q, p in db.calls
    )


def test_verify_skips_inactive_room(monkeypatch):
    job_id, room_id, obj_id = uuid4(), uuid4(), uuid4()
    db = _FakeDB([None])
    _patch_env(monkeypatch, db, b"abc")

    tasks.process_exact_duplicate_job((job_id, room_id, obj_id, 3, 1))

    assert len(db.calls) == 1
    assert "FROM rooms" in db.calls[0][0]


def test_verify_marks_retry_on_error(monkeypatch):
    job_id, room_id, obj_id = uuid4(), uuid4(), uuid4()
    db = _FakeDB([])
    _patch_env(monkeypatch, db, b"abc")

    with pytest.raises(ValueError):
        tasks.process_exact_duplicate_job(
            (job_id, room_id, obj_id, 99, MAX_JOB_ATTEMPTS)
        )

    assert any(
        "UPDATE processing_jobs SET status=CASE WHEN attempts>=%s" in q
        and p == (MAX_JOB_ATTEMPTS, job_id, MAX_JOB_ATTEMPTS)
        for q, p in db.calls
    )


@pytest.mark.parametrize("rows", [[None], [(1,), None]])
def test_expired_or_replayed_organization_drops_results(monkeypatch, rows):
    db = _FakeDB(rows)
    _patch_env(monkeypatch, db, b"abc")
    monkeypatch.setattr(tasks, "extract", lambda mime, data: {"thumb": "test"})
    tasks.process_organization(
        (uuid4(), uuid4(), uuid4(), 3, 1, "organize", "image/png")
    )
    assert not any("UPDATE asset_objects" in q for q, _ in db.calls)
