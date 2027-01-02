# Delivery status and next work

## Working foundation

- Bun workspaces, Turbo, Next.js, Neon Auth (managed Better Auth) with email/password, TanStack Query, Drizzle and local service clients.
- Neon PostgreSQL and pgvector, private Neon Object Storage, signed upload and download helpers, and a scoped Upstash Redis cache. Background jobs use the existing PostgreSQL table.
- Internal FastAPI dispatch, native Python worker with scheduled maintenance, a room-scoped exact duplicate pipeline and scheduled room cleanup.
- Generated API types, unit tests, local processing smoke test, browser tests and CI configuration.

The public landing page includes an interactive mixed-media gallery, invitation, duration preview and globe with sample rooms. Room creation, joining and the room list on this page are in-memory demonstrations only. They use bundled public examples and do not create memberships, persist files or grant access to private rooms. Authentication uses the Neon SDK with a same-origin proxy and protected account endpoints. The web app provides email sign-in, registration, password recovery, onboarding, account details and sign-out. Recovery requires configured Neon email delivery. Returning owners land on /dashboard after sign-in. The account dashboard and /rooms guest workspace show active rooms, pins, pending invitations and recent owner activity. Use /rooms/new and /join for the live flows. Room creation, optional PINs, QR invitations, host approvals, viewer and contributor grants, revocation, leaving and closure use PostgreSQL. Permanent room names entered before sign-in remain drafts in the current tab. The standalone /preview uses sample media and browser-local rooms, pins, favorites and activity. Demo codes work only for rooms available in that workspace. Clearing site data resets the demo.

## Private media in development

After migration 0003, hosts and contributors can add files from a picker, clipboard or drop. People with access can search by file or person, filter by type, preview photos, text and supported video, and download originals. The host and uploader can remove their entries or review a related pair. The native worker creates photo thumbnails, reconciles abandoned reservations and suggests similar images and documents. See [the file API](api.md) and [processing limits](ml-pipelines.md).

Signed-in hosts can make a temporary room permanent after all other active uploaders agree. A missing, revoked or expired uploader blocks the change while their files remain. Existing guest deadlines stay in force.

## Remaining release work

- Confirm transfer limits, storage version retention, recovery and production CORS. Load-test concurrent rooms and slow uploads. Validate parser sandboxing and enforce OS limits on the deployment host.
- Calibrate similarity against a larger synthetic corpus and measure false matches. The current baseline has no learned weights.
- Keep optional face grouping and selfie retrieval disabled pending privacy approval, consent withdrawal, derived-data removal and model review.
- Run a fresh managed Auth round trip with an authorized disposable mailbox, verify backups and observability, then review production migration and deployment separately.
