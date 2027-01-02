# Database and data ownership

[Drizzle](../packages/db/src/schema/index.ts) defines the schema. [Migration 0000](../packages/db/migrations/0000_initial.sql) enables pgvector and creates ten tables. Migration 0001 relocates historical self-managed credential/session tables to legacy_auth, preserving existing data. The app and Python share the same isolated Neon development branch. Never expose a direct database connection to browsers.

| Table | Meaning and invariants |
| --- | --- |
| public.users | Application profiles keyed by the verified Neon Auth user ID. The account POST endpoint synchronizes profile fields from the authenticated session. Room ownership and memberships reference this table. |
| neon_auth.* | Neon-managed identities, credentials, sessions and configuration. Outside Drizzle migration ownership. |
| legacy_auth.* | Historical local credentials and sessions preserved by migration 0001. The application does not use them. |
| rooms | Internal UUID and unique human-facing code. Temporary rooms require a deadline later than creation. Permanent rooms require an owner and no deadline. |
| room_members | Either an account ID or a hashed guest credential with expiry. Roles are admin, contributor or viewer. Room ownership lives on rooms. |
| room_activity | Room-scoped, host-only event text and timestamps. Deleted with the room. |
| room_attempts | Hashed limiter keys, counts and one-minute deadlines. Expired rows are pruned when new windows open. |
| asset_objects | Physical object and flexible JSON metadata. SHA-256 is null until verified, then unique within its room. |
| assets | Logical upload, original filename and optional uploader. Composite foreign keys keep uploader and object in the same room. |
| processing_jobs | Unique object and kind, attempt count, timestamps and state. The current executable kind is sha256. |
| faces | Reserved room-scoped 128-dimensional vectors and model ID. No feature currently writes these. |

Migration 0002 adds a cover index, member display names, access states and per-member pins. A signed-in host has both a matching owner_id and an active membership. A guest host holds an active admin grant in an ownerless temporary room. Admission starts pending. Revocation keeps a tombstone until room deletion so an old grant cannot be reused.

The effective access predicate starts with `status = 'active' AND (expires_at IS NULL OR expires_at > now())`. It must also require valid membership or verified ownership and the action-specific permission. Database constraints do not implement application authorization.

Asset object keys follow `rooms/{room UUID}/objects/{object UUID}/original`. Use UUIDs, never filenames or human room codes. After exact deduplication, logical records keep their original names. The worker repoints them to the canonical object and marks the redundant job as `discard_duplicate` for maintenance. Removing an individual asset must preserve objects still referenced elsewhere.

## Changes

1. Edit the Drizzle schema. Run `bun run db:generate --name short_description` from the root.
2. Inspect generated SQL, check foreign keys and indexes, and account for data already present. Review extension and privilege requirements separately.
3. Run `bun run db:check`, then `bun run db:migrate` on a local database. Validate a clean install and changes to existing data. Review the Python queries in `tasks.py`.
4. Include snapshots, journal and SQL in the same change. Never rewrite an applied migration. Prefer additive changes and a forward fix. Coordinate removal of old columns across both applications.

Migration 0003 adds room_members.allow_retention, assets.reviewed and upload_reservations. A reservation can outlive a room to reconcile storage writes after deletion. The room lock serializes quota changes and conversion. Upload completion inserts the logical entry, physical object and jobs together. Worker features, related object IDs and small WebP thumbnails share the original object metadata and its deletion lifecycle.

Apply this additive migration before rolling out the worker and web code. To roll back, stop new uploads, let reservations and jobs drain, then revert the services. Leave the additive schema in place until stored data and pending cleanup have been audited.
