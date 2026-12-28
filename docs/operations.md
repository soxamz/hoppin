# Local operations

Follow the [quick start](../README.md#run-locally). Use the repository root as your working directory. The Compose project is named hoppin. All published ports bind to loopback. A second checkout on the same machine shares the same project name and ports by default.

| Endpoint | Purpose |
| --- | --- |
| http://localhost:3000 | Next.js development or production web server |
| http://127.0.0.1:8000 | Internal FastAPI service and local /docs |
| http://127.0.0.1:9000 | Optional local SeaweedFS emulator, port 8333 inside Compose |
| 127.0.0.1 port 5432 | Optional local PostgreSQL 17 with vector extension |
| 127.0.0.1 port 6379 | Redis DB 0 for the app, DB 1 for Celery |

## Environment

The root `.env.example` is the configuration inventory. Run `bun run setup` once. Next configuration and Drizzle read the root file when present. Existing shell variables take precedence. The infra:up script passes the selected DATABASE_URL to FastAPI, Celery and Beat. It translates localhost to the Compose db hostname for local PostgreSQL and passes the Neon URL directly for cloud development. Run `bun run infra:up` after changing Python or shared secrets, then restart the web server. Local database credentials are fixed in Compose. Changing them requires coordinating the existing volume, application URL and worker URL.

- DATABASE_URL selects the app and migration database. REDIS_URL and CELERY_BROKER_URL have distinct responsibilities.
- ML_URL and ML_SERVICE_TOKEN are exclusively server-side. Rotate the token on both sides together.
- NEON_AUTH_BASE_URL is the managed Auth URL for the selected Neon branch. NEON_AUTH_COOKIE_SECRET signs the web session cache and is generated independently from the ML token. Leave the Auth URL blank for isolated offline development and CI. Remove the obsolete BETTER_AUTH_URL and BETTER_AUTH_SECRET.
- S3_ENDPOINT must be reachable by the browser for signed transfers. Use Neon Object Storage on the same branch as DATABASE_URL. Keep S3_BUCKET, S3_REGION, S3_ACCESS_KEY and S3_SECRET_KEY consistent with that branch. Infra startup passes the selected endpoint to every Python process and translates the loopback storage host only when running the local emulator. Never expose the secrets in public environment variables. See [storage](storage.md).

## Startup and diagnosis

```sh
docker compose --env-file .env -f infra/compose.yaml config -q
docker compose --env-file .env -f infra/compose.yaml ps
docker compose --env-file .env -f infra/compose.yaml logs --tail 50 ml worker beat
```

Inspect logs locally and redact any credentials and user details before sharing. If a port is occupied, check for an existing checkout or service before changing the matching host port and environment entry. Keep the internal service ports unchanged.

- A healthy /health with a failed /ready can mean the schema is missing, storage is starting, or tokens differ. Check `bun run db:migrate` and `bun run smoke`.
- A queued job with no completion needs a worker and reachable broker. Check worker and Beat logs. Rebuild after changing tasks. Run only one Beat process. Jobs are claimed up to three times.
- For Python editing use `uv sync --project apps/ml --locked`. To run the API on the host, first stop the Compose ml service and then run `uv run --project apps/ml --env-file .env uvicorn hoppin_ml.main:app --reload`. Keep workers in Compose on Windows.
- On Windows, if uv is absent from PATH, `python -m pip install --target .tools uv==0.14.0` installs a repository-local copy. The root Python scripts also recognize `.tools/bin/uv.exe`. Direct PowerShell commands can use `.\.tools\bin\uv.exe` in place of uv.
- Stop the stack with `bun run infra:down`. This preserves the database and bucket. Restart with `bun run infra:up`. Avoid deleting volumes during routine debugging.

## Deployment boundary

The Compose file is local only. A future deployment needs a Next.js host, private FastAPI and worker services, exactly one scheduler, PostgreSQL with pgvector, a Redis broker and private S3-compatible storage. Configure origin-specific CORS and enforce provider-specific upload conditions. Keep jobs and data in compatible regions. Provision secrets outside Git, verify least-privilege access, monitor queue age and cleanup failures, and test backup restoration before real uploads.

Apply compatible migrations once before rolling out consumers. Check /api/ready and verify a synthetic transfer with a separately approved staging fixture. The smoke script defaults to local URLs. Pass --neon-dev only on an isolated Neon development branch with matching object storage. If rollout fails, stop new dispatch, roll back to the previous compatible application and worker images and preserve queued jobs. Review any data repair separately.
