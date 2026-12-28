# Upstash Redis

Hoppin uses the free Upstash Redis database named hoppin in Singapore. Development and production share its REST endpoint, credentials and quotas by design, with separate logical key namespaces.

| Environment | Key prefix |
| --- | --- |
| Development | `hoppin:development:` |
| Production | `hoppin:production:` |

Use the [shared TypeScript cache client](../packages/redis/src/index.ts) through the server service registry. It derives a prefix from the selected environment, exposes scoped GET, SET and DELETE operations, and requires a positive TTL for writes. Readiness pings Redis through the HTTP SDK.

The namespaces isolate application keys. The shared REST token can access the entire database, and both environments share limits and capacity. Keep tokens in trusted server environments. Do not store secrets, biometric data, private media, or authorization decisions in the cache. Do not run global flush commands. PostgreSQL remains authoritative for room retention, authorization, jobs and ML results.

## Configuration

Both ignored root environment files contain these values.

```dotenv
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

The command launcher sets HOPPIN_ENV and the Redis client derives the correct prefix. Do not set HOPPIN_ENV manually to switch an existing process. Start a fresh command in the intended mode. Never expose these credentials under NEXT_PUBLIC_ names.

## Verification

Run unit tests with `bun run test`. In development, run `bun run smoke --neon-dev --expiry` to check the cache round trip with a short-lived synthetic key and the media processing pipeline. The smoke test removes the key. Production readiness verifies the connection when the production runtime and database schema are prepared. Revisit independent Redis databases when production workloads warrant separate credentials, availability and capacity.

See the [Upstash Redis JavaScript SDK](https://upstash.com/docs/redis/sdks/ts) and [pricing and limits](https://upstash.com/docs/redis/overall/billing).
