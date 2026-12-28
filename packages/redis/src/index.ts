import type { HoppinEnvironment } from "@hoppin/config/env";
import { Redis } from "@upstash/redis";

export function cacheKey(environment: HoppinEnvironment, key: string) {
  if (!key || (environment !== "development" && environment !== "production")) {
    throw new Error("Expected a named cache key and Hoppin environment");
  }
  return `hoppin:${environment}:${key}`;
}

export function createCache(options: {
  url: string;
  token: string;
  environment: HoppinEnvironment;
}) {
  const client = new Redis({
    url: options.url,
    token: options.token,
    retry: { retries: 1 },
    signal: () => AbortSignal.timeout(5000),
  });
  const key = (name: string) => cacheKey(options.environment, name);

  // Deliberately expose only scoped operations. Room and job authority is PostgreSQL.
  return {
    ping: () => client.ping(),
    get: <T>(name: string) => client.get<T>(key(name)),
    set: <T>(name: string, value: T, ttlSeconds: number) => {
      if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 1) {
        throw new Error("Cache expiry must be a positive number of seconds");
      }
      return client.set(key(name), value, { ex: ttlSeconds });
    },
    delete: (name: string) => client.del(key(name)),
  };
}
