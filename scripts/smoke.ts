import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { serverEnv } from "../apps/web/src/server/env";
import { createMLClient } from "../packages/contracts/src";
import { connect, eq, schema } from "../packages/db/src";
import { createCache } from "../packages/redis/src";
import { createStorage, originalKey } from "../packages/storage/src";

const env = serverEnv();
assert.equal(env.HOPPIN_ENV, "development", "Smoke tests require development");
const remoteDevelopment = process.argv.includes("--neon-dev");
const databaseHost = new URL(env.DATABASE_URL).hostname;
const storageEndpoint = new URL(env.S3_ENDPOINT);
const neonStorage =
  storageEndpoint.protocol === "https:" &&
  /\.storage\..+\.aws\.neon\.tech$/.test(storageEndpoint.hostname);
assert.ok(
  remoteDevelopment && databaseHost.endsWith(".aws.neon.tech") && neonStorage,
  "Explicitly pass --neon-dev for an isolated Neon development branch and bucket",
);
assert.ok(
  ["127.0.0.1", "localhost"].includes(new URL(env.ML_URL).hostname),
  "Run the smoke test against a local Python backend",
);
const cache = createCache({
  url: env.UPSTASH_REDIS_REST_URL,
  token: env.UPSTASH_REDIS_REST_TOKEN,
  environment: env.HOPPIN_ENV,
});
const cacheProbe = `smoke:${randomUUID()}`;
try {
  assert.equal(await cache.ping(), "PONG");
  await cache.set(cacheProbe, { status: "ok" }, 60);
  assert.deepEqual(await cache.get(cacheProbe), { status: "ok" });
  console.log("Development Redis cache round-trip passed");
} finally {
  await cache.delete(cacheProbe);
}
const db = connect(env.DATABASE_URL);
const ml = createMLClient(env.ML_URL, env.ML_SERVICE_TOKEN);
const storage = createStorage({
  endpoint: env.S3_ENDPOINT,
  region: env.S3_REGION,
  bucket: env.S3_BUCKET,
  accessKeyId: env.S3_ACCESS_KEY,
  secretAccessKey: env.S3_SECRET_KEY,
});
const roomId = randomUUID();
const keys: string[] = [];
const content = `Hoppin test ${roomId}`;
const expiresAt = new Date(Date.now() + 300000);

async function until(condition: () => Promise<boolean>, seconds: number) {
  for (let i = 0; i < seconds * 2; i++) {
    if (await condition()) return;
    await Bun.sleep(500);
  }
  throw new Error("Timed out waiting for the local worker");
}

try {
  await until(
    async () => (await ml.GET("/ready")).data?.status === "ready",
    30,
  );
  await db
    .insert(schema.rooms)
    .values({ id: roomId, code: roomId, name: "Smoke test", expiresAt });
  console.log("Neon PostgreSQL, FastAPI worker and Object Storage ready");
  for (let i = 0; i < 3; i++) {
    const objectId = randomUUID();
    const key = originalKey(roomId, objectId);
    keys.push(key);
    const uploadUrl = await storage.upload(key, expiresAt);
    const origin = "http://localhost:3000";
    if (i === 0) {
      const preflight = await fetch(uploadUrl, {
        method: "OPTIONS",
        headers: {
          Origin: origin,
          "Access-Control-Request-Method": "PUT",
          "Access-Control-Request-Headers": "if-none-match",
        },
      });
      assert.ok(preflight.ok, "Browser upload preflight failed");
      assert.equal(
        preflight.headers.get("Access-Control-Allow-Origin"),
        origin,
      );
      const denied = await fetch(uploadUrl, {
        method: "OPTIONS",
        headers: {
          Origin: "https://untrusted.example.com",
          "Access-Control-Request-Method": "PUT",
          "Access-Control-Request-Headers": "if-none-match",
        },
      });
      assert.equal(denied.headers.get("Access-Control-Allow-Origin"), null);
    }
    const put = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "If-None-Match": "*", Origin: origin },
      body: content,
    });
    assert.equal(put.status, 200, "Signed upload failed");
    assert.equal(put.headers.get("Access-Control-Allow-Origin"), origin);
    const overwrite = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "If-None-Match": "*" },
      body: "different content",
    });
    assert.equal(
      overwrite.status,
      412,
      "A completed object must not be overwritten",
    );
    assert.equal((await storage.inspect(key)).ContentLength, content.length);
    const raw = await fetch(`${env.S3_ENDPOINT}/${env.S3_BUCKET}/${key}`);
    assert.ok(!raw.ok, "Object should require authorization");
    assert.equal(
      await (await fetch(await storage.download(key, expiresAt))).text(),
      content,
    );
    const job = await db.transaction(async (tx) => {
      await tx.insert(schema.objects).values({
        id: objectId,
        roomId,
        sizeBytes: content.length,
        mimeType: "text/plain",
      });
      await tx
        .insert(schema.assets)
        .values({ roomId, objectId, fileName: `demo-${i}.txt` });
      const [job] = await tx
        .insert(schema.jobs)
        .values({
          roomId,
          objectId,
          kind: "sha256",
          // Simulate the persisted claim left by a stopped worker.
          ...(i === 2 && {
            status: "running" as const,
            attempts: 1,
            updatedAt: new Date(Date.now() - 360_000),
          }),
        })
        .returning();
      return job;
    });
    // Duplicate dispatch is safe. The second job runs without notification,
    // and maintenance must recover the third job's abandoned claim.
    if (i === 0) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const result = await ml.POST("/v1/assets/process", {
          body: { job_id: job.id },
        });
        assert.equal(result.response.status, 202);
      }
    }
  }
  await until(async () => {
    const rows = await db
      .select()
      .from(schema.assets)
      .where(eq(schema.assets.roomId, roomId));
    return (
      rows.length === 3 &&
      rows.every((row) => row.objectId === rows[0].objectId)
    );
  }, 100);
  const objects = await db
    .select()
    .from(schema.objects)
    .where(eq(schema.objects.roomId, roomId));
  assert.ok(
    objects.some(
      (o) => o.sha256 === createHash("sha256").update(content).digest("hex"),
    ),
  );
  console.log(
    "Private signed transfers, polling, stale claim recovery, SHA-256 and room-local deduplication passed",
  );
  if (process.argv.includes("--expiry")) {
    await db
      .update(schema.rooms)
      .set({ expiresAt: new Date() })
      .where(eq(schema.rooms.id, roomId));
    await until(
      async () =>
        !(
          await db
            .select()
            .from(schema.rooms)
            .where(eq(schema.rooms.id, roomId))
        ).length,
      100,
    );
    for (const key of keys)
      await assert.rejects(storage.inspect(key), { name: "NotFound" });
    console.log("Worker expired the room and removed its objects");
  }
} finally {
  try {
    for (const key of keys) await storage.remove(key);
    await db.delete(schema.rooms).where(eq(schema.rooms.id, roomId));
  } finally {
    storage.close();
    await db.$client.end();
  }
}
