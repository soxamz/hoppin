"""Process and recover durable PostgreSQL jobs."""

import json
import logging
import os
import subprocess
import sys
from contextlib import closing
from pathlib import Path
from time import monotonic
from uuid import UUID

import psycopg
from psycopg.types.json import Jsonb

from .config import settings, storage
from .pipelines.exact_duplicates import (
    DISCARD_JOB_KIND,
    HASH_DEADLINE_SECONDS,
    JOB_KIND,
    MAX_JOB_ATTEMPTS,
    compute_sha256,
)
from .pipelines.organize import similarity

logger = logging.getLogger(__name__)


def connect():
    return psycopg.connect(settings().database_url, connect_timeout=5)


def claim_next():
    """Atomically claim one pending job without waiting for another worker."""
    with connect() as db:
        return db.execute(
            """
            WITH next_job AS (
                SELECT j.id
                FROM processing_jobs j
                JOIN rooms r ON r.id=j.room_id
                WHERE j.status='queued' AND (j.kind=%s OR (j.kind='organize' AND EXISTS(SELECT 1 FROM asset_objects v WHERE v.id=j.object_id AND v.room_id=j.room_id AND v.sha256 IS NOT NULL))) AND j.attempts<%s
                AND r.status='active' AND (r.expires_at IS NULL OR r.expires_at>now())
                ORDER BY j.updated_at, j.id
                LIMIT 1 FOR UPDATE OF j SKIP LOCKED
            )
            UPDATE processing_jobs j SET status='running', attempts=j.attempts+1, updated_at=now()
            FROM next_job n, asset_objects o
            WHERE j.id=n.id AND o.id=j.object_id AND o.room_id=j.room_id
            RETURNING j.id, j.room_id, o.id, o.size_bytes, j.attempts, j.kind, o.mime_type
            """,
            (JOB_KIND, MAX_JOB_ATTEMPTS),
        ).fetchone()


def process_exact_duplicate_job(job: tuple[UUID, UUID, UUID, int, int]):
    job_id, room_id, object_id, expected_size_bytes, attempt = job
    cfg = settings()
    key = f"rooms/{room_id}/objects/{object_id}/original"
    try:
        file_stream = storage().get_object(Bucket=cfg.s3_bucket, Key=key)["Body"]
        with closing(file_stream):
            file_sha256 = compute_sha256(
                file_stream,
                expected_size_bytes,
                deadline=monotonic() + HASH_DEADLINE_SECONDS,
            )
        with connect() as db:
            # Serialize concurrent uploads in the same room_id only during the merge.
            active = db.execute(
                """
                SELECT 1 FROM rooms WHERE id=%s AND status='active'
                AND (expires_at IS NULL OR expires_at>now()) FOR UPDATE
            """,
                (room_id,),
            ).fetchone()
            if not active:
                return
            claimed = db.execute(
                """
                UPDATE processing_jobs SET status='succeeded', updated_at=now()
                WHERE id=%s AND status='running' AND attempts=%s RETURNING id
            """,
                (job_id, attempt),
            ).fetchone()
            if not claimed:
                return
            matching_object = db.execute(
                """
                SELECT id FROM asset_objects WHERE room_id=%s AND sha256=%s AND id<>%s
            """,
                (room_id, file_sha256, object_id),
            ).fetchone()
            if matching_object:
                db.execute(
                    "UPDATE assets SET object_id=%s WHERE object_id=%s",
                    (matching_object[0], object_id),
                )
                db.execute(
                    "UPDATE processing_jobs SET kind=%s WHERE id=%s",
                    (DISCARD_JOB_KIND, job_id),
                )
            else:
                db.execute(
                    "UPDATE asset_objects SET sha256=%s WHERE id=%s",
                    (file_sha256, object_id),
                )
    except Exception:
        with connect() as db:
            db.execute(
                """
                UPDATE processing_jobs SET status=CASE WHEN attempts>=%s THEN 'failed'::job_status
                ELSE 'queued'::job_status END, updated_at=now()
                WHERE id=%s AND status='running' AND attempts=%s
            """,
                (MAX_JOB_ATTEMPTS, job_id, attempt),
            )
        raise


def extract(mime: str, data: bytes):
    # Keep parsing outside the long-lived worker. No database or storage environment.
    child = subprocess.run(
        [
            sys.executable,
            "-I",
            str(Path(__file__).with_name("pipelines") / "organize.py"),
            mime,
        ],
        input=data,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        timeout=10,
        env={
            k: os.environ[k]
            for k in ("SYSTEMROOT", "WINDIR", "TEMP", "TMP", "PATH")
            if k in os.environ
        },
        check=True,
    )
    return json.loads(child.stdout)


def process_organization(job):
    job_id, room, obj, size, attempt, _, mime = job
    try:
        result = {}
        if size <= 32 * 1024**2 and (mime != "application/pdf" or size <= 6 * 1024**2):
            with closing(
                storage().get_object(
                    Bucket=settings().s3_bucket,
                    Key=f"rooms/{room}/objects/{obj}/original",
                )["Body"]
            ) as stream:
                data = stream.read(size + 1)
                if len(data) != size:
                    raise ValueError("Incomplete object")
            result = extract(mime, data)
        with connect() as db:
            if not db.execute(
                """SELECT 1 FROM rooms WHERE id=%s AND status='active'
                AND (expires_at IS NULL OR expires_at>clock_timestamp()) FOR UPDATE""",
                (room,),
            ).fetchone():
                return
            if not db.execute(
                """UPDATE processing_jobs SET status='succeeded',updated_at=now()
                WHERE id=%s AND room_id=%s AND object_id=%s AND status='running' AND attempts=%s RETURNING id""",
                (job_id, room, obj, attempt),
            ).fetchone():
                return
            best = 0
            if "features" in result:
                candidates = db.execute(
                    """SELECT id,metadata->'features' FROM asset_objects
                    WHERE room_id=%s AND id<>%s AND metadata ? 'features' ORDER BY id LIMIT 200""",
                    (room, obj),
                )
                for other, features in candidates:
                    score = similarity(result["features"], features)
                    if score > best:
                        best = score
                        result["similar"] = str(other)
            db.execute(
                """UPDATE asset_objects SET metadata=metadata||%s WHERE room_id=%s AND id=%s""",
                (Jsonb(result), room, obj),
            )
    except Exception:
        with connect() as db:
            db.execute(
                """
                UPDATE processing_jobs SET status=CASE WHEN attempts>=%s THEN 'failed'::job_status
                ELSE 'queued'::job_status END, updated_at=now()
                WHERE id=%s AND status='running' AND attempts=%s
            """,
                (MAX_JOB_ATTEMPTS, job_id, attempt),
            )
        raise


def maintain():
    cfg = settings()
    with connect() as db:
        if not db.execute("SELECT to_regclass('public.processing_jobs')").fetchone()[0]:
            return
        db.execute(
            """
            UPDATE processing_jobs SET status=CASE WHEN attempts>=%s THEN 'failed'::job_status
            ELSE 'queued'::job_status END, updated_at=now()
            WHERE status='running' AND kind IN (%s,'organize') AND updated_at<now()-interval '5 minutes'
        """,
            (MAX_JOB_ATTEMPTS, JOB_KIND),
        )
        duplicates = db.execute(
            """
            SELECT room_id,object_id FROM processing_jobs WHERE kind=%s
            AND status='succeeded' LIMIT 100
        """,
            (DISCARD_JOB_KIND,),
        ).fetchall()
        expired = db.execute("""
            SELECT id FROM rooms WHERE expires_at<=now() OR status='deleting'
            ORDER BY expires_at LIMIT 100
        """).fetchall()
        stale = []
        if db.execute("SELECT to_regclass('public.upload_reservations')").fetchone()[0]:
            # A completed grant may outlive a deleted room or a merged duplicate.
            # Forget it only after expiry if the original still belongs to an asset.
            db.execute("""DELETE FROM upload_reservations u WHERE u.until<now()-interval '10 minutes'
                AND EXISTS(SELECT 1 FROM asset_objects o WHERE o.id=u.id AND o.room_id=u.room_id)""")
            stale = db.execute("""SELECT room_id,id FROM upload_reservations u
                WHERE until<now()-interval '10 minutes'
                AND NOT EXISTS(SELECT 1 FROM asset_objects o WHERE o.id=u.id)
                ORDER BY until LIMIT 100""").fetchall()
    for room, obj in stale:
        try:
            storage().delete_object(
                Bucket=cfg.s3_bucket, Key=f"rooms/{room}/objects/{obj}/original"
            )
            with connect() as db:
                db.execute(
                    "DELETE FROM upload_reservations WHERE room_id=%s AND id=%s",
                    (room, obj),
                )
        except Exception as error:
            logger.warning("Upload cleanup will retry (%s)", type(error).__name__)
    for (room,) in expired:
        try:
            purge(room)
        except Exception as error:
            logger.warning("Room cleanup will retry (%s)", type(error).__name__)
    for room, obj in duplicates:
        try:
            storage().delete_object(
                Bucket=cfg.s3_bucket, Key=f"rooms/{room}/objects/{obj}/original"
            )
            with connect() as db:
                db.execute(
                    "DELETE FROM asset_objects WHERE id=%s AND room_id=%s AND sha256 IS NULL",
                    (obj, room),
                )
        except Exception as error:
            logger.warning("Duplicate cleanup will retry (%s)", type(error).__name__)


def purge(room_id: UUID):
    cfg = settings()
    with connect() as db:
        row = db.execute(
            """
            UPDATE rooms SET status='deleting' WHERE id=%s
            AND (status='deleting' OR expires_at<=now()) RETURNING id
        """,
            (room_id,),
        ).fetchone()
    if not row:
        return
    # Re-read the first page after deletion. A failure leaves a retryable room.
    client = storage()
    while True:
        page = client.list_objects_v2(Bucket=cfg.s3_bucket, Prefix=f"rooms/{row[0]}/")
        keys = [{"Key": item["Key"]} for item in page.get("Contents", [])]
        if not keys:
            break
        response = client.delete_objects(Bucket=cfg.s3_bucket, Delete={"Objects": keys})
        if response.get("Errors"):
            raise RuntimeError("Room cleanup incomplete")
    with connect() as db:
        db.execute("DELETE FROM rooms WHERE id=%s AND status='deleting'", (room_id,))
