import asyncio
from contextlib import asynccontextmanager
from multiprocessing import get_context
from secrets import compare_digest
from typing import Annotated, Literal
from uuid import UUID

import psycopg
from fastapi import Depends, FastAPI, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict

from .config import settings, storage
from .worker import run_worker


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Spawn isolates CPU-bound media processing and works on Windows and Linux.
    context = get_context("spawn")
    stop, wake = context.Event(), context.Event()
    worker = context.Process(target=run_worker, args=(stop, wake), daemon=True)
    worker.start()
    app.state.worker = worker
    app.state.wake = wake
    try:
        yield
    finally:
        stop.set()
        wake.set()
        await asyncio.to_thread(worker.join, 5)
        if worker.is_alive():
            worker.terminate()
            await asyncio.to_thread(worker.join)
        worker.close()


app = FastAPI(title="Hoppin internal API", version="1.0.0", lifespan=lifespan)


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
        if not app.state.worker.is_alive():
            raise RuntimeError("Worker unavailable")
        storage().head_bucket(Bucket=cfg.s3_bucket)
    except Exception:
        raise HTTPException(503, "Dependencies unavailable") from None
    return {"status": "ready"}


@app.post("/v1/assets/process", status_code=202, dependencies=[Depends(authorize)])
def process(job: JobRequest) -> Accepted:
    # The committed job row is the queue. Waking the worker reduces latency.
    # Duplicate or missing IDs are harmless, even when this request is lost.
    app.state.wake.set()
    return Accepted(job_id=job.job_id)
