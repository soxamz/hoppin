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
| retention | Active non-host sends code and an allow boolean to grant or withdraw permission to keep their uploads. Only available while temporary. |
| keep | Signed-in owner supplies code. Blocks conversion with 409 during a pending upload or when any other uploader lacks a current grant and permission. |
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

### Private room files

Use [the media request schema](../apps/web/src/features/rooms/files.ts) at `/api/rooms/media`. POST requires same-origin JSON. All operations require active access to the supplied room code. Private responses use no-store.

| Method | Operation |
| --- | --- |
| GET with code | Returns files newest first with logical IDs, attribution, size, thumbnail availability, processing status, an optional related ID, review state and total logical bytes used. The client filters locally and displays 12 more at a time. |
| GET with code, id and mode | Stream an authorized download, view an image or video, or request a thumb. Documents use attachment disposition. A single byte range with an explicit start is supported. An inaccessible file returns 404. |
| POST reserve | Host or contributor supplies code, name and size in bytes. The response contains an id and signed PUT url. Send exactly the reserved bytes and If-None-Match of * to that URL. Never log or share it. |
| POST finish or cancel | Send code and reservation id. Finish checks the original grant, immutable object size and signature, then publishes the file and processing jobs atomically. Cancel prevents publication. |
| POST review or remove | The host or uploader sends code and logical file id. Review keeps both files and dismisses the suggestion. Remove deletes one logical entry. |

A reservation conflict or exhausted capacity returns 409, unsupported formats 415 and a content mismatch 422. Uploads accept JPEG, PNG, WebP, WebM, MP4 and PDF through 32 MiB, and UTF-8 TXT, MD or CSV through 1 MiB. Limits are 200 entries and 512 MiB of logical usage per room including outstanding reservations. Cancelled uploads count until the grant expires.
