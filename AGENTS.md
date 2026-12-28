# Hoppin contributor and agent guide

Read this file first. Follow the nearest scoped AGENTS.md too. Read [the architecture](docs/architecture.md) and [current delivery status](docs/roadmap.md) before changing behavior. Check `git status -sb` and preserve unrelated work. The repository and lockfiles are the authority on what runs.

## Product

Hoppin extends [Sharengo](https://github.com/soxamz/sharengo) from short-lived photo exchange to private rooms for mixed media. A guest should eventually be able to share without creating an account. Temporary is the default. A permanent room requires an owner. Both modes share one schema, object namespace and permission system. Permanent describes file retention only. Face processing requires separate, revocable consent.

## Find the owner of a change

| Area | Start here | Local instructions |
| --- | --- | --- |
| App Router, UI, Neon Auth, HTTP routes | `apps/web/src/app`, `apps/web/src/server` | [Web](apps/web/AGENTS.md) |
| FastAPI, PostgreSQL worker, algorithms | `apps/ml/src/hoppin_ml` | [Python](apps/ml/AGENTS.md) |
| Schema, migrations, TS service clients | `packages/` | [Packages](packages/AGENTS.md) |
| Local stack and environment | `.env.development.example`, `.env.production.example`, `packages/config/env.ts`, `scripts/setup.ts` | [Operations](docs/operations.md) |
| Verification | `scripts/smoke.ts`, `e2e/`, `.github/workflows/ci.yml` | [Contributing](CONTRIBUTING.md) |

## Working agreements

1. Use Bun workspaces and Turbo for TypeScript. Use uv for Python. Run root scripts from the repository root. Follow [the quick start](README.md). Never commit local .env files or print credentials.
2. For any Next.js code read the relevant installed guide under `apps/web/node_modules/next/dist/docs/` first. Preserve the managed instructions in the web workspace. Check for deprecations.
3. FastAPI owns the internal OpenAPI definition. Change Pydantic models, run `bun run contracts`, then update TypeScript callers and tests together. Drizzle alone owns SQL migrations. Python uses the resulting SQL names.
4. Keep PostgreSQL authoritative for data and durable processing jobs. Use the scoped Upstash cache for short-lived values with explicit TTLs. Development and production share Redis capacity and credentials but have distinct prefixes; never cache sensitive material or use cross-namespace commands. Claim jobs atomically and send only job IDs through the internal API. Revalidate room state before starting work and before committing derived data. Keep credentials, object keys and service calls on trusted servers.
   Use the same selected Neon branch for PostgreSQL, Auth, Object Storage and Python workers. Development and production load distinct root environment files with explicit command modes. Never fall back to another environment's secrets. Managed Neon Auth owns its identity schema. The private storage bucket and Auth are declared in `neon.ts`. Read [authentication](docs/auth.md) and [storage](docs/storage.md) before adding account or media workflows.
5. Scope all lookups and similarity comparisons to an authorized room. A room code locates a room. It does not authorize access. Deny at the deadline even if cleanup has not run. See [privacy](docs/privacy.md).
6. Use synthetic test media. Do not collect user data for training. No biometric processing until the consent and removal workflow exists. Keep model artifacts outside Git.
7. Keep changes focused. Add regression coverage. For new services document ownership, startup, health, failures and rollback. Update [the roadmap](docs/roadmap.md) when an endpoint or feature goes live.

## Checks before handoff

- TypeScript changes → `bun run check`. Web changes → also `bun run build`.
- Python changes → `bun run ml:check`. Start or restart the native backend with `bun run backend:dev` before testing workers.
- Cross-service changes → migrate an isolated Neon development branch and run `bun run smoke --neon-dev --expiry`. Run `bun run e2e` after building with port 3000 free.
- Schema changes → generate and review SQL and metadata, check migration history and test against an isolated Neon development branch. No automatic production migrations.
- Report commands run, gaps, configuration changes and any outstanding risks. A successful liveness check does not prove the worker processed a job.
