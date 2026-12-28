from secrets import compare_digest
from typing import Annotated, Literal
from uuid import UUID

import psycopg
from fastapi import Depends, FastAPI, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict
from redis import Redis

from .config import settings, storage

app = FastAPI(title="Hoppin internal API", version="1.0.0")


def authorize(
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(HTTPBearer())],
):
    if not compare_digest(
        credentials.credentials.encode(), settings().ml_service_token.encode()
    ):
        raise HTTPException(401, "Invalid service token")


class JobRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    job_id: UUID


class Accepted(JobRequest):
    status: Literal["accepted"] = "accepted"


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/ready", dependencies=[Depends(authorize)])
def ready() -> dict[str, str]:
    cfg = settings()
    try:
        with psycopg.connect(cfg.database_url, connect_timeout=3) as conn:
            conn.execute("SELECT id FROM processing_jobs LIMIT 0")
        with Redis.from_url(
            cfg.celery_broker_url, socket_connect_timeout=3, socket_timeout=3
        ) as broker:
            broker.ping()
        storage().head_bucket(Bucket=cfg.s3_bucket)
    except Exception:
        raise HTTPException(503, "Dependencies unavailable") from None
    return {"status": "ready"}


@app.post("/v1/assets/process", status_code=202, dependencies=[Depends(authorize)])
def process(job: JobRequest) -> Accepted:
    from .tasks import verify

    verify.delay(str(job.job_id))
    return Accepted(job_id=job.job_id)
