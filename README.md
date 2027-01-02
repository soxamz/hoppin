# Hoppin

Private rooms for sharing photos, videos and documents. The product builds on [Sharengo](https://github.com/soxamz/sharengo). Temporary sharing is the default. Signed-in owners can also keep rooms permanently.

**Current stage — private rooms and invitations.** Start in [My rooms](http://localhost:3000/rooms) as a guest or [sign in](http://localhost:3000/sign-in) for persistent ownership. Run `bun run db:migrate` against your isolated development branch after pulling. Open the invitation in a separate browser profile to test admission. Localhost links and QR codes point to the current device.

The landing page and /preview use sample content. The internal processing API, signed S3 transfers, duplicate worker and scheduled cleanup run locally. Private rooms support direct uploads, a searchable gallery, downloads, retention consent and optional review of similar files. Learned models remain disabled. See [delivery status](docs/roadmap.md) before choosing a task.

## Run locally

Install Node.js 26, Bun 1.4.5 and uv 0.14.0. uv installs the required Python 3.13 runtime and locked dependencies.

From the repository root run

```sh
bun install --frozen-lockfile
bun run setup
# Configure .env.development.local (see below).
bun run db:migrate
bun run dev
```

Open [Hoppin](http://localhost:3000) and check [application readiness](http://localhost:3000/api/ready). The [FastAPI reference](http://127.0.0.1:8000/docs) is for local developers. Initial startup requires network access for packages, Python, Neon and the configured Google fonts.

### Neon development configuration

The existing Neon project is **hoppin**. Set the PostgreSQL connection string, Neon Auth URL and private storage credentials for each environment in the corresponding ignored root file. Upstash Redis credentials use the managed hoppin database, with environment-specific key prefixes. See [storage](docs/storage.md) and [Redis](docs/redis.md).

Use an isolated Neon branch for each independent development environment. `.env.development.local` selects development and `.env.production.local` selects production. The generic `.env` is no longer used. The database, Auth service and private bucket branch together. Credential-free CI runs lint, types, unit tests, build and browser checks. Live integration tests use an isolated Neon branch.

- `setup` creates both environment files from .env.development.example and .env.production.example with independently generated service and cookie secrets. It migrates a legacy .env into development and preserves existing values. Cloud connection values must come from Neon.
- `dev` runs Next.js and FastAPI together through Turbo. FastAPI starts its own Python worker subprocess, which polls durable PostgreSQL jobs and runs cleanup. Stop both services with Ctrl+C.
- `db:migrate` applies versioned SQL. The first migration enables the vector extension. Check the target database before running migrations.
- In a second terminal, use `bun run smoke --neon-dev --expiry` to verify the stack against your isolated Neon branch. It creates and removes synthetic fixtures.
- Use `bun run backend:dev` for the Python API and worker alone, or `bun run dev:web` for only Next.js.
- For a local production run, stop the dev services, then use `bun run build`, `bun run backend:start` and `bun run start`. They select the production file. Production migrations require the explicit `bun run db:migrate:prod` command.

For web-only UI work, install packages and run `bun run dev:web`. Authentication and readiness require configured services.

## Where to work

| Directory | Responsibility |
| --- | --- |
| [apps/web](apps/web) | Next.js App Router, React, Tailwind, Base UI, Neon Auth and TanStack Query |
| [apps/ml](apps/ml) | FastAPI, PostgreSQL jobs, Python worker, pipelines and tests |
| [packages/db](packages/db) | Drizzle schema, PostgreSQL client and migrations |
| [packages/contracts](packages/contracts) | Generated OpenAPI types and authenticated TypeScript client |
| [packages/storage](packages/storage) | Private Neon S3 signing and storage client |
| [packages/redis](packages/redis) | Scoped Upstash Redis cache |
| [neon.ts](neon.ts) and [scripts](scripts) | Neon services, setup and end-to-end processing check |

## Project handbook

Start with [CONTRIBUTING](CONTRIBUTING.md) for commands and [AGENTS](AGENTS.md) for code ownership and invariants. Read [architecture](docs/architecture.md), [schema](docs/database.md), [authentication](docs/auth.md), [storage](docs/storage.md), [Redis](docs/redis.md), [API](docs/api.md), [ML pipelines](docs/ml-pipelines.md), [privacy](docs/privacy.md), [operations](docs/operations.md) and [decisions](docs/decisions/README.md) as needed.
