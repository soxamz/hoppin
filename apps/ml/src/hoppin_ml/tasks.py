"""Process and recover durable PostgreSQL jobs."""

import logging
from contextlib import closing
from time import monotonic
from uuid import UUID

import psycopg

from .config import settings, storage
from .pipelines.exact_duplicates import fingerprint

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
                WHERE j.status='queued' AND j.kind='sha256' AND j.attempts<3
                AND r.status='active' AND (r.expires_at IS NULL OR r.expires_at>now())
                ORDER BY j.updated_at, j.id
                LIMIT 1 FOR UPDATE OF j SKIP LOCKED
            )
            UPDATE processing_jobs j SET status='running', attempts=j.attempts+1, updated_at=now()
            FROM next_job n, asset_objects o
            WHERE j.id=n.id AND o.id=j.object_id AND o.room_id=j.room_id
            RETURNING j.id, j.room_id, o.id, o.size_bytes, j.attempts
            """,
        ).fetchone()


def verify(job: tuple[UUID, UUID, UUID, int, int]):
    job_id, room, obj, size, attempt = job
    cfg = settings()
    key = f"rooms/{room}/objects/{obj}/original"
    try:
        body = storage().get_object(Bucket=cfg.s3_bucket, Key=key)["Body"]
        with closing(body):
            digest = fingerprint(body, size, deadline=monotonic() + 240)
        with connect() as db:
            # Serialize concurrent uploads in the same room only during the merge.
            active = db.execute(
                """
                SELECT 1 FROM rooms WHERE id=%s AND status='active'
                AND (expires_at IS NULL OR expires_at>now()) FOR UPDATE
            """,
                (room,),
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
            existing = db.execute(
                """
                SELECT id FROM asset_objects WHERE room_id=%s AND sha256=%s AND id<>%s
            """,
                (room, digest, obj),
            ).fetchone()
            if existing:
                db.execute(
                    "UPDATE assets SET object_id=%s WHERE object_id=%s",
                    (existing[0], obj),
                )
                db.execute(
                    "UPDATE processing_jobs SET kind='discard_duplicate' WHERE id=%s",
                    (job_id,),
                )
            else:
                db.execute(
                    "UPDATE asset_objects SET sha256=%s WHERE id=%s", (digest, obj)
                )
    except Exception:
        with connect() as db:
            db.execute(
                """
                UPDATE processing_jobs SET status=CASE WHEN attempts>=3 THEN 'failed'::job_status
                ELSE 'queued'::job_status END, updated_at=now()
                WHERE id=%s AND status='running' AND attempts=%s
            """,
                (job_id, attempt),
            )
        raise


def maintain():
    cfg = settings()
    with connect() as db:
        if not db.execute("SELECT to_regclass('public.processing_jobs')").fetchone()[0]:
            return
        db.execute("""
            UPDATE processing_jobs SET status=CASE WHEN attempts>=3 THEN 'failed'::job_status
            ELSE 'queued'::job_status END, updated_at=now()
            WHERE status='running' AND kind='sha256' AND updated_at<now()-interval '5 minutes'
        """)
        duplicates = db.execute("""
            SELECT room_id,object_id FROM processing_jobs WHERE kind='discard_duplicate'
            AND status='succeeded' LIMIT 100
        """).fetchall()
        expired = db.execute("""
            SELECT id FROM rooms WHERE expires_at<=now() OR status='deleting'
            ORDER BY expires_at LIMIT 100
        """).fetchall()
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
