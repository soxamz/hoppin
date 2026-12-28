# Next.js workspace

Read [the root guide](../../AGENTS.md) and the managed Next.js instructions below. Run workspace commands from the repository root unless a Next CLI instruction explicitly requires this directory.

- Read the relevant installed guide under `apps/web/node_modules/next/dist/docs/app/`. For Route Handlers start with `getting-started/route-handlers.md` and `guides/backend-for-frontend.md`. Cache Components and partial prefetching are enabled.
- Put routes and layouts in `src/app`, feature code in `src/features/<domain>` as needed, shared primitives in `src/components/ui` and private logic in `src/server`. Keep Route Handlers thin. Server Components call domain logic directly.
- Use the existing Tailwind theme, Base UI, shadcn and Hugeicons. Use TanStack Query for client-side asynchronous state. Keep sensitive data out of shared caches and clear private queries on identity changes.
- Use `services()` for the scoped Redis cache and other infrastructure clients and `getAuth()` from `src/lib/auth/server.ts` for Neon Auth. Browser code uses `authClient` from `src/lib/auth/client.ts`. Session reads belong on the server for authorization. Keep the managed Auth route and cookie handling in the Neon SDK. Validate inputs with Zod. Check authenticated identity, guest capability, room deadline and action permissions before every private read or mutation. Never send ML credentials, database connections or storage secrets to the browser.
- Keep expensive processing in Python. New public endpoints need [API documentation](../../docs/api.md) and tests for access denial and expiry.
- Run `bun run check`, `bun run build` and applicable Playwright tests. Avoid editing generated files in .next or next-env.d.ts.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->
