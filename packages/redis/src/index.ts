import { Redis } from "ioredis";
export function createCache(url: string) {
  return new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    connectTimeout: 3000,
    commandTimeout: 4000,
    keyPrefix: "hoppin:",
  });
}
