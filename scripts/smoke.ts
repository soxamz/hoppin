import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { serverEnv } from "../apps/web/src/server/env";
import { createMLClient } from "../packages/contracts/src";
import { connect, eq, schema } from "../packages/db/src";
import { createCache } from "../packages/redis/src";
import { createStorage, originalKey } from "../packages/storage/src";

const env = serverEnv();
const remoteDevelopment = process.argv.includes("--neon-dev");
const databaseHost = new URL(env.DATABASE_URL).hostname;
assert.ok(
  databaseHost === "127.0.0.1" ||
    (remoteDevelopment && databaseHost.endsWith(".aws.neon.tech")),
  "Use local PostgreSQL or explicitly pass --neon-dev for an isolated Neon development branch",
);
for (const url of [env.REDIS_URL, env.ML_URL, env.S3_ENDPOINT]) {
  assert.equal(
    new URL(url).hostname,
    "127.0.0.1",
    "Run the smoke test against local Compose only",
  );
}
const db = connect(env.DATABASE_URL);
const cache = createCache(env.REDIS_URL);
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
  assert.equal(await cache.ping(), "PONG");
  await until(
    async () => (await ml.GET("/ready")).data?.status === "ready",
    30,
  );
  await db
    .insert(schema.rooms)
    .values({ id: roomId, code: roomId, name: "Smoke test", expiresAt });
  console.log("PostgreSQL, Redis, FastAPI and S3 ready");
  for (let i = 0; i < 2; i++) {
    const objectId = randomUUID();
    const key = originalKey(roomId, objectId);
    keys.push(key);
    const put = await fetch(await storage.upload(key, expiresAt), {
      method: "PUT",
      headers: { "If-None-Match": "*" },
      body: content,
    });
    assert.equal(put.status, 200, "Signed upload failed");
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
        .values({ roomId, objectId, kind: "sha256" })
        .returning();
      return job;
    });
    for (let attempt = 0; attempt < 2; attempt++) {
      const result = await ml.POST("/v1/assets/process", {
        body: { job_id: job.id },
      });
      assert.equal(result.response.status, 202);
    }
  }
  await until(async () => {
    const rows = await db
      .select()
      .from(schema.assets)
      .where(eq(schema.assets.roomId, roomId));
    return rows.length === 2 && rows[0].objectId === rows[1].objectId;
  }, 30);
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
    "Private signed transfers, Celery, SHA-256 and room-local deduplication passed",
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
    console.log("Beat expired the room and removed its objects");
  }
} finally {
  try {
    for (const key of keys) await storage.remove(key);
    await db.delete(schema.rooms).where(eq(schema.rooms.id, roomId));
  } finally {
    cache.disconnect();
    storage.close();
    await db.$client.end();
  }
}
