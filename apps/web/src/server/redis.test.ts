import { cacheKey, createCache } from "@hoppin/redis";
import { describe, expect, it } from "vitest";

describe("shared Redis", () => {
  it("isolates the identical cache key across environments", () => {
    expect(cacheKey("development", "room:1")).toBe("hoppin:development:room:1");
    expect(cacheKey("production", "room:1")).toBe("hoppin:production:room:1");
  });
  it("rejects invalid names and unbounded cache writes", () => {
    const cache = createCache({
      url: "https://example.upstash.io",
      token: "test",
      environment: "development",
    });
    expect(() => cacheKey("development", "")).toThrow();
    expect(() => cache.set("test", "value", 0)).toThrow();
  });
});
