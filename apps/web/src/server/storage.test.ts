import { originalKey, signedLifetime } from "@hoppin/storage";
import { describe, expect, it } from "vitest";

describe("private media", () => {
  it("caps links at the room deadline", () => {
    expect(signedLifetime(new Date(4100), 1000)).toBe(3);
    expect(signedLifetime(null)).toBe(300);
    expect(signedLifetime(new Date(900000), 1000)).toBe(300);
    expect(() => signedLifetime(new Date(1000), 1000)).toThrow();
  });
  it("rejects user filenames as storage ids", () => {
    expect(() => originalKey("../room", "file")).toThrow();
  });
});
