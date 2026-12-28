# Architectural decisions

Record future decisions here with the problem, selected approach, trade-off and a condition for revisiting it.

## 001 — One repository with two runtimes

Keep Next.js and Python in one checkout to review schema and contract changes together. FastAPI supervises a native worker subprocess using the same locked Python environment. Bun owns the TypeScript workspaces. uv owns Python. Add a standalone application backend only when additional clients or application workloads warrant it.

## 002 — PostgreSQL owns state

Room retention, ownership, upload attribution, verification jobs and vectors need consistent relationships. PostgreSQL supports relational constraints, JSONB and pgvector. The existing processing_jobs table is the durable queue. Atomic claims and attempt checks preserve retries and deduplication without a separate broker. This avoids splitting temporary and permanent rooms across databases. Reconsider a separate store only after measuring a specific bottleneck.

## 003 — Private S3 objects and room-local deduplication

Store bytes under opaque UUIDs. A separate logical asset preserves uploader and filename. Exact matches can share one object inside a room. Cross-room reuse would couple unrelated retention policies. Neon Object Storage is the managed provider, sharing a branch with database and Auth. Development uses an isolated Neon branch for both data and storage. The Neon development smoke test verifies private signed transfers, conditional writes, CORS and cleanup. Validate multipart behavior before supporting large uploads.

## 004 — Internal API and recoverable background jobs

FastAPI generates the service contract. The browser never talks directly to the queue. Workers claim committed PostgreSQL records, accept repeat dispatch and retry through maintenance. This costs periodic polling and requires idempotent work. Revisit queue throughput and dispatch latency when large batches are common.

## 005 — ML is optional

Start with deterministic exact matching. Keep scientific dependencies optional, measure simpler baselines and version model outputs. Biometric features remain disabled until explicit consent and deletion policies are implemented.

## 006 — Neon database and managed authentication

Use the existing Hoppin Neon project for application PostgreSQL and Neon Auth. Drizzle and the Python worker share the same branch. The Neon SDK handles sessions and credentials and proxies requests through the web origin. Application profiles retain Neon user IDs for domain relationships. Older self-managed credential tables are preserved in legacy_auth and excluded from application access. Development branches must use matching storage and worker infrastructure. Production migrations follow the release process. CI runs credential-free checks by default. A separately configured Neon branch supports opt-in live integration.

## 007 — Native development and server-side access

Neon manages PostgreSQL, Auth and Object Storage. Run FastAPI with uv and have it supervise a native subprocess for durable PostgreSQL jobs. Redis and Celery previously transported job IDs without owning processing state, so that extra broker and container setup are removed. Revisit a dedicated queue and worker deployment if throughput measurements justify it. The Data API is a PostgREST-compatible surface for browser or edge database access. Next.js and FastAPI already query PostgreSQL on trusted servers and enforce room permissions there. Keep the Data API undeclared unless a future feature needs direct HTTP database queries and has complete grants and row-level security policies. The existing Neon development branch has the Data API enabled at the provider, but the anonymous and authenticated roles currently have no read/write grants on the application tables. Preserve that boundary.

## 008 — Explicit environment selection and Upstash cache

Development and production use separate Neon branches, Auth URLs, private buckets and service secrets. The root launcher selects .env.development.local or .env.production.local for web, Python, Drizzle and scripts. Bun automatic dotenv loading is disabled to prevent loading the wrong environment. Upstash Redis returns as a managed cache, without a local Redis server or a separate job broker. The single free database is shared by explicit user choice, with mandatory environment prefixes and short-lived non-sensitive keys. See [Redis](../redis.md).
