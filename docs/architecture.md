# System architecture

Hoppin combines a TypeScript application and an independently deployable Python service. The service and workers use one Python project and image. [Design decisions](decisions/README.md) explain why.

```mermaid
flowchart LR
    Browser -->|HTTP and cookies| Web[Next.js]
    Web -->|verified sessions| Auth[Neon Auth]
    Web -->|domain data| DB[(Neon PostgreSQL + pgvector)]
    Auth -->|managed identity| DB
    Web --> Cache[(Redis DB 0)]
    Web -->|typed internal requests| API[FastAPI]
    API --> Queue[(Redis DB 1)]
    Beat[Celery Beat] --> Queue
    Queue --> Worker[Celery worker]
    Worker --> DB
    Worker --> Bucket[(Neon private Object Storage)]
    Web -->|Generate signed capabilities| Bucket
    Browser -. signed transfers planned .-> Bucket
```

## What runs today

The web app proxies managed Neon Auth and exposes account, liveness and readiness routes. The database and its Auth URL belong to the same Neon branch. CI can use an isolated Docker PostgreSQL database without hosted auth. A server-only service registry constructs clients lazily, so rendering the home page does not need a database. FastAPI checks service credentials before scheduling a job. The [smoke test](../scripts/smoke.ts) acts as a synthetic trusted uploader while room and upload routes are under development.

1. The test inserts an expiring room, signs two distinct object keys and uploads identical synthetic bytes. It checks object sizes and rejects anonymous reads.
2. One PostgreSQL transaction per upload creates the object row, logical asset and queued job. The client sends the job ID to FastAPI after commit. Repeated sends are intentional.
3. Celery atomically claims queued work, reads the original in chunks outside a transaction and checks the byte count. The worker locks the active room for the short merge transaction. A repeated hash points uploads to the canonical object.
4. Beat schedules maintenance once per minute. A worker retries abandoned jobs, deletes redundant objects and queues room purges. A deleting room remains discoverable until storage cleanup succeeds.
5. The optional expiry test moves the fixture deadline to the present. It observes removal of the room and all objects, then performs defensive fixture cleanup.

## Intended product path

A guest creates or joins a temporary room, optionally with a PIN. The server verifies membership, expiry, quota and media policy before issuing a short-lived upload capability. The browser uploads to private staging, then confirms completion. The server validates the immutable object and publishes only allowed content. The gallery can display validated assets independently of ML status. Start with polling for progress.

Permanent rooms require authenticated ownership. A conversion must resolve retention permissions, outstanding uploads and deletion races under one room lock. Never extend a guest session or biometric consent implicitly.

## Failure boundaries

| Failure | Expected behavior |
| --- | --- |
| Redis loses messages | Durable jobs remain in PostgreSQL. Beat redispatches queued work. |
| Worker dies after claim | After five minutes stale claims are retried up to the attempt limit. Completion checks the attempt number. |
| S3 cleanup fails | The room remains deleting. A later maintenance cycle retries. |
| API returns 202 | The request was queued. Check PostgreSQL for completion. |
| Room deadline passes | New access must fail immediately. Physical deletion is asynchronous. |

The database and object storage use the same Neon branch. Local CI uses Docker PostgreSQL and SeaweedFS in isolation. See [storage](storage.md) and [privacy](privacy.md) for configuration and production requirements.
