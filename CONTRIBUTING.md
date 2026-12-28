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
| `bun run smoke --expiry` | Local signed uploads, deduplication and scheduled deletion |
| `bun run smoke --neon-dev --expiry` | Same integration checks against an isolated Neon database and bucket |
| `bun run storage:cors <origins...>` | Replace the Neon bucket's allowed browser origins for the selected branch |
| `bun run e2e` | Starts the built server on port 3000, tests the page and auth, then stops it |

Install the browser once with `bun run playwright install chromium --only-shell`. Stop the dev server before running Playwright, or set HOPPIN_E2E_PORT to an available port. The E2E suite needs the migrated Compose stack and a fresh production build. CI checks the offline auth boundary without credentials. On an isolated Neon development branch, set HOPPIN_AUTH_TEST=1 to exercise sign-up, sign-in, sign-out and profile sync with a synthetic account. The test leaves the synthetic managed account and profile in that branch. Never point integration tests at shared or production environments.

## Review workflow

- Web work should cover loading, empty and denied states. For backend changes test failure modes such as expiry during a request and repeated completion.
- For a contract change, agree on the request and response with both teams. Regenerate the client and update callers together.
- For schema work follow [database changes](docs/database.md#changes). Add tests that would fail if a user or upload crossed room boundaries.
- Keep Bun and uv lockfiles checked in. Never commit local media, secrets, browser traces, database exports or model artifacts.
- Use the PR template. State how to reproduce the change and flag remaining product choices. Keep documentation accurate for the next contributor.
