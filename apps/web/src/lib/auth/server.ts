import { createNeonAuth } from "@neon/auth/next/server";
import { z } from "zod";

const config = z.object({
  NEON_AUTH_BASE_URL: z.url({ protocol: /^https$/ }),
  NEON_AUTH_COOKIE_SECRET: z.string().min(32),
});

let auth: ReturnType<typeof createNeonAuth> | undefined;

export function getAuth() {
  // The isolated local DB/CI environment can run without hosted authentication.
  if (!process.env.NEON_AUTH_BASE_URL) return null;
  if (!auth) {
    const env = config.parse(process.env);
    auth = createNeonAuth({
      baseUrl: env.NEON_AUTH_BASE_URL,
      cookies: { secret: env.NEON_AUTH_COOKIE_SECRET },
    });
  }
  return auth;
}
