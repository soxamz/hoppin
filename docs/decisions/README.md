# Architectural decisions

Record future decisions here with the problem, selected approach, trade-off and a condition for revisiting it.

## 001 — One repository with two runtimes

Keep Next.js and Python in one checkout to review schema and contract changes together. FastAPI, Celery and Beat share Python dependencies but run as separate processes. Bun owns the TypeScript workspaces. uv owns Python. Add a standalone application backend only when additional clients or application workloads warrant it.

## 002 — PostgreSQL owns state

Room retention, ownership, upload attribution, verification jobs and vectors need consistent relationships. PostgreSQL supports relational constraints, JSONB and pgvector. Redis accelerates ephemeral operations and transports jobs. This avoids splitting temporary and permanent rooms across databases. Reconsider a separate store only after measuring a specific bottleneck.

## 003 — Private S3 objects and room-local deduplication

Store bytes under opaque UUIDs. A separate logical asset preserves uploader and filename. Exact matches can share one object inside a room. Cross-room reuse would couple unrelated retention policies. Neon Object Storage is the managed provider, sharing a branch with database and Auth. Local Compose uses [SeaweedFS](https://github.com/seaweedfs/seaweedfs) for offline development and CI. The Neon development smoke test verifies private signed transfers, conditional writes, CORS and cleanup. Validate multipart behavior before supporting large uploads.

## 004 — Internal API and recoverable background jobs

FastAPI generates the service contract. The browser never talks directly to the queue. Workers claim committed PostgreSQL records, accept repeat dispatch and retry through maintenance. This costs periodic polling and requires idempotent work. Revisit queue throughput and dispatch latency when large batches are common.

## 005 — ML is optional

Start with deterministic exact matching. Keep scientific dependencies optional, measure simpler baselines and version model outputs. Biometric features remain disabled until explicit consent and deletion policies are implemented.

## 006 — Neon database and managed authentication

Use the existing Hoppin Neon project for application PostgreSQL and Neon Auth. Drizzle and the Python worker share the same branch. The Neon SDK handles sessions and credentials and proxies requests through the web origin. Application profiles retain Neon user IDs for domain relationships. Older self-managed credential tables are preserved in legacy_auth and excluded from application access. Development branches must use matching storage and worker infrastructure. Production migrations follow the release process. Local CI continues to exercise the worker stack without external database credentials.
