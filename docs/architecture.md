# System architecture

Hoppin combines a TypeScript application and an independently deployable Python service. FastAPI supervises a separate native worker subprocess from the same Python project. [Design decisions](decisions/README.md) explain why.

```mermaid
flowchart LR
    Browser -->|HTTP and cookies| Web[Next.js]
    Web -->|verified sessions| Auth[Neon Auth]
    Web -->|domain data| DB[(Neon PostgreSQL + pgvector)]
    Web -->|Short-lived scoped cache| Redis[(Upstash Redis)]
    Auth -->|managed identity| DB
    Web -->|typed internal requests| API[FastAPI]
    API -->|Wake| Worker[Python worker subprocess]
    Worker -->|Claim jobs and run maintenance| DB
    Worker --> Bucket[(Neon private Object Storage)]
    Web -->|Generate signed capabilities| Bucket
    Browser -. signed PUT .-> Bucket
```

## What runs today

The web app proxies managed Neon Auth and exposes account, room, liveness and readiness routes. The database and its Auth URL belong to the same Neon branch. Upstash Redis provides a short-lived cache with a mandatory environment-specific key prefix. CI runs credential-free tests by default, with an opt-in isolated Neon integration run. A server-only service registry constructs clients lazily, so rendering the home page does not need a database. FastAPI checks service credentials before waking the worker. The [smoke test](../scripts/smoke.ts) acts as a synthetic trusted uploader independently of the browser flow.

1. The test inserts an expiring room, signs distinct object keys and uploads identical synthetic bytes. It checks object sizes and rejects anonymous reads.
2. One PostgreSQL transaction per upload creates the object row, logical asset and queued job. The client sends the job ID to FastAPI after commit. Repeated sends are intentional.
3. The worker atomically claims queued work using FOR UPDATE SKIP LOCKED, reads the original in chunks outside a transaction and checks the byte count. The worker locks the active room for the short merge transaction. A repeated hash points uploads to the canonical object. The smoke test also covers a lost dispatch and recovery of an abandoned claim.
4. The worker schedules maintenance once per minute. It recovers abandoned jobs, deletes redundant objects and purges expired rooms. A deleting room remains discoverable until storage cleanup succeeds.
5. The optional expiry test moves the fixture deadline to the present. It observes removal of the room and all objects, then performs defensive fixture cleanup.

## Room workflow

A guest creates or joins a temporary room, optionally with a PIN. The server verifies membership, expiry, quota and media policy before issuing a short-lived upload capability. The browser uploads to private staging, then confirms completion. The server validates the immutable object and publishes only allowed content. The gallery can display validated assets independently of ML status. The gallery polls for progress while work is queued. The native worker picks up committed jobs directly.

Permanent rooms require authenticated ownership. A conversion must resolve retention permissions, outstanding uploads and deletion races under one room lock. Never extend a guest session or biometric consent implicitly.

## Failure boundaries

| Failure | Expected behavior |
| --- | --- |
| Wake-up request is lost | Durable jobs remain in PostgreSQL. The worker polls queued work every five seconds when idle. |
| Worker dies after claim | After five minutes stale claims are retried up to the attempt limit. Completion checks the attempt number. |
| S3 cleanup fails | The room remains deleting. A later maintenance cycle retries. |
| API returns 202 | The request was queued. Check PostgreSQL for completion. |
| Room deadline passes | New access must fail immediately. Physical deletion is asynchronous. |

The database and object storage use the same Neon branch. No local infrastructure containers are required. Live integration runs against an isolated Neon branch. See [storage](storage.md) and [privacy](privacy.md) for configuration and production requirements.
