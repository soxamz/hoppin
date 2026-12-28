# Shared packages

Read the [root guide](../AGENTS.md) and [database notes](../docs/database.md). Every package exports TypeScript source to Bun and Next.js. Keep service modules out of browser bundles.

- `db/src/schema/profile.ts` defines the application profile in public.users, keyed by the verified Neon Auth subject. Neon owns neon_auth and Drizzle owns the public application schema. Do not migrate or write the managed auth tables. `db/src/schema/index.ts` owns domain relationships. Keep room IDs in composite foreign keys.
- From the root run `bun run db:generate --name short_description`, review SQL, then `bun run db:check` and `bun run db:migrate` against an isolated Neon development branch. Commit SQL, journal and snapshot together. Add a forward migration for any change to applied SQL. Never use push to bypass migrations.
- `contracts/generated` comes from FastAPI via `bun run contracts`. Never hand-edit these files. `contracts/src` configures the authenticated client.
- `storage/src` specifies the key format shared with Python and uses Neon Object Storage through the S3 SDK. Follow [storage](../docs/storage.md). Test changes across both processes. Scope signed links to the shortest applicable deadline. Processing job state belongs to PostgreSQL. Use `@hoppin/redis` for explicitly expiring non-sensitive cache entries. Its environment-specific key prefix is mandatory.
- Use `bun run check` for type checks and tests. Shared changes that affect storage, database or queues need the integration smoke test too.
