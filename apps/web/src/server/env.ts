import { z } from "zod";

const environment = z.object({
  HOPPIN_ENV: z.enum(["development", "production"]),
  UPSTASH_REDIS_REST_URL: z.url({ protocol: /^https$/ }),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1),
  DATABASE_URL: z.url(),
  ML_URL: z.url(),
  ML_SERVICE_TOKEN: z.string().min(32),
  S3_ENDPOINT: z.url(),
  S3_REGION: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY: z.string().min(1),
  S3_SECRET_KEY: z.string().min(1),
});
export const serverEnv = () => environment.parse(process.env);
