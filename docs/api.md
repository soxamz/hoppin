# API contract

These are the implemented routes. Readiness requires the configured database and local services. Authentication requires the hosted Neon Auth URL and cookie secret. Offline CI returns 503 for auth routes. Endpoint names in [the ML plan](ml-pipelines.md) beyond this table are proposals.

| Surface | Method and path | Behavior |
| --- | --- | --- |
| Next.js | GET /api/health | Liveness. Returns 200 with status ok. |
| Next.js | GET /api/ready | Checks the web database, Upstash Redis, private storage bucket and FastAPI readiness. Returns 200 ready or 503 unavailable. |
| Next.js | GET, POST, PUT, PATCH, DELETE /api/auth/* | Same-origin proxy to Neon-managed Better Auth. |
| Next.js | GET /api/account | Returns the verified session user. Signed-out requests return 401. |
| Next.js | POST /api/account | Synchronizes the application profile using the verified session. |
| FastAPI | GET /health | Process liveness. No credentials needed. |
| FastAPI | GET /ready | Requires the internal bearer token. Checks the processing table, worker subprocess and bucket. |
| FastAPI | POST /v1/assets/process | Requires the internal bearer token. Accepts a job UUID and wakes the worker to claim persisted jobs. |

### Dispatching work

Commit the object, asset and queued job in one transaction. Then send a request from a trusted server through [the client](../packages/contracts/src/index.ts).

```json
{ "job_id": "cb27c6cb-ca76-4456-b6b5-128a34fac64e" }
```

A successful dispatch returns HTTP 202 with the same job_id and status accepted. The durable queued row is sufficient for processing even if this wake-up request is missed. A missing or incorrect bearer token returns 401. Invalid UUIDs or extra body fields return 422. The API accepts a well-formed ID before worker lookup. Missing, expired or already claimed jobs produce no work. A duplicate dispatch is safe. Avoid returning worker errors or tokens to users.

### Updating contracts

Edit [FastAPI](../apps/ml/src/hoppin_ml/main.py) and its tests first. Run `bun run contracts` to export the JSON schema and regenerate TypeScript. Check the diff in [generated files](../packages/contracts/generated), update the typed caller and include all three in review. No running service is required for generation.

### Planned public surfaces

Room creation and joining, signed upload sessions, validation, asset listing, job status and similarity queries still need public route designs. Derive membership from server-verified credentials. Accept logical asset IDs from clients. Resolve storage keys and processing IDs internally.
