# Hoppin

Private rooms for sharing photos, videos and documents. The product builds on [Sharengo](https://github.com/soxamz/sharengo). Temporary sharing is the default. Account owners will also be able to keep rooms permanently.

**Current stage — working infrastructure.** The web home page, Neon Auth email/password API, internal processing API, signed S3 transfers, exact duplicate worker and scheduled cleanup run locally. The gallery, room creation, public upload flow and learned models are still planned. See [delivery status](docs/roadmap.md) before choosing a task.

## Run locally

Install Node.js 24, Bun 1.4.5 and uv 0.14.0. uv installs the required Python 3.12 runtime and locked dependencies.

From the repository root run

```sh
bun install --frozen-lockfile
bun run setup
# Configure the Neon development branch in .env (see below).
bun run db:migrate
bun run dev
```

Open [Hoppin](http://localhost:3000) and check [application readiness](http://localhost:3000/api/ready). The [FastAPI reference](http://127.0.0.1:8000/docs) is for local developers. Initial startup requires network access for packages, Python, Neon and the configured Google fonts.

### Neon development configuration

The existing Neon project is **hoppin**. Use a development branch and obtain its PostgreSQL connection string, Neon Auth URL and private storage endpoint and credential from Neon. In the ignored root `.env`, set `DATABASE_URL`, `NEON_AUTH_BASE_URL` and the five `S3_*` values from that same branch. The setup script generates `NEON_AUTH_COOKIE_SECRET`. Never share an environment file. See [storage setup](docs/storage.md).

Use an isolated Neon branch for each independent development environment. The database, Auth service and private bucket branch together. Credential-free CI runs lint, types, unit tests, build and browser checks. Live integration tests use an isolated Neon branch.

- `setup` creates a local root `.env` with random service secrets. It preserves existing values and adds missing service secrets. Cloud connection values must come from Neon.
- `dev` runs Next.js and FastAPI together through Turbo. FastAPI starts its own Python worker subprocess, which polls durable PostgreSQL jobs and runs cleanup. Stop both services with Ctrl+C.
- `db:migrate` applies versioned SQL. The first migration enables the vector extension. Check the target database before running migrations.
- In a second terminal, use `bun run smoke --neon-dev --expiry` to verify the stack against your isolated Neon branch. It creates and removes synthetic fixtures.
- Use `bun run backend:dev` for the Python API and worker alone, or `bun run dev:web` for only Next.js.

For web-only UI work, install packages and run `bun run dev:web`. Authentication and readiness require configured services.

## Where to work

| Directory | Responsibility |
| --- | --- |
| [apps/web](apps/web) | Next.js App Router, React, Tailwind, Base UI, Neon Auth and TanStack Query |
| [apps/ml](apps/ml) | FastAPI, PostgreSQL jobs, Python worker, pipelines and tests |
| [packages/db](packages/db) | Drizzle schema, PostgreSQL client and migrations |
| [packages/contracts](packages/contracts) | Generated OpenAPI types and authenticated TypeScript client |
| [packages/storage](packages/storage) | Private Neon S3 signing and storage client |
| [neon.ts](neon.ts) and [scripts](scripts) | Neon services, setup and end-to-end processing check |

## Project handbook

Start with [CONTRIBUTING](CONTRIBUTING.md) for commands and [AGENTS](AGENTS.md) for code ownership and invariants. Read [architecture](docs/architecture.md), [schema](docs/database.md), [authentication](docs/auth.md), [storage](docs/storage.md), [API](docs/api.md), [ML pipelines](docs/ml-pipelines.md), [privacy](docs/privacy.md), [operations](docs/operations.md) and [decisions](docs/decisions/README.md) as needed.
