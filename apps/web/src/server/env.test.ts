import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isHoppinEnvironment,
  loadHoppinEnv,
} from "../../../../packages/config/env";

afterEach(() => vi.unstubAllEnvs());

describe("environment selection", () => {
  it("accepts only development and production", () => {
    expect(isHoppinEnvironment("development")).toBe(true);
    expect(isHoppinEnvironment("production")).toBe(true);
    expect(isHoppinEnvironment("test")).toBe(false);
  });

  it("refuses to mix inherited production credentials with development", () => {
    vi.stubEnv("HOPPIN_ENV", "production");
    expect(() => loadHoppinEnv("development")).toThrow(
      "Cannot switch Hoppin environments",
    );
  });
});
