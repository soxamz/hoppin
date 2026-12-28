# Contributing to Hoppin

Start with [local setup](README.md#run-locally). Confirm the active branch and working tree. Pick one workflow in [the roadmap](docs/roadmap.md) and use a short-lived branch such as `feat/room-join`. Agree on a base branch with the maintainers. CI checks pull requests and pushes to master or dev. No deployment is attached.

## Local checks

Run commands from the root. Keep changes to generated files with the changes that caused them.

| Command | Checks or changes |
| --- | --- |
| `bun run check` | Biome, Next route generation, TypeScript across workspaces and scripts, Vitest |
| `bun run format` | Applies Biome formatting, import organization and safe fixes |
| `bun run build` | Production web build |
| `uv sync --project apps/ml --locked` | Creates or syncs the Python environment |
| `bun run ml:check` | Ruff lint, formatting check and pytest |
| `uv run --project apps/ml ruff format apps/ml` | Formats Python |
| `bun run contracts` | Regenerates JSON and TypeScript from the Python API |
| `bun run db:check` | Checks migration history consistency |
| `bun run smoke --neon-dev --expiry` | Signed uploads, durable job claims, deduplication and cleanup on an isolated Neon branch |
| `bun run storage:cors <origins...>` | Replace the Neon bucket's allowed browser origins for the selected branch |
| `bun run e2e` | Starts the built server on port 3000, tests the page and auth, then stops it |

Install the browser once with `bun run playwright install chromium --only-shell`. Stop the dev server before running Playwright, or set HOPPIN_E2E_PORT to an available port. Run a fresh production build before E2E. Full integration needs the migrated Neon branch and native backend. CI checks the offline auth boundary without credentials. On an isolated Neon development branch, set HOPPIN_AUTH_TEST=1 to exercise sign-up, sign-in, sign-out and profile sync with a synthetic account. The test leaves the synthetic managed account and profile in that branch. Never point integration tests at shared or production environments.

For the optional GitHub Actions live integration run, configure the repository secrets HOPPIN_CI_DATABASE_URL, HOPPIN_CI_S3_ENDPOINT, HOPPIN_CI_S3_REGION, HOPPIN_CI_S3_BUCKET, HOPPIN_CI_S3_ACCESS_KEY and HOPPIN_CI_S3_SECRET_KEY for a dedicated Neon CI branch. Also configure HOPPIN_CI_UPSTASH_REDIS_REST_URL and HOPPIN_CI_UPSTASH_REDIS_REST_TOKEN for the development cache namespace. HOPPIN_CI_AUTH_URL is optional. Use the branch's private bucket with the development CORS origins from the storage guide. Select the integration input when manually running Hoppin CI.

## Review workflow

- Web work should cover loading, empty and denied states. For backend changes test failure modes such as expiry during a request and repeated completion.
- For a contract change, agree on the request and response with both teams. Regenerate the client and update callers together.
- For schema work follow [database changes](docs/database.md#changes). Add tests that would fail if a user or upload crossed room boundaries.
- Keep Bun and uv lockfiles checked in. Never commit local media, secrets, browser traces, database exports or model artifacts.
- Use the PR template. State how to reproduce the change and flag remaining product choices. Keep documentation accurate for the next contributor.
