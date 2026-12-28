"""Redis transports IDs only. PostgreSQL owns retries and deduplication."""

from contextlib import closing

import psycopg
from celery import Celery

from .config import settings, storage
from .pipelines.exact_duplicates import fingerprint

cfg = settings()
app = Celery("hoppin", broker=cfg.celery_broker_url)
app.conf.update(
    task_ignore_result=True,
    task_soft_time_limit=240,
    task_time_limit=270,
    worker_prefetch_multiplier=1,
    beat_schedule={"maintenance": {"task": "hoppin.maintain", "schedule": 60.0}},
)


def connect():
    return psycopg.connect(cfg.database_url, connect_timeout=5)


@app.task(name="hoppin.verify")
def verify(job_id: str):
    with connect() as db:
        job = db.execute(
            """
            UPDATE processing_jobs j SET status='running', attempts=j.attempts+1, updated_at=now()
            FROM rooms r, asset_objects o
            WHERE j.id=%s AND j.status='queued' AND j.kind='sha256'
            AND r.id=j.room_id AND o.id=j.object_id AND o.room_id=r.id
            AND r.status='active' AND (r.expires_at IS NULL OR r.expires_at>now())
            RETURNING r.id, o.id, o.size_bytes, j.attempts
        """,
            (job_id,),
        ).fetchone()
    if not job:
        return
    room, obj, size, attempt = job
    key = f"rooms/{room}/objects/{obj}/original"
    try:
        body = storage().get_object(Bucket=cfg.s3_bucket, Key=key)["Body"]
        with closing(body):
            digest = fingerprint(body, size)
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


@app.task(name="hoppin.maintain")
def maintain():
    with connect() as db:
        if not db.execute("SELECT to_regclass('public.processing_jobs')").fetchone()[0]:
            return
        db.execute("""
            UPDATE processing_jobs SET status=CASE WHEN attempts>=3 THEN 'failed'::job_status
            ELSE 'queued'::job_status END, updated_at=now()
            WHERE status='running' AND kind='sha256' AND updated_at<now()-interval '5 minutes'
        """)
        pending = db.execute("""
            SELECT j.id FROM processing_jobs j JOIN rooms r ON r.id=j.room_id
            WHERE j.status='queued' AND j.kind='sha256' AND r.status='active'
            AND (r.expires_at IS NULL OR r.expires_at>now())
            ORDER BY j.updated_at LIMIT 100
        """).fetchall()
        duplicates = db.execute("""
            SELECT room_id,object_id FROM processing_jobs WHERE kind='discard_duplicate'
            AND status='succeeded' LIMIT 100
        """).fetchall()
        expired = db.execute("""
            SELECT id FROM rooms WHERE expires_at<=now() OR status='deleting'
            ORDER BY expires_at LIMIT 100
        """).fetchall()
    for (job,) in pending:
        verify.delay(str(job))
    for (room,) in expired:
        purge.delay(str(room))
    for room, obj in duplicates:
        storage().delete_object(
            Bucket=cfg.s3_bucket, Key=f"rooms/{room}/objects/{obj}/original"
        )
        with connect() as db:
            db.execute(
                "DELETE FROM asset_objects WHERE id=%s AND room_id=%s AND sha256 IS NULL",
                (obj, room),
            )


@app.task(name="hoppin.purge")
def purge(room_id: str):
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
