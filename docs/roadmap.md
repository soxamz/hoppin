# Delivery status and next work

## Working foundation

- Bun workspaces, Turbo, Next.js, Neon Auth (managed Better Auth) with email/password, TanStack Query, Drizzle and local service clients.
- Neon PostgreSQL and pgvector, private Neon Object Storage, signed upload and download helpers, and a scoped Upstash Redis cache. Background jobs use the existing PostgreSQL table.
- Internal FastAPI dispatch, native Python worker with scheduled maintenance, a room-scoped exact duplicate pipeline and scheduled room cleanup.
- Generated API types, unit tests, local processing smoke test, browser tests and CI configuration.

The public landing page includes an interactive mixed-media gallery, invitation, duration preview and globe with sample rooms. Room creation, joining and the room list on this page are in-memory demonstrations only. They use bundled public examples and do not create memberships, persist files or grant access to private rooms. Authentication uses the Neon SDK with a same-origin proxy and protected account endpoints. The web app provides email sign-in, registration, password recovery, onboarding, account details and sign-out. Recovery requires configured Neon email delivery. Returning owners land on /dashboard after sign-in. The account dashboard and /rooms guest workspace show active rooms, pins, pending invitations and recent owner activity. Use /rooms/new and /join for the live flows. Room creation, optional PINs, QR invitations, host approvals, viewer and contributor grants, revocation, leaving and closure use PostgreSQL. Permanent room names entered before sign-in remain drafts in the current tab. The standalone /preview uses sample media and browser-local rooms, pins, favorites and activity. Demo codes work only for rooms available in that workspace. Clearing site data resets the demo. The test harness supplies the room, upload and job records. Media upload, gallery and search endpoints are still pending.

## Suggested implementation order

| Next slice | Definition of done |
| --- | --- |
| Private media | Reserve quota, upload directly, verify type and size, create jobs transactionally, show a gallery, enforce download permissions, reconcile orphaned uploads. |
| Retention changes | Resolve guest consent, conversions and deletion races before enabling temporary-to-permanent conversion. |
| Intelligent organization | Add progress polling and reviewable image and document suggestions. Benchmark against simple baselines. |
| Optional face features | Complete privacy review and consent management first. Share one embedding pipeline between grouping and retrieval. |
| Release | Test limits, accessibility, migrations, recovery, revocation, storage lifecycle, observability and deployment. |

## Product decisions still open

Review duration limits and choose supported file formats and size limits, storage quotas, guest permissions, permanent-room conversion rules, consent UX and recovery policies. Collect measurements before adding realtime infrastructure, dedicated vector indexing or GPU workers. The Neon project hoppin is linked through its development branch. Production release and deployment remain planned.
