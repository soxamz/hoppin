import { createMLClient } from "@hoppin/contracts";
import { connect, schema } from "@hoppin/db";
import { createCache } from "@hoppin/redis";
import { createStorage } from "@hoppin/storage";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { serverEnv } from "./env";

function initialize() {
  const env = serverEnv();
  const db = connect(env.DATABASE_URL);
  return {
    db,
    auth: betterAuth({
      database: drizzleAdapter(db, { provider: "pg", schema }),
      baseURL: env.BETTER_AUTH_URL,
      secret: env.BETTER_AUTH_SECRET,
      emailAndPassword: { enabled: true },
    }),
    cache: createCache(env.REDIS_URL),
    ml: createMLClient(env.ML_URL, env.ML_SERVICE_TOKEN),
    storage: createStorage({
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      bucket: env.S3_BUCKET,
      accessKeyId: env.S3_ACCESS_KEY,
      secretAccessKey: env.S3_SECRET_KEY,
    }),
  };
}
const runtime = globalThis as typeof globalThis & {
  hoppin?: ReturnType<typeof initialize>;
};
export function services() {
  runtime.hoppin ??= initialize();
  return runtime.hoppin;
}
