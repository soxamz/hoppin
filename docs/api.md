# API contract

These are the implemented routes. Readiness requires the configured database and local services. Authentication requires the hosted Neon Auth URL and cookie secret. Offline CI returns 503 for auth routes. Endpoint names in [the ML plan](ml-pipelines.md) beyond this table are proposals.

| Surface | Method and path | Behavior |
| --- | --- | --- |
| Next.js | GET /api/health | Liveness. Returns 200 with status ok. |
| Next.js | GET /api/ready | Checks the web database, Upstash Redis, private storage bucket and FastAPI readiness. Returns 200 ready or 503 unavailable. |
| Next.js | GET, POST, PUT, PATCH, DELETE /api/auth/* | Same-origin proxy to Neon-managed Better Auth. |
| Next.js | GET /api/account | Returns the verified session user. Signed-out requests return 401. |
| Next.js | POST /api/account | Synchronizes the application profile using the verified session. |
| Next.js | GET /api/rooms | List active rooms, pending invitation codes and up to 60 recent owner events for the current identity. |
| Next.js | GET /api/rooms?code=… | Read one room. Only hosts receive the roster, requests and activity. |
| Next.js | POST /api/rooms | Submit a same-origin JSON room command. Returns the room code on success. |
| FastAPI | GET /health | Process liveness. No credentials needed. |
| FastAPI | GET /ready | Requires the internal bearer token. Checks the processing table, worker subprocess and bucket. |
| FastAPI | POST /v1/assets/process | Requires the internal bearer token. Accepts a job UUID and wakes the worker to claim persisted jobs. |

### Room commands

See the [validated payloads](../apps/web/src/features/rooms/model.ts). Every response uses private, no-store caching. A signed-in identity takes precedence over browser guest cookies. Signing in does not convert guest rooms into account rooms.

| action | Fields and effects |
| --- | --- |
| create | Supply name, cover index (0–4), duration index (0–3 for one, three or seven days or permanent) and pin (empty or four to eight digits). Permanent requires a verified session. |
| join | Supply the eight-character code, display name and pin. A valid request waits for the host. No room name, list or event history is returned to a waiting guest. |
| access | Host supplies code, member UUID and role (viewer, contributor or revoked). Applies to a pending request or active member of that room. Revoked credentials cannot be reactivated. |
| pin | Supply code and pinned boolean. Only updates the current active member’s shelf. |
| leave | Supply code. Ends a non-owner grant. |
| close | Supply code. Host marks the room deleting, immediately denying access while the worker purges data. |

An invitation points to /room?code=… and contains no PIN or guest credential. The server issues a random HttpOnly, SameSite=Lax cookie scoped to /api/rooms per guest room, secure on HTTPS. Guest access ends at the earlier of seven days and the room deadline. Clearing cookies loses browser access. A new browser can request approval again.

A valid lookup returns unknown, pending, revoked or active. Invalid payloads return 400, missing required sign-in 401, forbidden actions 403, unavailable or expired rooms 404, stale member updates 409, missing or incorrect PIN 422, throttling 429 and service failure 503. One-minute windows allow 12 creations and 24 join attempts per subject or guest source, and 10 join attempts per code. Deploy behind a trusted proxy that overwrites forwarded client address headers.

### Dispatching work

Commit the object, asset and queued job in one transaction. Then send a request from a trusted server through [the client](../packages/contracts/src/index.ts).

```json
{ "job_id": "cb27c6cb-ca76-4456-b6b5-128a34fac64e" }
```

A successful dispatch returns HTTP 202 with the same job_id and status accepted. The durable queued row is sufficient for processing even if this wake-up request is missed. A missing or incorrect bearer token returns 401. Invalid UUIDs or extra body fields return 422. The API accepts a well-formed ID before worker lookup. Missing, expired or already claimed jobs produce no work. A duplicate dispatch is safe. Avoid returning worker errors or tokens to users.

### Updating contracts

Edit [FastAPI](../apps/ml/src/hoppin_ml/main.py) and its tests first. Run `bun run contracts` to export the JSON schema and regenerate TypeScript. Check the diff in [generated files](../packages/contracts/generated), update the typed caller and include all three in review. No running service is required for generation.

### Planned public surfaces

Signed upload sessions, validation, asset listing, job status and similarity queries still need public route designs. Derive membership from server-verified credentials. Accept logical asset IDs from clients. Resolve storage keys and processing IDs internally.
