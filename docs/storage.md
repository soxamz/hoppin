# Neon Object Storage

Hoppin stores user media in the private `hoppin` bucket on the same Neon branch as its database and managed Auth. Database rows and objects branch together. Both environment buckets are configured on their respective branches. Production schema migration and deployment are separate release steps.

## Configuration

The application retains its existing S3 environment variables in both TypeScript and Python.

| Variable | Neon value |
| --- | --- |
| S3_ENDPOINT | Branch S3 endpoint from Neon Object Storage. |
| S3_REGION | Region shown in the branch's storage configuration. |
| S3_BUCKET | hoppin |
| S3_ACCESS_KEY | Full token ID of a branch-scoped credential. |
| S3_SECRET_KEY | S3 secret access key issued with that credential. |

The runtime credential requires `storage:read` and `storage:write`. Keep credentials in server environment files. The web, FastAPI and its worker subprocess must use the same database and storage branch.

The root [Neon configuration](../neon.ts) declares managed Auth and the private bucket. When provisioning a development branch, review the target and the Neon configuration plan before applying it. Copy that branch's S3 values into the corresponding ignored root .env.development.local or .env.production.local file. The Neon plugin or Console can also create the bucket and credential.

### Browser CORS

The local development and production configurations allow localhost origins. To configure a new development bucket or replace its origin list, run this from the root with the target branch's credentials.

```sh
bun run storage:cors http://localhost:3000 http://127.0.0.1:3000
```

Pass the complete set of allowed origins. Before deploying production, replace the production bucket's local allowed origins with its HTTPS app origins using bun run storage:cors:prod. CORS permits browser transfers but does not replace room authorization or signed URL verification.

## Application and worker integration

The [TypeScript storage client](../packages/storage/src/index.ts) uses the AWS S3 API with path-style addressing and short-lived signed links. Python reads and deletes through boto3 from the same bucket. Object keys use the room UUID and object UUID, with originals at `rooms/{room-id}/objects/{object-id}/original`. Keep file metadata in PostgreSQL.

Private uploads use a fresh UUID. The signed request binds Content-Length and If-None-Match and expires within five minutes or at the earlier room or membership deadline. The server verifies size and file signatures before publication. Signature checks do not scan for malware. Downloads and media ranges pass through Next.js for fresh authorization. The worker checks abandoned and completed reservations after a ten-minute grace period. It removes unreferenced originals, including late arrivals after a room closes. A completed reservation retains only a cleanup marker during that interval.

Check room deadline, membership and permission before signing. Duplicate detection must retain room scope. A cleanup worker deletes all objects for a deleting room before removing its database row. In-flight uploads and storage version retention require further validation before public use.

## Testing and operations

Run `bun run dev` to start Next.js and the native Python backend, or `bun run backend:dev` for the API and worker alone. Both use the configured Neon branch.

Run `bun run smoke --neon-dev --expiry` on an isolated Neon development branch to test private signed transfers, CORS, duplicate processing and physical cleanup. The manual CI integration run uses the same command with a dedicated Neon branch.

Storage scope includes the buckets on the credential's branch and descendants. Use a separate scoped credential per environment. Rotation requires updating both web and Python processes. A credential or endpoint mismatch causes readiness and worker failures. Switch a database to another bucket only after moving referenced objects and verifying the migration. Old Docker volumes from previous versions remain available for recovery.

See the [Neon storage guide](https://neon.com/docs/storage/get-started), [authentication guide](https://neon.com/docs/storage/authentication) and [S3 compatibility reference](https://neon.com/docs/storage/s3-compatibility).
